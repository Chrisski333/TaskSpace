/**
 * TaskSpace – update check (main process).
 *
 * Asks the GitHub Releases API for the newest published release of the
 * repository named in package.json and compares its version with the
 * running version. TaskSpace does not replace itself silently: the user is
 * told about the new version and can open the download in the browser.
 * (Silent self-updates would require code-signed builds on macOS and
 * Windows, which this project does not have.)
 */
const { app, net } = require('electron');
const pkg = require('../package.json');

/** "owner/repo" from package.json's repository URL. */
function repoSlug() {
  const url = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url || '';
  const m = url.match(/github\.com[/:]([^/]+\/[^/.]+)/i);
  return m ? m[1] : null;
}

/**
 * Compares two semantic versions ("1.2.10" vs "1.2.9").
 * Returns a positive number if a > b, negative if a < b, 0 if equal.
 * Pre-release suffixes ("-beta.1") sort before the release itself.
 */
function compareVersions(a, b) {
  const parse = v => { const [core, pre] = String(v).replace(/^v/i, '').split('-'); return { n: core.split('.').map(x => parseInt(x, 10) || 0), pre }; };
  const x = parse(a), y = parse(b);
  for (let i = 0; i < 3; i++) if ((x.n[i] || 0) !== (y.n[i] || 0)) return (x.n[i] || 0) - (y.n[i] || 0);
  if (x.pre && !y.pre) return -1;
  if (!x.pre && y.pre) return 1;
  return 0;
}

/**
 * Picks the download that fits this computer from the release assets:
 * AppImage on Linux (or .deb if the app was installed from one), the .dmg
 * for the right processor on macOS, the setup .exe on Windows.
 * Falls back to the release page.
 */
function pickAsset(assets) {
  const names = assets.map(a => ({ a, n: a.name.toLowerCase() }));
  const find = (...tests) => names.find(({ n }) => tests.every(t => t(n)))?.a;
  const arch = process.arch === 'arm64' ? 'arm64' : 'x64';
  if (process.platform === 'win32') return find(n => n.endsWith('-setup.exe')) || find(n => n.endsWith('.exe'));
  if (process.platform === 'darwin') return find(n => n.endsWith('.dmg'), n => n.includes(arch)) || find(n => n.endsWith('.dmg'));
  // Linux: the APPIMAGE environment variable is set when running from an AppImage.
  if (process.env.APPIMAGE) return find(n => n.endsWith('.appimage'));
  return find(n => n.endsWith('.deb')) || find(n => n.endsWith('.appimage'));
}

/**
 * Checks for a newer release.
 * @returns {Promise<{current, latest, newer, page, download, notes, published}>}
 * @throws on network errors or if the repository has no published release
 */
async function checkForUpdates() {
  const slug = repoSlug();
  if (!slug) throw new Error('No GitHub repository configured in package.json');
  const res = await net.fetch(`https://api.github.com/repos/${slug}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': `TaskSpace/${app.getVersion()}` }
  });
  if (res.status === 404) throw new Error('No published release found');
  if (!res.ok) throw new Error(`GitHub: HTTP ${res.status}`);
  const rel = await res.json();
  const latest = String(rel.tag_name || '').replace(/^v/i, '');
  const asset = pickAsset(rel.assets || []);
  return {
    current: app.getVersion(),
    latest,
    newer: compareVersions(latest, app.getVersion()) > 0,
    page: rel.html_url,
    download: asset ? asset.browser_download_url : rel.html_url,
    notes: rel.body || '',
    published: rel.published_at
  };
}

module.exports = { checkForUpdates, compareVersions };
