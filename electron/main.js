const path = require('node:path');
const fs = require('node:fs/promises');
const { app, BrowserWindow, clipboard, desktopCapturer, dialog, globalShortcut, ipcMain, screen, session } = require('electron');
const QRCode = require('qrcode');
const { RemoteInputController } = require('./remote-control');
const { RecordingFiles } = require('./recordings');
const { pathToFileURL } = require('node:url');
const { initializeUpdater, registerUpdaterIpc } = require('./updater');

const useSystemCapturePicker = process.platform === 'linux' &&
  (process.env.XDG_SESSION_TYPE === 'wayland' || Boolean(process.env.WAYLAND_DISPLAY));
let mainWindow;
let selectedCaptureSourceId = null;
let selectedCaptureDisplayId = null;
let selectedCaptureAudio = false;
let remoteControlEnabled = false;
let pendingInviteUrl = findInviteUrl(process.argv);
const captureDisplayIds = new Map();
const remoteInput = new RemoteInputController();
const recordings = new RecordingFiles();
const applicationUrl = pathToFileURL(path.join(__dirname, '..', 'client', 'index.html')).href;
let remoteLeaseExpires = 0;
let quitAfterSaving = false;
let closeReady = false;
// Mantém a captura e as conexões WebRTC ativas quando a janela é minimizada.
app.commandLine.appendSwitch('disable-renderer-backgrounding');

const hasSingleInstanceLock = process.env.DISCORDIA_SMOKE_TEST === '1' || app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    receiveInviteUrl(findInviteUrl(argv));
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  app.on('open-url', (event, url) => {
    event.preventDefault();
    receiveInviteUrl(url);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 780,
    minWidth: 940,
    minHeight: 620,
    backgroundColor: '#0d0d0f',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    title: 'Screen Share',
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      // Let the header show through instead of painting a fixed dark rectangle.
      color: 'rgba(0, 0, 0, 0)',
      symbolColor: '#77777c',
      height: 38
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'client', 'index.html'));
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url !== applicationUrl) event.preventDefault();
  });
  mainWindow.webContents.on('render-process-gone', disableRemoteControl);
  mainWindow.webContents.on('did-start-loading', disableRemoteControl);
  mainWindow.on('close', (event) => {
    if (recordings.files.size && !closeReady) {
      event.preventDefault();
      mainWindow.webContents.send('shortcut:action', 'finish-recordings');
    }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  if (!hasSingleInstanceLock) return;
  // All privileged handlers accept only this application's top frame.
  const originalHandle = ipcMain.handle.bind(ipcMain);
  ipcMain.handle = (channel, handler) => originalHandle(channel, (event, ...args) => {
    if (event.sender !== mainWindow?.webContents || event.senderFrame !== event.sender.mainFrame ||
        event.senderFrame.url !== applicationUrl) throw new Error('Origem IPC não autorizada.');
    return handler(event, ...args);
  });
  if (process.env.DISCORDIA_SMOKE_TEST !== '1') registerProtocol();
  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    return webContents === mainWindow?.webContents && ['media', 'display-capture', 'notifications'].includes(permission);
  });
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(webContents === mainWindow?.webContents && ['media', 'display-capture', 'notifications'].includes(permission));
  });
  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    if (!request.frame || request.frame !== mainWindow?.webContents.mainFrame || request.frame.url !== applicationUrl) {
      callback({});
      return;
    }
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
      if (useSystemCapturePicker) {
        callback(sources.length === 1 ? { video: sources[0] } : {});
        return;
      }
      const selected = sources.find((source) => source.id === selectedCaptureSourceId);
      callback(selected
        ? { video: selected, ...(selectedCaptureAudio && process.platform === 'win32' ? { audio: 'loopback' } : {}) }
        : {});
    } catch {
      callback({});
    }
  });

  ipcMain.handle('capture:uses-system-picker', () => useSystemCapturePicker);

  ipcMain.handle('capture:list-sources', async () => {
    if (useSystemCapturePicker) return [];
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: true
    });

    captureDisplayIds.clear();
    return sources.map((source) => {
      captureDisplayIds.set(source.id, source.display_id || null);
      return {
        id: source.id,
        name: source.name,
        kind: source.id.startsWith('screen:') ? 'screen' : 'window',
        displayId: source.display_id || null,
        thumbnail: source.thumbnail.toDataURL(),
        icon: source.appIcon ? source.appIcon.resize({ width: 24, height: 24 }).toDataURL() : null
      };
    });
  });

  ipcMain.handle('capture:select-source', (_event, sourceId, includeAudio = false) => {
    selectedCaptureSourceId = typeof sourceId === 'string' ? sourceId : null;
    selectedCaptureDisplayId = captureDisplayIds.get(selectedCaptureSourceId) || null;
    selectedCaptureAudio = Boolean(includeAudio);
    disableRemoteControl();
    return true;
  });

  ipcMain.handle('clipboard:write-text', (_event, value) => {
    const text = typeof value === 'string' ? value.slice(0, 256) : '';
    if (!text) return false;
    clipboard.writeText(text);
    return clipboard.readText() === text;
  });

  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('invite:get-pending', () => {
    const value = pendingInviteUrl;
    pendingInviteUrl = null;
    return value;
  });
  ipcMain.handle('invite:qr', async (_event, value) => {
    const text = typeof value === 'string' ? value.slice(0, 500) : '';
    if (!text) return null;
    return QRCode.toDataURL(text, { width: 260, margin: 1, color: { dark: '#111113', light: '#deded8' } });
  });
  ipcMain.handle('file:save', async (_event, payload = {}) => {
    const defaultName = safeFileName(payload.defaultName || 'screen-share-export');
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath: path.join(app.getPath('downloads'), defaultName),
      filters: Array.isArray(payload.filters) ? payload.filters.slice(0, 4) : undefined
    });
    if (result.canceled || !result.filePath) return { ok: false, canceled: true };
    const content = typeof payload.text === 'string'
      ? Buffer.from(payload.text, 'utf8')
      : Buffer.from(payload.bytes || []);
    if (content.length > 1024 * 1024 * 1024) throw new Error('O arquivo ultrapassa o limite de 1 GB.');
    await fs.writeFile(result.filePath, content);
    return { ok: true, path: result.filePath };
  });
  ipcMain.handle('remote-control:set-enabled', (_event, enabled) => {
    remoteControlEnabled = Boolean(enabled) && process.platform === 'win32' &&
      Boolean(selectedCaptureSourceId?.startsWith('screen:')) && Boolean(selectedCaptureDisplayId);
    remoteLeaseExpires = Date.now() + 5_000;
    if (!remoteControlEnabled) disableRemoteControl();
    return remoteControlEnabled;
  });
  ipcMain.handle('remote-control:heartbeat', () => {
    if (remoteControlEnabled) remoteLeaseExpires = Date.now() + 5_000;
  });
  ipcMain.handle('remote-control:inject', (_event, input) => {
    if (!remoteControlEnabled || !selectedCaptureSourceId?.startsWith('screen:')) return false;
    const display = screen.getAllDisplays().find((item) => String(item.id) === String(selectedCaptureDisplayId));
    if (!display) { disableRemoteControl(); return false; }
    return remoteInput.send(input, screen.dipToScreenRect(null, display.bounds));
  });
  ipcMain.handle('recording:start', async (_event, name) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath: path.join(app.getPath('videos'), safeFileName(name || 'Screen Share.webm')),
      filters: [{ name: 'Vídeo WebM', extensions: ['webm'] }]
    });
    if (result.canceled) return null;
    return recordings.open(result.filePath);
  });
  ipcMain.handle('recording:append', (_event, id, bytes) => recordings.append(id, bytes));
  ipcMain.handle('recording:finish', (_event, id) => recordings.finish(id));
  ipcMain.handle('window:finish-close', async () => {
    await recordings.finishAll();
    closeReady = true;
    mainWindow?.close();
  });

  createWindow();
  if (process.env.DISCORDIA_SMOKE_TEST !== '1') registerGlobalShortcuts();
  registerUpdaterIpc();
  initializeUpdater(mainWindow);
  const remoteWatchdog = setInterval(() => {
    if (remoteControlEnabled && Date.now() > remoteLeaseExpires) {
      disableRemoteControl();
      mainWindow?.webContents.send('shortcut:action', 'revoke-control');
    }
  }, 1_000);
  remoteWatchdog.unref();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', (event) => {
  globalShortcut.unregisterAll();
  disableRemoteControl();
  if (!quitAfterSaving && recordings.files.size) {
    event.preventDefault();
    recordings.finishAll().finally(() => { quitAfterSaving = true; app.quit(); });
  }
});

