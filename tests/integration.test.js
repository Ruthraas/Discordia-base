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
  const readableInvite = `${created.group.inviteCode.slice(0, 5)}-${created.group.inviteCode.slice(5)}`;
  const joined = await post(baseUrl, '/api/groups/join', { inviteCode: `Convite Discordia: ${readableInvite}` }, friend.token);
  assert.equal(joined.group.id, created.group.id);

  const securedInvite = await post(baseUrl, `/api/groups/${created.group.id}/invite`, { expiresInHours: 24, maxUses: 1 }, owner.token);
  assert.equal(securedInvite.group.inviteMaxUses, 1);
  assert.notEqual(securedInvite.group.inviteCode, created.group.inviteCode);
  const oldInvite = await request(baseUrl, '/api/groups/join', 'POST', { inviteCode: created.group.inviteCode }, friend.token);
  assert.equal(oldInvite.response.status, 404);
  const guest = await post(baseUrl, '/api/register', { username: 'Visitante', password: 'senha789' });
  await post(baseUrl, '/api/groups/join', { inviteCode: securedInvite.group.inviteCode }, guest.token);
  const limitedUser = await post(baseUrl, '/api/register', { username: 'Limitado', password: 'senha000' });
  const limitedInvite = await request(baseUrl, '/api/groups/join', 'POST', { inviteCode: securedInvite.group.inviteCode }, limitedUser.token);
  assert.equal(limitedInvite.response.status, 404);
  assert.match(limitedInvite.result.error, /limite de usos/);
  await request(baseUrl, `/api/groups/${created.group.id}/members/${guest.user.id}`, 'DELETE', { ban: true }, owner.token);
  const members = await get(baseUrl, `/api/groups/${created.group.id}/members`, owner.token);
  assert.equal(members.banned.some((member) => member.id === guest.user.id), true);
  await request(baseUrl, `/api/groups/${created.group.id}/members/${guest.user.id}`, 'PATCH', { action: 'unban' }, owner.token);

  const forbiddenRename = await request(baseUrl, `/api/groups/${created.group.id}`, 'PATCH', { name: 'Invasão' }, friend.token);
  assert.equal(forbiddenRename.response.status, 403);
  const renamed = await request(baseUrl, `/api/groups/${created.group.id}`, 'PATCH', { name: 'Amigos online' }, owner.token);
  assert.equal(renamed.response.ok, true);
  assert.equal(renamed.result.group.name, 'Amigos online');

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
  ownerSocket.send(JSON.stringify({ type: 'share-started', sourceName: 'Tela 1', quality: 'Fluida · 1080p 60', audio: true, controlCapable: true }));
  const sharePresence = await friendSeesShare;
  const ownerPresence = sharePresence.participants.find((participant) => participant.id === owner.user.id);
  assert.equal(ownerPresence.shareQuality, 'Fluida · 1080p 60');
  assert.equal(ownerPresence.sharingAudio, true);
  assert.equal(ownerPresence.controlCapable, true);

  const ownerGetsRequest = waitForMessage(ownerSocket, (message) =>
    message.type === 'watch-request' && message.senderId === friend.user.id
  );
  friendSocket.send(JSON.stringify({ type: 'watch-request', targetId: owner.user.id }));
  await ownerGetsRequest;

  const ownerGetsControlRequest = waitForMessage(ownerSocket, (message) => message.type === 'control-request' && message.senderId === friend.user.id);
  friendSocket.send(JSON.stringify({ type: 'control-request', targetId: owner.user.id, requestId: 'request-control-1' }));
  await ownerGetsControlRequest;
  const unauthorizedInput = expectNoMessage(ownerSocket, (message) => message.type === 'control-input');
  friendSocket.send(JSON.stringify({ type: 'control-input', targetId: owner.user.id, input: { type: 'move', x: 0.2, y: 0.2 } }));
  await unauthorizedInput;
  const friendGetsControlApproval = waitForMessage(friendSocket, (message) => message.type === 'control-response' && message.accepted);
  ownerSocket.send(JSON.stringify({ type: 'control-response', targetId: friend.user.id, requestId: 'request-control-1', accepted: true }));
  await friendGetsControlApproval;
  const ownerGetsRemoteInput = waitForMessage(ownerSocket, (message) => message.type === 'control-input' && message.input?.type === 'move');
  friendSocket.send(JSON.stringify({ type: 'control-input', targetId: owner.user.id, input: { type: 'move', x: 0.5, y: 0.25 } }));
  assert.deepEqual((await ownerGetsRemoteInput).input, { type: 'move', x: 0.5, y: 0.25 });

  const ownerGetsAnnotation = waitForMessage(ownerSocket, (message) => message.type === 'annotation' && message.streamId === owner.user.id);
  friendSocket.send(JSON.stringify({ type: 'annotation', targetId: owner.user.id, action: 'stroke', point: { x: 0.1, y: 0.2, down: true } }));
  await ownerGetsAnnotation;

  const ownerGetsRecordRequest = waitForMessage(ownerSocket, (message) => message.type === 'record-request' && message.senderId === friend.user.id);
  friendSocket.send(JSON.stringify({ type: 'record-request', targetId: owner.user.id, requestId: 'request-record-1' }));
  await ownerGetsRecordRequest;
  const revokeNotice = waitForMessage(friendSocket, (message) => message.type === 'control-revoke');
  ownerSocket.send(JSON.stringify({ type: 'control-revoke', targetId: friend.user.id }));
  await revokeNotice;
  const noInputAfterRevoke = expectNoMessage(ownerSocket, (message) => message.type === 'control-input');
  friendSocket.send(JSON.stringify({ type: 'control-input', targetId: owner.user.id, input: { type: 'key', keyCode: 65, down: true } }));
  await noInputAfterRevoke;

  const admin = await request(baseUrl, '/api/groups/' + created.group.id + '/members/' + friend.user.id, 'PATCH', { action: 'role', administrator: true }, owner.token);
  assert.equal(admin.result.group.adminIds.includes(friend.user.id), true);
  const adminRename = await request(baseUrl, '/api/groups/' + created.group.id, 'PATCH', { name: 'Sala moderada' }, friend.token);
  assert.equal(adminRename.response.status, 200);
  const adminDelete = await request(baseUrl, '/api/groups/' + created.group.id, 'DELETE', null, friend.token);
  assert.equal(adminDelete.response.status, 403);

  const friendSeesDeletion = waitForMessage(friendSocket, (message) =>
    message.type === 'group-deleted' && message.groupId === created.group.id
  );
  const deleted = await request(baseUrl, `/api/groups/${created.group.id}`, 'DELETE', null, owner.token);
  assert.equal(deleted.response.ok, true);
  await friendSeesDeletion;
  const friendGroups = await get(baseUrl, '/api/groups', friend.token);
  assert.deepEqual(friendGroups.groups, []);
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

async function request(baseUrl, route, method, body, token) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  return { response, result: await response.json() };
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

function expectNoMessage(socket, predicate, timeoutMs = 180) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off('message', onMessage);
      resolve();
    }, timeoutMs);
    function onMessage(raw) {
      const message = JSON.parse(raw.toString());
      if (!predicate(message)) return;
      clearTimeout(timeout);
      socket.off('message', onMessage);
      reject(new Error(`Mensagem inesperada: ${message.type}`));
    }
    socket.on('message', onMessage);
  });
}
