/**
 * TaskSpace – shared core used by all views:
 *  - DOM and formatting helpers,
 *  - date utilities (`D`),
 *  - the data store (`Store`),
 *  - modal dialogs and toasts,
 *  - recurrence calculation for repeating events and tasks,
 *  - iCalendar (.ics) import / export,
 *  - reminder notifications.
 *
 * Dates are stored as local-time strings: "YYYY-MM-DD" for dates and
 * "YYYY-MM-DDTHH:MM" for date-times. This keeps the JSON file readable and
 * avoids time-zone shifts that ISO strings with "Z" would introduce.
 */
/** Shorthand for querySelector / querySelectorAll (the latter as an array). */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
/** Short unique id: timestamp + random part, both base-36. */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
/** Escapes text for safe insertion into HTML (prevents markup injection). */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');

/* ---------- Date utilities ---------- */
const D = {
  /** Date → "YYYY-MM-DD" (local time). */
  ymd: (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  /** Date → "YYYY-MM-DDTHH:MM" (local time). */
  ymdhm: (d) => `${D.ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
  /** Parses both stored formats back into a local Date (null for empty values). */
  parse: (s) => { if (!s) return null; const [a, b] = s.split('T'); const [y, m, d] = a.split('-').map(Number); const [h, mi] = (b || '00:00').split(':').map(Number); return new Date(y, m - 1, d, h || 0, mi || 0); },
  today: () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; },
  addDays: (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; },
  addMonths: (d, n) => { const x = new Date(d); x.setDate(1); x.setMonth(x.getMonth() + n); return x; },
  sameDay: (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(),
  /** Start of the week containing d, honouring the "first day of week" setting. */
  startOfWeek: (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); const ws = Store.data.settings.weekStart === 'sunday' ? 0 : 1; const diff = (x.getDay() - ws + 7) % 7; return D.addDays(x, -diff); },
  /** Whole calendar days from a to b (rounded, so daylight-saving changes do not matter). */
  diffDays: (a, b) => Math.round((D.parse(D.ymd(b)) - D.parse(D.ymd(a))) / 86400000),
  loc: () => LOCALES[LANG],
  fmt: (d, o) => d ? d.toLocaleDateString(D.loc(), o || { weekday: 'short', day: 'numeric', month: 'short' }) : '',
  fmtLong: (d) => d.toLocaleDateString(D.loc(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  fmtTime: (d) => d.toLocaleTimeString(D.loc(), { hour: '2-digit', minute: '2-digit' }),
  /** Localised weekday name; i = 0 (Sunday) … 6 (Saturday). */
  dayName: (i, style = 'short') => new Date(2024, 0, 7 + i).toLocaleDateString(D.loc(), { weekday: style }), // 2024-01-07 was a Sunday
  isWeekend: (d) => d.getDay() === 0 || d.getDay() === 6,
  /** ISO-8601 week number (weeks start on Monday, week 1 contains 4 January). */
  isoWeek: (d) => { const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = x.getUTCDay() || 7; x.setUTCDate(x.getUTCDate() + 4 - n); const y = new Date(Date.UTC(x.getUTCFullYear(), 0, 1)); return Math.ceil(((x - y) / 86400000 + 1) / 7); }
};

/** Colour categories shared by events, tasks, lists and planner labels. */
const CATEGORIES = ['none', 'orange', 'blue', 'green', 'red', 'purple', 'yellow'];
const catColor = (c) => !c || c === 'none' ? 'var(--brand-500)' : `var(--cat-${c})`;
const catLabel = (c) => t('cat' + c[0].toUpperCase() + c.slice(1));

/** The calendar an event belongs to (falls back to the first calendar). */
const calOf = (ev) => Store.data.calendars.find(c => c.id === ev.calendarId) || Store.data.calendars[0];
/**
 * Display colour of an event: its own category colour if one is set,
 * otherwise the colour of its calendar – as in Outlook and Thunderbird,
 * where events are coloured by calendar unless categorised.
 */
const evColor = (ev) => ev.category && ev.category !== 'none' ? catColor(ev.category) : catColor(calOf(ev)?.color);

/* ---------- Data store ---------- */
const Store = {
  data: null,
  _timer: null,
  /** Initial data for a first start: one task list, one calendar and one plan with three buckets.
   *  Names set to null are filled with localised defaults at start-up (see app.js). */
  defaults() {
    const listId = uid(), planId = uid(), calId = uid();
    const b1 = uid(), b2 = uid(), b3 = uid();
    return {
      // Data format version; see migrate().
      version: 2,
      settings: { lang: null, theme: 'light', weekStart: 'monday', workStart: 8, workEnd: 17, calView: 'week', showCompleted: false, ganttZoom: 24 },
      lists: [{ id: listId, name: null, color: 'orange', isDefault: true }],
      tasks: [],
      // Several calendars (e.g. private, work, holidays), each with its own
      // colour and visibility; every event references one via calendarId.
      calendars: [{ id: calId, name: null, color: 'orange', visible: true, isDefault: true }],
      events: [],
      plans: [{ id: planId, name: 'TaskSpace', buckets: [{ id: b1, name: null }, { id: b2, name: 'Backlog' }, { id: b3, name: 'Review' }] }],
      cards: [],
      projects: []
    };
  },
  /** Loads the data via the main process; falls back to localStorage when the
   *  UI runs in a plain browser (useful for development and UI tests). */
  async load() {
    let d = null;
    try { d = await window.api.load(); } catch { d = JSON.parse(localStorage.getItem('taskspace') || 'null'); }
    this.data = Object.assign(this.defaults(), d || {});
    // Merge with defaults so settings added in newer versions always exist.
    this.data.settings = Object.assign(this.defaults().settings, this.data.settings || {});
    this.migrate();
  },
  /**
   * Upgrades data saved by older versions. Version 1 (TaskSpace 1.0.0/1.0.1)
   * had a single calendar: if no calendars exist yet a default calendar is
   * created, and events without a valid calendarId are assigned to it.
   */
  migrate() {
    const d = this.data;
    if (!Array.isArray(d.calendars) || !d.calendars.length) d.calendars = [{ id: uid(), name: null, color: 'orange', visible: true, isDefault: true }];
    const ids = new Set(d.calendars.map(c => c.id));
    d.events.forEach(e => { if (!ids.has(e.calendarId)) e.calendarId = d.calendars[0].id; });
    d.version = 2;
  },
  /** Saves debounced (250 ms): many quick edits result in a single disk write. */
  save() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      if (window.api) window.api.save(this.data); else localStorage.setItem('taskspace', JSON.stringify(this.data));
      // Push changes in synchronised calendars / lists to their providers.
      if (typeof Sync !== 'undefined') Sync.schedule();
    }, 250);
  }
};

/* ---------- UI helpers ---------- */
/** Shows a short, self-hiding status message at the bottom of the window. */
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 2200); }

/** Creates a DOM element from an HTML string (first element only). */
function h(html) { const tpl = document.createElement('template'); tpl.innerHTML = html.trim(); return tpl.content.firstElementChild; }

/** Creates a button; `label` may contain HTML, so escape user text before passing it. */
function btn(label, onClick, cls = '') { const b = document.createElement('button'); b.className = 'btn ' + cls; b.innerHTML = label; b.onclick = onClick; return b; }

/**
 * Generic modal dialog built from a field description.
 *
 * @param {object}   o
 * @param {string}   o.title     dialog heading
 * @param {object[]} o.fields    [{ key, label, type, options, value, row }]
 *                               type: text (default), date, time, number,
 *                               select (options = [[value, label], …]),
 *                               textarea or checkbox; consecutive fields with
 *                               `row: true` are laid out side by side.
 * @param {Element}  [o.body]    extra custom content below the fields
 * @param {boolean}  [o.onDelete] show a "Delete" button
 * @param {string}   [o.okLabel] label of the confirm button
 * @returns {Promise<object|null|'delete'>} the entered values keyed by
 *          field key, null when cancelled, or 'delete'.
 */
function modal({ title, fields = [], body = null, onDelete = false, okLabel }) {
  return new Promise(resolve => {
    const root = $('#modal-root');
    const bg = h(`<div class="modal-bg"><div class="modal"><div class="mh">${esc(title)}</div><div class="mb"></div><div class="mf"></div></div></div>`);
    const mb = $('.mb', bg), mf = $('.mf', bg);
    const inputs = {};
    let rowEl = null;
    fields.forEach(f => {
      const lab = h(`<label class="field">${esc(f.label)}</label>`);
      let inp;
      if (f.type === 'select') { inp = document.createElement('select'); f.options.forEach(([v, l]) => { const o = document.createElement('option'); o.value = v; o.textContent = l; inp.appendChild(o); }); inp.value = f.value ?? ''; }
      else if (f.type === 'textarea') { inp = document.createElement('textarea'); inp.value = f.value ?? ''; }
      else if (f.type === 'checkbox') { inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = !!f.value; lab.innerHTML = ''; lab.style.display = 'flex'; lab.style.gap = '8px'; lab.style.alignItems = 'center'; lab.append(inp, document.createTextNode(f.label)); }
      else { inp = document.createElement('input'); inp.type = f.type || 'text'; inp.value = f.value ?? ''; if (f.min !== undefined) inp.min = f.min; if (f.max !== undefined) inp.max = f.max; }
      if (f.type !== 'checkbox') lab.appendChild(inp);
      inputs[f.key] = inp;
      if (f.row) { if (!rowEl) { rowEl = h('<div class="row"></div>'); mb.appendChild(rowEl); } rowEl.appendChild(lab); }
      else { rowEl = null; mb.appendChild(lab); }
    });
    if (body) mb.appendChild(body);
    const close = (v) => { bg.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
    const collect = () => { const o = {}; for (const k in inputs) o[k] = inputs[k].type === 'checkbox' ? inputs[k].checked : inputs[k].value; return o; };
    if (onDelete) mf.appendChild(btn(t('delete'), () => { if (confirm(t('confirmDelete'))) close('delete'); }, 'danger'));
    mf.appendChild(h('<span class="spacer"></span>'));
    mf.appendChild(btn(t('cancel'), () => close(null)));
    mf.appendChild(btn(okLabel || t('save'), () => close(collect()), 'primary'));
    const onKey = (e) => { if (e.key === 'Escape') close(null); if (e.key === 'Enter' && e.target.tagName === 'INPUT') close(collect()); };
    document.addEventListener('keydown', onKey);
    bg.addEventListener('mousedown', e => { if (e.target === bg) close(null); });
    root.appendChild(bg);
    const first = mb.querySelector('input,textarea,select'); if (first) setTimeout(() => first.focus(), 30);
  });
}
/** Small dialog asking for a single name; resolves to the trimmed text or null. */
async function prompt2(title, value = '') { const r = await modal({ title, fields: [{ key: 'v', label: t('name'), value }] }); return r ? r.v.trim() : null; }

/* ---------- Recurrence ---------- */
/** Returns the next date of a repeating item (keeps the input's date/date-time format). */
function nextRepeat(dateStr, rep) {
  const d = D.parse(dateStr) || D.today();
  if (rep === 'daily') d.setDate(d.getDate() + 1);
  else if (rep === 'weekly') d.setDate(d.getDate() + 7);
  else if (rep === 'monthly') d.setMonth(d.getMonth() + 1);
  else if (rep === 'yearly') d.setFullYear(d.getFullYear() + 1);
  return dateStr && dateStr.includes('T') ? D.ymdhm(d) : D.ymd(d);
}
/**
 * Expands an event into all its occurrences that overlap [from, to).
 * Non-repeating events yield at most one occurrence. A guard limits the loop
 * so that a corrupt event can never freeze the user interface.
 * @returns {{ev: object, start: Date, end: Date}[]}
 */
function occurrences(ev, from, to) {
  const out = [];
  let s = D.parse(ev.start), e = D.parse(ev.end) || s;
  const len = e - s;
  let guard = 0;
  while (s < to && guard++ < 2000) {
    const ee = new Date(s.getTime() + len);
    if (ee >= from || D.sameDay(s, from)) out.push({ ev, start: new Date(s), end: ee });
    if (!ev.repeat || ev.repeat === 'none') break;
    s = D.parse(nextRepeat(D.ymdhm(s), ev.repeat));
    if (ev.repeatUntil && s > D.addDays(D.parse(ev.repeatUntil), 1)) break;
  }
  return out;
}

/* ---------- iCalendar ---------- */
/**
 * Minimal iCalendar (RFC 5545) support, enough to exchange appointments and
 * tasks with Outlook, Thunderbird and other calendar apps:
 * VEVENT (summary, start/end, all-day, location, description, simple
 * RRULE frequencies, display alarm) and VTODO (summary, due, status,
 * priority, description).
 */
const ICS = {
  /** Formats a stored date as an iCalendar property value (DATE or floating DATE-TIME). */
  dt: (s, allDay) => { const d = D.parse(s); return allDay ? `;VALUE=DATE:${D.ymd(d).replace(/-/g, '')}` : `:${D.ymd(d).replace(/-/g, '')}T${pad(d.getHours())}${pad(d.getMinutes())}00`; },
  /** Escapes text values as required by RFC 5545 (backslash, newline, comma, semicolon). */
  escT: (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'),
  /** Current time in UTC as required for DTSTAMP. */
  stamp: () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''),
  /**
   * Folds lines longer than 75 octets as RFC 5545 requires (continuation
   * lines start with a space). Strict servers such as iCloud reject
   * unfolded long lines.
   */
  fold(line) {
    const bytes = new TextEncoder().encode(line);
    if (bytes.length <= 75) return line;
    const out = []; let cur = '', len = 0;
    for (const ch of line) {
      const n = new TextEncoder().encode(ch).length;
      if (len + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; len = 0; }
      cur += ch; len += n;
    }
    out.push(cur);
    return out.join('\r\n ');
  },
  /** VEVENT lines for one event. `uid` defaults to the event's own id. */
  eventLines(e, uid) {
    const rr = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' };
    const L = ['BEGIN:VEVENT', `UID:${uid || e.remote?.uid || e.id + '@taskspace'}`, `DTSTAMP:${ICS.stamp()}`, `SUMMARY:${ICS.escT(e.title)}`, `DTSTART${ICS.dt(e.start, e.allDay)}`];
    // iCalendar all-day events use an exclusive end date, so add one day.
    L.push(`DTEND${ICS.dt(e.allDay ? D.ymd(D.addDays(D.parse(e.end || e.start), 1)) : e.end, e.allDay)}`);
    if (e.location) L.push(`LOCATION:${ICS.escT(e.location)}`);
    if (e.notes) L.push(`DESCRIPTION:${ICS.escT(e.notes)}`);
    if (rr[e.repeat]) L.push(`RRULE:FREQ=${rr[e.repeat]}`);
    if (e.reminder !== '' && e.reminder != null) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${ICS.escT(e.title)}`, `TRIGGER:-PT${+e.reminder}M`, 'END:VALARM');
    L.push('END:VEVENT');
    return L;
  },
  /** VTODO lines for one task. */
  todoLines(x, uid) {
    const L = ['BEGIN:VTODO', `UID:${uid || x.remote?.uid || x.id + '@taskspace'}`, `DTSTAMP:${ICS.stamp()}`, `SUMMARY:${ICS.escT(x.title)}`];
    if (x.due) L.push(`DUE;VALUE=DATE:${x.due.replace(/-/g, '')}`);
    if (x.notes) L.push(`DESCRIPTION:${ICS.escT(x.notes)}`);
    L.push(`STATUS:${x.done ? 'COMPLETED' : 'NEEDS-ACTION'}`, `PRIORITY:${{ urgent: 1, high: 3, normal: 5, low: 9 }[x.priority || 'normal']}`);
    if (x.done) L.push(`COMPLETED:${ICS.stamp()}`, 'PERCENT-COMPLETE:100');
    L.push('END:VTODO');
    return L;
  },
  /** Wraps component lines into a complete, folded VCALENDAR document. */
  wrap(lines, name) {
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TaskSpace//TaskSpace//EN', ...(name ? [`X-WR-CALNAME:${ICS.escT(name)}`] : []), ...lines, 'END:VCALENDAR'];
    return L.map(ICS.fold).join('\r\n') + '\r\n';
  },
  /**
   * Serialises events and tasks into an .ics document (CRLF line endings).
   * With `calendarId` only that calendar's events are exported (and no
   * tasks), and the calendar name is written as X-WR-CALNAME, which
   * Outlook, Thunderbird and others use as the name of the imported calendar.
   */
  export(data, calendarId = null) {
    const cal = calendarId && data.calendars.find(c => c.id === calendarId);
    const lines = [
      ...data.events.filter(e => !cal || e.calendarId === cal.id).flatMap(e => ICS.eventLines(e)),
      ...(cal ? [] : data.tasks).flatMap(x => ICS.todoLines(x))
    ];
    return ICS.wrap(lines, cal ? cal.name : '');
  },
  /** Parses DATE or DATE-TIME values; UTC times (suffix Z) are converted to local time. */
  parseDate(v) {
    const m = v.match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/); if (!m) return null;
    if (!m[4]) return { s: `${m[1]}-${m[2]}-${m[3]}`, allDay: true };
    let d = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
    if (/Z$/.test(v)) d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]));
    return { s: D.ymdhm(d), allDay: false };
  },
  /** Parses an .ics document into { name, events, tasks } in TaskSpace's format
   *  (`name` = the calendar's X-WR-CALNAME, if present).
   *  Folded lines (continuation lines starting with a space/tab) are unfolded first. */
  import(text) {
    const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
    const unesc = (s) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
    const res = { name: '', events: [], tasks: [] }; let cur = null, type = null, inAlarm = false;
    for (const line of lines) {
      if (line === 'BEGIN:VEVENT' || line === 'BEGIN:VTODO') { cur = {}; type = line.slice(6); continue; }
      if (line === 'BEGIN:VALARM') { inAlarm = true; continue; }
      if (line === 'END:VALARM') { inAlarm = false; continue; }
      if (line === 'END:VEVENT' || line === 'END:VTODO') { (type === 'VEVENT' ? res.events : res.tasks).push(cur); cur = null; continue; }
      if (!cur) { if (line.startsWith('X-WR-CALNAME:')) res.name = unesc(line.slice(13)); continue; }
      const i = line.indexOf(':'); if (i < 0) continue;
      const key = line.slice(0, i).split(';')[0].toUpperCase(), val = line.slice(i + 1);
      // Inside VALARM only the trigger matters: "-PT15M" → reminder 15 minutes before.
      if (inAlarm) { if (key === 'TRIGGER') { const m = val.match(/-P(?:T)?(?:(\d+)H)?(?:(\d+)M)?/); if (m) cur.reminder = (+(m[1] || 0)) * 60 + (+(m[2] || 0)); } continue; }
      if (key === 'UID') cur.uid = val;
      else if (key === 'SUMMARY') cur.title = unesc(val);
      else if (key === 'DESCRIPTION') cur.notes = unesc(val);
      else if (key === 'LOCATION') cur.location = unesc(val);
      else if (key === 'DTSTART') { const p = ICS.parseDate(val); if (p) { cur.start = p.s; cur.allDay = p.allDay; } }
      else if (key === 'DTEND') { const p = ICS.parseDate(val); if (p) cur.end = p.allDay ? D.ymd(D.addDays(D.parse(p.s), -1)) : p.s; }
      else if (key === 'DUE') { const p = ICS.parseDate(val); if (p) cur.due = p.s.slice(0, 10); }
      else if (key === 'STATUS') cur.done = val === 'COMPLETED';
      else if (key === 'PRIORITY') { const n = +val; cur.priority = !n ? 'normal' : n <= 2 ? 'urgent' : n <= 4 ? 'high' : n <= 6 ? 'normal' : 'low'; }
      else if (key === 'RRULE') { const m = val.match(/FREQ=(\w+)/); if (m) cur.repeat = m[1].toLowerCase(); }
    }
    return res;
  }
};

