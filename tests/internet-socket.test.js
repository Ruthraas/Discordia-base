const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createInternetSocketClass } = require('../client/internet-socket.cjs');
const tick = () => new Promise(resolve => setImmediate(resolve));

function fixture(overrides = {}) {
  let connection;
  const writes = [], disconnects = [];
  const Socket = createInternetSocketClass({
    initialize: async () => {}, uid: () => 'me', user: () => ({ username: 'Pessoa' }),
    subscribeDatabaseConnection: callback => { connection = callback; callback(true); return () => {}; },
    friendly: error => error, restUpdate: async () => {}, at: path => path,
    onDisconnect: path => ({ remove: async () => { disconnects.push(path); } }),
    localProfile: () => ({}), write: async (path, value) => { writes.push({ path, value }); },
    usage: { signals: 0 }, ...overrides
  });
  return { socket: new Socket(), writes, disconnects, connected: value => connection(value) };
}

test('sinalização não espera snapshot de membros nem confirmação do candidato anterior', async () => {
  const sent = [];
  const f = fixture({
    push: path => path,
    set: (path, value) => { sent.push({ path, value }); return new Promise(() => {}); },
    serverTimestamp: () => 1
  });
  await tick();
  f.socket.room = 'g';
  f.socket.members = {}; // Listener ainda não recebeu o snapshot.
  f.socket.send(JSON.stringify({ type: 'watch-request', targetId: 'other' }));
  f.socket.send(JSON.stringify({ type: 'ice-candidate', targetId: 'other', candidate: {} }));
  await tick();
  assert.equal(sent.length, 2);
  assert.equal(sent[0].path, 'signals/g/other');
});

test('reconexão regrava presença e rearma onDisconnect mantendo compartilhamento', async () => {
  const f = fixture();
  await tick();
  f.socket.room = 'g'; f.socket.presencePath = 'presence/g/me/session';
  f.socket.shareState = { sharing: true, sourceName: 'Janela' };
  f.connected(false);
  assert.equal(f.socket.readyState, 0);
  f.connected(true);
  await tick();
  assert.equal(f.disconnects.length, 1);
  assert.equal(f.writes[0].value.sharing, true);
  assert.equal(f.writes[0].value.sourceName, 'Janela');
});
test('heartbeat não fica preso atrás de uma escrita de sinalização', async () => {
  const f = fixture();
  await tick();
  f.socket.queue = new Promise(() => {});
  const received = [];
  f.socket.addEventListener('message', event => received.push(JSON.parse(event.data)));
  f.socket.send('{"type":"ping"}');
  assert.deepEqual(received, [{ type: 'pong' }]);
});
test('socket encerrado durante inicialização não cria listeners', async () => {
  const f = fixture();
  f.socket.readyState = 3;
  await tick();
  assert.equal(f.socket.listeners.length, 0);
});
test('mudança de sala durante registro de presença não escreve na sala antiga', async () => {
  const f = fixture();
  await tick();
  f.socket.room = 'g'; f.socket.presencePath = 'presence/g/me/session';
  // A leave can win while the network acknowledges onDisconnect.
  const pending = f.socket.enterPresence();
  f.socket.room = null;
  await pending;
  assert.equal(f.writes.length, 0);
});
