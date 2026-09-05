const path = require('node:path');
const { app, BrowserWindow, clipboard, desktopCapturer, ipcMain, session } = require('electron');
const { findRadminIp, startEmbeddedServer, stopEmbeddedServer } = require('./host-server');
const { initializeUpdater, registerUpdaterIpc } = require('./updater');

let mainWindow;
let selectedCaptureSourceId = null;
let selectedCaptureAudio = false;
const embeddedServerPort = Number(process.env.DISCORDIA_PORT || 3210);

// O Discordia usa a LAN virtual confiável do Radmin VPN. O WebRTC precisa ver
// o endereço real do adaptador 26/8, em vez de substituí-lo por um nome mDNS.
app.commandLine.appendSwitch('disable-features', 'WebRtcHideLocalIpsWithMdns');
// Mantém a captura e as conexões WebRTC ativas quando a janela é minimizada.
app.commandLine.appendSwitch('disable-renderer-backgrounding');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 780,
    minWidth: 940,
    minHeight: 620,
    backgroundColor: '#0d0d0f',
    title: 'Discordia',
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0b0b0d',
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
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
      const selected = sources.find((source) => source.id === selectedCaptureSourceId);
      callback(selected
        ? { video: selected, ...(selectedCaptureAudio && process.platform === 'win32' ? { audio: 'loopback' } : {}) }
        : {});
    } catch {
      callback({});
    }
  });

  ipcMain.handle('capture:list-sources', async () => {
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: true
    });

    return sources.map((source) => ({
      id: source.id,
      name: source.name,
      kind: source.id.startsWith('screen:') ? 'screen' : 'window',
      thumbnail: source.thumbnail.toDataURL(),
      icon: source.appIcon ? source.appIcon.resize({ width: 24, height: 24 }).toDataURL() : null
    }));
  });

  ipcMain.handle('capture:select-source', (_event, sourceId, includeAudio = false) => {
    selectedCaptureSourceId = typeof sourceId === 'string' ? sourceId : null;
    selectedCaptureAudio = Boolean(includeAudio);
    return true;
  });

  ipcMain.handle('clipboard:write-text', (_event, value) => {
    const text = typeof value === 'string' ? value.slice(0, 256) : '';
    if (!text) return false;
    clipboard.writeText(text);
    return clipboard.readText() === text;
  });

  ipcMain.handle('network:radmin-info', () => ({ ip: findRadminIp(), port: embeddedServerPort }));
  ipcMain.handle('app:version', () => app.getVersion());

  ipcMain.handle('server:start', async () => {
    return startEmbeddedServer(app.getPath('userData'), { port: embeddedServerPort });
  });

  createWindow();
  registerUpdaterIpc();
  initializeUpdater(mainWindow);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  stopEmbeddedServer();
});
