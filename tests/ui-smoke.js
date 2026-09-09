const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { version } = require('../package.json');
const { app, BrowserWindow, desktopCapturer, ipcMain } = require('electron');

app.whenReady().then(async () => {
  let copiedText = '';
  ipcMain.handle('network:radmin-info', () => ({ ip: null, port: 3210 }));
  ipcMain.handle('app:version', () => version);
  ipcMain.handle('update:get-status', () => ({ state: 'development', currentVersion: version }));
  ipcMain.handle('invite:get-pending', () => null);
  ipcMain.handle('invite:qr', () => null);
  ipcMain.handle('remote-control:set-enabled', () => false);
  ipcMain.handle('remote-control:inject', () => false);
  ipcMain.handle('file:save', () => ({ ok: false, canceled: true }));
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
    state.serverUrl = 'http://26.10.20.30:3210';
    state.groups = [{ id: 'grupo-1', name: 'Madrugada', inviteCode: 'A1B2C3D4E5', ownerId: 'owner' }];
    state.activeGroup = state.groups[0];
    state.participants = [
      { id: 'owner', username: 'Arthur', sharing: false },
      { id: 'luna', username: 'Luna', sharing: true, sourceName: 'Cyberpunk 2077', shareQuality: 'Fluida · 1080p 60', sharingAudio: true, controlCapable: true },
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
  if (!copiedText.includes('discordia://join?host=26.10.20.30&code=A1B2C3D4E5')) throw new Error(`Convite copiado incorretamente: ${copiedText}`);
  const studioImage = await window.webContents.capturePage();
  const studioPath = path.join(artifactsDirectory, 'studio.png');
  fs.writeFileSync(studioPath, studioImage.toPNG());

  await window.webContents.executeJavaScript(`(() => {
    const makeStream = (label, color) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const context = canvas.getContext('2d');
      context.fillStyle = color;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#dfe5df';
      context.font = '52px Segoe UI';
      context.fillText(label, 70, 380);
      return canvas.captureStream(10);
    };
    window.__smokeStreams = [makeStream('Luna · jogo', '#17211b'), makeStream('Nox · monitor', '#151820')];
    state.viewerConnections.set('luna', { remoteStream: window.__smokeStreams[0], connectionState: 'connected' });
    state.viewerConnections.set('nox', { remoteStream: window.__smokeStreams[1], connectionState: 'connected' });
    state.watchingIds = new Set(['luna', 'nox']);
    state.viewMode = 'grid';
    state.gridLimit = 2;
    renderParticipants();
    renderStreamGrid();
    for (const toolbar of document.querySelectorAll('.stream-toolbar')) {
      toolbar.style.opacity = '1';
      toolbar.style.transform = 'none';
    }
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 350));
  const collaborationImage = await window.webContents.capturePage();
  const collaborationPath = path.join(artifactsDirectory, 'collaboration-studio.png');
  fs.writeFileSync(collaborationPath, collaborationImage.toPNG());

  await window.webContents.executeJavaScript("document.querySelector('#compact-sidebar-button').click()");
  await new Promise((resolve) => setTimeout(resolve, 250));
  const compactImage = await window.webContents.capturePage();
  const compactPath = path.join(artifactsDirectory, 'studio-compact.png');
  fs.writeFileSync(compactPath, compactImage.toPNG());
  await window.webContents.executeJavaScript("document.querySelector('#compact-sidebar-button').click()");

  await window.webContents.executeJavaScript(`(() => {
    window.fetch = async () => ({ ok: true, json: async () => ({
      members: [{ id: 'owner', username: 'Arthur' }, { id: 'luna', username: 'Luna' }, { id: 'nox', username: 'Nox' }],
      banned: [{ id: 'bia', username: 'Bia' }]
    }) });
    openManageGroup();
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 180));
  const manageImage = await window.webContents.capturePage();
  const managePath = path.join(artifactsDirectory, 'group-management.png');
  fs.writeFileSync(managePath, manageImage.toPNG());
  await window.webContents.executeJavaScript("closeModal(document.querySelector('#manage-group-modal'))");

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
  const legibility = await window.webContents.executeJavaScript(`(() => {
    const selectors = ['.participant-name', '.participant-state', '.participant-meta', '.group-item', '.watch-button'];
    const sizes = selectors.map(selector => parseFloat(getComputedStyle(document.querySelector(selector)).fontSize));
    setTextScale(140);
    const enlarged = parseFloat(getComputedStyle(document.querySelector('.participant-name')).fontSize);
    return { sizes, enlarged, saved: localStorage.getItem('discordia-text-scale') };
  })()`);
  assert.ok(legibility.sizes.every(size => size >= 12));
  assert.ok(legibility.enlarged >= 19.5);
  assert.equal(legibility.saved, '140');
  window.setSize(1040, 680);
  await window.webContents.executeJavaScript("closeModal(elements.sourceModal);openModal(elements.settingsModal)");
  await new Promise(resolve => setTimeout(resolve, 200));
  const accessibilityPath = path.join(artifactsDirectory, 'accessibility-140.png');
  fs.writeFileSync(accessibilityPath, (await window.webContents.capturePage()).toPNG());
  const overflow = await window.webContents.executeJavaScript(`(() => {
    const modal = document.querySelector('.settings-modal-card');
    const bounds = modal.getBoundingClientRect();
    return bounds.left < 0 || bounds.right > innerWidth || bounds.top < 0 || bounds.bottom > innerHeight;
  })()`);
  assert.equal(overflow, false);
  await window.webContents.executeJavaScript('setTextScale(100)');
  const profileInteraction = await window.webContents.executeJavaScript(`(() => {
    closeModal(elements.settingsModal);
    const trigger = document.querySelector('#profile-menu-button');
    const menu = document.querySelector('#profile-menu');
    trigger.click();
    const opened = menu.matches(':popover-open');
    elements.profileSettingsButton.click();
    const editing = !elements.settingsModal.classList.contains('hidden') && !menu.matches(':popover-open');
    closeModal(elements.settingsModal);
    let confirmations = 0, logouts = 0;
    const oldConfirm = window.confirm, oldLogout = logout;
    logout = () => { logouts++; };
    trigger.click();
    window.confirm = () => { confirmations++; return false; };
    elements.logoutButton.click();
    const canceled = logouts === 0;
    window.confirm = () => { confirmations++; return true; };
    elements.logoutButton.click();
    window.confirm = oldConfirm; logout = oldLogout;
    const actions = document.querySelector('.app-header .header-actions').getBoundingClientRect();
    const profile = trigger.getBoundingClientRect();
    return { opened, editing, canceled, confirmations, logouts, noOverlap: actions.right <= profile.left };
  })()`);
  assert.deepEqual(profileInteraction, { opened: true, editing: true, canceled: true, confirmations: 2, logouts: 1, noOverlap: true });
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
  console.log(JSON.stringify({ splashPath, screenshotPath, credentialsPath, studioPath, collaborationPath, compactPath, managePath, sourcePath, captureSourcesFound: sources.length, copiedText, uiState }));
  window.destroy();
  app.quit();
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