function registerProtocol() {
  if (process.defaultApp && process.argv[1]) {
    app.setAsDefaultProtocolClient('discordia', process.execPath, [path.resolve(process.argv[1])]);
  } else {
    app.setAsDefaultProtocolClient('discordia');
  }
}

function registerGlobalShortcuts() {
  const shortcuts = {
    'CommandOrControl+Shift+S': 'toggle-share',
    'CommandOrControl+Shift+M': 'toggle-mute',
    'CommandOrControl+Shift+D': 'diagnostics',
    'CommandOrControl+Shift+X': 'revoke-control'
  };
  for (const [accelerator, action] of Object.entries(shortcuts)) {
    globalShortcut.register(accelerator, () => {
      if (action === 'revoke-control') disableRemoteControl();
      mainWindow?.webContents.send('shortcut:action', action);
    });
  }
}

function disableRemoteControl() {
  remoteControlEnabled = false;
  remoteInput.stop();
}

function findInviteUrl(argv = []) {
  return argv.find((value) => typeof value === 'string' && value.toLowerCase().startsWith('discordia://')) || null;
}

function receiveInviteUrl(url) {
  if (!url || !url.toLowerCase().startsWith('discordia://')) return;
  pendingInviteUrl = url.slice(0, 500);
  if (mainWindow && !mainWindow.webContents.isLoading()) {
    mainWindow.webContents.send('invite:received', pendingInviteUrl);
    pendingInviteUrl = null;
  }
}

function safeFileName(value) {
  return String(value).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').slice(0, 120) || 'screen-share-export';
}
