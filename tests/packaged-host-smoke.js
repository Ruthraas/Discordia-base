const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const WebSocket = require('ws');

const projectDirectory = path.join(__dirname, '..');
const executablePath = path.join(projectDirectory, 'release', 'win-unpacked', 'Screen Share.exe');
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'discordia-packaged-'));
const debuggingPort = 9321;
let child;
let debuggerSocket;

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  debuggerSocket?.close();
  if (child && !child.killed) child.kill();
  if (child) await Promise.race([once(child, 'exit'), delay(2_000)]).catch(() => {});
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
});

async function run() {
  if (!fs.existsSync(executablePath)) throw new Error('Execute npm.cmd run dist antes deste teste.');
  child = spawn(executablePath, [
    `--remote-debugging-port=${debuggingPort}`,
    `--user-data-dir=${temporaryDirectory}`
  ], {
    stdio: 'ignore',
    windowsHide: true,
    env: { ...process.env, DISCORDIA_PORT: '0', DISCORDIA_SMOKE_TEST: '1' }
  });

  const targets = await pollJson(`http://127.0.0.1:${debuggingPort}/json`, 12_000);
  const page = targets.find((target) => target.type === 'page' && target.url.includes('index.html'));
  if (!page) throw new Error('A janela empacotada do Discordia não apareceu no depurador.');

  debuggerSocket = new WebSocket(page.webSocketDebuggerUrl);
  await once(debuggerSocket, 'open');
  const evaluation = await sendCommand(debuggerSocket, {
    id: 1,
    method: 'Runtime.evaluate',
    params: {
      expression: 'window.discordiaDesktop.startServer()',
      awaitPromise: true,
      returnByValue: true
    }
  });
  const result = evaluation.result?.result?.value;
  if (!result?.ok) throw new Error(result?.error || 'O servidor empacotado não iniciou.');

  const healthResponse = await fetch(`http://${result.ip}:${result.port}/api/health`);
  if (!healthResponse.ok) throw new Error('O servidor empacotado não respondeu pelo IP Radmin.');
  const health = await healthResponse.json();
  const featureEvaluation = await sendCommand(debuggerSocket, {
    id: 2,
    method: 'Runtime.evaluate',
    params: {
      expression: `Promise.all([
        window.discordiaDesktop.getAppVersion(),
        window.discordiaDesktop.createInviteQr('discordia://join?host=26.10.20.30&code=A1B2C3D4E5')
      ]).then(([version, qr]) => ({ version, qrValid: qr.startsWith('data:image/png;base64,') }))`,
      awaitPromise: true,
      returnByValue: true
    }
  });
  const features = featureEvaluation.result?.result?.value;
  if (features?.version !== require('../package.json').version || !features?.qrValid) throw new Error('A versão ou os recursos empacotados não responderam corretamente.');
  console.log(JSON.stringify({ executablePath, host: result, health, features }));
}

async function pollJson(url, timeoutMs) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return response.json();
    } catch { /* aplicativo ainda está abrindo */ }
    await delay(200);
  }
  throw new Error('Tempo esgotado aguardando o aplicativo empacotado.');
}

function sendCommand(socket, command) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Tempo esgotado aguardando o depurador.')), 8_000);
    function onMessage(raw) {
      const message = JSON.parse(raw.toString());
      if (message.id !== command.id) return;
      clearTimeout(timeout);
      socket.off('message', onMessage);
      resolve(message);
    }
    socket.on('message', onMessage);
    socket.send(JSON.stringify(command));
  });
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
