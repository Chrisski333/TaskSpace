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
  locale: () => ipcRenderer.invoke('app:locale')
});
