/**
 * TaskSpace – Electron main process.
 *
 * Responsibilities:
 *  - create the application window and (on macOS) the native menu,
 *  - persist all application data as a single JSON file in the user's
 *    data directory (see `dataFile()`),
 *  - provide native file dialogs for import / export,
 *  - check GitHub for a newer release (lib/updates.js),
 *  - manage external accounts – Microsoft, Google, iCloud, CalDAV, iCalendar
 *    subscriptions – and perform their authenticated requests (lib/accounts.js),
 *  - build the native application menu and the text-field context menu in
 *    the language chosen inside the app (not the operating system language).
 *
 * The renderer never gets direct Node.js access (contextIsolation is on and
 * nodeIntegration is off). It talks to this process only through the small
 * IPC API that preload.js exposes as `window.api`.
 */
const { app, BrowserWindow, ipcMain, dialog, Menu, nativeImage, shell } = require('electron');
const path = require('path');
const fs = require('fs');
// The same translation table the user interface uses (src/i18n.js exports
// it for Node.js), so menu labels always match the in-app language.
const { I18N } = require('./src/i18n.js');
const updates = require('./lib/updates.js');
const accounts = require('./lib/accounts.js');

/** Language of the menus; updated by the renderer via 'app:setLanguage'. */
let menuLang = 'en';

/** Translates a key for the menus, with English and the key as fallbacks. */
const tr = (key) => (I18N[menuLang] && I18N[menuLang][key]) || I18N.en[key] || key;

/**
 * Absolute path of the data file, e.g.
 *  - Linux:   ~/.config/TaskSpace/taskspace-data.json
 *  - macOS:   ~/Library/Application Support/TaskSpace/taskspace-data.json
 *  - Windows: %APPDATA%\TaskSpace\taskspace-data.json
 */
const dataFile = () => path.join(app.getPath('userData'), 'taskspace-data.json');

/** The single application window (TaskSpace is a one-window app). */
let win;

/** Creates the main window and loads the user interface. */
function createWindow() {
  // Windows prefers .ico files for the taskbar; the other platforms use PNG.
  const iconPath = path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 960, minHeight: 600,
    title: 'TaskSpace',
    // Matches the light theme background so there is no white flash on start.
    backgroundColor: '#FFF8F0',
    icon: fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,   // renderer and preload run in separate JS worlds
      nodeIntegration: false,   // no Node.js APIs in the renderer
      sandbox: true             // renderer runs in Chromium's OS-level sandbox
    }
  });

  buildMenu();
  installContextMenu(win);

  win.loadFile(path.join(__dirname, 'src', 'index.html'));
}

/** Sends a menu command to the renderer, which performs it (see app.js). */
const send = (action) => () => { if (win) win.webContents.send('menu:action', action); };

/**
 * Builds the application menu with labels in the current app language.
 *
 * Electron's predefined "roles" (copy, paste, quit …) normally take their
 * labels from the operating system language. Every item therefore gets an
 * explicit `label`, which overrides the role's default text while keeping
 * its native behaviour and keyboard shortcut.
 *
 * Linux and Windows show the menu bar inside the window; macOS shows it in
 * the global menu bar and additionally needs the application menu
 * ("TaskSpace") with About, Services, Hide and Quit.
 */
