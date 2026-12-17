const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  load: () => ipcRenderer.invoke('data:load'),
  save: (data) => ipcRenderer.invoke('data:save', data),
  exportFile: (opts) => ipcRenderer.invoke('file:export', opts),
  importFile: (opts) => ipcRenderer.invoke('file:import', opts),
  locale: () => ipcRenderer.invoke('app:locale')
});
