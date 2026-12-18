/**
 * TaskSpace – calendar, modelled on Outlook and Thunderbird.
 *
 * Views: day, work week, week, month and agenda (next 30 days).
 * Several calendars are supported (Store.data.calendars: { id, name, color,
 * visible }). Each can be shown or hidden in the sidebar; events are coloured
 * by their calendar unless they have a category of their own.
 *
 * Event object:
 *   { id, calendarId, title, start, end, allDay, location, notes, category,
 *     repeat ('none'|'daily'|'weekly'|'monthly'|'yearly'),
 *     reminder (minutes before start, '' = none) }
 * Repeating events are stored once and expanded on the fly with
 * `occurrences()` (core.js). Open tasks with a due date appear as well.
 */
const CalendarView = {
  searchable: true, keepScroll: true,
  /** The date the calendar is focused on (defaults to today). */
  get date() { return App.state.calDate || (App.state.calDate = D.today()); },
  get mode() { return Store.data.settings.calView || 'week'; },
  /** Heading: month name, full date, or week range with calendar week number. */
  title() {
    const d = this.date, m = this.mode;
    if (m === 'month') return d.toLocaleDateString(D.loc(), { month: 'long', year: 'numeric' });
    if (m === 'day') return D.fmtLong(d);
    if (m === 'agenda') return t('agenda');
    const s = D.startOfWeek(d), e = D.addDays(s, m === 'workweek' ? 4 : 6);
    return `${D.fmt(s, { day: 'numeric', month: 'short' })} – ${D.fmt(e, { day: 'numeric', month: 'short', year: 'numeric' })} · KW ${D.isoWeek(s)}`.replace('KW', LANG === 'de' ? 'KW' : LANG === 'nl' ? 'Wk' : LANG === 'fr' ? 'S.' : 'Wk');
  },
  /** Sidebar: mini month and the list of calendars. */
  sub(el) {
    // Mini month calendar for quick navigation; bold days contain events.
    const d = this.date, first = new Date(d.getFullYear(), d.getMonth(), 1), start = D.startOfWeek(first);
    const box = h(`<div style="padding:8px 14px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px"><button class="btn icon">${icon('left', 14)}</button><b style="font-size:13px">${esc(d.toLocaleDateString(D.loc(), { month: 'long', year: 'numeric' }))}</b><button class="btn icon">${icon('right', 14)}</button></div><div class="mini" style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;font-size:11px;text-align:center"></div></div>`);
    const [p, n] = $$('button', box);
    p.onclick = () => { App.state.calDate = D.addMonths(d, -1); App.render(); };
    n.onclick = () => { App.state.calDate = D.addMonths(d, 1); App.render(); };
    const g = $('.mini', box);
    for (let i = 0; i < 7; i++) g.appendChild(h(`<div style="color:var(--text-muted)">${esc(D.dayName((i + (Store.data.settings.weekStart === 'sunday' ? 0 : 1)) % 7, 'narrow'))}</div>`));
    for (let i = 0; i < 42; i++) {
      const day = D.addDays(start, i);
      const has = Store.data.events.some(e => occurrences(e, day, D.addDays(day, 1)).length);
      const c = h(`<div style="padding:3px 0;border-radius:50%;cursor:pointer;${day.getMonth() !== d.getMonth() ? 'color:var(--text-muted);' : ''}${D.sameDay(day, D.today()) ? 'background:var(--brand-500);color:#fff;' : D.sameDay(day, d) ? 'background:var(--brand-200);' : ''}${has ? 'font-weight:700;' : ''}">${day.getDate()}</div>`);
      c.onclick = () => { App.state.calDate = day; App.render(); };
      g.appendChild(c);
    }
    el.appendChild(box);
    // Calendar list: click toggles visibility (like the checkboxes in
    // Outlook/Thunderbird), double-click or the pencil edits the calendar.
    el.appendChild(h(`<h4>${esc(t('calendars'))}</h4>`));
    Store.data.calendars.forEach(c => {
      const n = Store.data.events.filter(e => calOf(e).id === c.id).length;
      const a = h(`<a class="cal-item ${c.visible ? '' : 'off'}" title="${esc(t('showHide'))}">
        <span class="cal-box" style="--c:${catColor(c.color)}">${c.visible ? icon('check', 12) : ''}</span>
        <span class="cal-name">${esc(c.name)}</span>${Sync.mark(c)}<span class="count">${n || ''}</span>
        <button class="cal-edit" title="${esc(t('edit'))}">${icon('edit', 14)}</button></a>`);
      a.onclick = () => { c.visible = !c.visible; App.refresh(); };
      a.ondblclick = (e) => { e.preventDefault(); this.editCalendar(c); };
      $('.cal-edit', a).onclick = (e) => { e.stopPropagation(); this.editCalendar(c); };
      el.appendChild(a);
    });
    const add = h(`<a class="add">${icon('plus')} ${esc(t('newCalendar'))}</a>`);
    add.onclick = () => this.editCalendar(null);
    el.appendChild(add);
  },
  /**
   * Create (cal = null), rename, recolour or delete a calendar. Deleting a
   * calendar also deletes its events; the last calendar cannot be deleted.
   */
  async editCalendar(cal) {
    const used = Store.data.calendars.map(c => c.color);
    const r = await modal({ title: cal ? cal.name : t('newCalendar'), onDelete: !!cal && Store.data.calendars.length > 1, fields: [
      { key: 'name', label: t('name'), value: cal?.name || '' },
      { key: 'color', label: t('color'), type: 'select', value: cal?.color || CATEGORIES.filter(c => c !== 'none').find(c => !used.includes(c)) || 'blue',
        options: CATEGORIES.filter(c => c !== 'none').map(c => [c, catLabel(c)]) }] });
    if (!r) return;
    if (r === 'delete') {
      Store.data.events = Store.data.events.filter(e => e.calendarId !== cal.id);
      Store.data.calendars = Store.data.calendars.filter(c => c !== cal);
    } else if (cal) { cal.name = r.name.trim() || cal.name; cal.color = r.color; }
    else Store.data.calendars.push({ id: uid(), name: r.name.trim() || t('newCalendar'), color: r.color, visible: true });
    App.refresh();
  },
  /** Toolbar: new event, today, previous/next and view switcher. */
  toolbar(el) {
    el.appendChild(btn(icon('plus') + ' ' + esc(t('newEvent')), () => this.edit(null, this.date), 'primary'));
    el.appendChild(btn(icon('today') + ' ' + esc(t('today')), () => { App.state.calDate = D.today(); App.render(); }));
    const step = (dir) => () => {
      const m = this.mode, d = this.date;
      App.state.calDate = m === 'month' ? D.addMonths(d, dir) : D.addDays(d, dir * (m === 'day' ? 1 : m === 'agenda' ? 30 : 7)); App.render();
    };
    el.appendChild(btn(icon('left'), step(-1), 'icon')); el.appendChild(btn(icon('right'), step(1), 'icon'));
    const seg = h('<div class="seg"></div>');
    [['day', 'day'], ['workweek', 'workWeek'], ['week', 'week'], ['month', 'month'], ['agenda', 'agenda']].forEach(([m, k]) =>
      seg.appendChild(btn(esc(t(k)), () => { Store.data.settings.calView = m; App.refresh(); }, this.mode === m ? 'active' : '')));
    el.appendChild(seg);
  },
  /** All event occurrences in [from, to) of the visible calendars, filtered by
   *  the search text and sorted by start. */
  eventsIn(from, to) {
    const q = App.state.query;
    const visible = new Set(Store.data.calendars.filter(c => c.visible).map(c => c.id));
    return Store.data.events.filter(e => visible.has(calOf(e).id) && (!q || (e.title + ' ' + (e.location || '') + ' ' + (e.notes || '')).toLowerCase().includes(q)))
      .flatMap(e => occurrences(e, from, to)).sort((a, b) => a.start - b.start);
  },
  /** Open tasks due on the given day. */
  tasksOn(day) { const s = D.ymd(day); return Store.data.tasks.filter(x => x.due === s && !x.done); },
  render(view) {
    if (this.mode === 'month') this.renderMonth(view);
    else if (this.mode === 'agenda') this.renderAgenda(view);
    else this.renderWeek(view, this.mode === 'day' ? 1 : this.mode === 'workweek' ? 5 : 7);
  },
  /** Compact event label used in month view and the all-day row. */
  chip(o) {
    const c = h(`<div class="chip" style="border-left-color:${evColor(o.ev)}" title="${esc(calOf(o.ev).name)}">${o.ev.allDay ? '' : esc(D.fmtTime(o.start)) + ' '}${esc(o.ev.title)}</div>`);
    c.onclick = (e) => { e.stopPropagation(); this.edit(o.ev); };
    return c;
  },
  /** Month view: always 6 weeks (42 cells) so the grid height never jumps. */
  renderMonth(view) {
    const d = this.date, first = new Date(d.getFullYear(), d.getMonth(), 1), start = D.startOfWeek(first);
    const wrap = h('<div class="cal"></div>');
    const head = h('<div class="month-head"></div>');
    for (let i = 0; i < 7; i++) head.appendChild(h(`<div>${esc(D.dayName((i + (Store.data.settings.weekStart === 'sunday' ? 0 : 1)) % 7, 'long'))}</div>`));
    wrap.appendChild(head);
    const grid = h('<div class="month-grid"></div>');
    const evs = this.eventsIn(start, D.addDays(start, 42));
    for (let i = 0; i < 42; i++) {
      const day = D.addDays(start, i), next = D.addDays(day, 1);
      const cell = h(`<div class="mcell ${day.getMonth() !== d.getMonth() ? 'other' : ''} ${D.sameDay(day, D.today()) ? 'today' : ''}"><span class="dn">${day.getDate()}</span></div>`);
      const list = evs.filter(o => o.start < next && (o.end > day || D.sameDay(o.start, day)));
      list.slice(0, 4).forEach(o => cell.appendChild(this.chip(o)));
      if (list.length > 4) cell.appendChild(h(`<div class="more">+${list.length - 4}</div>`));
      this.tasksOn(day).slice(0, 2).forEach(x => { const c = h(`<div class="chip task-chip">${icon('task', 11)} ${esc(x.title)}</div>`); c.onclick = (e) => { e.stopPropagation(); App.state.view = 'tasks'; App.state.taskFilter = 'planned'; App.state.selTask = x.id; TasksView.details(x); App.render(); }; cell.appendChild(c); });
      cell.ondblclick = () => this.edit(null, day);
      cell.onclick = () => { App.state.calDate = day; };
      cell.ondragover = (e) => e.preventDefault();
      cell.ondrop = (e) => this.dropMove(e, day, null);
      $$('.chip', cell).forEach((c, idx) => { if (list[idx]) { c.draggable = true; c.ondragstart = (e) => e.dataTransfer.setData('text/ev', list[idx].ev.id); } });
      grid.appendChild(cell);
    }
    wrap.appendChild(grid); view.appendChild(wrap);
  },
  /** Drag & drop: moves an event to another day (and, in week view, another time),
   *  keeping its duration. `minutes` = null keeps the original time of day. */
  dropMove(e, day, minutes) {
    const id = e.dataTransfer.getData('text/ev'); const ev = Store.data.events.find(x => x.id === id); if (!ev) return;
    // Events of subscribed (read-only) calendars cannot be moved.
    if (calOf(ev).remote?.readOnly) return toast(t('readOnly'));
    const s = D.parse(ev.start), en = D.parse(ev.end) || s, len = en - s;
    const ns = new Date(day); if (minutes === null) ns.setHours(s.getHours(), s.getMinutes()); else ns.setMinutes(minutes);
    ev.start = ev.allDay ? D.ymd(ns) : D.ymdhm(ns);
    const ne = new Date(ns.getTime() + len); ev.end = ev.allDay ? D.ymd(ne) : D.ymdhm(ne);
    App.refresh();
  },
  /** Day / work week / week view with n day columns, 30-minute slots of 24 px each. */
  renderWeek(view, n) {
    const start = n === 1 ? new Date(this.date) : D.startOfWeek(this.date);
    const days = [...Array(n)].map((_, i) => D.addDays(start, i));
    const st = Store.data.settings, H = 48, cols = `56px repeat(${n}, 1fr)`;
    const wrap = h('<div class="week"></div>');
    const head = h(`<div class="week-head" style="grid-template-columns:${cols}"><div></div></div>`);
    days.forEach(d => head.appendChild(h(`<div class="wh ${D.sameDay(d, D.today()) ? 'today' : ''}">${esc(D.dayName(d.getDay()))}<b>${d.getDate()}</b></div>`)));
    head.appendChild(h(`<div style="font-size:10px;color:var(--text-muted);padding:4px">${esc(t('allDay'))}</div>`));
    const evs = this.eventsIn(start, D.addDays(start, n));
    days.forEach(d => {
      const ad = h('<div class="allday"></div>'), nx = D.addDays(d, 1);
      evs.filter(o => o.ev.allDay && o.start < nx && (o.end >= d)).forEach(o => ad.appendChild(this.chip(o)));
      this.tasksOn(d).forEach(x => ad.appendChild(h(`<div class="chip task-chip">${icon('task', 11)} ${esc(x.title)}</div>`)));
      ad.ondblclick = () => this.edit(null, d, true);
      head.appendChild(ad);
    });
    wrap.appendChild(head);
    const body = h(`<div class="week-body" style="grid-template-columns:${cols}"></div>`);
    const hours = h('<div class="hours"></div>');
    for (let i = 0; i < 24; i++) hours.appendChild(h(`<div class="hour-label">${i ? pad(i) + ':00' : ''}</div>`));
    body.appendChild(hours);
    days.forEach(d => {
      const col = h(`<div class="daycol ${D.sameDay(d, D.today()) ? 'today' : ''}"></div>`);
      for (let i = 0; i < 48; i++) {
        const off = i < st.workStart * 2 || i >= st.workEnd * 2 || D.isWeekend(d);
        const s = h(`<div class="slot ${off ? 'off' : ''}"></div>`);
        s.ondblclick = () => { const x = new Date(d); x.setHours(0, i * 30); this.edit(null, x); };
        s.ondragover = (e) => e.preventDefault();
        s.ondrop = (e) => this.dropMove(e, d, i * 30);
        col.appendChild(s);
      }
      // Lay out overlapping events side by side: each event goes into the
      // first "lane" whose previous event has already ended; the column is
      // then divided evenly between the lanes.
      const nx = D.addDays(d, 1);
      const list = evs.filter(o => !o.ev.allDay && o.start < nx && o.end > d);
      const lanes = [];
      list.forEach(o => { let li = lanes.findIndex(end => end <= o.start); if (li < 0) { li = lanes.length; lanes.push(0); } lanes[li] = o.end; o.lane = li; });
      list.forEach(o => {
        const s = Math.max(0, (o.start - d) / 60000), e = Math.min(1440, (o.end - d) / 60000);
        const w = 100 / lanes.length;
        const el = h(`<div class="ev" style="top:${s / 30 * 24}px;height:${Math.max(20, (e - s) / 30 * 24 - 2)}px;left:calc(${o.lane * w}% + 2px);width:calc(${w}% - 4px);border-left-color:${evColor(o.ev)}" draggable="true"><b>${esc(o.ev.title)}</b><small>${esc(D.fmtTime(o.start))}–${esc(D.fmtTime(o.end))}${o.ev.location ? ' · ' + esc(o.ev.location) : ''}</small></div>`);
        el.onclick = () => this.edit(o.ev);
        el.ondragstart = (ev) => ev.dataTransfer.setData('text/ev', o.ev.id);
        col.appendChild(el);
      });
      if (D.sameDay(d, new Date())) { const now = new Date(); col.appendChild(h(`<div class="now-line" style="top:${(now.getHours() * 60 + now.getMinutes()) / 30 * 24}px"></div>`)); }
      body.appendChild(col);
    });
    wrap.appendChild(body); view.appendChild(wrap);
    if (!this._scrolled) { this._scrolled = true; setTimeout(() => { view.scrollTop = st.workStart * H - 10; }, 0); }
  },
  /** Agenda: events and due tasks of the next 30 days, grouped by day. */
  renderAgenda(view) {
    const wrap = h('<div class="agenda"></div>');
    const from = new Date(this.date), to = D.addDays(from, 30);
    const evs = this.eventsIn(from, to);
    let last = null;
    for (let i = 0; i < 30; i++) {
      const day = D.addDays(from, i), nx = D.addDays(day, 1);
      const list = evs.filter(o => o.start < nx && o.start >= day), tasks = this.tasksOn(day);
      if (!list.length && !tasks.length) continue;
      wrap.appendChild(h(`<h3>${esc(D.fmtLong(day))}</h3>`)); last = day;
      list.forEach(o => { const it = h(`<div class="item"><span class="swatch" style="background:${evColor(o.ev)};margin-top:5px"></span><div class="time">${o.ev.allDay ? esc(t('allDay')) : esc(D.fmtTime(o.start) + ' – ' + D.fmtTime(o.end))}</div><div><b>${esc(o.ev.title)}</b>${o.ev.location ? '<br><small>' + esc(o.ev.location) + '</small>' : ''}</div></div>`); it.onclick = () => this.edit(o.ev); wrap.appendChild(it); });
      tasks.forEach(x => wrap.appendChild(h(`<div class="item"><span>${icon('task', 14)}</span><div class="time">${esc(t('due'))}</div><div>${esc(x.title)}</div></div>`)));
    }
    if (!last) wrap.appendChild(h(`<div class="empty">${esc(t('noItems'))}</div>`));
    view.appendChild(wrap);
  },
  /** Opens the event dialog. Without `ev` a new event is created on `day`
   *  (next full hour, at the earliest the start of working hours). */
  async edit(ev, day, allDay = false) {
    const isNew = !ev;
    if (isNew) {
      const s = new Date(day || D.today()); if (s.getHours() === 0 && s.getMinutes() === 0 && !allDay) s.setHours(Math.max(new Date().getHours() + 1, Store.data.settings.workStart) % 24, 0);
      // New events go into the default calendar, or the first visible one.
      const cals = Store.data.calendars;
      const writable = cals.filter(c => !c.remote?.readOnly);
      const calId = (writable.find(c => c.isDefault && c.visible) || writable.find(c => c.visible) || writable[0] || cals[0]).id;
      ev = { id: uid(), calendarId: calId, title: '', start: D.ymdhm(s), end: D.ymdhm(new Date(s.getTime() + 3600000)), allDay, location: '', notes: '', category: 'none', repeat: 'none', reminder: 15 };
    }
    const sd = D.parse(ev.start), ed = D.parse(ev.end) || sd;
    const r = await modal({ title: isNew ? t('newEvent') : t('event'), onDelete: !isNew, fields: [
      { key: 'title', label: t('title'), value: ev.title },
      // Read-only calendars (subscriptions) are only offered for their own events.
      { key: 'calendarId', label: t('calendar'), type: 'select', value: calOf(ev).id, options: Store.data.calendars.filter(c => !c.remote?.readOnly || c.id === calOf(ev).id).map(c => [c.id, c.name]) },
      { key: 'location', label: t('location'), value: ev.location },
      { key: 'sd', label: t('start'), type: 'date', value: D.ymd(sd), row: true }, { key: 'st', label: '', type: 'time', value: `${pad(sd.getHours())}:${pad(sd.getMinutes())}`, row: true },
      { key: 'ed', label: t('end'), type: 'date', value: D.ymd(ed), row: true }, { key: 'et', label: '', type: 'time', value: `${pad(ed.getHours())}:${pad(ed.getMinutes())}`, row: true },
      { key: 'allDay', label: t('allDay'), type: 'checkbox', value: ev.allDay },
      { key: 'repeat', label: t('repeat'), type: 'select', value: ev.repeat || 'none', options: ['none', 'daily', 'weekly', 'monthly', 'yearly'].map(x => [x, t(x)]), row: true },
      { key: 'reminder', label: t('reminder') + ' (' + t('minutesBefore') + ')', type: 'select', value: ev.reminder ?? '', options: [['', t('none')], ...[0, 5, 10, 15, 30, 60, 120, 1440].map(m => [m, String(m)])], row: true },
      { key: 'category', label: t('category'), type: 'select', value: ev.category || 'none', options: CATEGORIES.map(c => [c, catLabel(c)]) },
      { key: 'notes', label: t('notes'), type: 'textarea', value: ev.notes }] });
    if (!r) return;
    // Events in read-only calendars can be viewed but not changed.
    if (!isNew && calOf(ev).remote?.readOnly) return toast(t('readOnly'));
    if (r === 'delete') { Store.data.events = Store.data.events.filter(x => x.id !== ev.id); return App.refresh(); }
    Object.assign(ev, { calendarId: r.calendarId, title: r.title.trim() || t('untitled'), location: r.location, notes: r.notes, allDay: r.allDay, category: r.category, repeat: r.repeat, reminder: r.reminder === '' ? '' : +r.reminder });
    ev.start = r.allDay ? r.sd : `${r.sd}T${r.st || '00:00'}`;
    ev.end = r.allDay ? (r.ed || r.sd) : `${r.ed || r.sd}T${r.et || '00:00'}`;
    if (D.parse(ev.end) < D.parse(ev.start)) ev.end = r.allDay ? ev.start : D.ymdhm(new Date(D.parse(ev.start).getTime() + 3600000));
    if (isNew) Store.data.events.push(ev);
    App.refresh();
  }
};
