const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow } = require('electron');

const iconMarkup = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { box-sizing: border-box; }
    html, body { width: 512px; height: 512px; margin: 0; overflow: hidden; background: transparent; }
    body { display: grid; place-items: center; }
    .icon {
      position: relative;
      display: grid;
      width: 448px;
      height: 448px;
      place-items: center;
      border: 5px solid #3b3b3f;
      border-radius: 132px;
      color: #e6e6e1;
      background:
        radial-gradient(circle at 32% 20%, rgba(255,255,255,.07), transparent 28%),
        linear-gradient(145deg, #252528 0%, #151517 52%, #0c0c0e 100%);
      box-shadow: inset 0 -24px 50px rgba(0, 0, 0, .3);
    }
    .icon::before {
      content: '';
      position: absolute;
      left: 108px;
      top: 122px;
      width: 224px;
      height: 156px;
      border: 16px solid #e6e6e1;
      border-radius: 42px;
      transform: skewY(-10deg);
      box-shadow: 32px 34px 0 -16px #151517, 32px 34px 0 0 #9ec9ac;
    }
    .icon::before { clip-path: polygon(0 0, 100% 0, 100% 42%, 61% 42%, 61% 100%, 0 100%); }
    .icon::after {
      content: '';
      position: absolute;
      right: 82px;
      bottom: 82px;
      width: 70px;
      height: 70px;
      border: 14px solid #111113;
      border-radius: 50%;
      background: #9ec9ac;
      box-shadow: 0 8px 18px rgba(0, 0, 0, .45);
    }
  </style>
</head>
<body><div class="icon" aria-label="Screen Share"></div></body>
</html>`;

app.whenReady().then(async () => {
  const window = new BrowserWindow({
    width: 512,
    height: 512,
    useContentSize: true,
    frame: false,
    show: false,
    transparent: true,
    webPreferences: { offscreen: true }
  });
  await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(iconMarkup)}`);
  const image = await window.webContents.capturePage({ x: 0, y: 0, width: 512, height: 512 });
  const buildDirectory = path.join(__dirname, '..', 'build');
  fs.mkdirSync(buildDirectory, { recursive: true });
  fs.writeFileSync(path.join(buildDirectory, 'icon.png'), image.toPNG());
  window.destroy();
  app.quit();
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
