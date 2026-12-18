/**
 * TaskSpace – Kanban planner, modelled on Microsoft Planner.
 *
 * Plan:  { id, name, buckets: [{ id, name }] }
 * Card:  { id, planId, bucketId, title, progress (0 | 50 | 100),
 *          priority, assignee, labels: [category…],
 *          checklist: [{ id, title, done }], start, due, notes }
 */
const PlannerView = {
  searchable: true, keepScroll: true,
  /** The selected plan (first plan if none is selected). */
  get plan() { const p = Store.data.plans; return p.find(x => x.id === App.state.planId) || p[0]; },
  get mode() { return App.state.planMode || 'board'; },
  title() { return this.plan ? this.plan.name : t('planner'); },
  /** Progress value → translation key. */
  progLabel: { 0: 'notStarted', 50: 'inProgress', 100: 'completed' },
  /** Sidebar: all plans with their number of open cards; double-click to edit. */
  sub(el) {
    el.appendChild(h(`<h4>${esc(t('plans'))}</h4>`));
    Store.data.plans.forEach(p => {
      const open = Store.data.cards.filter(c => c.planId === p.id && c.progress < 100).length;
      const a = h(`<a class="${this.plan === p ? 'active' : ''}"><span class="avatar" style="width:20px;height:20px">${esc(p.name.slice(0, 2).toUpperCase())}</span>${esc(p.name)}<span class="count">${open || ''}</span></a>`);
      a.onclick = () => { App.state.planId = p.id; App.render(); };
      a.ondblclick = async () => {
        const r = await modal({ title: t('edit'), onDelete: true, fields: [{ key: 'name', label: t('name'), value: p.name }] });
        if (r === 'delete') { Store.data.plans = Store.data.plans.filter(x => x !== p); Store.data.cards = Store.data.cards.filter(c => c.planId !== p.id); App.state.planId = null; }
        else if (r && r.name.trim()) p.name = r.name.trim();
        App.refresh();
      };
      el.appendChild(a);
    });
    const add = h(`<a class="add">${icon('plus')} ${esc(t('newPlan'))}</a>`);
    add.onclick = async () => { const n = await prompt2(t('newPlan')); if (n) { const p = { id: uid(), name: n, buckets: [{ id: uid(), name: t('defaultBucket') }] }; Store.data.plans.push(p); App.state.planId = p.id; App.refresh(); } };
    el.appendChild(add);
  },
  /** Toolbar: board/charts switch, grouping and "new bucket". */
  toolbar(el) {
    if (!this.plan) return;
    const seg = h('<div class="seg"></div>');
    [['board', 'board'], ['charts', 'charts']].forEach(([m, k]) => seg.appendChild(btn(esc(t(k)), () => { App.state.planMode = m; App.render(); }, this.mode === m ? 'active' : '')));
    el.appendChild(seg);
    if (this.mode === 'board') {
      const g = h(`<select style="width:auto"><option value="bucket">${esc(t('bucket'))}</option><option value="progress">${esc(t('progress'))}</option><option value="priority">${esc(t('priority'))}</option><option value="assignee">${esc(t('assignee'))}</option></select>`);
      g.value = App.state.planGroup || 'bucket'; g.onchange = () => { App.state.planGroup = g.value; App.render(); };
      el.appendChild(g);
      el.appendChild(btn(icon('plus') + ' ' + esc(t('newBucket')), async () => { const n = await prompt2(t('newBucket')); if (n) { this.plan.buckets.push({ id: uid(), name: n }); App.refresh(); } }));
    }
  },
  /** Cards of the current plan, filtered by the search text. */
  cards() { const q = App.state.query; return Store.data.cards.filter(c => c.planId === this.plan.id && (!q || (c.title + ' ' + (c.notes || '') + ' ' + (c.assignee || '')).toLowerCase().includes(q))); },
  /** Board columns for the chosen grouping. `set` moves a card into that column
   *  (used for drag & drop and for cards created in the column). */
  groups() {
    const g = App.state.planGroup || 'bucket', cards = this.cards();
    if (g === 'progress') return [0, 50, 100].map(p => ({ key: p, name: t(this.progLabel[p]), cards: cards.filter(c => c.progress === p), set: c => c.progress = p }));
    if (g === 'priority') return ['urgent', 'high', 'normal', 'low'].map(p => ({ key: p, name: t(p), cards: cards.filter(c => (c.priority || 'normal') === p), set: c => c.priority = p }));
    if (g === 'assignee') { const names = [...new Set(cards.map(c => c.assignee || ''))].sort(); return names.map(n => ({ key: n, name: n || '—', cards: cards.filter(c => (c.assignee || '') === n), set: c => c.assignee = n })); }
    return this.plan.buckets.map(b => ({ key: b.id, bucket: b, name: b.name, cards: cards.filter(c => c.bucketId === b.id), set: c => c.bucketId = b.id }));
  },
  /** Renders the board: one column per group with quick-add field and cards. */
  render(view) {
    if (!this.plan) { view.appendChild(h(`<div class="empty">${esc(t('noPlan'))}</div>`)); return; }
    if (this.mode === 'charts') return this.renderCharts(view);
    const board = h('<div class="board"></div>');
    this.groups().forEach(g => {
      const col = h(`<div class="bucket"><div class="bucket-h"></div><div class="add-task" style="margin-bottom:8px;padding:4px 8px"><span style="color:var(--brand-500)">${icon('plus', 16)}</span><input type="text" placeholder="${esc(t('addCard'))}"></div><div class="cards"></div></div>`);
      const hd = $('.bucket-h', col);
      if (g.bucket) {
        const inp = h(`<input type="text" value="${esc(g.name)}">`); inp.onchange = () => { g.bucket.name = inp.value || g.bucket.name; App.refresh(); }; hd.appendChild(inp);
        hd.appendChild(h(`<span class="count" style="color:var(--text-muted);font-weight:400">${g.cards.length}</span>`));
        hd.appendChild(btn(icon('close', 14), () => { if (confirm(t('confirmDelete'))) { this.plan.buckets = this.plan.buckets.filter(b => b !== g.bucket); Store.data.cards = Store.data.cards.filter(c => c.bucketId !== g.bucket.id); App.refresh(); } }, 'icon'));
      } else hd.appendChild(h(`<span>${esc(g.name)} <span style="color:var(--text-muted);font-weight:400">${g.cards.length}</span></span>`));
      $('.add-task input', col).onkeydown = (e) => {
        if (e.key === 'Enter' && e.target.value.trim()) {
          const c = { id: uid(), planId: this.plan.id, bucketId: this.plan.buckets[0]?.id, title: e.target.value.trim(), progress: 0, priority: 'normal', labels: [], checklist: [], notes: '', assignee: '', start: null, due: null };
          g.set(c); Store.data.cards.push(c); App.refresh();
        }
      };
      const list = $('.cards', col);
      g.cards.forEach(c => list.appendChild(this.card(c)));
      col.ondragover = (e) => { e.preventDefault(); col.classList.add('drop'); };
      col.ondragleave = () => col.classList.remove('drop');
      col.ondrop = (e) => {
        const c = Store.data.cards.find(x => x.id === e.dataTransfer.getData('text/card')); if (!c) return;
        g.set(c);
        const target = e.target.closest('.card');
        if (target && target.dataset.id !== c.id) { const arr = Store.data.cards; arr.splice(arr.indexOf(c), 1); arr.splice(arr.findIndex(x => x.id === target.dataset.id), 0, c); }
        App.refresh();
      };
      board.appendChild(col);
    });
    view.appendChild(board);
  },
  /** Renders a card with labels, status, priority, due date, checklist progress and assignee initials. */
  card(c) {
    const today = D.ymd(D.today());
    const cl = c.checklist || [];
    const el = h(`<div class="card ${c.progress === 100 ? 'done' : ''}" draggable="true" data-id="${c.id}">
      ${c.labels?.length ? `<div class="lbls">${c.labels.map(l => `<span style="background:${catColor(l)}"></span>`).join('')}</div>` : ''}
      <div class="ttl"><button class="check ${c.progress === 100 ? 'done' : ''}" style="width:18px;height:18px">${icon('check', 12)}</button><span>${esc(c.title)}</span></div>
      <div class="meta" style="margin-top:8px;align-items:center">
        ${c.progress === 50 ? `<span>${icon('progress', 13)} ${esc(t('inProgress'))}</span>` : ''}
        ${c.priority && c.priority !== 'normal' ? `<span class="prio-${c.priority}">${esc(t(c.priority))}</span>` : ''}
        ${c.due ? `<span class="${c.due < today && c.progress < 100 ? 'late' : ''}">${icon('due', 13)} ${esc(D.fmt(D.parse(c.due), { day: 'numeric', month: 'short' }))}</span>` : ''}
        ${cl.length ? `<span>${icon('steps', 13)} ${cl.filter(i => i.done).length}/${cl.length}</span>` : ''}
        ${c.notes ? `<span>${icon('note', 13)}</span>` : ''}
        ${c.assignee ? `<span class="avatar" style="margin-left:auto" title="${esc(c.assignee)}">${esc(c.assignee.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase())}</span>` : ''}
      </div></div>`);
    $('.check', el).onclick = (e) => { e.stopPropagation(); c.progress = c.progress === 100 ? 0 : 100; App.refresh(); };
    el.ondragstart = (e) => e.dataTransfer.setData('text/card', c.id);
    el.onclick = () => this.edit(c);
    return el;
  },
  /** Card dialog. Labels and checklist are edited on copies and only applied on "Save". */
  async edit(c) {
    const body = h(`<div><div class="field" style="font-size:12px;color:var(--text-muted)">${esc(t('labels'))}</div><div class="lblsel" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px"></div><div class="field" style="font-size:12px;color:var(--text-muted)">${esc(t('checklist'))}</div><div class="steps"></div></div>`);
    const labels = new Set(c.labels || []);
    CATEGORIES.filter(x => x !== 'none').forEach(cat => {
      const l = h(`<label style="display:flex;gap:4px;align-items:center"><input type="checkbox" ${labels.has(cat) ? 'checked' : ''}><span class="swatch" style="background:${catColor(cat)}"></span>${esc(catLabel(cat))}</label>`);
      $('input', l).onchange = (e) => e.target.checked ? labels.add(cat) : labels.delete(cat);
      $('.lblsel', body).appendChild(l);
    });
    const checklist = JSON.parse(JSON.stringify(c.checklist || []));
    const drawCl = () => {
      const s = $('.steps', body); s.innerHTML = '';
      checklist.forEach(i => {
        const r = h(`<div class="step ${i.done ? 'done' : ''}"><input type="checkbox" ${i.done ? 'checked' : ''}><input type="text" value="${esc(i.title)}"><button class="btn icon">${icon('close', 14)}</button></div>`);
        const [cb, tx] = $$('input', r); cb.onchange = () => { i.done = cb.checked; drawCl(); }; tx.oninput = () => i.title = tx.value;
        $('button', r).onclick = () => { checklist.splice(checklist.indexOf(i), 1); drawCl(); };
        s.appendChild(r);
      });
      const n = h(`<div class="step"><span style="color:var(--brand-500)">${icon('plus', 16)}</span><input type="text" placeholder="${esc(t('addItem'))}"></div>`);
      $('input', n).onkeydown = (e) => { if (e.key === 'Enter' && e.target.value.trim()) { e.stopPropagation(); e.preventDefault(); checklist.push({ id: uid(), title: e.target.value.trim(), done: false }); drawCl(); $('.steps input[placeholder]', body).focus(); } };
      s.appendChild(n);
    };
    drawCl();
    const r = await modal({ title: c.title, onDelete: true, body, fields: [
      { key: 'title', label: t('title'), value: c.title },
      { key: 'bucketId', label: t('bucket'), type: 'select', value: c.bucketId, options: this.plan.buckets.map(b => [b.id, b.name]), row: true },
      { key: 'progress', label: t('progress'), type: 'select', value: c.progress, options: [0, 50, 100].map(p => [p, t(this.progLabel[p])]), row: true },
      { key: 'priority', label: t('priority'), type: 'select', value: c.priority || 'normal', options: ['urgent', 'high', 'normal', 'low'].map(p => [p, t(p)]), row: true },
      { key: 'assignee', label: t('assignee'), value: c.assignee, row: true },
      { key: 'start', label: t('start'), type: 'date', value: c.start, row: true },
      { key: 'due', label: t('due'), type: 'date', value: c.due, row: true },
      { key: 'notes', label: t('notes'), type: 'textarea', value: c.notes }] });
    if (r === 'delete') Store.data.cards = Store.data.cards.filter(x => x !== c);
    else if (r) Object.assign(c, { title: r.title.trim() || c.title, bucketId: r.bucketId, progress: +r.progress, priority: r.priority, assignee: r.assignee.trim(), start: r.start || null, due: r.due || null, notes: r.notes, labels: [...labels], checklist: checklist.filter(i => i.title.trim()) });
    else return;
    App.refresh();
  },
  /** Charts view: progress donut plus bar charts per bucket, priority and assignee. */
  renderCharts(view) {
    const cards = this.cards(), today = D.ymd(D.today()), total = cards.length || 1;
    const wrap = h('<div class="charts"></div>');
    const bars = (title, rows) => {
      const max = Math.max(1, ...rows.map(r => r[1]));
      const c = h(`<div class="chart-card"><h3>${esc(title)}</h3></div>`);
      rows.forEach(([l, v, col]) => c.appendChild(h(`<div class="hbar"><span class="lbl">${esc(l)}</span><div class="bar"><div style="width:${v / max * 100}%;background:${col || 'var(--gradient)'}"></div></div><b>${v}</b></div>`)));
      wrap.appendChild(c);
    };
    const late = cards.filter(c => c.due && c.due < today && c.progress < 100).length;
    const p = [0, 50, 100].map(x => cards.filter(c => c.progress === x).length);
    // Donut chart of the progress states, drawn with SVG stroke dash arrays.
    const R = 60, C = 2 * Math.PI * R; let off = 0;
    const cols = ['#FFD6AD', '#FF9900', '#FF6600'];
    const segs = p.map((v, i) => { const len = v / total * C; const s = `<circle r="${R}" cx="80" cy="80" fill="none" stroke="${cols[i]}" stroke-width="26" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 80 80)"/>`; off += len; return s; }).join('');
    wrap.appendChild(h(`<div class="chart-card"><h3>${esc(t('overview'))}</h3><div style="display:flex;align-items:center;gap:20px"><svg width="160" height="160">${segs}<text x="80" y="86" text-anchor="middle" font-size="22" font-weight="700" fill="currentColor">${cards.length}</text></svg><div>${p.map((v, i) => `<div style="margin:4px 0"><span class="swatch" style="background:${cols[i]}"></span> ${esc(t(this.progLabel[[0, 50, 100][i]]))}: <b>${v}</b></div>`).join('')}<div style="margin:4px 0;color:var(--danger)">${esc(t('overdue'))}: <b>${late}</b></div></div></div></div>`));
    bars(t('bucket'), this.plan.buckets.map(b => [b.name, cards.filter(c => c.bucketId === b.id && c.progress < 100).length]));
    bars(t('priority'), ['urgent', 'high', 'normal', 'low'].map(x => [t(x), cards.filter(c => (c.priority || 'normal') === x && c.progress < 100).length, x === 'urgent' || x === 'high' ? 'var(--danger)' : null]));
    const people = [...new Set(cards.map(c => c.assignee || '—'))];
    bars(t('assignee'), people.map(n => [n, cards.filter(c => (c.assignee || '—') === n && c.progress < 100).length]));
    view.appendChild(wrap);
  }
};
