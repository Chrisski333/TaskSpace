/**
 * TaskSpace – project management with Gantt chart, modelled on Microsoft Project.
 *
 * Project: { id, name, start, rows: [row…] }
 * Row:     { id, name, level (outline depth), duration (working days),
 *            preds ("1,3" – row numbers of finish-to-start predecessors),
 *            constraint (optional "start no earlier than" date),
 *            resources, progress (0–100), milestone }
 *
 * A row followed by a deeper-indented row is a summary task: its dates,
 * duration and progress are derived from its children.
 * Scheduling works in working-day numbers relative to the project start
 * (0 = first working day); Saturdays and Sundays are non-working days.
 * Fields starting with "_" are computed by `schedule()` and are not meant to
 * be edited (they are still saved, but recalculated on every render).
 */
const ProjectsView = {
  keepScroll: false,
  /** The selected project (first project if none is selected). */
  get project() { const p = Store.data.projects; return p.find(x => x.id === App.state.projectId) || p[0]; },
  title() { return this.project ? this.project.name : t('projects'); },

  /* ---------- Working-day arithmetic ---------- */
  /** The given day, or the next working day if it falls on a weekend. */
  firstWork(d) { d = new Date(d); while (D.isWeekend(d)) d = D.addDays(d, 1); return d; },
  /** Working-day number n (relative to `base`) → calendar date. */
  wdToDate(base, n) { let d = this.firstWork(base); const step = n < 0 ? -1 : 1; let k = Math.abs(n); while (k > 0) { d = D.addDays(d, step); if (!D.isWeekend(d)) k--; } return d; },
  /** Calendar date → working-day number relative to `base` (may be negative). */
  dateToWd(base, date) { let d = this.firstWork(base), n = 0; const target = this.firstWork(date); if (target < d) { while (d > target) { d = D.addDays(d, -1); if (!D.isWeekend(d)) n--; } return n; } while (d < target) { d = D.addDays(d, 1); if (!D.isWeekend(d)) n++; } return n; },

  /**
   * Schedules the project (critical path method):
   *  1. forward pass – earliest start (_es) / finish (_ef) of each task:
   *     a task starts after all its predecessors have finished and not
   *     before its constraint date; repeated until nothing changes (this
   *     also tolerates predecessors listed below their successor; cycles are
   *     stopped by the iteration limit),
   *  2. summary tasks span their children; progress is weighted by duration,
   *  3. backward pass – latest finish (_lf); tasks without slack
   *     (latest start = earliest start) are on the critical path,
   *  4. working-day numbers are converted to calendar dates.
   */
  schedule(p) {
    const rows = p.rows, n = rows.length, base = D.parse(p.start);
    rows.forEach((r, i) => { r._summary = i + 1 < n && rows[i + 1].level > r.level; r._preds = String(r.preds || '').split(/[;,\s]+/).map(Number).filter(x => x >= 1 && x <= n && x !== i + 1).map(x => x - 1); });
    // Milestones have zero duration; every other task at least one day.
    const dur = r => r.milestone ? 0 : Math.max(1, +r.duration || 1);
    rows.forEach(r => { r._es = r.constraint ? this.dateToWd(base, D.parse(r.constraint)) : 0; });
    for (let it = 0; it < n + 2; it++) {
      let changed = false;
      rows.forEach(r => {
        if (r._summary) return;
        let es = r.constraint ? this.dateToWd(base, D.parse(r.constraint)) : 0;
        r._preds.forEach(pi => { const q = rows[pi]; if (!q._summary) es = Math.max(es, q._es + dur(q)); else es = Math.max(es, (q._ef ?? 0) + 1); });
        if (es !== r._es) { r._es = es; changed = true; }
        r._ef = r._es + dur(r) - 1;
      });
      // Summary tasks: walk bottom-up so nested summaries are complete first.
      for (let i = n - 1; i >= 0; i--) {
        const r = rows[i]; if (!r._summary) continue;
        let es = Infinity, ef = -Infinity, wsum = 0, psum = 0;
        for (let j = i + 1; j < n && rows[j].level > r.level; j++) { const c = rows[j]; if (c._summary) continue; es = Math.min(es, c._es); ef = Math.max(ef, c.milestone ? c._es : c._ef); wsum += dur(c) || 1; psum += (dur(c) || 1) * (+c.progress || 0); }
        r._es = es === Infinity ? 0 : es; r._ef = ef === -Infinity ? r._es : ef; r._dur = r._ef - r._es + 1; r._progress = wsum ? Math.round(psum / wsum) : 0;
      }
      if (!changed && it > 0) break;
    }
    // Critical path: backward pass from the project end.
    const leaves = rows.filter(r => !r._summary);
    const end = Math.max(0, ...leaves.map(r => r.milestone ? r._es : r._ef));
    leaves.forEach(r => r._lf = end);
    for (let it = 0; it < n + 2; it++) leaves.forEach(r => { r._preds.forEach(pi => { const q = rows[pi]; if (!q._summary) q._lf = Math.min(q._lf, r._lf - dur(r) - (q.milestone ? -0 : 0)); }); });
    leaves.forEach(r => { const ls = r._lf - dur(r) + 1; r._critical = Math.abs(ls - r._es) < 0.5 || (r.milestone && r._lf + 1 - r._es <= 0.5); });
    rows.forEach(r => { r._start = this.wdToDate(base, r._es); r._finish = r.milestone ? r._start : this.wdToDate(base, r._ef); });
    p._end = this.wdToDate(base, end);
  },

  /** Sidebar: list of projects; double-click to rename or delete. */
  sub(el) {
    el.appendChild(h(`<h4>${esc(t('projects'))}</h4>`));
    Store.data.projects.forEach(p => {
      const a = h(`<a class="${this.project === p ? 'active' : ''}">${icon('projects')} ${esc(p.name)}</a>`);
      a.onclick = () => { App.state.projectId = p.id; App.state.selRow = null; App.render(); };
      a.ondblclick = () => this.editProject(p);
      el.appendChild(a);
    });
    const add = h(`<a class="add">${icon('plus')} ${esc(t('newProject'))}</a>`);
    add.onclick = () => this.editProject(null);
    el.appendChild(add);
  },
  /** Create (p = null), rename, re-date or delete a project. */
  async editProject(p) {
    const r = await modal({ title: p ? t('edit') : t('newProject'), onDelete: !!p, fields: [
      { key: 'name', label: t('name'), value: p?.name || '' }, { key: 'start', label: t('projectStart'), type: 'date', value: p?.start || D.ymd(D.today()) }] });
    if (r === 'delete') { Store.data.projects = Store.data.projects.filter(x => x !== p); App.state.projectId = null; }
    else if (r) {
      if (p) { p.name = r.name.trim() || p.name; p.start = r.start || p.start; }
      else { const np = { id: uid(), name: r.name.trim() || t('untitled'), start: r.start || D.ymd(D.today()), rows: [] }; Store.data.projects.push(np); App.state.projectId = np.id; }
    } else return;
    App.refresh();
  },
  /** Index of the selected row, or -1. */
  get sel() { const p = this.project; return p ? p.rows.findIndex(r => r.id === App.state.selRow) : -1; },
  /** Toolbar: add, indent/outdent, move, milestone, delete, critical path, zoom. */
  toolbar(el) {
    const p = this.project; if (!p) { el.appendChild(btn(icon('plus') + ' ' + esc(t('newProject')), () => this.editProject(null), 'primary')); return; }
    const act = (label, fn, title, cls = '') => { const b = btn(label, () => { fn(); App.refresh(); }, cls); if (title) b.title = title; el.appendChild(b); };
    act(icon('plus') + ' ' + esc(t('addRow')), () => { const i = this.sel; const lvl = i >= 0 ? p.rows[i].level : 0; const r = { id: uid(), name: '', duration: 1, preds: '', resources: '', progress: 0, level: lvl, milestone: false }; p.rows.splice(i >= 0 ? i + 1 : p.rows.length, 0, r); App.state.selRow = r.id; this._focus = r.id; }, '', 'primary');
    act(icon('indent'), () => { const i = this.sel; if (i > 0 && p.rows[i].level <= p.rows[i - 1].level) this.shiftBlock(i, 1); }, t('indent'), 'icon');
    act(icon('outdent'), () => { const i = this.sel; if (i >= 0 && p.rows[i].level > 0) this.shiftBlock(i, -1); }, t('outdent'), 'icon');
    act(icon('up'), () => { const i = this.sel; if (i > 0) [p.rows[i - 1], p.rows[i]] = [p.rows[i], p.rows[i - 1]]; }, t('moveUp'), 'icon');
    act(icon('down'), () => { const i = this.sel; if (i >= 0 && i < p.rows.length - 1) [p.rows[i + 1], p.rows[i]] = [p.rows[i], p.rows[i + 1]]; }, t('moveDown'), 'icon');
    act(icon('milestone') + ' ' + esc(t('milestone')), () => { const i = this.sel; if (i >= 0) p.rows[i].milestone = !p.rows[i].milestone; });
    act(icon('trash'), () => { const i = this.sel; if (i >= 0 && confirm(t('confirmDelete'))) { p.rows.splice(i, 1); App.state.selRow = null; } }, t('delete'), 'icon danger');
    const st = Store.data.settings;
    act(icon('critical') + ' ' + esc(t('criticalPath')), () => { st.showCritical = !st.showCritical; }, '', st.showCritical ? 'active' : '');
    act(icon('zoomOut'), () => { st.ganttZoom = Math.max(4, st.ganttZoom / 1.5); }, t('zoom'), 'icon');
    act(icon('zoomIn'), () => { st.ganttZoom = Math.min(80, st.ganttZoom * 1.5); }, t('zoom'), 'icon');
    act(icon('edit'), () => this.editProject(p), t('edit'), 'icon');
  },
  /** Indents (d = 1) or outdents (d = -1) a row together with all its children. */
  shiftBlock(i, d) { const rows = this.project.rows, lvl = rows[i].level; rows[i].level += d; for (let j = i + 1; j < rows.length && rows[j].level > lvl; j++) rows[j].level += d; },
  /** Renders the task table (left) and the Gantt chart (right). */
  render(view) {
    const p = this.project;
    if (!p) { view.appendChild(h(`<div class="empty">${esc(t('noProject'))}</div>`)); return; }
    this.schedule(p);
    const wrap = h('<div class="proj"></div>');
    const grid = h(`<div class="proj-grid"><table><thead><tr><th>#</th><th style="min-width:200px">${esc(t('taskName'))}</th><th>${esc(t('duration'))}</th><th>${esc(t('start'))}</th><th>${esc(t('finish'))}</th><th>${esc(t('predecessors'))}</th><th>${esc(t('resources'))}</th><th>${esc(t('percentDone'))}</th></tr></thead><tbody></tbody></table></div>`);
    const tb = $('tbody', grid), selId = App.state.selRow;
    const fmt = d => d.toLocaleDateString(D.loc(), { weekday: 'short', day: '2-digit', month: '2-digit', year: '2-digit' });
    p.rows.forEach((r, i) => {
      const tr = h(`<tr class="${r._summary ? 'summary' : ''} ${r.id === selId ? 'sel' : ''}"><td class="id">${i + 1}</td>
        <td><div style="display:flex;align-items:center;padding-left:${r.level * 16}px">${r._summary ? icon('expand', 14) : r.milestone ? icon('milestone', 12) : ''}<input data-k="name" type="text" value="${esc(r.name)}" placeholder="${esc(t('taskName'))}"></div></td>
        <td style="width:70px">${r._summary ? `${r._dur} ${esc(t('days'))}` : r.milestone ? '0' : `<input data-k="duration" type="number" min="1" value="${r.duration}">`}</td>
        <td style="width:100px">${r._summary ? esc(fmt(r._start)) : `<input data-k="constraint" type="date" value="${D.ymd(r._start)}" title="${esc(fmt(r._start))}">`}</td>
        <td style="width:90px">${esc(fmt(r._finish))}</td>
        <td style="width:80px"><input data-k="preds" type="text" value="${esc(r.preds || '')}"></td>
        <td style="width:100px"><input data-k="resources" type="text" value="${esc(r.resources || '')}"></td>
        <td style="width:60px">${r._summary ? r._progress + '%' : `<input data-k="progress" type="number" min="0" max="100" step="10" value="${r.progress || 0}">`}</td></tr>`);
      tr.onclick = () => { if (App.state.selRow !== r.id) { App.state.selRow = r.id; $$('tr.sel', tb).forEach(x => x.classList.remove('sel')); tr.classList.add('sel'); $$('.gantt-row', wrap).forEach((g, k) => g.classList.toggle('sel', k === i)); } };
      $$('input', tr).forEach(inp => inp.onchange = () => {
        const k = inp.dataset.k; let v = inp.value;
        if (k === 'duration') v = Math.max(1, parseInt(v) || 1);
        if (k === 'progress') v = Math.min(100, Math.max(0, parseInt(v) || 0));
        // Editing the start date sets a "start no earlier than" constraint;
        // re-entering the computed default removes it again.
        if (k === 'constraint') { const prev = r._preds.length ? null : D.ymd(D.parse(p.start)); v = v && v !== prev ? v : null; }
        r[k] = v; App.refresh();
      });
      tb.appendChild(tr);
    });
    const add = h(`<tr><td class="id">${icon('plus', 14)}</td><td colspan="7"><input type="text" placeholder="${esc(t('addRow'))}"></td></tr>`);
    $('input', add).onkeydown = (e) => { if (e.key === 'Enter' && e.target.value.trim()) { const last = p.rows[p.rows.length - 1]; p.rows.push({ id: uid(), name: e.target.value.trim(), duration: 1, preds: '', resources: '', progress: 0, level: last ? last.level - (last._summary ? -1 : 0) : 0, milestone: false }); this._focusAdd = true; App.refresh(); } };
    tb.appendChild(add);
    wrap.appendChild(grid);
    wrap.appendChild(this.gantt(p));
    view.appendChild(wrap);
    if (this._focusAdd) { this._focusAdd = false; $('tr:last-child input', tb).focus(); }
    if (this._focus) { const idx = p.rows.findIndex(r => r.id === this._focus); this._focus = null; $$('tr', tb)[idx]?.querySelector('input[data-k=name]')?.focus(); }
    // Keep the vertical scroll position of table and chart in sync.
    const g = $('.gantt', wrap); grid.onscroll = () => { g.scrollTop = grid.scrollTop; }; g.onscroll = () => { grid.scrollTop = g.scrollTop; };
  },
  /** Builds the Gantt chart: timescale (months/days), weekend shading, today line,
   *  bars with progress, summary brackets, milestones and dependency arrows.
   *  `ganttZoom` = pixels per calendar day. */
  gantt(p) {
    const px = Store.data.settings.ganttZoom, rows = p.rows, RH = 31;
    const s0 = D.addDays(D.startOfWeek(D.parse(p.start)), -7);
    const last = rows.reduce((m, r) => r._finish > m ? r._finish : m, p._end || D.parse(p.start));
    const days = Math.max(60, D.diffDays(s0, last) + 21);
    const W = days * px, x = d => D.diffDays(s0, d) * px;
    const g = h(`<div class="gantt"><div class="gantt-head" style="width:${W}px"></div><div class="gantt-body" style="width:${W}px;height:${Math.max(rows.length + 1, 1) * RH}px"></div></div>`);
    const head = $('.gantt-head', g), body = $('.gantt-body', g);
    let m = -1;
    for (let i = 0; i < days; i++) {
      const d = D.addDays(s0, i);
      if (d.getMonth() !== m || i === 0) { m = d.getMonth(); head.appendChild(h(`<div class="gm" style="left:${i * px}px;width:${(new Date(d.getFullYear(), m + 1, 0).getDate() - d.getDate() + 1) * px}px">${esc(d.toLocaleDateString(D.loc(), { month: 'long', year: 'numeric' }))}</div>`)); }
      if (px >= 14) head.appendChild(h(`<div class="gd" style="left:${i * px}px;width:${px}px">${px >= 32 ? esc(D.dayName(d.getDay(), 'narrow')) + ' ' : ''}${d.getDate()}</div>`));
      else if (d.getDay() === 1) head.appendChild(h(`<div class="gd" style="left:${i * px}px;width:${px * 7}px">${d.getDate()}.${d.getMonth() + 1}</div>`));
      if (D.isWeekend(d)) body.appendChild(h(`<div class="gwknd" style="left:${i * px}px;width:${px}px"></div>`));
    }
    const td = D.today(); if (td >= s0) body.appendChild(h(`<div class="gtoday" style="left:${x(td) + px / 2}px"></div>`));
    const crit = Store.data.settings.showCritical;
    const pos = [];
    rows.forEach((r, i) => {
      const row = h(`<div class="gantt-row ${r.id === App.state.selRow ? 'sel' : ''}"></div>`);
      const left = x(r._start), right = x(r._finish) + px;
      if (r.milestone) { row.appendChild(h(`<div class="gms" style="left:${left + px / 2 - 7}px"></div>`)); row.appendChild(h(`<div class="glabel" style="left:${left + px / 2 + 12}px">${esc(r._start.toLocaleDateString(D.loc(), { day: 'numeric', month: 'short' }))} ${esc(r.name)}</div>`)); pos[i] = { l: left + px / 2, r: left + px / 2 + 7 }; }
      else {
        const bar = h(`<div class="gbar ${r._summary ? 'summary' : ''} ${crit && r._critical && !r._summary ? 'critical' : ''}" style="left:${left}px;width:${right - left}px" title="${esc(r.name)}">${r._summary ? '' : `<div class="done" style="width:${r.progress || 0}%"></div>`}</div>`);
        bar.onclick = () => { App.state.selRow = r.id; App.render(); };
        row.appendChild(bar);
        row.appendChild(h(`<div class="glabel" style="left:${right + 6}px">${esc(r.resources || '')}</div>`));
        pos[i] = { l: left, r: right };
      }
      body.appendChild(row);
    });
    // Dependency arrows (finish-to-start). If the successor starts right of
    // the predecessor's end the arrow goes right-down-right, otherwise it
    // loops back around below/above the predecessor bar.
    let paths = '';
    rows.forEach((r, i) => r._preds.forEach(pi => {
      if (!pos[pi] || !pos[i]) return;
      const y1 = pi * RH + 15, y2 = i * RH + 15, x1 = pos[pi].r, x2 = pos[i].l;
      const mid = x1 + 6;
      paths += x2 >= mid + 4 ? `<path d="M${x1} ${y1} H${mid} V${y2} H${x2 - 1}"/><path d="M${x2 - 5} ${y2 - 4} L${x2} ${y2} L${x2 - 5} ${y2 + 4}" />`
        : `<path d="M${x1} ${y1} H${mid} V${y1 + (y2 > y1 ? 15 : -15)} H${x2 - 8} V${y2} H${x2 - 1}"/><path d="M${x2 - 5} ${y2 - 4} L${x2} ${y2} L${x2 - 5} ${y2 + 4}"/>`;
    }));
    body.appendChild(h(`<svg class="links" width="${W}" height="${rows.length * RH}">${paths}</svg>`));
    setTimeout(() => { if (!this._scrolledGantt || this._scrolledGantt !== p.id) { this._scrolledGantt = p.id; g.scrollLeft = Math.max(0, x(D.parse(p.start)) - px * 3); } else if (this._sl != null) g.scrollLeft = this._sl; }, 0);
    g.addEventListener('scroll', () => { this._sl = g.scrollLeft; });
    return g;
  }
};
