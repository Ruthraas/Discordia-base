const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, desktopCapturer, ipcMain } = require('electron');

app.whenReady().then(async () => {
  let copiedText = '';
  ipcMain.handle('network:radmin-info', () => ({ ip: null, port: 3210 }));
  ipcMain.handle('app:version', () => '0.4.2');
  ipcMain.handle('update:get-status', () => ({ state: 'development', currentVersion: '0.4.2' }));
  ipcMain.handle('clipboard:write-text', (_event, value) => {
    copiedText = value;
    return true;
  });
  const window = new BrowserWindow({
    width: 1280,
    height: 780,
    show: false,
    backgroundColor: '#111318',
    webPreferences: {
      preload: path.join(__dirname, '..', 'electron', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      offscreen: true,
      backgroundThrottling: false
    }
  });

  await window.loadFile(path.join(__dirname, '..', 'client', 'index.html'));
  const artifactsDirectory = path.join(__dirname, '..', 'artifacts');
  fs.mkdirSync(artifactsDirectory, { recursive: true });
  await new Promise((resolve) => setTimeout(resolve, 1300));
  const splashImage = await window.webContents.capturePage();
  const splashPath = path.join(artifactsDirectory, 'splash.png');
  fs.writeFileSync(splashPath, splashImage.toPNG());

  await new Promise((resolve) => setTimeout(resolve, 900));
  const image = await window.webContents.capturePage();
  const screenshotPath = path.join(artifactsDirectory, 'login.png');
  fs.writeFileSync(screenshotPath, image.toPNG());
  await window.webContents.executeJavaScript("document.querySelector('#join-mode-button').click()");
  await new Promise((resolve) => setTimeout(resolve, 250));
  const credentialsImage = await window.webContents.capturePage();
  const credentialsPath = path.join(artifactsDirectory, 'login-credentials.png');
  fs.writeFileSync(credentialsPath, credentialsImage.toPNG());

  await window.webContents.executeJavaScript(`(() => {
    state.user = { id: 'owner', username: 'Arthur' };
    state.groups = [{ id: 'grupo-1', name: 'Madrugada', inviteCode: 'A1B2C3D4E5', ownerId: 'owner' }];
    state.activeGroup = state.groups[0];
    state.participants = [
      { id: 'owner', username: 'Arthur', sharing: false },
      { id: 'luna', username: 'Luna', sharing: true, sourceName: 'Cyberpunk 2077', shareQuality: 'Fluida · 1080p 60', sharingAudio: true },
      { id: 'nox', username: 'Nox', sharing: true, sourceName: 'Tela principal', shareQuality: 'Nítida · 1080p 30', sharingAudio: false },
      { id: 'bia', username: 'Bia', sharing: false }
    ];
    document.querySelector('#auth-view').classList.add('hidden');
    document.querySelector('#app-view').classList.remove('hidden');
    document.querySelector('#empty-state').classList.add('hidden');
    document.querySelector('#room-view').classList.remove('hidden');
    document.querySelector('#profile-name').textContent = state.user.username;
    document.querySelector('#profile-avatar').textContent = 'A';
    document.querySelector('#group-title').textContent = state.activeGroup.name;
    document.querySelector('#group-subtitle').textContent = 'CONVITE A1B2C3D4E5';
    document.querySelector('#copy-invite-button').classList.remove('hidden');
    document.querySelector('#manage-group-button').classList.remove('hidden');
    renderGroups();
    renderParticipants();
    renderStreamGrid();
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 300));
  await window.webContents.executeJavaScript("document.querySelector('#copy-invite-button').click()");
  await new Promise((resolve) => setTimeout(resolve, 50));
  if (copiedText !== 'A1B2C3D4E5') throw new Error(`Convite copiado incorretamente: ${copiedText}`);
  const studioImage = await window.webContents.capturePage();
  const studioPath = path.join(artifactsDirectory, 'studio.png');
  fs.writeFileSync(studioPath, studioImage.toPNG());

  await window.webContents.executeJavaScript("document.querySelector('#compact-sidebar-button').click()");
  await new Promise((resolve) => setTimeout(resolve, 250));
  const compactImage = await window.webContents.capturePage();
  const compactPath = path.join(artifactsDirectory, 'studio-compact.png');
  fs.writeFileSync(compactPath, compactImage.toPNG());
  await window.webContents.executeJavaScript("document.querySelector('#compact-sidebar-button').click()");

  await window.webContents.executeJavaScript(`(() => {
    const makeThumbnail = (label, color) => {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 180;
      const context = canvas.getContext('2d');
      context.fillStyle = color;
      context.fillRect(0, 0, 320, 180);
      context.fillStyle = '#dfe5df';
      context.font = '20px Segoe UI';
      context.fillText(label, 22, 94);
      return canvas.toDataURL();
    };
    state.captureSources = [
      { id: 'screen:1', kind: 'screen', name: 'Tela principal', thumbnail: makeThumbnail('Tela principal', '#151a20') },
      { id: 'screen:2', kind: 'screen', name: 'Segundo monitor', thumbnail: makeThumbnail('Segundo monitor', '#1b1924') },
      { id: 'window:1', kind: 'window', name: 'Discordia', thumbnail: makeThumbnail('Discordia', '#101810') }
    ];
    state.captureKind = 'screen';
    renderCaptureSources();
    selectCaptureSource(state.captureSources[0]);
    openModal(elements.sourceModal);
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 200));
  const sourceImage = await window.webContents.capturePage();
  const sourcePath = path.join(artifactsDirectory, 'broadcast-settings.png');
  fs.writeFileSync(sourcePath, sourceImage.toPNG());
  const uiState = await window.webContents.executeJavaScript(`({
    splash: document.querySelector('#splash-view').className,
    auth: document.querySelector('#auth-view').className,
    app: document.querySelector('#app-view').className,
    credentials: document.querySelector('#auth-credentials').className,
    hasUser: Boolean(localStorage.getItem('discordia-session'))
  })`);

  const sources = await desktopCapturer.getSources({
    types: ['screen', 'window'],
    thumbnailSize: { width: 0, height: 0 }
  });
  console.log(JSON.stringify({ splashPath, screenshotPath, credentialsPath, studioPath, compactPath, sourcePath, captureSourcesFound: sources.length, copiedText, uiState }));
  window.destroy();
  app.quit();
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
