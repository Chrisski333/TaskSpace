/**
 * TaskSpace – synchronisation with external calendars and task lists.
 *
 * Supported providers (see lib/accounts.js for sign-in and credentials):
 *   microsoft  Outlook.com / OneDrive / Microsoft 365 calendars and
 *              Microsoft To Do lists via Microsoft Graph
 *   google     Google Calendar and Google Tasks (Gmail accounts)
 *   icloud     iCloud calendars and reminders lists via CalDAV
 *   caldav     any CalDAV server (Nextcloud, Fastmail, mailbox.org, Posteo …)
 *   ics        read-only iCalendar subscription (webcal/https URL)
 *
 * Data model
 * ----------
 * A remote calendar or task list becomes a local calendar / list with
 *   accountId           – the account it belongs to
 *   remote: { id, href, readOnly }
 * and each remote event / task carries
 *   remote: { id, href, etag, uid }
 * Local-only fields (task steps, "My Day", categories …) are kept: a pull
 * only overwrites the fields the provider knows about (see FIELDS).
 *
 * How changes travel
 * ------------------
 * Pull:  `syncAll()` (at start-up, every 15 minutes, menu "Sync now")
 *        downloads every remote collection and merges it into the local data.
 * Push:  every time the data is saved, `flush()` compares the synced fields
 *        of all items in remote collections with a snapshot taken at the
 *        last sync and sends creations, changes and deletions to the
 *        provider. Thanks to this diff no view needs special sync code.
 * Conflicts: the provider wins – a failed push is retried on the next
 *        save; if the item changed remotely in the meantime the next pull
 *        overwrites the local version.
 */
