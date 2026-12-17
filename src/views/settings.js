/**
 * TaskSpace – settings: language, theme, first day of week, working hours,
 * JSON backup / restore, iCalendar import / export, and an "about" section
 * that shows the colour palette derived from the logo.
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
    g.appendChild(sel(t('language'), LANG, Object.keys(I18N).map(k => [k, I18N[k]._name]), v => { st.lang = LANG = v; App.refresh(); }));
    g.appendChild(sel(t('theme'), st.theme, [['light', t('light')], ['dark', t('dark')], ['system', t('system')]], v => { st.theme = v; App.applyTheme(); App.refresh(); }));
    g.appendChild(sel(t('weekStart'), st.weekStart, [['monday', t('monday')], ['sunday', t('sunday')]], v => { st.weekStart = v; App.refresh(); }));
    const hrs = [...Array(24)].map((_, i) => [i, pad(i) + ':00']);
    const row = h('<div class="row"></div>');
    row.appendChild(sel(t('workHours') + ' – ' + t('start'), st.workStart, hrs, v => { st.workStart = +v; App.refresh(); }));
    row.appendChild(sel(t('workHours') + ' – ' + t('end'), st.workEnd, hrs, v => { st.workEnd = +v; App.refresh(); }));
    g.appendChild(row);

    const d = sec(t('data'));
    const stamp = D.ymd(new Date());
// Full backup of all data as JSON.
    d.appendChild(btn('⬇ ' + esc(t('exportData')), async () => { if (await window.api.exportFile({ name: `taskspace-${stamp}.json`, content: JSON.stringify(Store.data, null, 2), filters: [{ name: 'JSON', extensions: ['json'] }] })) toast(t('exported')); }));
// Restore replaces all current data after a basic format check and confirmation.
    d.appendChild(btn('⬆ ' + esc(t('importData')), async () => {
      const txt = await window.api.importFile({ filters: [{ name: 'JSON', extensions: ['json'] }] }); if (!txt) return;
      try { const obj = JSON.parse(txt); if (!obj.tasks || !obj.events) throw new Error('format'); if (!confirm(t('importData') + '?')) return; Store.data = Object.assign(Store.defaults(), obj); App.refresh(); toast(t('imported')); } catch (e) { alert(e.message); }
    }));
    d.appendChild(h('<br>'));
    d.appendChild(btn('📅 ' + esc(t('exportIcs')), async () => { if (await window.api.exportFile({ name: `taskspace-${stamp}.ics`, content: ICS.export(Store.data), filters: [{ name: 'iCalendar', extensions: ['ics'] }] })) toast(t('exported')); }));
// iCalendar import adds events and tasks (tasks go into the first list).
    d.appendChild(btn('📅 ' + esc(t('importIcs')), async () => {
      const txt = await window.api.importFile({ filters: [{ name: 'iCalendar', extensions: ['ics', 'ical'] }] }); if (!txt) return;
      const r = ICS.import(txt);
      r.events.forEach(e => Store.data.events.push({ id: uid(), title: e.title || t('untitled'), start: e.start, end: e.end || e.start, allDay: !!e.allDay, location: e.location || '', notes: e.notes || '', category: 'none', repeat: e.repeat || 'none', reminder: e.reminder ?? '' }));
      const listId = Store.data.lists[0].id;
      r.tasks.forEach(x => Store.data.tasks.push({ id: uid(), title: x.title || t('untitled'), notes: x.notes || '', due: x.due || null, done: !!x.done, listId, important: false, myDay: null, priority: 'normal', repeat: 'none', steps: [], category: 'none', created: new Date().toISOString() }));
      App.refresh(); toast(`${t('imported')}: ${r.events.length} / ${r.tasks.length}`);
    }));

    const a = sec(t('about'));
    a.appendChild(h(`<div style="display:flex;gap:16px;align-items:center"><img src="../assets/icon.svg" width="64" height="64"><div><b style="font-size:18px">TaskSpace 1.0</b><br>${esc(t('aboutText'))}</div></div>`));
    const pal = h('<div class="palette" style="margin-top:14px"></div>');
    ['50', '100', '200', '300', '400', '500', '600', '700', '800'].forEach(k => {
      const c = getComputedStyle(document.documentElement).getPropertyValue('--brand-' + k).trim();
      pal.appendChild(h(`<div style="background:${c};color:${+k >= 500 ? '#fff' : '#7A3000'}">${c}</div>`));
    });
    a.appendChild(pal);
    view.appendChild(w);
  }
};
