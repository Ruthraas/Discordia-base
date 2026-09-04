const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const WebSocket = require('ws');

test('fluxo completo: contas, convite, presença e pedido para assistir', async (context) => {
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'discordia-integration-'));
  process.env.PORT = '0';
  process.env.HOST = '127.0.0.1';
  process.env.DISCORDIA_TOKEN_SECRET = 'segredo-exclusivo-do-teste';
  process.env.DISCORDIA_DATA_FILE = path.join(temporaryDirectory, 'data.json');
  const { server } = require('../server/server');
  if (!server.listening) await once(server, 'listening');
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const sockets = [];

  context.after(async () => {
    for (const socket of sockets) socket.close();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });

  const owner = await post(baseUrl, '/api/register', { username: 'Dono', password: 'senha123' });
  const config = await get(baseUrl, '/api/config', owner.token);
  assert.deepEqual(config.iceServers, []);
  const created = await post(baseUrl, '/api/groups', { name: 'Amigos' }, owner.token);
  const friend = await post(baseUrl, '/api/register', { username: 'Amigo', password: 'senha456' });
  const joined = await post(baseUrl, '/api/groups/join', { inviteCode: created.group.inviteCode }, friend.token);
  assert.equal(joined.group.id, created.group.id);

  const ownerSocket = await connectWebSocket(port, owner.token);
  const friendSocket = await connectWebSocket(port, friend.token);
  sockets.push(ownerSocket, friendSocket);

  ownerSocket.send(JSON.stringify({ type: 'join-group', groupId: created.group.id }));
  await waitForMessage(ownerSocket, (message) => message.type === 'presence' && message.participants.length === 1);

  const ownerSeesBoth = waitForMessage(ownerSocket, (message) => message.type === 'presence' && message.participants.length === 2);
  const friendSeesBoth = waitForMessage(friendSocket, (message) => message.type === 'presence' && message.participants.length === 2);
  friendSocket.send(JSON.stringify({ type: 'join-group', groupId: created.group.id }));
  await Promise.all([ownerSeesBoth, friendSeesBoth]);

  const friendSeesShare = waitForMessage(friendSocket, (message) =>
    message.type === 'presence' && message.participants.some((participant) => participant.id === owner.user.id && participant.sharing)
  );
  ownerSocket.send(JSON.stringify({ type: 'share-started', sourceName: 'Tela 1' }));
  await friendSeesShare;

  const ownerGetsRequest = waitForMessage(ownerSocket, (message) =>
    message.type === 'watch-request' && message.senderId === friend.user.id
  );
  friendSocket.send(JSON.stringify({ type: 'watch-request', targetId: owner.user.id }));
  await ownerGetsRequest;
});

async function post(baseUrl, route, body, token) {
  const response = await fetch(`${baseUrl}${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  assert.equal(response.ok, true, result.error);
  return result;
}

async function get(baseUrl, route, token) {
  const response = await fetch(`${baseUrl}${route}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  const result = await response.json();
  assert.equal(response.ok, true, result.error);
  return result;
}

async function connectWebSocket(port, token) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/ws?token=${encodeURIComponent(token)}`);
  await once(socket, 'open');
  return socket;
}

function waitForMessage(socket, predicate, timeoutMs = 2_000) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off('message', onMessage);
      reject(new Error('Tempo esgotado aguardando mensagem WebSocket.'));
    }, timeoutMs);

    function onMessage(raw) {
      const message = JSON.parse(raw.toString());
      if (!predicate(message)) return;
      clearTimeout(timeout);
      socket.off('message', onMessage);
      resolve(message);
    }
    socket.on('message', onMessage);
  });
}
