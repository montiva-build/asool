const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('asool', {
  authStatus: () => ipcRenderer.invoke('auth:status'),
  setup: p => ipcRenderer.invoke('auth:setup', p),
  login: p => ipcRenderer.invoke('auth:login', p),
  reset: p => ipcRenderer.invoke('auth:reset', p),
  lock: () => ipcRenderer.invoke('auth:lock'),
  loadData: () => ipcRenderer.invoke('data:load'),
  saveData: d => ipcRenderer.invoke('data:save', d),
  addPhoto: buf => ipcRenderer.invoke('photo:add', buf),
  addVideo: p => ipcRenderer.invoke('video:add', p),
  deletePhoto: name => ipcRenderer.invoke('photo:delete', name),
  exportCsv: p => ipcRenderer.invoke('csv:export', p),
  aiKeyStatus: () => ipcRenderer.invoke('ai:key-status'),
  aiSetKey: p => ipcRenderer.invoke('ai:set-key', p),
  aiClearKey: () => ipcRenderer.invoke('ai:clear-key'),
  aiGenerate: p => ipcRenderer.invoke('ai:generate', p),
  openDataFolder: () => ipcRenderer.invoke('app:open-folder'),
  info: () => ipcRenderer.invoke('app:info')
});