function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    // macOS only: the application menu, titled with the app name.
    ...(isMac ? [{
      label: app.name,
      submenu: [
        { label: tr('about'), click: send('about') },
        { label: tr('checkUpdates'), click: send('update:check') },
        { type: 'separator' },
        { label: tr('settings'), accelerator: 'Cmd+,', click: send('view:settings') },
        { type: 'separator' },
        { label: tr('services'), role: 'services' },
        { type: 'separator' },
        { label: tr('hide'), role: 'hide' },
        { label: tr('hideOthers'), role: 'hideOthers' },
        { label: tr('unhide'), role: 'unhide' },
        { type: 'separator' },
        { label: tr('quit'), role: 'quit' }
      ]
    }] : []),
    {
      label: tr('menuFile'),
      submenu: [
        { label: tr('newTask'), accelerator: 'CmdOrCtrl+N', click: send('new:task') },
        { label: tr('newEvent'), accelerator: 'CmdOrCtrl+Shift+N', click: send('new:event') },
        { label: tr('newCalendar'), click: send('new:calendar') },
        { label: tr('addAccount'), click: send('account:add') },
        { label: tr('syncNow'), accelerator: 'F5', click: send('sync:now') },
        { type: 'separator' },
        { label: tr('importIcs'), click: send('import:ics') },
        { label: tr('exportIcs'), click: send('export:ics') },
        { type: 'separator' },
        { label: tr('importData'), click: send('import:json') },
        { label: tr('exportData'), click: send('export:json') },
        // On macOS Settings and Quit live in the application menu instead.
        ...(isMac ? [] : [
          { type: 'separator' },
          { label: tr('settings'), accelerator: 'Ctrl+,', click: send('view:settings') },
          { type: 'separator' },
          { label: tr('quit'), role: 'quit', accelerator: 'Ctrl+Q' }
        ])
      ]
    },
    {
      label: tr('menuEdit'),
      submenu: [
        { label: tr('undo'), role: 'undo' },
        { label: tr('redo'), role: 'redo' },
        { type: 'separator' },
        { label: tr('cut'), role: 'cut' },
        { label: tr('copy'), role: 'copy' },
        { label: tr('paste'), role: 'paste' },
        { label: tr('selectAll'), role: 'selectAll' }
      ]
    },
    {
      label: tr('menuView'),
      submenu: [
        // Same shortcuts as in the app itself (Ctrl/Cmd+1…5).
        { label: tr('tasks'), accelerator: 'CmdOrCtrl+1', click: send('view:tasks') },
        { label: tr('calendar'), accelerator: 'CmdOrCtrl+2', click: send('view:calendar') },
        { label: tr('planner'), accelerator: 'CmdOrCtrl+3', click: send('view:planner') },
        { label: tr('projects'), accelerator: 'CmdOrCtrl+4', click: send('view:projects') },
        { label: tr('settings'), accelerator: 'CmdOrCtrl+5', click: send('view:settings') },
        { type: 'separator' },
        { label: tr('resetZoom'), role: 'resetZoom' },
        { label: tr('zoomIn'), role: 'zoomIn' },
        { label: tr('zoomOut'), role: 'zoomOut' },
        { type: 'separator' },
        { label: tr('toggleFullscreen'), role: 'togglefullscreen' },
        { type: 'separator' },
        { label: tr('reload'), role: 'reload' },
        { label: tr('toggleDevTools'), role: 'toggleDevTools' }
      ]
    },
    {
      label: tr('menuWindow'),
      submenu: [
        { label: tr('minimize'), role: 'minimize' },
        ...(isMac ? [{ label: tr('windowZoom'), role: 'zoom' }, { type: 'separator' }, { label: tr('front'), role: 'front' }]
                  : [{ label: tr('closeWindow'), role: 'close' }])
      ]
    },
    {
      label: tr('menuHelp'),
      // "help" role: macOS adds its menu search field to this menu.
      role: 'help',
      submenu: [
        { label: tr('checkUpdates'), click: send('update:check') },
        { type: 'separator' },
        { label: tr('about'), click: send('about') }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/**
 * Right-click menu for text fields and selected text (Cut / Copy / Paste /
 * Select all), translated like the application menu. Electron shows no
 * context menu at all by default.
 */
function installContextMenu(w) {
  w.webContents.on('context-menu', (_e, params) => {
    const items = [];
    if (params.isEditable) {
      items.push(
        { label: tr('undo'), role: 'undo', enabled: params.editFlags.canUndo },
        { label: tr('redo'), role: 'redo', enabled: params.editFlags.canRedo },
        { type: 'separator' },
        { label: tr('cut'), role: 'cut', enabled: params.editFlags.canCut },
        { label: tr('copy'), role: 'copy', enabled: params.editFlags.canCopy },
        { label: tr('paste'), role: 'paste', enabled: params.editFlags.canPaste },
        { type: 'separator' },
        { label: tr('selectAll'), role: 'selectAll' });
    } else if (params.selectionText) {
      items.push({ label: tr('copy'), role: 'copy' });
    }
    if (items.length) Menu.buildFromTemplate(items).popup({ window: w });
  });
}

/* ---------------------------------------------------------------------------
 * IPC handlers – the only functionality the renderer can request.
 * ------------------------------------------------------------------------- */

/** Returns the stored data object, or null on first start / unreadable file. */
ipcMain.handle('data:load', () => {
  try { return JSON.parse(fs.readFileSync(dataFile(), 'utf8')); } catch { return null; }
});

/**
 * Saves the complete data object. The file is first written to a temporary
 * file and then renamed, which is atomic on all supported file systems: a
 * crash during saving can never leave a half-written data file behind.
 */
ipcMain.handle('data:save', (_e, data) => {
  const tmp = dataFile() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, dataFile());
  return true;
});

/**
 * Shows a "Save as" dialog and writes `content` to the chosen file.
 * Resolves to true if a file was written, false if the user cancelled.
 */
ipcMain.handle('file:export', async (_e, { name, content, filters }) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: name, filters });
  if (r.canceled || !r.filePath) return false;
  fs.writeFileSync(r.filePath, content, 'utf8');
  return true;
});

