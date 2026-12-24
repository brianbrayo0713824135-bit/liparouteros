const { contextBridge, ipcRenderer } = require('electron');

const api = {
  discover: () => ipcRenderer.invoke('discover'),
  catalogue: () => ipcRenderer.invoke('catalogue'),
  inspect: (ip) => ipcRenderer.invoke('inspect', ip),
  backup: (payload) => ipcRenderer.invoke('backup', payload),
  install: (payload) => ipcRenderer.invoke('install', payload),
  logs: () => ipcRenderer.invoke('logs'),
  logTail: (file) => ipcRenderer.invoke('log-tail', file),
  systemInfo: () => ipcRenderer.invoke('system-info'),
  onLog: (cb) => {
    const listener = (_e, line) => cb(line);
    ipcRenderer.on('log', listener);
    return () => ipcRenderer.removeListener('log', listener);
  },
};

contextBridge.exposeInMainWorld('lipa', api);