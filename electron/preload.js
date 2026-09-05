const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('discordiaDesktop', {
  listCaptureSources: () => ipcRenderer.invoke('capture:list-sources'),
  selectCaptureSource: (sourceId, includeAudio = false) => ipcRenderer.invoke('capture:select-source', sourceId, includeAudio),
  copyText: (value) => ipcRenderer.invoke('clipboard:write-text', value),
  getPendingInvite: () => ipcRenderer.invoke('invite:get-pending'),
  createInviteQr: (value) => ipcRenderer.invoke('invite:qr', value),
  saveFile: (payload) => ipcRenderer.invoke('file:save', payload),
  setRemoteControlEnabled: (enabled) => ipcRenderer.invoke('remote-control:set-enabled', enabled),
  injectRemoteInput: (input) => ipcRenderer.invoke('remote-control:inject', input),
  remoteControlHeartbeat: () => ipcRenderer.invoke('remote-control:heartbeat'),
  startRecording: (name) => ipcRenderer.invoke('recording:start', name),
  appendRecording: (id, bytes) => ipcRenderer.invoke('recording:append', id, bytes),
  finishRecording: (id) => ipcRenderer.invoke('recording:finish', id),
  finishClose: () => ipcRenderer.invoke('window:finish-close'),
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
  onInviteReceived: (callback) => {
    const listener = (_event, url) => callback(url);
    ipcRenderer.on('invite:received', listener);
    return () => ipcRenderer.removeListener('invite:received', listener);
  },
  onShortcut: (callback) => {
    const listener = (_event, action) => callback(action);
    ipcRenderer.on('shortcut:action', listener);
    return () => ipcRenderer.removeListener('shortcut:action', listener);
  },
  platform: process.platform
});
