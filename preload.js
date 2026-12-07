const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('deck', {
  state: () => ipcRenderer.invoke('state'),
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s)),
  add: (name) => ipcRenderer.invoke('add', name),
  remove: (id) => ipcRenderer.invoke('remove', id),
  rename: (id, name) => ipcRenderer.invoke('rename', id, name),
  nav: (id, action) => ipcRenderer.invoke('nav', id, action),
  zoom: (z) => ipcRenderer.invoke('zoom', z),
  lang: (code) => ipcRenderer.invoke('lang', code),
});
