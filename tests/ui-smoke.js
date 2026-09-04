const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, desktopCapturer, ipcMain } = require('electron');

app.whenReady().then(async () => {
  ipcMain.handle('network:radmin-info', () => ({ ip: null, port: 3210 }));
  ipcMain.handle('app:version', () => '0.3.0');
  ipcMain.handle('update:get-status', () => ({ state: 'development', currentVersion: '0.3.0' }));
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
  console.log(JSON.stringify({ splashPath, screenshotPath, credentialsPath, captureSourcesFound: sources.length, uiState }));
  window.destroy();
  app.quit();
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
