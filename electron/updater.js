const { app, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');

let mainWindow = null;
let updateStatus = {
  state: 'idle',
  currentVersion: app.getVersion(),
  message: 'Screen Share está atualizado.'
};

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.allowPrerelease = false;

function sendStatus(nextStatus) {
  updateStatus = { ...updateStatus, ...nextStatus, currentVersion: app.getVersion() };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update:status', updateStatus);
  }
  return updateStatus;
}

function initializeUpdater(window) {
  mainWindow = window;

  autoUpdater.on('checking-for-update', () => sendStatus({
    state: 'checking',
    message: 'Procurando uma nova versão…'
  }));
  autoUpdater.on('update-available', (info) => sendStatus({
    state: 'available',
    version: info.version,
    message: `Versão ${info.version} disponível.`
  }));
  autoUpdater.on('update-not-available', () => sendStatus({
    state: 'idle',
    version: null,
    message: 'Screen Share está atualizado.'
  }));
  autoUpdater.on('download-progress', (progress) => sendStatus({
    state: 'downloading',
    percent: Math.round(progress.percent),
    message: `Baixando atualização · ${Math.round(progress.percent)}%`
  }));
  autoUpdater.on('update-downloaded', (info) => sendStatus({
    state: 'downloaded',
    version: info.version,
    percent: 100,
    message: 'Atualização pronta. Reinicie para instalar.'
  }));
  autoUpdater.on('error', (error) => sendStatus({
    state: 'error',
    message: friendlyUpdateError(error)
  }));

  window.webContents.once('did-finish-load', () => {
    sendStatus(app.isPackaged
      ? { state: 'idle', message: 'Atualizações automáticas pelo GitHub.' }
      : { state: 'development', message: 'Atualizações disponíveis somente no aplicativo instalado.' });
    if (app.isPackaged) setTimeout(() => checkForUpdates(false), 2600);
  });
}

function registerUpdaterIpc() {
  ipcMain.handle('update:get-status', () => updateStatus);
  ipcMain.handle('update:check', () => checkForUpdates(true));
  ipcMain.handle('update:download', () => downloadUpdate());
  ipcMain.handle('update:install', () => installUpdate());
}

async function checkForUpdates() {
  if (!app.isPackaged) {
    return sendStatus({ state: 'development', message: 'A verificação funciona no Screen Share instalado.' });
  }
  try {
    await autoUpdater.checkForUpdates();
    return updateStatus;
  } catch (error) {
    return sendStatus({ state: 'error', message: friendlyUpdateError(error) });
  }
}

async function downloadUpdate() {
  if (updateStatus.state !== 'available') return updateStatus;
  try {
    await autoUpdater.downloadUpdate();
    return updateStatus;
  } catch (error) {
    return sendStatus({ state: 'error', message: friendlyUpdateError(error) });
  }
}

function installUpdate() {
  if (updateStatus.state !== 'downloaded') return updateStatus;
  setImmediate(() => autoUpdater.quitAndInstall(false, true));
  return sendStatus({ state: 'installing', message: 'Reiniciando para instalar…' });
}

function friendlyUpdateError(error) {
  const detail = String(error?.message || error || 'erro desconhecido');
  if (/404|latest\.yml|Cannot find/i.test(detail)) {
    return 'Nenhuma versão publicada foi encontrada no GitHub.';
  }
  if (/net::|ENOTFOUND|ETIMEDOUT|internet|network/i.test(detail)) {
    return 'Não foi possível consultar o GitHub. Verifique sua internet.';
  }
  return 'Não foi possível verificar atualizações agora.';
}

module.exports = { initializeUpdater, registerUpdaterIpc };