/* ---------- Reminders ----------
 * Checked every 30 seconds while the app is running. A reminder fires once
 * (tracked in `fired`) and only within 5 minutes after its due time, so
 * reminders missed while the app was closed do not all pop up at start-up.
 */
const Reminders = {
  fired: new Set(),
  check() {
    const now = new Date(), soon = new Date(now.getTime() + 24 * 3600000);
    Store.data.events.forEach(ev => {
      if (!ev.reminder && ev.reminder !== 0 || ev.reminder === '') return;
      occurrences(ev, D.today(), soon).forEach(o => {
        const at = new Date(o.start.getTime() - ev.reminder * 60000);
        const key = ev.id + o.start.getTime();
        if (at <= now && now - at < 60000 * 5 && !this.fired.has(key)) {
          this.fired.add(key);
          new Notification('TaskSpace – ' + ev.title, { body: `${D.fmt(o.start)} ${ev.allDay ? t('allDay') : D.fmtTime(o.start)}${ev.location ? ' · ' + ev.location : ''}`, icon: '../assets/icon.svg' });
        }
      });
    });
    Store.data.tasks.forEach(x => {
      if (!x.remind || x.done) return;
      const at = D.parse(x.remind), key = x.id + x.remind;
      if (at <= now && now - at < 60000 * 5 && !this.fired.has(key)) { this.fired.add(key); new Notification('TaskSpace – ' + t('reminder'), { body: x.title, icon: '../assets/icon.svg' }); }
    });
  },
  start() { this.check(); setInterval(() => this.check(), 30000); }
};
