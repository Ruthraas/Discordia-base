const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

let embeddedServer = null;

function findRadminIp(networkInterfaces = os.networkInterfaces()) {
  for (const interfaces of Object.values(networkInterfaces)) {
    for (const network of interfaces || []) {
      if (network.family === 'IPv4' && !network.internal && network.address.startsWith('26.')) {
        return network.address;
      }
    }
  }
  return null;
}

async function startEmbeddedServer(userDataPath, options = {}) {
  const radminIp = options.radminIp || findRadminIp();
  const requestedPort = options.port ?? 3210;
  if (!radminIp) {
    return { ok: false, error: 'Não encontrei o Radmin VPN. Abra o Radmin e entre em uma rede primeiro.' };
  }
  if (embeddedServer?.listening) {
    return { ok: true, ip: radminIp, port: embeddedServer.address().port };
  }

  const serverDataDirectory = path.join(userDataPath, 'server');
  fs.mkdirSync(serverDataDirectory, { recursive: true });
  process.env.HOST = '0.0.0.0';
  process.env.PORT = String(requestedPort);
  process.env.DISCORDIA_DATA_FILE = path.join(serverDataDirectory, 'discordia.json');
  process.env.DISCORDIA_TOKEN_SECRET = readOrCreateServerSecret(serverDataDirectory);

  try {
    embeddedServer = require('../server/server').server;
    if (!embeddedServer.listening) {
      await new Promise((resolve, reject) => {
        embeddedServer.once('listening', resolve);
        embeddedServer.once('error', reject);
      });
    }
    return { ok: true, ip: radminIp, port: embeddedServer.address().port };
  } catch (error) {
    embeddedServer = null;
    return {
      ok: false,
      error: error.code === 'EADDRINUSE'
        ? `A porta ${requestedPort} já está em uso. Talvez outro servidor Discordia esteja aberto.`
        : `Não foi possível iniciar o servidor: ${error.message}`
    };
  }
}

function stopEmbeddedServer() {
  return new Promise((resolve) => {
    if (!embeddedServer?.listening) return resolve();
    embeddedServer.close(() => {
      embeddedServer = null;
      resolve();
    });
  });
}

function readOrCreateServerSecret(directory) {
  const secretPath = path.join(directory, 'server-secret.txt');
  if (fs.existsSync(secretPath)) return fs.readFileSync(secretPath, 'utf8').trim();
  const secret = crypto.randomBytes(48).toString('base64url');
  fs.writeFileSync(secretPath, secret, { encoding: 'utf8', mode: 0o600 });
  return secret;
}

module.exports = { findRadminIp, startEmbeddedServer, stopEmbeddedServer, readOrCreateServerSecret };
