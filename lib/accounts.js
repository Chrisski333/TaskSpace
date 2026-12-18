/**
 * TaskSpace – external accounts (main process).
 *
 * Connects TaskSpace to calendars and task lists stored at other providers:
 *
 *   provider    protocol                         authentication
 *   ---------   ------------------------------   ------------------------------
 *   microsoft   Microsoft Graph (Outlook.com,    OAuth 2.0 (PKCE) in the browser
 *               OneDrive/Microsoft 365, To Do)
 *   google      Google Calendar + Tasks API      OAuth 2.0 (PKCE) in the browser
 *               (Gmail accounts)
 *   icloud      CalDAV (caldav.icloud.com)       Apple ID + app-specific password
 *   caldav      CalDAV (Nextcloud, Fastmail,     user name + password
 *               mailbox.org, Posteo, Synology…)
 *   ics         iCalendar subscription (URL)     none (read-only)
 *
 * This module only does what must happen in the main process:
 *   - store the accounts; secrets (passwords, OAuth tokens) are encrypted
 *     with the operating system's key store via Electron's safeStorage
 *     (Keychain on macOS, DPAPI on Windows, libsecret/kwallet on Linux),
 *   - run the OAuth sign-in in the system browser,
 *   - perform HTTP requests and attach the account's credentials.
 *
 * The protocol logic (CalDAV XML, Graph/Google JSON ↔ TaskSpace objects)
 * lives in the renderer (src/sync.js), where the iCalendar code is shared
 * with import/export. The renderer never sees a password or token: it asks
 * for a request "on behalf of account X", and credentials are only attached
 * when the target host belongs to that account (see `hostAllowed`).
 */
const { app, net, shell, safeStorage } = require('electron');
const http = require('http');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const pkg = require('../package.json');

const file = () => path.join(app.getPath('userData'), 'accounts.json');

/* ---------------------------------------------------------------------------
 * OAuth provider configuration
 * ------------------------------------------------------------------------- */

/**
 * OAuth endpoints and scopes. The client IDs belong to the app registration
 * of whoever distributes TaskSpace (see README, "Konten verbinden"). They
 * come from package.json ("taskspace.oauth") and can be overridden in the
 * settings, so self-builders can use their own registrations.
 */
const OAUTH = {
  microsoft: {
    authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scope: 'offline_access User.Read Calendars.ReadWrite Tasks.ReadWrite',
    // Microsoft accepts "http://localhost" with any port for public clients.
    redirectHost: 'localhost',
    userUrl: 'https://graph.microsoft.com/v1.0/me',
    userName: u => u.mail || u.userPrincipalName,
    hosts: ['graph.microsoft.com']
  },
  google: {
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/tasks',
    // Google's desktop-app clients use the loopback IP address.
    redirectHost: '127.0.0.1',
    extraAuthParams: { access_type: 'offline', prompt: 'consent' },
    userUrl: 'https://openidconnect.googleapis.com/v1/userinfo',
    userName: u => u.email,
    hosts: ['www.googleapis.com', 'tasks.googleapis.com']
  }
};

/** OAuth client settings: package.json defaults, overridden by the user's own (if set). */
function clientConfig(provider, overrides = {}) {
  const defaults = (pkg.taskspace && pkg.taskspace.oauth) || {};
  return {
    clientId: overrides[provider + 'ClientId'] || defaults[provider + 'ClientId'] || '',
    clientSecret: overrides[provider + 'ClientSecret'] || defaults[provider + 'ClientSecret'] || ''
  };
}

/* ---------------------------------------------------------------------------
 * Storage
 * ------------------------------------------------------------------------- */

