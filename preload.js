/**
 * TaskSpace – preload script.
 *
 * Runs before the user interface is loaded, in an isolated context that can
 * talk to the main process. It exposes a deliberately small API as
 * `window.api` so the renderer can load/save data and open file dialogs
 * without having any direct access to Node.js or the file system.
 * Every function returns a Promise (ipcRenderer.invoke).
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  /** Loads the stored data object (null on first start). */
  load: () => ipcRenderer.invoke('data:load'),
  /** Persists the complete data object. */
  save: (data) => ipcRenderer.invoke('data:save', data),
  /** Opens a save dialog; opts = { name, content, filters }. */
  exportFile: (opts) => ipcRenderer.invoke('file:export', opts),
  /** Opens a file dialog and returns the file's text; opts = { filters }. */
  importFile: (opts) => ipcRenderer.invoke('file:import', opts),
  /** Returns the operating system locale, e.g. "de-DE". */
  locale: () => ipcRenderer.invoke('app:locale'),
  /** Returns the application version, e.g. "1.0.2". */
  version: () => ipcRenderer.invoke('app:version'),
  /** Checks GitHub for a newer release; resolves to { current, latest, newer, page, download, … }. */
  checkUpdates: () => ipcRenderer.invoke('update:check'),
  /** Opens a GitHub download / release page in the browser. */
  openDownload: (url) => ipcRenderer.invoke('update:open', url),
  /** External accounts: the renderer only ever receives the public part
   *  (no passwords or tokens), see lib/accounts.js. */
  accounts: {
    list: () => ipcRenderer.invoke('accounts:list'),
    addBasic: (opts) => ipcRenderer.invoke('accounts:addBasic', opts),
    addOAuth: (opts) => ipcRenderer.invoke('accounts:addOAuth', opts),
    remove: (id) => ipcRenderer.invoke('accounts:remove', id),
    /** HTTP request with the account's credentials: { accountId, url, method, headers, body }. */
    request: (opts) => ipcRenderer.invoke('accounts:request', opts),
    oauthReady: (overrides) => ipcRenderer.invoke('accounts:oauthReady', overrides)
  },
  /** Tells the main process the UI language so the menus are translated. */
  setLanguage: (lang) => ipcRenderer.invoke('app:setLanguage', lang),
  /** Registers a callback for commands chosen in the application menu. */
  onMenu: (callback) => ipcRenderer.on('menu:action', (_e, action) => callback(action))
});