const Sync = {
  /** Public account data from the main process (no secrets). */
  accounts: [],
  /** Per account: { last: ISO time of last successful sync, error: message } */
  status: {},
  /** itemId → { sig, kind, collId, remote } as of the last sync / push. */
  snap: new Map(),
  busy: false,
  _flushTimer: null,

  /** Fields synchronised per kind; everything else stays local. */
  FIELDS: {
    event: ['title', 'start', 'end', 'allDay', 'location', 'notes', 'repeat', 'reminder'],
    task: ['title', 'notes', 'due', 'done', 'priority', 'important']
  },

  /* ---------- Start-up ---------- */

  /** Loads the accounts, takes the initial snapshot and starts the periodic sync. */
  async init() {
    if (!window.api?.accounts) return;
    this.accounts = await window.api.accounts.list();
    this.rebuildSnapshot();
    if (this.accounts.length) setTimeout(() => this.syncAll(), 2000);
    setInterval(() => this.syncAll(), 15 * 60000);
  },

  /* ---------- Helpers ---------- */

  account: (id) => Sync.accounts.find(a => a.id === id),
  /** Remote calendar / list an item belongs to, or undefined for local items. */
  collOf(item, kind) {
    const c = kind === 'event' ? Store.data.calendars.find(x => x.id === item.calendarId) : Store.data.lists.find(x => x.id === item.listId);
    return c && c.accountId ? c : undefined;
  },
  /** Signature of the synchronised fields, used to detect local changes. */
  sig(item, kind) { return JSON.stringify(this.FIELDS[kind].map(f => item[f] ?? null)); },
  /** All local items with their kind. */
  items() { return [...Store.data.events.map(i => [i, 'event']), ...Store.data.tasks.map(i => [i, 'task'])]; },
  /** Remembers the current state of all synced items (after a pull or push). */
  rebuildSnapshot() {
    this.snap.clear();
    this.items().forEach(([it, kind]) => { const c = this.collOf(it, kind); if (c && it.remote) this.snap.set(it.id, { sig: this.sig(it, kind), kind, collId: c.id, remote: it.remote }); });
  },
  /** Request through the main process with the account's credentials. */
  async req(acc, url, opts = {}) {
    const r = await window.api.accounts.request({ accountId: acc.id, url, ...opts });
    if (r.status >= 400) { const e = new Error(`HTTP ${r.status}: ${r.text.slice(0, 200)}`); e.status = r.status; throw e; }
    return r;
  },
  /** JSON request helper for the REST providers (Google, Microsoft). */
  async json(acc, url, method = 'GET', body, headers = {}) {
    const r = await this.req(acc, url, { method, headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    return r.text ? JSON.parse(r.text) : {};
  },
  /** The adapter that implements a provider's protocol. */
  adapter(acc) { return this.adapters[acc.provider === 'icloud' ? 'caldav' : acc.provider]; },
  /** Maps any colour (hex) to the nearest TaskSpace category colour. */
  nearestColor(hex) {
    const pal = { orange: [255, 102, 0], blue: [58, 123, 213], green: [59, 165, 92], red: [217, 68, 63], purple: [142, 91, 216], yellow: [227, 179, 0] };
    const m = String(hex || '').match(/#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
    if (!m) return 'blue';
    const c = m.slice(1, 4).map(x => parseInt(x, 16));
    return Object.entries(pal).sort((a, b) => a[1].reduce((s, v, i) => s + (v - c[i]) ** 2, 0) - b[1].reduce((s, v, i) => s + (v - c[i]) ** 2, 0))[0][0];
  },
  /** Small cloud (synchronised) or lock (read-only) marker for sidebar entries. */
  mark(c) {
    if (!c.accountId) return '';
    const acc = Sync.account(c.accountId);
    return `<span class="remote-mark" title="${esc(c.remote.readOnly ? t('readOnly') : t('synced').replace('{a}', acc ? acc.name : ''))}">${icon(c.remote.readOnly ? 'lock' : 'cloud', 13)}</span>`;
  },
  /** The computer's time zone (IANA name, e.g. "Europe/Berlin"). */
  tz: () => Intl.DateTimeFormat().resolvedOptions().timeZone,

  /* ---------- Accounts ---------- */

  /**
   * Adds an account and links all its calendars and task lists.
   * If discovery fails (wrong password, wrong URL) the account is removed
   * again and the error is passed on.
   */
  async addAccount(kind, opts) {
    const acc = kind === 'oauth' ? await window.api.accounts.addOAuth(opts) : await window.api.accounts.addBasic(opts);
    this.accounts.push(acc);
    try { await this.discover(acc); }
    catch (e) { await this.removeAccount(acc, true); throw e; }
    App.refresh();
    await this.syncAll();
    return acc;
  },

  /** Removes an account and its calendars, lists and items – locally only;
   *  nothing is deleted at the provider. */
  async removeAccount(acc, silent = false) {
    await window.api.accounts.remove(acc.id);
    this.accounts = this.accounts.filter(a => a.id !== acc.id);
    const cals = new Set(Store.data.calendars.filter(c => c.accountId === acc.id).map(c => c.id));
    const lists = new Set(Store.data.lists.filter(l => l.accountId === acc.id).map(l => l.id));
    Store.data.events = Store.data.events.filter(e => !cals.has(e.calendarId));
    Store.data.tasks = Store.data.tasks.filter(x => !lists.has(x.listId));
    Store.data.calendars = Store.data.calendars.filter(c => !cals.has(c.id));
    Store.data.lists = Store.data.lists.filter(l => !lists.has(l.id));
    if (!Store.data.calendars.length) Store.migrate();
    if (!Store.data.lists.length) Store.data.lists.push({ id: uid(), name: t('defaultList'), color: 'orange', isDefault: true });
    delete this.status[acc.id];
    this.rebuildSnapshot();
    if (!silent) App.refresh();
  },

  /** Asks the provider for its calendars / task lists and creates the missing
   *  local counterparts (existing ones are renamed if they changed remotely). */
  async discover(acc) {
    const found = await this.adapter(acc).discover(acc);
    const used = Store.data.calendars.map(c => c.color);
    found.forEach(f => {
      const arr = f.kind === 'calendar' ? Store.data.calendars : Store.data.lists;
      const ex = arr.find(c => c.accountId === acc.id && c.remote.id === f.id);
      if (ex) { ex.name = f.name; ex.remote = { ...ex.remote, href: f.href, readOnly: f.readOnly }; return; }
      const color = f.color ? this.nearestColor(f.color) : (CATEGORIES.filter(c => c !== 'none').find(c => !used.includes(c)) || 'blue');
      const base = { id: uid(), name: f.name, color, accountId: acc.id, remote: { id: f.id, href: f.href, readOnly: !!f.readOnly } };
      arr.push(f.kind === 'calendar' ? { ...base, visible: true } : base);
    });
    return found;
  },

  /* ---------- Pull ---------- */

  /**
   * Full synchronisation of all accounts: first push pending local changes,
   * then refresh the list of collections and download their contents.
   * Errors are recorded per account and shown in the settings.
   */
  async syncAll() {
    if (this.busy || !this.accounts.length) return;
    this.busy = true;
    App.syncIndicator?.(true);
    try {
      // A push started by a save may still be running: wait for it, otherwise
      // the pull could fetch an item whose creation has not been recorded yet
      // and add it a second time.
      while (this.flushing) await new Promise(res => setTimeout(res, 100));
      await this.flush();
      for (const acc of this.accounts) {
        try {
          await this.discover(acc);
          for (const c of [...Store.data.calendars, ...Store.data.lists].filter(c => c.accountId === acc.id)) {
            const kind = Store.data.calendars.includes(c) ? 'event' : 'task';
            this.merge(c, kind, await this.adapter(acc).pull(acc, c, kind));
          }
          this.status[acc.id] = { last: new Date().toISOString(), error: null };
        } catch (e) {
          this.status[acc.id] = { ...(this.status[acc.id] || {}), error: String(e.message || e) };
        }
      }
      this.rebuildSnapshot();
      Store.save();
      App.render();
    } finally {
      this.busy = false;
      App.syncIndicator?.(false);
    }
  },

  /**
   * Merges downloaded items into a local collection: known items (same
   * remote id) are updated in place, new ones added, and items that no
   * longer exist remotely are removed. Items created locally but not yet
   * pushed (no `remote` yet) are kept.
   */
  merge(coll, kind, remoteItems) {
    const key = kind === 'event' ? 'events' : 'tasks', ref = kind === 'event' ? 'calendarId' : 'listId';
    const mine = Store.data[key].filter(i => i[ref] === coll.id);
    const byId = new Map(mine.filter(i => i.remote).map(i => [i.remote.id, i]));
    const seen = new Set();
    remoteItems.forEach(r => {
      seen.add(r.remote.id);
      const ex = byId.get(r.remote.id);
      if (ex) Object.assign(ex, r);
      else Store.data[key].push(kind === 'event'
        ? { id: uid(), calendarId: coll.id, category: 'none', repeat: 'none', reminder: '', location: '', notes: '', ...r }
        : { id: uid(), listId: coll.id, important: false, myDay: null, priority: 'normal', repeat: 'none', steps: [], category: 'none', notes: '', created: new Date().toISOString(), ...r });
    });
    Store.data[key] = Store.data[key].filter(i => i[ref] !== coll.id || !i.remote || seen.has(i.remote.id));
  },

  /* ---------- Push ---------- */

  /** Called after every save: pushes local changes shortly afterwards. */
  schedule() {
    if (!this.accounts.length) return;
    clearTimeout(this._flushTimer);
    this._flushTimer = setTimeout(() => this.flush().then(changed => { if (changed) Store.save(); }), 1500);
  },

  /**
   * Sends local changes to the providers by comparing every item with the
   * snapshot. Returns true if anything was pushed.
   *  - new item in a remote collection        → create
   *  - changed synced fields                  → update
   *  - moved to another collection            → delete there, create here
   *  - deleted locally                        → delete remotely
   * Items in read-only collections are never pushed. If a collection itself
   * was removed from TaskSpace, its items are NOT deleted at the provider.
   */
  async flush() {
    if (this.flushing) return false;
    this.flushing = true;
    let changed = false;
    const collById = (id) => [...Store.data.calendars, ...Store.data.lists].find(c => c.id === id && c.accountId);
    try {
      const present = new Set();
      for (const [it, kind] of this.items()) {
        present.add(it.id);
        const coll = this.collOf(it, kind), old = this.snap.get(it.id);
        try {
          if (old && old.collId !== coll?.id) {
            // Moved out of a remote collection (to another one or to a local one).
            const oc = collById(old.collId);
            if (oc && !oc.remote.readOnly) await this.adapter(this.account(oc.accountId)).remove(this.account(oc.accountId), oc, kind, old.remote);
            delete it.remote; this.snap.delete(it.id); changed = true;
          }
          if (!coll || coll.remote.readOnly) continue;
          const acc = this.account(coll.accountId); if (!acc) continue;
          const sig = this.sig(it, kind), snap = this.snap.get(it.id);
          if (!it.remote) it.remote = await this.adapter(acc).create(acc, coll, kind, it);
          else if (!snap || snap.sig !== sig) it.remote = await this.adapter(acc).update(acc, coll, kind, it);
          else continue;
          this.snap.set(it.id, { sig, kind, collId: coll.id, remote: it.remote });
          changed = true;
        } catch (e) {
          // Keep the item as it is; the push is retried on the next save.
          if (coll) this.status[coll.accountId] = { ...(this.status[coll.accountId] || {}), error: String(e.message || e) };
        }
      }
      // Items deleted locally.
      for (const [id, s] of [...this.snap]) {
        if (present.has(id)) continue;
        const coll = collById(s.collId);
        this.snap.delete(id);
        if (!coll || coll.remote.readOnly) continue;
        const acc = this.account(coll.accountId);
        try { await this.adapter(acc).remove(acc, coll, s.kind, s.remote); changed = true; }
        catch (e) { if (e.status !== 404 && e.status !== 410) this.status[acc.id] = { ...(this.status[acc.id] || {}), error: String(e.message || e) }; }
      }
    } finally { this.flushing = false; }
    return changed;
  },

  /* =========================================================================
   * Provider adapters
   * Each adapter implements:
   *   discover(acc)                      → [{ kind, id, href, name, color, readOnly }]
   *   pull(acc, coll, kind)              → [{ ...synced fields, remote }]
   *   create(acc, coll, kind, item)      → remote reference
   *   update(acc, coll, kind, item)      → remote reference
   *   remove(acc, coll, kind, remote)
   * ======================================================================= */
  adapters: {}
};

/* ---------- CalDAV (iCloud, Nextcloud, Fastmail, …) ----------
 * RFC 4791. Discovery: current-user-principal → calendar-home-set → the
 * calendar collections below it. A collection may hold events (VEVENT),
 * tasks (VTODO) or both; it is linked as calendar and/or task list. */
Sync.adapters.caldav = {
  NS: 'xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/"',

  /** Sends a PROPFIND and returns the parsed <d:response> elements. */
  async propfind(acc, url, depth, props) {
    const r = await Sync.req(acc, url, { method: 'PROPFIND', headers: { Depth: String(depth), 'Content-Type': 'application/xml; charset=utf-8' },
      body: `<?xml version="1.0" encoding="utf-8"?><d:propfind ${this.NS}><d:prop>${props}</d:prop></d:propfind>` });
    return this.responses(r.text);
  },
  /** Parses a multistatus document into its response elements. */
  responses(xml) { return [...new DOMParser().parseFromString(xml, 'application/xml').getElementsByTagNameNS('DAV:', 'response')]; },
  /** First descendant with the given local name (any namespace). */
  el: (node, name) => node.getElementsByTagNameNS('*', name)[0],
  /** Text of the first <href> inside the named property. */
  href(node, prop) { const p = this.el(node, prop); return p ? this.el(p, 'href')?.textContent.trim() : null; },

  async discover(acc) {
    let base = acc.server;
    // 1. Principal of the signed-in user (try the well-known URL first).
    let principal = null;
    for (const u of [new URL('/.well-known/caldav', base).toString(), base]) {
      try {
        const [res] = await this.propfind(acc, u, 0, '<d:current-user-principal/>');
        principal = res && this.href(res, 'current-user-principal');
        if (principal) { base = u; break; }
      } catch (e) { if (e.status === 401) throw new Error(t('authFailed')); }
    }
    if (!principal) throw new Error(t('caldavNotFound'));
    principal = new URL(principal, base).toString();
    // 2. Home collection that contains the user's calendars.
    const [res] = await this.propfind(acc, principal, 0, '<c:calendar-home-set/>');
    const home = new URL(this.href(res, 'calendar-home-set') || principal, principal).toString();
    // 3. Calendars inside the home collection.
    const list = await this.propfind(acc, home, 1, '<d:displayname/><d:resourcetype/><c:supported-calendar-component-set/><a:calendar-color/><d:current-user-privilege-set/>');
    const out = [];
    list.forEach(r => {
      const rt = this.el(r, 'resourcetype');
      if (!rt || !this.el(rt, 'calendar')) return;
      const href = new URL(this.el(r, 'href').textContent.trim(), home).toString();
      const name = this.el(r, 'displayname')?.textContent.trim() || decodeURIComponent(href.split('/').filter(Boolean).pop());
      const comps = [...(this.el(r, 'supported-calendar-component-set')?.getElementsByTagNameNS('*', 'comp') || [])].map(c => c.getAttribute('name'));
      const priv = this.el(r, 'current-user-privilege-set');
      const readOnly = !!priv && !this.el(priv, 'write') && !this.el(priv, 'write-content') && !this.el(priv, 'all');
      const color = this.el(r, 'calendar-color')?.textContent.trim();
      if (!comps.length || comps.includes('VEVENT')) out.push({ kind: 'calendar', id: href, href, name, color, readOnly });
      if (!comps.length || comps.includes('VTODO')) out.push({ kind: 'tasks', id: href, href, name, color, readOnly });
    });
    return out;
  },

  /** Downloads all events or tasks of a collection with one calendar-query REPORT. */
  async pull(acc, coll, kind) {
    const comp = kind === 'event' ? 'VEVENT' : 'VTODO';
    const r = await Sync.req(acc, coll.remote.href, { method: 'REPORT', headers: { Depth: '1', 'Content-Type': 'application/xml; charset=utf-8' },
      body: `<?xml version="1.0" encoding="utf-8"?><c:calendar-query ${this.NS}><d:prop><d:getetag/><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="${comp}"/></c:comp-filter></c:filter></c:calendar-query>` });
    const out = [];
    this.responses(r.text).forEach(res => {
      const data = this.el(res, 'calendar-data')?.textContent; if (!data) return;
      const href = new URL(this.el(res, 'href').textContent.trim(), coll.remote.href).toString();
      const parsed = ICS.import(data);
      // A resource holds one item; extra VEVENTs are modified occurrences of
      // a repeating event, which TaskSpace does not model – use the first.
      const it = (kind === 'event' ? parsed.events : parsed.tasks)[0]; if (!it) return;
      const remote = { id: href, href, etag: this.el(res, 'getetag')?.textContent.trim() || null, uid: it.uid };
      if (kind === 'event') out.push({ title: it.title || '', start: it.start, end: it.end || it.start, allDay: !!it.allDay, location: it.location || '', notes: it.notes || '', repeat: it.repeat || 'none', reminder: it.reminder ?? '', remote });
      else out.push({ title: it.title || '', notes: it.notes || '', due: it.due || null, done: !!it.done, priority: it.priority || 'normal', important: false, remote });
    });
    return out;
  },

  /** Writes one item as its own .ics resource. */
  async put(acc, url, kind, item, uidVal, headers) {
    const body = ICS.wrap(kind === 'event' ? ICS.eventLines(item, uidVal) : ICS.todoLines(item, uidVal));
    const r = await Sync.req(acc, url, { method: 'PUT', headers: { 'Content-Type': 'text/calendar; charset=utf-8', ...headers }, body });
    return { id: url, href: url, etag: r.headers.etag || null, uid: uidVal };
  },
  async create(acc, coll, kind, item) {
    const u = item.id + '@taskspace';
    const href = coll.remote.href.replace(/\/?$/, '/') + encodeURIComponent(u) + '.ics';
    // If-None-Match: * never overwrites an existing resource. 412 means it
    // already exists (an earlier push whose answer was lost) – then the
    // item is simply written again as an update.
    try { return await this.put(acc, href, kind, item, u, { 'If-None-Match': '*' }); }
    catch (e) { if (e.status === 412) return this.put(acc, href, kind, item, u, {}); throw e; }
  },
  // If-Match protects changes made on another device since the last pull.
  update(acc, coll, kind, item) { return this.put(acc, item.remote.href, kind, item, item.remote.uid || item.id + '@taskspace', item.remote.etag ? { 'If-Match': item.remote.etag } : {}); },
  remove(acc, coll, kind, remote) { return Sync.req(acc, remote.href, { method: 'DELETE' }); }
};

/* ---------- iCalendar subscription (read-only) ---------- */
Sync.adapters.ics = {
  async discover(acc) {
    const r = await Sync.req(acc, acc.server);
    if (!/BEGIN:VCALENDAR/.test(r.text)) throw new Error(t('notIcs'));
    return [{ kind: 'calendar', id: acc.server, href: acc.server, name: ICS.import(r.text).name || acc.name, readOnly: true }];
  },
  async pull(acc, coll, kind) {
    if (kind !== 'event') return [];
    const r = await Sync.req(acc, coll.remote.href);
    return ICS.import(r.text).events.map((e, i) => ({ title: e.title || '', start: e.start, end: e.end || e.start, allDay: !!e.allDay, location: e.location || '', notes: e.notes || '', repeat: e.repeat || 'none', reminder: '', remote: { id: e.uid || 'n' + i } }));
  },
  create() { throw new Error('read-only'); }, update() { throw new Error('read-only'); }, remove() { throw new Error('read-only'); }
};

/* ---------- Google Calendar + Google Tasks ---------- */
Sync.adapters.google = {
  CAL: 'https://www.googleapis.com/calendar/v3',
  TASKS: 'https://tasks.googleapis.com/tasks/v1',
  /** Follows Google's pageToken pagination and returns all items. */
  async all(acc, url) {
    const out = []; let token = '';
    do {
      const j = await Sync.json(acc, url + (url.includes('?') ? '&' : '?') + (token ? 'pageToken=' + encodeURIComponent(token) : ''));
      out.push(...(j.items || [])); token = j.nextPageToken;
    } while (token);
    return out;
  },
  async discover(acc) {
    const cals = await this.all(acc, `${this.CAL}/users/me/calendarList?maxResults=250`);
    const lists = await this.all(acc, `${this.TASKS}/users/@me/lists?maxResults=100`);
    return [
      ...cals.map(c => ({ kind: 'calendar', id: c.id, name: c.summaryOverride || c.summary, color: c.backgroundColor, readOnly: !['owner', 'writer'].includes(c.accessRole) })),
      ...lists.map(l => ({ kind: 'tasks', id: l.id, name: l.title, readOnly: false }))
    ];
  },
  /** Google date/dateTime → TaskSpace local strings (all-day end is exclusive there). */
  fromEvent(e) {
    const allDay = !!e.start.date;
    const start = allDay ? e.start.date : D.ymdhm(new Date(e.start.dateTime));
    const end = allDay ? D.ymd(D.addDays(D.parse(e.end.date), -1)) : D.ymdhm(new Date(e.end.dateTime));
    const rr = (e.recurrence || []).find(r => r.startsWith('RRULE'))?.match(/FREQ=(\w+)/);
    const rem = e.reminders?.overrides?.find(o => o.method === 'popup');
    return { title: e.summary || '', start, end, allDay, location: e.location || '', notes: e.description || '', repeat: rr ? rr[1].toLowerCase() : 'none', reminder: rem ? rem.minutes : '', remote: { id: e.id, etag: e.etag } };
  },
  toEvent(x) {
    const rr = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' }[x.repeat];
    return {
      summary: x.title, location: x.location || '', description: x.notes || '',
      start: x.allDay ? { date: x.start.slice(0, 10) } : { dateTime: D.parse(x.start).toISOString(), timeZone: Sync.tz() },
      end: x.allDay ? { date: D.ymd(D.addDays(D.parse(x.end || x.start), 1)) } : { dateTime: D.parse(x.end).toISOString(), timeZone: Sync.tz() },
      recurrence: rr ? [`RRULE:FREQ=${rr}`] : [],
      reminders: x.reminder === '' || x.reminder == null ? { useDefault: false, overrides: [] } : { useDefault: false, overrides: [{ method: 'popup', minutes: +x.reminder }] }
    };
  },
  fromTask: (x) => ({ title: x.title || '', notes: x.notes || '', due: x.due ? x.due.slice(0, 10) : null, done: x.status === 'completed', remote: { id: x.id, etag: x.etag } }),
  toTask: (x) => ({ title: x.title, notes: x.notes || '', due: x.due ? `${x.due}T00:00:00.000Z` : null, status: x.done ? 'completed' : 'needsAction' }),
  async pull(acc, coll, kind) {
    if (kind === 'event') {
      const items = await this.all(acc, `${this.CAL}/calendars/${encodeURIComponent(coll.remote.id)}/events?maxResults=2500&showDeleted=false`);
      // Modified single occurrences of a series (recurringEventId) are skipped.
      return items.filter(e => e.status !== 'cancelled' && !e.recurringEventId && e.start).map(e => this.fromEvent(e));
    }
    const items = await this.all(acc, `${this.TASKS}/lists/${encodeURIComponent(coll.remote.id)}/tasks?maxResults=100&showCompleted=true&showHidden=true`);
    return items.filter(x => !x.deleted && x.title !== undefined).map(x => this.fromTask(x));
  },
  async create(acc, coll, kind, item) {
    const j = kind === 'event'
      ? await Sync.json(acc, `${this.CAL}/calendars/${encodeURIComponent(coll.remote.id)}/events`, 'POST', this.toEvent(item))
      : await Sync.json(acc, `${this.TASKS}/lists/${encodeURIComponent(coll.remote.id)}/tasks`, 'POST', this.toTask(item));
    return { id: j.id, etag: j.etag };
  },
  async update(acc, coll, kind, item) {
    const j = kind === 'event'
      ? await Sync.json(acc, `${this.CAL}/calendars/${encodeURIComponent(coll.remote.id)}/events/${encodeURIComponent(item.remote.id)}`, 'PATCH', this.toEvent(item))
      : await Sync.json(acc, `${this.TASKS}/lists/${encodeURIComponent(coll.remote.id)}/tasks/${encodeURIComponent(item.remote.id)}`, 'PATCH', this.toTask(item));
    return { id: j.id || item.remote.id, etag: j.etag };
  },
  remove(acc, coll, kind, remote) {
    return kind === 'event'
      ? Sync.req(acc, `${this.CAL}/calendars/${encodeURIComponent(coll.remote.id)}/events/${encodeURIComponent(remote.id)}`, { method: 'DELETE' })
      : Sync.req(acc, `${this.TASKS}/lists/${encodeURIComponent(coll.remote.id)}/tasks/${encodeURIComponent(remote.id)}`, { method: 'DELETE' });
  }
};

/* ---------- Microsoft Graph (Outlook.com, OneDrive, Microsoft 365, To Do) ---------- */
Sync.adapters.microsoft = {
  G: 'https://graph.microsoft.com/v1.0',
  /** Graph returns date-times in the time zone requested with this header. */
  hdr: () => ({ Prefer: `outlook.timezone="${Sync.tz()}", outlook.body-content-type="text"` }),
  /** Follows @odata.nextLink pagination. */
  async all(acc, url) {
    const out = [];
    while (url) { const j = await Sync.json(acc, url, 'GET', undefined, this.hdr()); out.push(...(j.value || [])); url = j['@odata.nextLink']; }
    return out;
  },
  /** Outlook's named calendar colours → TaskSpace colours. */
  COLORS: { lightBlue: 'blue', lightGreen: 'green', lightTeal: 'green', lightOrange: 'orange', lightBrown: 'orange', lightYellow: 'yellow', lightRed: 'red', lightPink: 'red', lightGray: 'purple' },
  async discover(acc) {
    const cals = await this.all(acc, `${this.G}/me/calendars?$top=100`);
    const lists = await this.all(acc, `${this.G}/me/todo/lists?$top=100`);
    return [
      ...cals.map(c => ({ kind: 'calendar', id: c.id, name: c.name, color: c.hexColor || ({ blue: '#3A7BD5', green: '#3BA55C', orange: '#FF6600', yellow: '#E3B300', red: '#D9443F', purple: '#8E5BD8' })[this.COLORS[c.color]], readOnly: c.canEdit === false })),
      ...lists.map(l => ({ kind: 'tasks', id: l.id, name: l.displayName, readOnly: false }))
    ];
  },
  /** "2026-12-18T09:00:00.0000000" (already in local time) → "2026-12-18T09:00". */
  local: (s) => s ? s.slice(0, 16) : null,
  fromEvent(e) {
    const p = e.recurrence?.pattern?.type;
    const repeat = !p ? 'none' : p === 'daily' ? 'daily' : p === 'weekly' ? 'weekly' : /monthly/i.test(p) ? 'monthly' : /yearly/i.test(p) ? 'yearly' : 'none';
    const start = this.local(e.start.dateTime), end = this.local(e.end.dateTime);
    return {
      title: e.subject || '', allDay: !!e.isAllDay,
      // All-day events end at midnight of the following day in Outlook.
      start: e.isAllDay ? start.slice(0, 10) : start,
      end: e.isAllDay ? D.ymd(D.addDays(D.parse(end.slice(0, 10)), -1)) : end,
      location: e.location?.displayName || '', notes: (e.body?.content || '').trim(), repeat,
      reminder: e.isReminderOn ? e.reminderMinutesBeforeStart : '', remote: { id: e.id, etag: e['@odata.etag'] }
    };
  },
  toEvent(x) {
    const tz = Sync.tz(), s = D.parse(x.start), en = D.parse(x.end || x.start);
    const dt = (d) => ({ dateTime: `${D.ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`, timeZone: tz });
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const pattern = { daily: { type: 'daily', interval: 1 }, weekly: { type: 'weekly', interval: 1, daysOfWeek: [days[s.getDay()]] },
      monthly: { type: 'absoluteMonthly', interval: 1, dayOfMonth: s.getDate() }, yearly: { type: 'absoluteYearly', interval: 1, dayOfMonth: s.getDate(), month: s.getMonth() + 1 } }[x.repeat];
    return {
      subject: x.title, body: { contentType: 'text', content: x.notes || '' }, location: { displayName: x.location || '' }, isAllDay: !!x.allDay,
      start: x.allDay ? { dateTime: `${D.ymd(s)}T00:00:00`, timeZone: tz } : dt(s),
      end: x.allDay ? { dateTime: `${D.ymd(D.addDays(en, 1))}T00:00:00`, timeZone: tz } : dt(en),
      isReminderOn: x.reminder !== '' && x.reminder != null, reminderMinutesBeforeStart: +x.reminder || 0,
      recurrence: pattern ? { pattern, range: { type: 'noEnd', startDate: D.ymd(s) } } : null
    };
  },
  fromTask: (x) => ({ title: x.title || '', notes: (x.body?.content || '').trim(), due: x.dueDateTime ? x.dueDateTime.dateTime.slice(0, 10) : null,
    done: x.status === 'completed', important: x.importance === 'high', remote: { id: x.id, etag: x['@odata.etag'] } }),
  toTask: (x) => ({ title: x.title, body: { contentType: 'text', content: x.notes || '' }, status: x.done ? 'completed' : 'notStarted', importance: x.important ? 'high' : 'normal',
    dueDateTime: x.due ? { dateTime: `${x.due}T00:00:00`, timeZone: Sync.tz() } : null }),
  async pull(acc, coll, kind) {
    if (kind === 'event') {
      const items = await this.all(acc, `${this.G}/me/calendars/${coll.remote.id}/events?$top=200`);
      // Only single events and series masters; occurrences are expanded locally.
      return items.filter(e => !e.isCancelled && (e.type === 'singleInstance' || e.type === 'seriesMaster' || !e.type)).map(e => this.fromEvent(e));
    }
    return (await this.all(acc, `${this.G}/me/todo/lists/${coll.remote.id}/tasks?$top=100`)).map(x => this.fromTask(x));
  },
  async create(acc, coll, kind, item) {
    const j = kind === 'event'
      ? await Sync.json(acc, `${this.G}/me/calendars/${coll.remote.id}/events`, 'POST', this.toEvent(item), this.hdr())
      : await Sync.json(acc, `${this.G}/me/todo/lists/${coll.remote.id}/tasks`, 'POST', this.toTask(item), this.hdr());
    return { id: j.id, etag: j['@odata.etag'] };
  },
  async update(acc, coll, kind, item) {
    const j = kind === 'event'
      ? await Sync.json(acc, `${this.G}/me/events/${item.remote.id}`, 'PATCH', this.toEvent(item), this.hdr())
      : await Sync.json(acc, `${this.G}/me/todo/lists/${coll.remote.id}/tasks/${item.remote.id}`, 'PATCH', this.toTask(item), this.hdr());
    return { id: j.id || item.remote.id, etag: j['@odata.etag'] };
  },
  remove(acc, coll, kind, remote) {
    return Sync.req(acc, kind === 'event' ? `${this.G}/me/events/${remote.id}` : `${this.G}/me/todo/lists/${coll.remote.id}/tasks/${remote.id}`, { method: 'DELETE' });
  }
};