/** All stored accounts (with encrypted secrets). */
function readAll() { try { return JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { return []; } }
function writeAll(list) { fs.writeFileSync(file(), JSON.stringify(list, null, 2), 'utf8'); }

/** Encrypts the secret part of an account. Without an OS key store it falls
 *  back to plain base64 and marks the account, so the UI can warn about it. */
function seal(secret) {
  const json = JSON.stringify(secret);
  if (safeStorage.isEncryptionAvailable()) return { enc: safeStorage.encryptString(json).toString('base64'), plain: false };
  return { enc: Buffer.from(json).toString('base64'), plain: true };
}
function unseal(acc) {
  const buf = Buffer.from(acc.enc || '', 'base64');
  try { return JSON.parse(acc.plain ? buf.toString() : safeStorage.decryptString(buf)); } catch { return {}; }
}

/** The account as the renderer may see it: everything except secrets. */
const publicView = ({ enc, ...rest }) => rest;

function list() { return readAll().map(publicView); }

function save(acc, secret) {
  const all = readAll().filter(a => a.id !== acc.id);
  all.push({ ...acc, ...seal(secret) });
  writeAll(all);
  return publicView(all[all.length - 1]);
}

function remove(id) { writeAll(readAll().filter(a => a.id !== id)); return true; }

/* ---------------------------------------------------------------------------
 * Adding accounts
 * ------------------------------------------------------------------------- */

/**
 * Adds a CalDAV / iCloud / ICS account. The connection is tested by the
 * renderer afterwards (discovery); if that fails the renderer removes it.
 */
function addBasic({ provider, name, server, username, password }) {
  if (provider === 'icloud') server = 'https://caldav.icloud.com/';
  server = String(server || '').trim().replace(/^webcal:\/\//i, 'https://');
  if (!/^https?:\/\//i.test(server)) server = 'https://' + server;
  const acc = { id: crypto.randomUUID(), provider, name: name || username || new URL(server).host, server, username: username || '' };
  return save(acc, { password: password || '' });
}

/**
 * OAuth 2.0 sign-in with PKCE ("authorization code" flow for native apps,
 * RFC 8252): the provider's sign-in page opens in the user's normal browser,
 * and the provider redirects back to a short-lived web server on the
 * loopback interface of this computer, which receives the one-time code.
 * TaskSpace never sees the user's password.
 */
async function addOAuth({ provider, overrides }) {
  const cfg = OAUTH[provider];
  const { clientId, clientSecret } = clientConfig(provider, overrides);
  if (!cfg) throw new Error('Unknown provider');
  if (!clientId) throw new Error('NO_CLIENT_ID');

  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const state = crypto.randomBytes(16).toString('hex');

  // 1. Local server that waits for the redirect (port chosen by the OS).
  let finish;
  const done = new Promise((resolve, reject) => { finish = { resolve, reject }; });
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname !== '/') { res.writeHead(404).end(); return; }
    const ok = u.searchParams.get('state') === state && u.searchParams.get('code');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><meta charset="utf-8"><title>TaskSpace</title><body style="font-family:system-ui;text-align:center;padding:60px;color:#2B2420"><h1 style="color:#FF6600">TaskSpace</h1><p>${ok ? '&#10003;' : '&#10007;'}</p><p>${ok ? 'You can close this window. / Sie können dieses Fenster schließen.' : 'Sign-in failed. / Anmeldung fehlgeschlagen.'}</p></body>`);
    if (ok) finish.resolve(u.searchParams.get('code'));
    else finish.reject(new Error(u.searchParams.get('error_description') || u.searchParams.get('error') || 'Sign-in failed'));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const redirectUri = `http://${cfg.redirectHost}:${server.address().port}/`;
  // Give up after 5 minutes so the server does not stay open forever.
  const timer = setTimeout(() => finish.reject(new Error('Sign-in timed out')), 5 * 60000);

  try {
    // 2. Open the provider's sign-in page in the default browser.
    const auth = new URL(cfg.authUrl);
    Object.entries({ client_id: clientId, response_type: 'code', redirect_uri: redirectUri, scope: cfg.scope, state,
      code_challenge: challenge, code_challenge_method: 'S256', ...(cfg.extraAuthParams || {}) })
      .forEach(([k, v]) => auth.searchParams.set(k, v));
    await shell.openExternal(auth.toString());
    const code = await done;

    // 3. Exchange the one-time code for tokens.
    const tokens = await tokenRequest(cfg, clientId, clientSecret, { grant_type: 'authorization_code', code, redirect_uri: redirectUri, code_verifier: verifier });
    // 4. Ask who signed in, to name the account.
    const me = await (await net.fetch(cfg.userUrl, { headers: { Authorization: `Bearer ${tokens.access_token}` } })).json().catch(() => ({}));
    const acc = { id: crypto.randomUUID(), provider, name: cfg.userName(me) || provider, server: '', username: cfg.userName(me) || '', overrides: overrides || {} };
    return save(acc, tokenSecret(tokens));
  } finally {
    clearTimeout(timer);
    server.close();
  }
}

/** POSTs a form to the token endpoint and returns the JSON response. */
async function tokenRequest(cfg, clientId, clientSecret, params) {
  const body = new URLSearchParams({ client_id: clientId, ...(clientSecret ? { client_secret: clientSecret } : {}), ...params });
  const res = await net.fetch(cfg.tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) throw new Error(json.error_description || json.error || `Token request failed (HTTP ${res.status})`);
  return json;
}

/** What is stored of a token response (expiry with a 60 s safety margin). */
const tokenSecret = (t, old = {}) => ({ accessToken: t.access_token, refreshToken: t.refresh_token || old.refreshToken, expires: Date.now() + ((t.expires_in || 3600) - 60) * 1000 });

/** Returns a valid access token, refreshing (and storing) it when expired. */
async function accessToken(acc) {
  const secret = unseal(acc);
  if (secret.accessToken && secret.expires > Date.now()) return secret.accessToken;
  if (!secret.refreshToken) throw new Error('AUTH_EXPIRED');
  const cfg = OAUTH[acc.provider];
  const { clientId, clientSecret } = clientConfig(acc.provider, acc.overrides);
  const t = await tokenRequest(cfg, clientId, clientSecret, { grant_type: 'refresh_token', refresh_token: secret.refreshToken, scope: cfg.scope })
    .catch(e => { throw new Error('AUTH_EXPIRED: ' + e.message); });
  save(publicView(acc), tokenSecret(t, secret));
  return t.access_token;
}

/* ---------------------------------------------------------------------------
 * Authenticated requests on behalf of the renderer
 * ------------------------------------------------------------------------- */

/**
 * Credentials are only sent to hosts that belong to the account:
 *  - OAuth providers: their fixed API hosts,
 *  - CalDAV/ICS: the configured server's domain and its subdomains
 *    (iCloud, for example, moves each user to a host like p42-caldav.icloud.com).
 */
function hostAllowed(acc, url) {
  const host = new URL(url).hostname.toLowerCase();
  if (OAUTH[acc.provider]) return OAUTH[acc.provider].hosts.includes(host);
  const serverHost = new URL(acc.server).hostname.toLowerCase();
  // IP addresses and single-label hosts (localhost) must match exactly.
  if (/^[\d.]+$/.test(serverHost) || serverHost.includes(':') || !serverHost.includes('.')) return host === serverHost;
  const base = serverHost.split('.').slice(-2).join('.');
  return host === base || host.endsWith('.' + base);
}

/**
 * Performs an HTTP request for an account and returns
 * { status, headers, text }. Redirects are followed manually (max. 5) so the
 * method (PROPFIND/REPORT) is kept and every hop is checked by `hostAllowed`.
 */
async function request({ accountId, url, method = 'GET', headers = {}, body }) {
  const acc = readAll().find(a => a.id === accountId);
  if (!acc) throw new Error('Unknown account');
  for (let hop = 0; hop < 5; hop++) {
    if (!/^https:\/\//i.test(url) && !(acc.provider === 'caldav' || acc.provider === 'ics')) throw new Error('HTTPS required');
    const h = { 'User-Agent': `TaskSpace/${app.getVersion()}`, ...headers };
    if (hostAllowed(acc, url)) {
      if (OAUTH[acc.provider]) h.Authorization = `Bearer ${await accessToken(acc)}`;
      else if (acc.username) {
        const { password } = unseal(acc);
        h.Authorization = 'Basic ' + Buffer.from(`${acc.username}:${password}`).toString('base64');
      }
    } else if (acc.provider !== 'ics') {
      throw new Error(`Host not allowed for this account: ${new URL(url).hostname}`);
    }
    const res = await net.fetch(url, { method, headers: h, body, redirect: 'manual' });
    if ([301, 302, 307, 308].includes(res.status) && res.headers.get('location')) {
      url = new URL(res.headers.get('location'), url).toString();
      continue;
    }
    if (res.status === 401 && OAUTH[acc.provider]) {
      // Token was revoked although not expired: force a refresh next time.
      const secret = unseal(acc); secret.expires = 0; save(publicView(acc), secret);
    }
    return { status: res.status, headers: Object.fromEntries(res.headers.entries()), text: await res.text() };
  }
  throw new Error('Too many redirects');
}

/** Whether OAuth is configured for a provider (client ID present). */
function oauthReady(overrides = {}) {
  return { microsoft: !!clientConfig('microsoft', overrides).clientId, google: !!clientConfig('google', overrides).clientId };
}

module.exports = { list, addBasic, addOAuth, remove, request, oauthReady };
