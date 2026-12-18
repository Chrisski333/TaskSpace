/**
 * TaskSpace – task management, modelled on Microsoft To Do and the task
 * features of Outlook and Thunderbird.
 *
 * Task object:
 *   { id, title, notes, listId, done, doneAt, important,
 *     myDay   – date string of the day the task was added to "My Day"
 *               (so "My Day" empties itself automatically the next day),
 *     due, remind (date-time), repeat, priority, category,
 *     steps: [{ id, title, done }], created }
 */
const TasksView = {
  searchable: true,
  /** Built-in "smart lists": [filter id, icon name]. */
  smart: [['myday', 'sun'], ['important', 'star'], ['planned', 'due'], ['all', 'all'], ['completed', 'done']],
  /** Active filter: a smart list id or the id of a user list. */
  get f() { return App.state.taskFilter || 'myday'; },
  smartKey: { myday: 'myDay', important: 'important', planned: 'planned', all: 'allTasks', completed: 'completed' },
  title() { const l = Store.data.lists.find(x => x.id === this.f); return l ? l.name : t(this.smartKey[this.f]); },
  /** True if the task was added to "My Day" today. */
  isMyDay(x) { return x.myDay === D.ymd(D.today()); },
  /** Decides whether task x belongs to filter f. "My Day" also shows open tasks due today. */
  match(x, f = this.f) {
    const today = D.ymd(D.today());
    switch (f) {
      case 'myday': return this.isMyDay(x) || (x.due === today && !x.done) || (x.due && x.due < today && !x.done && x.myDay === today);
      case 'important': return x.important;
      case 'planned': return !!x.due;
      case 'all': return true;
      case 'completed': return x.done;
      default: return x.listId === f;
    }
  },
  /** Sidebar: smart lists and user lists with counts of open tasks. */
  sub(el) {
    const tasks = Store.data.tasks;
    this.smart.forEach(([id, ico]) => {
      const n = tasks.filter(x => this.match(x, id) && (id === 'completed' || !x.done)).length;
      const a = h(`<a class="${this.f === id ? 'active' : ''}">${icon(ico)}${esc(t(this.smartKey[id]))}<span class="count">${n || ''}</span></a>`);
      a.onclick = () => { App.state.taskFilter = id; App.closeDetails(); App.render(); };
      el.appendChild(a);
    });
    el.appendChild(h(`<h4>${esc(t('lists'))}</h4>`));
    Store.data.lists.forEach(l => {
      const n = tasks.filter(x => x.listId === l.id && !x.done).length;
      const a = h(`<a class="${this.f === l.id ? 'active' : ''}"><span class="swatch" style="background:${catColor(l.color)}"></span>${esc(l.name)}${Sync.mark(l)}<span class="count">${n || ''}</span></a>`);
      a.onclick = () => { App.state.taskFilter = l.id; App.closeDetails(); App.render(); };
      a.ondblclick = () => this.editList(l);
      el.appendChild(a);
    });
    const add = h(`<a class="add">${icon('plus')} ${esc(t('newList'))}</a>`);
    add.onclick = async () => { const n = await prompt2(t('newList')); if (n) { const l = { id: uid(), name: n, color: 'orange' }; Store.data.lists.push(l); App.state.taskFilter = l.id; App.refresh(); } };
    el.appendChild(add);
  },
  /** Rename, recolour or delete a list (the default list cannot be deleted). */
  async editList(l) {
    const r = await modal({ title: t('edit'), onDelete: !l.isDefault, fields: [
      { key: 'name', label: t('name'), value: l.name },
      { key: 'color', label: t('category'), type: 'select', value: l.color, options: CATEGORIES.filter(c => c !== 'none').map(c => [c, catLabel(c)]) }] });
    if (r === 'delete') { Store.data.tasks = Store.data.tasks.filter(x => x.listId !== l.id); Store.data.lists = Store.data.lists.filter(x => x !== l); App.state.taskFilter = 'myday'; }
    else if (r) { l.name = r.name || l.name; l.color = r.color; }
    App.refresh();
  },
  /** Toolbar: sort order, show/hide completed tasks, edit current list. */
  toolbar(el) {
    const st = Store.data.settings;
    const sort = h(`<select style="width:auto"><option value="manual">${esc(t('manual'))}</option><option value="due">${esc(t('due'))}</option><option value="importance">${esc(t('important'))}</option><option value="priority">${esc(t('priority'))}</option><option value="alpha">A–Z</option></select>`);
    sort.value = st.taskSort || 'manual'; sort.onchange = () => { st.taskSort = sort.value; App.refresh(); };
    el.appendChild(sort);
    el.appendChild(btn(st.showCompleted ? t('hideCompleted') : t('showCompleted'), () => { st.showCompleted = !st.showCompleted; App.refresh(); }));
    const l = Store.data.lists.find(x => x.id === this.f);
    if (l) el.appendChild(btn(icon('edit') + ' ' + esc(t('edit')), () => this.editList(l)));
  },
  /** Returns a sorted copy; "manual" keeps the stored (drag & drop) order. */
  sorted(arr) {
    const s = Store.data.settings.taskSort, pr = { urgent: 0, high: 1, normal: 2, low: 3 };
    const a = [...arr];
    if (s === 'due') a.sort((x, y) => (x.due || '9999').localeCompare(y.due || '9999'));
    else if (s === 'importance') a.sort((x, y) => (y.important ? 1 : 0) - (x.important ? 1 : 0));
    else if (s === 'priority') a.sort((x, y) => pr[x.priority || 'normal'] - pr[y.priority || 'normal']);
    else if (s === 'alpha') a.sort((x, y) => x.title.localeCompare(y.title));
    return a;
  },
  /** Renders the task list for the active filter. */
  render(view) {
    const wrap = h('<div class="tasks-wrap"></div>'); view.appendChild(wrap);
    if (this.f === 'myday') {
      // "My Day" header with a greeting and today's appointments.
      const hr = new Date().getHours();
      const g = hr < 11 ? t('goodMorning') : hr < 18 ? t('goodDay') : t('goodEvening');
      // Only events of calendars that are switched on in the calendar view.
      const vis = new Set(Store.data.calendars.filter(c => c.visible).map(c => c.id));
      const evs = Store.data.events.filter(e => vis.has(calOf(e).id)).flatMap(e => occurrences(e, D.today(), D.addDays(D.today(), 1))).sort((a, b) => a.start - b.start);
      wrap.appendChild(h(`<div class="hero"><h2>${icon('sun', 22)} ${esc(g)}</h2><div>${esc(D.fmtLong(new Date()))}</div>${evs.length ? `<div style="margin-top:8px;font-size:13px">${esc(t('eventsToday'))}: ${evs.map(o => esc((o.ev.allDay ? '' : D.fmtTime(o.start) + ' ') + o.ev.title)).join(' · ')}</div>` : ''}</div>`));
    }
    if (this.f !== 'completed') {
      const add = h(`<div class="add-task"><span style="color:var(--brand-500)">${icon('plus')}</span><input type="text" placeholder="${esc(t('addTask'))}"></div>`);
      const inp = $('input', add);
      inp.onkeydown = (e) => { if (e.key === 'Enter' && inp.value.trim()) { this.create(inp.value.trim()); inp.value = ''; App.refresh(); $('.add-task input')?.focus(); } };
      wrap.appendChild(add);
    }
    const q = App.state.query;
    let items = Store.data.tasks.filter(x => this.match(x) && (!q || x.title.toLowerCase().includes(q) || (x.notes || '').toLowerCase().includes(q)));
    const open = this.sorted(items.filter(x => !x.done)), done = items.filter(x => x.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
    if (this.f === 'completed') { done.forEach(x => wrap.appendChild(this.row(x))); if (!done.length) wrap.appendChild(h(`<div class="empty">${esc(t('noItems'))}</div>`)); return; }
    if (this.f === 'planned') {
      const today = D.ymd(D.today()), tom = D.ymd(D.addDays(D.today(), 1));
      // "Planned" is grouped like Microsoft To Do: overdue, today, tomorrow, later.
      const groups = [[t('overdue'), x => x.due < today], [t('today'), x => x.due === today], [t('tomorrow'), x => x.due === tom], [t('upcoming'), x => x.due > tom]];
      groups.forEach(([name, fn]) => { const g = open.filter(fn).sort((a, b) => a.due.localeCompare(b.due)); if (g.length) { wrap.appendChild(h(`<div class="section-toggle">${esc(name)} (${g.length})</div>`)); g.forEach(x => wrap.appendChild(this.row(x))); } });
    } else open.forEach(x => wrap.appendChild(this.row(x)));
    if (!open.length && !done.length) wrap.appendChild(h(`<div class="empty">${esc(t('noItems'))}</div>`));
    if (done.length && this.f !== 'planned') {
      const st = Store.data.settings;
      const tog = h(`<div class="section-toggle">${icon(st.showCompleted ? 'expand' : 'collapse', 14)} ${esc(t('completed'))} (${done.length})</div>`);
      tog.onclick = () => { st.showCompleted = !st.showCompleted; App.refresh(); };
      wrap.appendChild(tog);
      if (st.showCompleted) done.forEach(x => wrap.appendChild(this.row(x)));
    }
  },
  /** Creates a task, pre-filled to fit the active filter (e.g. important in "Important"). */
  create(title, extra = {}) {
    const f = this.f, today = D.ymd(D.today());
    const lists = Store.data.lists;
    const x = { id: uid(), title, notes: '', listId: lists.find(l => l.id === f)?.id || lists.find(l => l.isDefault)?.id || lists[0].id,
      done: false, important: f === 'important', myDay: f === 'myday' ? today : null, due: f === 'planned' ? today : null,
      priority: 'normal', repeat: 'none', steps: [], category: 'none', created: new Date().toISOString(), ...extra };
    Store.data.tasks.push(x); return x;
  },
  /** Completes / reopens a task. Completing a repeating task creates its next
   *  occurrence, like Outlook and To Do do. */
  toggleDone(x) {
    x.done = !x.done; x.doneAt = x.done ? new Date().toISOString() : null;
    if (x.done && x.repeat && x.repeat !== 'none') {
      const n = { ...JSON.parse(JSON.stringify(x)), id: uid(), done: false, doneAt: null, due: nextRepeat(x.due || D.ymd(D.today()), x.repeat), myDay: null };
      n.steps.forEach(s => s.done = false);
      Store.data.tasks.push(n);
    }
  },
  /** Renders one task row with its metadata line; rows can be reordered by drag & drop. */
  row(x) {
    const today = D.ymd(D.today());
    const list = Store.data.lists.find(l => l.id === x.listId);
    const meta = [];
    if (this.f !== x.listId && list) meta.push(esc(list.name));
    if (this.isMyDay(x) && this.f !== 'myday') meta.push(icon('sun', 13) + ' ' + esc(t('myDay')));
    if (x.steps?.length) meta.push(`${x.steps.filter(s => s.done).length}/${x.steps.length}`);
    if (x.due) meta.push(`<span class="${x.due < today && !x.done ? 'late' : ''}">${icon('due', 13)} ${esc(x.due === today ? t('today') : D.fmt(D.parse(x.due)))}</span>`);
    if (x.repeat && x.repeat !== 'none') meta.push(icon('repeat', 13));
    if (x.remind) meta.push(icon('bell', 13));
    if (x.notes) meta.push(icon('note', 13));
    if (x.priority && x.priority !== 'normal') meta.push(`<span class="prio-${x.priority}">${esc(t(x.priority))}</span>`);
    if (x.category && x.category !== 'none') meta.push(`<span class="swatch" style="background:${catColor(x.category)}"></span>`);
    const r = h(`<div class="task ${x.done ? 'done' : ''} ${App.state.selTask === x.id ? 'sel' : ''}">
      <button class="check ${x.done ? 'done' : ''}">${icon('check', 13)}</button>
      <div class="body"><div class="ttl">${esc(x.title)}</div>${meta.length ? `<div class="meta">${meta.map(m => `<span>${m}</span>`).join('')}</div>` : ''}</div>
      <button class="star ${x.important ? 'on' : ''}">${icon(x.important ? 'starFill' : 'star')}</button></div>`);
    $('.check', r).onclick = (e) => { e.stopPropagation(); this.toggleDone(x); App.refresh(); };
    $('.star', r).onclick = (e) => { e.stopPropagation(); x.important = !x.important; App.refresh(); };
    r.onclick = () => { App.state.selTask = x.id; this.details(x); App.render(); };
    r.draggable = Store.data.settings.taskSort === 'manual' || !Store.data.settings.taskSort;
    r.ondragstart = (e) => e.dataTransfer.setData('text/task', x.id);
    r.ondragover = (e) => e.preventDefault();
    r.ondrop = (e) => { const id = e.dataTransfer.getData('text/task'); const arr = Store.data.tasks; const from = arr.findIndex(z => z.id === id); if (from < 0 || id === x.id) return; const [m] = arr.splice(from, 1); arr.splice(arr.indexOf(x), 0, m); App.refresh(); };
    return r;
  },
  /** Fills the details pane for task x; every field saves immediately on change. */
  details(x) {
    App.openDetails(d => {
      const today = D.ymd(D.today());
      d.appendChild(h(`<div class="head"><button class="check ${x.done ? 'done' : ''}">${icon('check', 13)}</button><input type="text" value="${esc(x.title)}"><button class="star ${x.important ? 'on' : ''}">${icon(x.important ? 'starFill' : 'star')}</button></div>`));
      $('.head .check', d).onclick = () => { this.toggleDone(x); App.refresh(); this.details(x); };
      $('.head .star', d).onclick = () => { x.important = !x.important; App.refresh(); this.details(x); };
      $('.head input', d).onchange = (e) => { x.title = e.target.value || x.title; App.refresh(); };
      // Steps (sub-tasks) with inline editing; Enter in the last row adds a step.
      const steps = h(`<div class="steps"></div>`);
      (x.steps || []).forEach(s => {
        const st = h(`<div class="step ${s.done ? 'done' : ''}"><button class="check ${s.done ? 'done' : ''}" style="width:16px;height:16px">${icon('check', 10)}</button><input type="text" value="${esc(s.title)}"><button class="btn icon" title="${esc(t('delete'))}">✕</button></div>`);
        $('.check', st).onclick = () => { s.done = !s.done; App.refresh(); this.details(x); };
        $('input', st).onchange = (e) => { s.title = e.target.value; App.refresh(); };
        $('.btn', st).onclick = () => { x.steps = x.steps.filter(z => z !== s); App.refresh(); this.details(x); };
        steps.appendChild(st);
      });
      const ns = h(`<div class="step"><span style="color:var(--brand-500)">${icon('plus', 16)}</span><input type="text" placeholder="${esc(t('addStep'))}"></div>`);
      $('input', ns).onkeydown = (e) => { if (e.key === 'Enter' && e.target.value.trim()) { (x.steps ||= []).push({ id: uid(), title: e.target.value.trim(), done: false }); App.refresh(); this.details(x); $('#details .steps input:last-of-type')?.focus(); } };
      steps.appendChild(ns); d.appendChild(steps);
      d.appendChild(btn(this.isMyDay(x) ? icon('sun') + ' ' + esc(t('removeFromMyDay')) : icon('sun') + ' ' + esc(t('addToMyDay')), () => { x.myDay = this.isMyDay(x) ? null : today; App.refresh(); this.details(x); }, this.isMyDay(x) ? 'active' : ''));
      d.appendChild(h('<div style="height:12px"></div>'));
      const field = (label, inp) => { const l = h(`<label class="field">${esc(label)}</label>`); l.appendChild(inp); d.appendChild(l); return inp; };
      const mk = (html, key, conv = v => v || null) => { const e = h(html); e.value = x[key] ?? ''; e.onchange = () => { x[key] = conv(e.value); App.refresh(); }; return e; };
      field(t('due'), mk('<input type="date">', 'due'));
      field(t('reminder'), mk('<input type="datetime-local">', 'remind'));
      field(t('repeat'), mk(`<select>${['none', 'daily', 'weekly', 'monthly', 'yearly'].map(r => `<option value="${r}">${esc(t(r))}</option>`).join('')}</select>`, 'repeat', v => v));
      x.priority ||= 'normal';
      field(t('priority'), mk(`<select>${['low', 'normal', 'high', 'urgent'].map(r => `<option value="${r}">${esc(t(r))}</option>`).join('')}</select>`, 'priority', v => v));
      field(t('list'), mk(`<select>${Store.data.lists.map(l => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select>`, 'listId', v => v));
      x.category ||= 'none';
      field(t('category'), mk(`<select>${CATEGORIES.map(c => `<option value="${c}">${esc(catLabel(c))}</option>`).join('')}</select>`, 'category', v => v));
      field(t('notes'), mk('<textarea></textarea>', 'notes', v => v));
      const foot = h(`<div class="details-foot"></div>`);
      foot.appendChild(btn(t('close'), () => { App.state.selTask = null; App.closeDetails(); App.render(); }));
      foot.appendChild(btn(icon('trash') + ' ' + esc(t('delete')), () => { if (confirm(t('confirmDelete'))) { Store.data.tasks = Store.data.tasks.filter(z => z !== x); App.closeDetails(); App.refresh(); } }, 'danger'));
      d.appendChild(foot);
    });
  }
};
