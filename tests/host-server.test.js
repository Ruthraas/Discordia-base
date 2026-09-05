const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { findRadminIp, startEmbeddedServer, stopEmbeddedServer } = require('../electron/host-server');

test('detecta somente o adaptador virtual Radmin 26/8', () => {
  const detected = findRadminIp({
    Ethernet: [{ family: 'IPv4', internal: false, address: '192.168.1.5' }],
    'Radmin VPN': [{ family: 'IPv4', internal: false, address: '26.10.20.30' }]
  });
  assert.equal(detected, '26.10.20.30');
});

test('servidor embutido responde pelo IP Radmin real', async (context) => {
  const radminIp = findRadminIp();
  if (!radminIp) return context.skip('O Radmin VPN não está ativo nesta máquina.');

  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'discordia-host-'));
  context.after(async () => {
    await stopEmbeddedServer();
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });

  const result = await startEmbeddedServer(temporaryDirectory, { port: 0 });
  assert.equal(result.ok, true, result.error);
  assert.equal(result.ip, radminIp);
  const response = await fetch(`http://${result.ip}:${result.port}/api/health`);
  assert.equal(response.ok, true);
  const health = await response.json();
  assert.equal(health.ok, true);
  assert.equal(health.name, 'Discordia');
  assert.equal(Number.isFinite(health.serverTime), true);
});
