/* TaskSpace – Anwendungsrahmen: Navigation, Sprache, Design */
const Views = { tasks: TasksView, calendar: CalendarView, planner: PlannerView, projects: ProjectsView, settings: SettingsView };
const NAV = [
  ['tasks', '☑', 'tasks'],
  ['calendar', '📅', 'calendar'],
  ['planner', '▦', 'planner'],
  ['projects', '▤', 'projects'],
  ['settings', '⚙', 'settings']
];

const App = {
  state: { view: 'tasks', query: '' },
  render() {
    const s = this.state, v = Views[s.view];
    document.documentElement.lang = LANG;
    $('#nav').innerHTML = '';
    NAV.forEach(([id, ico, key]) => {
      const a = h(`<a class="${s.view === id ? 'active' : ''}"><span class="ico">${ico}</span>${esc(t(key))}</a>`);
      a.onclick = () => { s.view = id; s.query = ''; $('#search').value = ''; this.closeDetails(); this.render(); };
      $('#nav').appendChild(a);
    });
    $('#subnav').innerHTML = ''; v.sub && v.sub($('#subnav'));
    $('#toolbar').innerHTML = ''; v.toolbar && v.toolbar($('#toolbar'));
    $('#view-title').textContent = v.title ? v.title() : t(s.view);
    $('#search').placeholder = t('search');
    $('#search').classList.toggle('hidden', !v.searchable);
    const view = $('#view'); const sc = view.scrollTop, sl = view.scrollLeft;
    view.innerHTML = '';
    v.render(view);
    if (v.keepScroll) { view.scrollTop = sc; view.scrollLeft = sl; }
  },
  refresh() { Store.save(); this.render(); },
  openDetails(fill) { const d = $('#details'); d.classList.remove('hidden'); d.innerHTML = ''; fill(d); },
  closeDetails() { $('#details').classList.add('hidden'); $('#details').innerHTML = ''; },
  applyTheme() {
    const th = Store.data.settings.theme;
    const dark = th === 'dark' || (th === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }
};

(async function init() {
  await Store.load();
  const st = Store.data.settings;
  if (!st.lang) {
    let loc = 'en'; try { loc = (await window.api.locale()) || navigator.language; } catch { loc = navigator.language; }
    st.lang = Object.keys(I18N).find(l => loc.toLowerCase().startsWith(l)) || 'en';
  }
  LANG = st.lang;
  // Standardnamen lokalisiert setzen
  Store.data.lists.forEach(l => { if (!l.name) l.name = t('defaultList'); });
  Store.data.plans.forEach(p => p.buckets.forEach(b => { if (!b.name) b.name = t('defaultBucket'); }));
  App.applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => App.applyTheme());
  $('#search').addEventListener('input', e => { App.state.query = e.target.value.toLowerCase(); App.render(); $('#search').focus(); });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && /^[1-5]$/.test(e.key)) { App.state.view = NAV[+e.key - 1][0]; App.closeDetails(); App.render(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') { $('#search').focus(); e.preventDefault(); }
  });
  Store.save();
  App.render();
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  Reminders.start();
  setInterval(() => { if (App.state.view === 'calendar') App.render(); }, 5 * 60000);
})();