/** Shows an "Open" dialog and returns the file's text, or null if cancelled. */
ipcMain.handle('file:import', async (_e, { filters }) => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters });
  if (r.canceled || !r.filePaths.length) return null;
  return fs.readFileSync(r.filePaths[0], 'utf8');
});

/** Application version from package.json. */
ipcMain.handle('app:version', () => app.getVersion());

/** Asks GitHub whether a newer TaskSpace release exists (see lib/updates.js). */
ipcMain.handle('update:check', () => updates.checkForUpdates());

/**
 * Opens a download or release page in the default browser. Only GitHub URLs
 * are accepted, so the renderer cannot open arbitrary programs or links.
 */
ipcMain.handle('update:open', (_e, url) => {
  if (/^https:\/\/(github\.com|objects\.githubusercontent\.com)\//.test(url)) shell.openExternal(url);
  return true;
});

/* External accounts (see lib/accounts.js). Errors are passed to the renderer
 * as rejected promises with the original message. */
ipcMain.handle('accounts:list', () => accounts.list());
ipcMain.handle('accounts:addBasic', (_e, opts) => accounts.addBasic(opts));
ipcMain.handle('accounts:addOAuth', (_e, opts) => accounts.addOAuth(opts));
ipcMain.handle('accounts:remove', (_e, id) => accounts.remove(id));
ipcMain.handle('accounts:request', (_e, opts) => accounts.request(opts));
ipcMain.handle('accounts:oauthReady', (_e, overrides) => accounts.oauthReady(overrides));

/** Operating system locale (e.g. "de-DE"), used to pick the initial language. */
ipcMain.handle('app:locale', () => app.getLocale());

/**
 * Called by the renderer at start-up and whenever the user changes the
 * language: rebuilds the menus so they appear in the same language.
 */
ipcMain.handle('app:setLanguage', (_e, lang) => {
  if (I18N[lang] && lang !== menuLang) { menuLang = lang; buildMenu(); }
  return true;
});

/* ---------------------------------------------------------------------------
 * Application life cycle
 * ------------------------------------------------------------------------- */

app.whenReady().then(() => {
  // Until the renderer reports the saved language, use the OS language if
  // TaskSpace supports it (avoids an English menu flashing on first start).
  const os = app.getLocale().slice(0, 2).toLowerCase();
  if (I18N[os]) menuLang = os;
  createWindow();
  // macOS: clicking the dock icon re-opens a window if none is open.
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

// Quit when the window is closed – except on macOS, where apps conventionally
// stay active until the user quits explicitly with Cmd+Q.
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
