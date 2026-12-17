/**
 * TaskSpace – Electron main process.
 *
 * Responsibilities:
 *  - create the application window and (on macOS) the native menu,
 *  - persist all application data as a single JSON file in the user's
 *    data directory (see `dataFile()`),
 *  - provide native file dialogs for import / export.
 *
 * The renderer never gets direct Node.js access (contextIsolation is on and
 * nodeIntegration is off). It talks to this process only through the small
 * IPC API that preload.js exposes as `window.api`.
 */
const { app, BrowserWindow, ipcMain, dialog, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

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

  // macOS apps are expected to have an application menu (Quit, Copy/Paste…).
  // On Linux and Windows the app has its own navigation, so the menu bar is
  // removed to keep the window clean.
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([
    { role: 'appMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }
  ]) : null);

  win.loadFile(path.join(__dirname, 'src', 'index.html'));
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

/** Operating system locale (e.g. "de-DE"), used to pick the initial language. */
ipcMain.handle('app:locale', () => app.getLocale());

/* ---------------------------------------------------------------------------
 * Application life cycle
 * ------------------------------------------------------------------------- */

app.whenReady().then(() => {
  createWindow();
  // macOS: clicking the dock icon re-opens a window if none is open.
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

// Quit when the window is closed – except on macOS, where apps conventionally
// stay active until the user quits explicitly with Cmd+Q.
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
