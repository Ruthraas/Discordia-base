const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('discordiaDesktop', {
  listCaptureSources: () => ipcRenderer.invoke('capture:list-sources'),
  selectCaptureSource: (sourceId, includeAudio = false) => ipcRenderer.invoke('capture:select-source', sourceId, includeAudio),
  copyText: (value) => ipcRenderer.invoke('clipboard:write-text', value),
  getRadminInfo: () => ipcRenderer.invoke('network:radmin-info'),
  startServer: () => ipcRenderer.invoke('server:start'),
  getAppVersion: () => ipcRenderer.invoke('app:version'),
  getUpdateStatus: () => ipcRenderer.invoke('update:get-status'),
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateStatus: (callback) => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('update:status', listener);
    return () => ipcRenderer.removeListener('update:status', listener);
  },
  platform: process.platform
});
