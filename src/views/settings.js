/**
 * TaskSpace – settings: language, theme, first day of week, working hours,
 * JSON backup / restore, iCalendar import / export, and an "about" section
 * that shows the colour palette derived from the logo.
 *
 * The import / export functions are separate methods so the application
 * menu (File → Import / Export) can call them as well (see app.js).
 */
const SettingsView = {
  render(view) {
    const st = Store.data.settings;
    const w = h('<div class="settings"></div>');
    const sec = (title) => { const s = h(`<section><h3>${esc(title)}</h3></section>`); w.appendChild(s); return s; };
    // Helper: labelled <select> that calls onChange with the new value.
    const sel = (label, value, opts, onChange) => {
      const l = h(`<label class="field">${esc(label)}<select>${opts.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('')}</select></label>`);
      const s = $('select', l); s.value = value; s.onchange = () => onChange(s.value); return l;
    };
    const g = sec(t('settings'));
    // Changing the language also re-translates the native menus (App.setLanguage).
    g.appendChild(sel(t('language'), LANG, Object.keys(I18N).map(k => [k, I18N[k]._name]), v => { App.setLanguage(v); App.refresh(); }));
    g.appendChild(sel(t('theme'), st.theme, [['light', t('light')], ['dark', t('dark')], ['system', t('system')]], v => { st.theme = v; App.applyTheme(); App.refresh(); }));
    g.appendChild(sel(t('weekStart'), st.weekStart, [['monday', t('monday')], ['sunday', t('sunday')]], v => { st.weekStart = v; App.refresh(); }));
    const hrs = [...Array(24)].map((_, i) => [i, pad(i) + ':00']);
    const row = h('<div class="row"></div>');
    row.appendChild(sel(t('workHours') + ' – ' + t('start'), st.workStart, hrs, v => { st.workStart = +v; App.refresh(); }));
    row.appendChild(sel(t('workHours') + ' – ' + t('end'), st.workEnd, hrs, v => { st.workEnd = +v; App.refresh(); }));
    g.appendChild(row);

    // ---- External accounts (src/sync.js, lib/accounts.js) ----
    const acc = sec(t('accounts'));
    acc.appendChild(h(`<p style="margin-top:0;color:var(--text-muted)">${esc(t('accountsHint'))}</p>`));
    Sync.accounts.forEach(a => {
      const stt = Sync.status[a.id] || {};
      const n = [...Store.data.calendars, ...Store.data.lists].filter(c => c.accountId === a.id).length;
      const row = h(`<div class="account-row"><span class="prov prov-${a.provider}">${icon(a.provider === 'ics' ? 'calendar' : 'cloud', 20)}</span>
        <div class="grow"><b>${esc(a.name)}</b><div class="meta"><span>${esc(t('prov' + a.provider[0].toUpperCase() + a.provider.slice(1)).split(' – ')[0])}</span><span>${n} ${esc(t('calendars'))}/${esc(t('lists'))}</span>
        <span>${esc(t('lastSync'))}: ${stt.last ? esc(D.fmt(new Date(stt.last)) + ' ' + D.fmtTime(new Date(stt.last))) : esc(t('never'))}</span>
        ${a.plain ? `<span class="late">${esc(t('plainSecretWarning'))}</span>` : ''}</div>
        ${stt.error ? `<div class="meta"><span class="late">${esc(stt.error)}</span></div>` : ''}</div></div>`);
      row.appendChild(btn(icon('sync'), () => Sync.syncAll(), 'icon')).title = t('syncNow');
      row.appendChild(btn(icon('trash'), async () => { if (confirm(t('confirmRemoveAccount'))) await Sync.removeAccount(a); }, 'icon danger')).title = t('removeAccount');
      acc.appendChild(row);
    });
    acc.appendChild(btn(icon('plus') + ' ' + esc(t('addAccount')), () => this.addAccount(), 'primary'));
    if (Sync.accounts.length) acc.appendChild(btn(icon('sync') + ' ' + esc(t('syncNow')), () => Sync.syncAll()));
    // Own OAuth app registrations (needed if the build ships without client IDs).
    const oa = st.oauth || (st.oauth = {});
    const det = h(`<details style="margin-top:10px"><summary style="cursor:pointer;color:var(--text-muted)">${esc(t('oauthApps'))}</summary><div style="padding-top:10px"></div></details>`);
    [['microsoftClientId', 'Microsoft – ' + t('clientId')], ['googleClientId', 'Google – ' + t('clientId')], ['googleClientSecret', 'Google – ' + t('clientSecret')]].forEach(([k, label]) => {
      const l = h(`<label class="field">${esc(label)}<input type="text" spellcheck="false"></label>`);
      const inp = $('input', l); inp.value = oa[k] || ''; inp.onchange = () => { oa[k] = inp.value.trim(); Store.save(); };
      $('div', det).appendChild(l);
    });
    acc.appendChild(det);

    // ---- Updates (lib/updates.js) ----
    const up = sec(t('updates'));
    up.appendChild(h(`<p style="margin-top:0">${esc(t('currentVersion'))}: <b>${esc(App.version)}</b></p>`));
    const auto = h(`<label style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input type="checkbox" ${st.autoUpdateCheck !== false ? 'checked' : ''}>${esc(t('autoCheckUpdates'))}</label>`);
    $('input', auto).onchange = (e) => { st.autoUpdateCheck = e.target.checked; Store.save(); };
    up.appendChild(auto);
    up.appendChild(btn(icon('update') + ' ' + esc(t('checkUpdates')), () => App.checkUpdates(true)));
    up.appendChild(h('<div id="update-result" class="meta" style="margin-top:6px"></div>'));

    const d = sec(t('data'));
    d.appendChild(btn(icon('download') + ' ' + esc(t('exportData')), () => this.exportJson()));
    d.appendChild(btn(icon('upload') + ' ' + esc(t('importData')), () => this.importJson()));
    d.appendChild(h('<br>'));
    d.appendChild(btn(icon('calendar') + ' ' + esc(t('exportIcs')), () => this.exportIcs()));
    d.appendChild(btn(icon('calendar') + ' ' + esc(t('importIcs')), () => this.importIcs()));

    const a = sec(t('about'));
    a.appendChild(h(`<div id="about" style="display:flex;gap:16px;align-items:center"><img src="../assets/icon.svg" width="64" height="64"><div><b style="font-size:18px">TaskSpace ${esc(App.version)}</b><br>${esc(t('aboutText'))}</div></div>`));
    // Colour palette, read from the CSS variables so it always matches styles.css.
    const pal = h('<div class="palette" style="margin-top:14px"></div>');
    ['50', '100', '200', '300', '400', '500', '600', '700', '800'].forEach(k => {
      const c = getComputedStyle(document.documentElement).getPropertyValue('--brand-' + k).trim();
      pal.appendChild(h(`<div style="background:${c};color:${+k >= 500 ? '#fff' : '#7A3000'}">${c}</div>`));
    });
    a.appendChild(pal);
    // The icon set (src/icons.js) for reference.
    const set = h('<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;color:var(--brand-600)"></div>');
    Object.keys(ICONS).forEach(n => set.appendChild(h(`<span title="${n}">${icon(n, 22)}</span>`)));
    a.appendChild(set);
    view.appendChild(w);
  },

  /**
   * "Add account" assistant: first choose the provider, then enter the
   * details it needs. Microsoft and Google sign in through the browser
   * (OAuth); iCloud and CalDAV need user name and password; a subscription
   * only needs the iCal address.
   */
  async addAccount() {
    const provs = ['microsoft', 'google', 'icloud', 'caldav', 'ics'];
    const p = await modal({ title: t('addAccount'), okLabel: t('next'), fields: [
      { key: 'provider', label: t('provider'), type: 'select', value: 'microsoft', options: provs.map(x => [x, t('prov' + x[0].toUpperCase() + x.slice(1))]) }] });
    if (!p) return;
    const prov = p.provider, title = t('prov' + prov[0].toUpperCase() + prov.slice(1)).split(' – ')[0];
    const hint = (k) => h(`<p class="meta" style="margin:0">${esc(t(k))}</p>`);
    try {
      if (prov === 'microsoft' || prov === 'google') {
        const overrides = Store.data.settings.oauth || {};
        const ready = await window.api.accounts.oauthReady(overrides);
        if (!ready[prov]) { await modal({ title, body: hint('oauthMissing'), okLabel: t('close') }); return; }
        const ok = await modal({ title, body: hint('accountsHint'), okLabel: t('signIn') });
        if (!ok) return;
        toast(t('waitingForBrowser'));
        await Sync.addAccount('oauth', { provider: prov, overrides });
      } else if (prov === 'icloud') {
        const r = await modal({ title, body: hint('icloudHint'), okLabel: t('next'), fields: [
          { key: 'username', label: t('appleId') }, { key: 'password', label: t('appPassword'), type: 'password' }] });
        if (!r) return;
        await Sync.addAccount('basic', { provider: 'icloud', name: 'iCloud – ' + r.username, username: r.username.trim(), password: r.password });
      } else if (prov === 'caldav') {
        const r = await modal({ title, body: hint('caldavHint'), okLabel: t('next'), fields: [
          { key: 'server', label: t('serverUrl'), value: 'https://' }, { key: 'username', label: t('username') }, { key: 'password', label: t('password'), type: 'password' }, { key: 'name', label: t('name') }] });
        if (!r) return;
        await Sync.addAccount('basic', { provider: 'caldav', server: r.server, username: r.username.trim(), password: r.password, name: r.name.trim() });
      } else {
        const r = await modal({ title, body: hint('icsHint'), okLabel: t('next'), fields: [{ key: 'server', label: t('url'), value: 'https://' }, { key: 'name', label: t('name') }] });
        if (!r) return;
        await Sync.addAccount('basic', { provider: 'ics', server: r.server, name: r.name.trim() });
      }
      toast(t('accountAdded'));
    } catch (e) {
      alert(String(e.message || e).replace('NO_CLIENT_ID', t('oauthMissing')));
    }
    App.render();
  },

  /** Date stamp for suggested export file names. */
  stamp() { return D.ymd(new Date()); },

  /** Full backup of all data as JSON. */
  async exportJson() {
    if (await window.api.exportFile({ name: `taskspace-${this.stamp()}.json`, content: JSON.stringify(Store.data, null, 2), filters: [{ name: 'JSON', extensions: ['json'] }] })) toast(t('exported'));
  },

  /** Restore: replaces all current data after a basic format check and confirmation. */
  async importJson() {
    const txt = await window.api.importFile({ filters: [{ name: 'JSON', extensions: ['json'] }] }); if (!txt) return;
    try {
      const obj = JSON.parse(txt);
      if (!obj.tasks || !obj.events) throw new Error('format');
      if (!confirm(t('importData') + '?')) return;
      Store.data = Object.assign(Store.defaults(), obj);
      Store.migrate();
      App.refresh(); toast(t('imported'));
    } catch (e) { alert(e.message); }
  },

  /** iCalendar export: asks whether to export all calendars or a single one. */
  async exportIcs() {
    const cals = Store.data.calendars;
    let calId = '';
    if (cals.length > 1) {
      const r = await modal({ title: t('exportIcs'), okLabel: t('exportIcs').split('(')[0].trim(), fields: [
        { key: 'cal', label: t('calendars'), type: 'select', value: '', options: [['', t('allCalendars')], ...cals.map(c => [c.id, c.name])] }] });
      if (!r) return; calId = r.cal;
    }
    const name = calId ? cals.find(c => c.id === calId).name.replace(/[\\/:*?"<>|]/g, '_') : 'taskspace';
    if (await window.api.exportFile({ name: `${name}-${this.stamp()}.ics`, content: ICS.export(Store.data, calId || null), filters: [{ name: 'iCalendar', extensions: ['ics'] }] })) toast(t('exported'));
  },

  /**
   * iCalendar import: events go into a calendar the user picks – an existing
   * one or a new calendar named after the file's X-WR-CALNAME (or "New
   * calendar"). Tasks (VTODO) go into the default task list.
   */
  async importIcs() {
    const txt = await window.api.importFile({ filters: [{ name: 'iCalendar', extensions: ['ics', 'ical'] }] }); if (!txt) return;
    const res = ICS.import(txt);
    const r = await modal({ title: t('importIcs'), okLabel: t('importIcs').split('(')[0].trim(), fields: [
      { key: 'cal', label: t('targetCalendar'), type: 'select', value: '__new', options: [['__new', t('newCalendarFromFile') + (res.name ? ` („${res.name}“)` : '')], ...Store.data.calendars.map(c => [c.id, c.name])] }] });
    if (!r) return;
    let calId = r.cal;
    if (calId === '__new') {
      // Pick the first colour not used by another calendar.
      const used = Store.data.calendars.map(c => c.color);
      const color = CATEGORIES.filter(c => c !== 'none').find(c => !used.includes(c)) || 'blue';
      const cal = { id: uid(), name: res.name || t('newCalendar'), color, visible: true };
      Store.data.calendars.push(cal); calId = cal.id;
    }
    res.events.forEach(e => Store.data.events.push({ id: uid(), calendarId: calId, title: e.title || t('untitled'), start: e.start, end: e.end || e.start, allDay: !!e.allDay, location: e.location || '', notes: e.notes || '', category: 'none', repeat: e.repeat || 'none', reminder: e.reminder ?? '' }));
    const listId = (Store.data.lists.find(l => l.isDefault) || Store.data.lists[0]).id;
    res.tasks.forEach(x => Store.data.tasks.push({ id: uid(), title: x.title || t('untitled'), notes: x.notes || '', due: x.due || null, done: !!x.done, listId, important: false, myDay: null, priority: 'normal', repeat: 'none', steps: [], category: 'none', created: new Date().toISOString() }));
    App.refresh(); toast(`${t('imported')}: ${res.events.length} / ${res.tasks.length}`);
  }
};
