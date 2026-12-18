/**
 * TaskSpace – application shell.
 *
 * Every view (tasks, calendar, …) is a plain object with this interface:
 *   title()          → heading text (optional, defaults to the nav label)
 *   sub(el)          → fills the left sidebar below the main navigation
 *   toolbar(el)      → fills the toolbar in the header
 *   render(el)       → renders the main content
 *   searchable       → show the search field
 *   keepScroll       → preserve the scroll position across re-renders
 *
 * The UI is re-rendered completely after each change (`App.refresh()`); with
 * the amount of data a personal planner holds this is fast and keeps the code
 * simple, because no view has to patch the DOM incrementally.
 */
/** View registry, keyed by the id used in App.state.view. */
const Views = { tasks: TasksView, calendar: CalendarView, planner: PlannerView, projects: ProjectsView, settings: SettingsView };
/** Main navigation: [view id, icon name (icons.js), translation key]. Order = Ctrl/Cmd+1…5. */
const NAV = [
  ['tasks', 'tasks', 'tasks'],
  ['calendar', 'calendar', 'calendar'],
  ['planner', 'planner', 'planner'],
  ['projects', 'projects', 'projects'],
  ['settings', 'settings', 'settings']
];

const App = {
  /** Transient UI state (selected view, filters, selection). Not persisted. */
  state: { view: 'tasks', query: '' },
  /** Application version from package.json (provided by the main process). */
  version: '',
  /** Re-renders navigation, sidebar, toolbar and the active view. */
  render() {
    const s = this.state, v = Views[s.view];
    document.documentElement.lang = LANG;
    $('#nav').innerHTML = '';
    NAV.forEach(([id, ico, key]) => {
      const a = h(`<a class="${s.view === id ? 'active' : ''}">${icon(ico, 20)}${esc(t(key))}</a>`);
      a.onclick = () => this.go(id);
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
  /** Saves the data and re-renders – call after every data change. */
  refresh() { Store.save(); this.render(); },
  /** Opens the right-hand details pane and lets `fill` populate it. */
  openDetails(fill) { const d = $('#details'); d.classList.remove('hidden'); d.innerHTML = ''; fill(d); },
  closeDetails() { $('#details').classList.add('hidden'); $('#details').innerHTML = ''; },
  /** Switches the UI language and tells the main process to translate the menus. */
  setLanguage(lang) {
    Store.data.settings.lang = LANG = lang;
    window.api?.setLanguage?.(lang);
  },
  /** Navigates to a view (used by the sidebar, shortcuts and the menu). */
  go(view) { this.state.view = view; this.state.query = ''; $('#search').value = ''; this.closeDetails(); this.render(); },
  /**
   * Executes a command chosen in the native application menu (main.js).
   * Commands are plain strings such as "view:calendar" or "new:event".
   */
  async menu(action) {
    const [kind, arg] = action.split(':');
    if (kind === 'view') return this.go(arg);
    switch (action) {
      case 'new:task': { this.go('tasks'); const inp = $('.add-task input'); if (inp) inp.focus(); return; }
      case 'new:event': this.go('calendar'); return CalendarView.edit(null, CalendarView.date);
      case 'new:calendar': this.go('calendar'); return CalendarView.editCalendar(null);
      case 'import:ics': return SettingsView.importIcs();
      case 'export:ics': return SettingsView.exportIcs();
      case 'import:json': return SettingsView.importJson();
      case 'export:json': return SettingsView.exportJson();
      case 'about': this.go('settings'); return $('#about')?.scrollIntoView();
      case 'update:check': return this.checkUpdates(true);
      case 'account:add': this.go('settings'); return SettingsView.addAccount();
      case 'sync:now': return Sync.syncAll();
    }
  },
  /**
   * Checks GitHub for a newer version (lib/updates.js).
   * interactive = true: started by the user – always report the result
   * (also "up to date" and errors). Otherwise (automatic check at start-up)
   * only a newer version is announced, in a banner above the content.
   */
  async checkUpdates(interactive = false) {
    const out = $('#update-result');
    if (interactive && out) out.textContent = t('checking');
    let info;
    try { info = await window.api.checkUpdates(); }
    catch (e) {
      if (interactive) { const msg = `${t('updateError')}: ${e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}`; if ($('#update-result')) $('#update-result').textContent = msg; else toast(msg); }
      return;
    }
    if (!info.newer) { if (interactive) { if ($('#update-result')) $('#update-result').textContent = t('upToDate'); else toast(t('upToDate')); } return; }
    // Banner with download and release-notes buttons.
    $('#update-banner')?.remove();
    const b = h(`<div id="update-banner">${icon('update')}<span>${esc(t('updateAvailable').replace('{v}', info.latest))}</span></div>`);
    b.appendChild(btn(icon('download') + ' ' + esc(t('download')), () => window.api.openDownload(info.download), 'primary'));
    b.appendChild(btn(esc(t('releaseNotes')), () => window.api.openDownload(info.page)));
    b.appendChild(btn(icon('close', 14), () => b.remove(), 'icon'));
    $('#main').insertBefore(b, $('#view'));
    if ($('#update-result')) $('#update-result').textContent = t('updateAvailable').replace('{v}', info.latest);
  },
  /** Spinning sync symbol in the header while a synchronisation runs. */
  syncIndicator(on) {
    let el = $('#sync-ind');
    if (!el) { el = h(`<span id="sync-ind" title="${esc(t('syncing'))}">${icon('sync')}</span>`); $('#topbar').appendChild(el); }
    el.classList.toggle('on', on);
  },
  /** Applies light/dark theme; "system" follows the OS preference. */
  applyTheme() {
    const th = Store.data.settings.theme;
    const dark = th === 'dark' || (th === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }
};

/** Start-up: load data, choose language and theme, wire global events. */
(async function init() {
  await Store.load();
  const st = Store.data.settings;
  if (!st.lang) {
    // First start: use the operating system language if it is supported.
    let loc = 'en'; try { loc = (await window.api.locale()) || navigator.language; } catch { loc = navigator.language; }
    st.lang = Object.keys(I18N).find(l => loc.toLowerCase().startsWith(l)) || 'en';
  }
  App.setLanguage(st.lang);
  try { App.version = await window.api.version(); } catch { App.version = ''; }
  // Commands from the native application menu.
  window.api?.onMenu?.(action => App.menu(action));
  // Give the default list and bucket a name in the user's language.
  Store.data.lists.forEach(l => { if (!l.name) l.name = t('defaultList'); });
  Store.data.calendars.forEach(c => { if (!c.name) c.name = t('defaultCalendar'); });
  Store.data.plans.forEach(p => p.buckets.forEach(b => { if (!b.name) b.name = t('defaultBucket'); }));
  App.applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => App.applyTheme());
  $('#search').addEventListener('input', e => { App.state.query = e.target.value.toLowerCase(); App.render(); $('#search').focus(); });
  // Keyboard shortcuts: Ctrl/Cmd+1…5 switches views, Ctrl/Cmd+F focuses search.
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && /^[1-5]$/.test(e.key)) { App.go(NAV[+e.key - 1][0]); e.preventDefault(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') { $('#search').focus(); e.preventDefault(); }
  });
  Store.save();
  App.render();
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  Reminders.start();
  // External accounts: initial and periodic synchronisation.
  Sync.init();
  // Automatic update check a few seconds after start (can be switched off).
  if (st.autoUpdateCheck !== false) setTimeout(() => App.checkUpdates(false), 5000);
  // Keep the calendar's "now" line current.
  setInterval(() => { if (App.state.view === 'calendar') App.render(); }, 5 * 60000);
})();
