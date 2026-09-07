const http = require('node:http');
const path = require('node:path');
const { WebSocketServer, WebSocket } = require('ws');
const { Store } = require('./store');
const { ConsentRegistry } = require('./consent');
const { hashPassword, verifyPassword, createToken, readToken } = require('./auth');

const PORT = Number(process.env.PORT || 3210);
const HOST = process.env.HOST || '0.0.0.0';
const TOKEN_SECRET = process.env.DISCORDIA_TOKEN_SECRET || 'discordia-dev-secret-change-in-production';
const store = new Store(process.env.DISCORDIA_DATA_FILE || path.join(__dirname, 'data', 'discordia.json'));

// userId -> { socket, groupId, sharing, sourceName, shareQuality, sharingAudio, alive }
const clients = new Map();
const consent = new ConsentRegistry();

const server = http.createServer(async (request, response) => {
  setCorsHeaders(response);
  if (request.method === 'OPTIONS') return respondEmpty(response, 204);

  try {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

    if (request.method === 'GET' && url.pathname === '/api/health') {
      return respondJson(response, 200, { ok: true, name: 'Discordia', serverTime: Date.now() });
    }

    if (request.method === 'POST' && url.pathname === '/api/register') {
      const body = await readJson(request);
      const error = validateCredentials(body.username, body.password);
      if (error) return respondJson(response, 400, { error });
      if (store.findUserByUsername(body.username)) {
        return respondJson(response, 409, { error: 'Esse nome de usuário já está em uso.' });
      }

      const user = store.createUser(body.username, await hashPassword(body.password));
      const token = createToken(user.id, TOKEN_SECRET);
      return respondJson(response, 201, { token, user: publicUser(user), groups: [] });
    }

    if (request.method === 'POST' && url.pathname === '/api/login') {
      const body = await readJson(request);
      const user = typeof body.username === 'string' ? store.findUserByUsername(body.username) : null;
      if (!user || !(await verifyPassword(String(body.password || ''), user.passwordHash))) {
        return respondJson(response, 401, { error: 'Nome de usuário ou senha incorretos.' });
      }

      const token = createToken(user.id, TOKEN_SECRET);
      return respondJson(response, 200, {
        token,
        user: publicUser(user),
        groups: store.groupsForUser(user.id).map(publicGroup)
      });
    }

    const user = authenticateRequest(request);
    if (!user) return respondJson(response, 401, { error: 'Sua sessão expirou. Entre novamente.' });

    if (request.method === 'GET' && url.pathname === '/api/config') {
      return respondJson(response, 200, { iceServers: getIceServers() });
    }

    if (request.method === 'GET' && url.pathname === '/api/session') {
      return respondJson(response, 200, {
        user: publicUser(user), token: createToken(user.id, TOKEN_SECRET),
        groups: store.groupsForUser(user.id).map(publicGroup), iceServers: getIceServers()
      });
    }

    if (request.method === 'GET' && url.pathname === '/api/groups') {
      return respondJson(response, 200, { groups: store.groupsForUser(user.id).map(publicGroup) });
    }

    if (request.method === 'POST' && url.pathname === '/api/groups') {
      const body = await readJson(request);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (name.length < 2 || name.length > 40) {
        return respondJson(response, 400, { error: 'O nome do grupo deve ter entre 2 e 40 caracteres.' });
      }
      return respondJson(response, 201, { group: publicGroup(store.createGroup(name, user.id)) });
    }

    if (request.method === 'POST' && url.pathname === '/api/groups/join') {
      const body = await readJson(request);
      const invite = typeof body.inviteCode === 'string' ? store.inspectInvite(body.inviteCode, user.id) : { error: 'not-found' };
      if (invite.error) {
        const messages = {
          banned: 'Você foi bloqueado neste grupo pelo proprietário.',
          expired: 'Este convite expirou. Peça um novo código ao proprietário.',
          limit: 'Este convite atingiu o limite de usos. Peça um novo código ao proprietário.',
          'not-found': 'Convite não encontrado neste servidor. Confira o código e confirme se você entrou pelo IP do anfitrião que criou o grupo.'
        };
        return respondJson(response, 404, {
          error: messages[invite.error] || messages['not-found']
        });
      }
      const joinedGroup = publicGroup(store.joinGroup(invite.group, user.id));
      broadcastRoom(invite.group.id, { type: 'group-updated', group: joinedGroup });
      return respondJson(response, 200, { group: joinedGroup });
    }

    const inviteMatch = url.pathname.match(/^\/api\/groups\/([^/]+)\/invite$/);
    if (request.method === 'POST' && inviteMatch) {
      const group = store.findGroupById(inviteMatch[1]);
      if (!isAdministrator(group, user.id)) {
        return respondJson(response, 403, { error: 'Somente o proprietário pode renovar o convite.' });
      }
      const body = await readJson(request);
      const updatedGroup = publicGroup(store.regenerateInvite(group, {
        expiresInHours: body.expiresInHours,
        maxUses: body.maxUses
      }));
      broadcastRoom(group.id, { type: 'group-updated', group: updatedGroup });
      return respondJson(response, 200, { group: updatedGroup });
    }

    const groupMatch = url.pathname.match(/^\/api\/groups\/([^/]+)$/);
    if (request.method === 'PATCH' && groupMatch) {
      const group = store.findGroupById(groupMatch[1]);
      if (!isAdministrator(group, user.id)) {
        return respondJson(response, 403, { error: 'Somente o proprietário pode editar este grupo.' });
      }
      const body = await readJson(request);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (name.length < 2 || name.length > 40) {
        return respondJson(response, 400, { error: 'O nome do grupo deve ter entre 2 e 40 caracteres.' });
      }
      const updatedGroup = publicGroup(store.renameGroup(group, name));
      broadcastRoom(group.id, { type: 'group-updated', group: updatedGroup });
      return respondJson(response, 200, { group: updatedGroup });
    }

    if (request.method === 'DELETE' && groupMatch) {
      const group = store.findGroupById(groupMatch[1]);
      if (!group || group.ownerId !== user.id) {
        return respondJson(response, 403, { error: 'Somente o proprietário pode apagar este grupo.' });
      }
      broadcastRoom(group.id, { type: 'group-deleted', groupId: group.id });
      for (const client of clients.values()) {
        if (client.groupId === group.id) {
          consent.clearUser(client.socket.user.id);
          client.groupId = null;
          client.sharing = false;
          client.sourceName = '';
        }
      }
      store.deleteGroup(group.id);
      return respondJson(response, 200, { ok: true });
    }

    const membersMatch = url.pathname.match(/^\/api\/groups\/([^/]+)\/members$/);
    if (request.method === 'GET' && membersMatch) {
      const group = store.findGroupById(membersMatch[1]);
      if (!group || !group.memberIds.includes(user.id)) {
        return respondJson(response, 404, { error: 'Grupo não encontrado.' });
      }
      const members = group.memberIds.map((id) => store.findUserById(id)).filter(Boolean).map(publicUser);
      const banned = isAdministrator(group, user.id)
        ? (group.bannedUserIds || []).map((id) => store.findUserById(id)).filter(Boolean).map(publicUser)
        : [];
      return respondJson(response, 200, { members, banned });
    }

    const memberMatch = url.pathname.match(/^\/api\/groups\/([^/]+)\/members\/([^/]+)$/);
    if (request.method === 'DELETE' && memberMatch) {
      const group = store.findGroupById(memberMatch[1]);
      if (!isAdministrator(group, user.id)) {
        return respondJson(response, 403, { error: 'Somente o proprietário pode remover integrantes.' });
      }
      const targetId = memberMatch[2];
      if (group.ownerId !== user.id && isAdministrator(group, targetId)) {
        return respondJson(response, 403, { error: 'Somente o proprietário pode remover outro administrador.' });
      }
      if (targetId === group.ownerId) return respondJson(response, 400, { error: 'O proprietário não pode ser removido.' });
      const body = await readJson(request);
      const removed = store.removeMember(group, targetId, { ban: Boolean(body.ban) });
      if (!removed && !body.ban) return respondJson(response, 404, { error: 'Integrante não encontrado.' });
      removeConnectedMember(group.id, targetId, Boolean(body.ban));
      broadcastPresence(group.id);
      return respondJson(response, 200, { ok: true });
    }

    if (request.method === 'PATCH' && memberMatch) {
      const group = store.findGroupById(memberMatch[1]);
      if (!isAdministrator(group, user.id)) {
        return respondJson(response, 403, { error: 'Somente o proprietário pode desbloquear integrantes.' });
      }
      const body = await readJson(request);
      if (body.action === 'role') {
        if (group.ownerId !== user.id) return respondJson(response, 403, { error: 'Somente o proprietário pode atribuir administradores.' });
        if (!store.setAdministrator(group, memberMatch[2], body.administrator === true)) {
          return respondJson(response, 400, { error: 'Integrante inválido para esta função.' });
        }
        broadcastRoom(group.id, { type: 'group-updated', group: publicGroup(group) });
        return respondJson(response, 200, { group: publicGroup(group) });
      }
      if (body.action !== 'unban') return respondJson(response, 400, { error: 'Ação inválida.' });
      store.unbanMember(group, memberMatch[2]);
      return respondJson(response, 200, { ok: true });
    }

    return respondJson(response, 404, { error: 'Rota não encontrada.' });
  } catch (error) {
    if (error.code === 'BAD_JSON') return respondJson(response, 400, { error: 'Dados inválidos.' });
    console.error(error);
    return respondJson(response, 500, { error: 'Erro interno do servidor.' });
  }
});

const websocketServer = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

server.on('upgrade', (request, socket, head) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    if (url.pathname !== '/ws') return socket.destroy();
    const tokenData = readToken(url.searchParams.get('token'), TOKEN_SECRET);
    const user = tokenData && store.findUserById(tokenData.userId);
    if (!user) return socket.destroy();

    websocketServer.handleUpgrade(request, socket, head, (websocket) => {
      websocket.user = user;
      const clientId = url.searchParams.get('clientId') || '';
      websocket.clientId = /^[a-zA-Z0-9-]{8,64}$/.test(clientId) ? clientId : null;
      websocketServer.emit('connection', websocket);
    });
  } catch {
    socket.destroy();
  }
});

websocketServer.on('connection', (socket) => {
  const userId = socket.user.id;
  const previous = clients.get(userId);
  const resumed = previous && socket.clientId && previous.clientId === socket.clientId;
  if (previous) {
    clearTimeout(previous.disconnectTimer);
    consent.clearUser(userId);
    if (!resumed) broadcastRoom(previous.groupId, { type: 'participant-left', participantId: userId });
    previous.socket.close(4001, 'Nova sessão iniciada');
  }
  clients.set(userId, {
    ...(resumed ? previous : {}),
    socket,
    clientId: socket.clientId,
    disconnectTimer: null,
    groupId: resumed ? previous.groupId : null,
    sharing: resumed ? previous.sharing : false,
    sourceName: resumed ? previous.sourceName : '',
    shareQuality: resumed ? previous.shareQuality : '',
    sharingAudio: resumed ? previous.sharingAudio : false,
    controlCapable: resumed ? previous.controlCapable : false,
    approvedControllers: new Set(),
    realtimeWindowStartedAt: Date.now(),
    realtimeMessageCount: 0,
    alive: true
  });

  socket.on('pong', () => {
    const client = clients.get(userId);
    if (client?.socket === socket) client.alive = true;
  });

  socket.on('message', (raw) => {
    if (clients.get(userId)?.socket !== socket) return;
    try {
      const message = JSON.parse(raw.toString());
      handleSocketMessage(userId, message);
    } catch {
      send(socket, { type: 'error', message: 'Mensagem inválida.' });
    }
  });

  socket.on('close', () => {
    const client = clients.get(userId);
    if (!client || client.socket !== socket) return;
    consent.clearUser(userId);
    broadcastRoom(client.groupId, { type: 'participant-reconnecting', participantId: userId });
    client.disconnectTimer = setTimeout(() => removeClient(userId, client), socket.clientId ? 12_000 : 0);
    client.disconnectTimer.unref();
  });

  send(socket, { type: 'connected', participant: publicUser(socket.user) });
  if (resumed) broadcastPresence(previous.groupId);
});

function removeClient(userId, client) {
  if (clients.get(userId) !== client) return;
  clearTimeout(client.disconnectTimer);
  consent.clearUser(userId);
  clients.delete(userId);
  for (const other of clients.values()) other.approvedControllers.delete(userId);
  if (client.groupId) broadcastRoom(client.groupId, { type: 'participant-left', participantId: userId });
  broadcastPresence(client.groupId);
}

function handleSocketMessage(userId, message) {
  const client = clients.get(userId);
  if (!client) return;
  if (message.type === 'ping') return send(client.socket, { type: 'pong' });
  if (message.type === 'leave') { removeClient(userId, client); client.socket.close(1000); return; }
  if (['annotation', 'control-input'].includes(message.type) && !allowRealtimeMessage(client)) return;

  if (message.type === 'join-group') {
    const group = store.findGroupById(String(message.groupId || ''));
    if (!group || !group.memberIds.includes(userId)) {
      return send(client.socket, { type: 'error', message: 'Você não faz parte desse grupo.' });
    }

    const oldGroupId = client.groupId;
    if (oldGroupId === group.id) { broadcastPresence(group.id); return; }
    consent.clearUser(userId);
    if (oldGroupId && oldGroupId !== group.id) broadcastRoom(oldGroupId, { type: 'participant-left', participantId: userId });
    client.groupId = group.id;
    client.sharing = false;
    client.sourceName = '';
    client.shareQuality = '';
    client.sharingAudio = false;
    client.controlCapable = false;
    client.approvedControllers.clear();
    if (oldGroupId && oldGroupId !== group.id) broadcastPresence(oldGroupId);
    broadcastPresence(group.id);
    return;
  }

  if (!client.groupId) return;
  if (!store.findGroupById(client.groupId)?.memberIds.includes(userId)) return;

  if (message.type === 'share-started') {
    client.sharing = true;
    client.sourceName = String(message.sourceName || 'Tela');
    client.shareQuality = String(message.quality || 'Automática').slice(0, 32);
    client.sharingAudio = Boolean(message.audio);
    client.controlCapable = Boolean(message.controlCapable);
    broadcastPresence(client.groupId);
    return;
  }

  if (message.type === 'share-stopped') {
    consent.clearUser(userId);
    client.sharing = false;
    client.sourceName = '';
    client.shareQuality = '';
    client.sharingAudio = false;
    client.controlCapable = false;
    client.approvedControllers.clear();
    broadcastRoom(client.groupId, { type: 'share-stopped', participantId: userId });
    broadcastPresence(client.groupId);
    return;
  }

  if (message.type === 'annotation') {
    const stream = clients.get(String(message.targetId || ''));
    if (!stream || stream.groupId !== client.groupId || !stream.sharing) return;
    const action = ['clear', 'cursor'].includes(message.action) ? message.action : 'stroke';
    const point = message.point && Number.isFinite(message.point.x) && Number.isFinite(message.point.y)
      ? { x: clamp(message.point.x, 0, 1), y: clamp(message.point.y, 0, 1), down: Boolean(message.point.down) }
      : null;
    if (action !== 'clear' && !point) return;
    broadcastRoom(client.groupId, { type: 'annotation', streamId: String(message.targetId), senderId: userId, action, point });
    return;
  }

  if (['control-request', 'record-request'].includes(message.type)) {
    const target = clients.get(String(message.targetId || ''));
    const kind = message.type.split('-')[0];
    if (!target || target.groupId !== client.groupId || !target.sharing ||
        (kind === 'control' && !target.controlCapable)) return;
    if (consent.request(kind, target.socket.user.id, userId, message.requestId)) {
      send(target.socket, { type: message.type, senderId: userId, requestId: message.requestId });
    }
    return;
  }

  if (['control-response', 'record-response'].includes(message.type)) {
    const controllerId = String(message.targetId || '');
    const controller = clients.get(controllerId);
    const kind = message.type.split('-')[0];
    if (!controller || controller.groupId !== client.groupId || !client.sharing ||
        (kind === 'control' && !client.controlCapable)) return;
    if (!consent.respond(kind, userId, controllerId, message.requestId, message.accepted === true)) return;
    send(controller.socket, { type: message.type, requestId: message.requestId, senderId: userId, accepted: message.accepted === true });
    return;
  }

  if (message.type === 'control-input') {
    const target = clients.get(String(message.targetId || ''));
    if (!target || !target.sharing || target.groupId !== client.groupId || !consent.allowed('control', target.socket.user.id, userId)) return;
    const input = sanitizeControlInput(message.input);
    if (input) send(target.socket, { type: 'control-input', senderId: userId, input });
    return;
  }

  if (['control-stop', 'record-stop', 'control-revoke', 'record-revoke'].includes(message.type)) {
    const target = clients.get(String(message.targetId || ''));
    if (target?.groupId === client.groupId) {
      const [kind, action] = message.type.split('-');
      const publisher = action === 'revoke' ? userId : target.socket.user.id;
      const viewer = action === 'revoke' ? target.socket.user.id : userId;
      consent.revoke(kind, publisher, viewer);
      send(target.socket, { type: message.type, senderId: userId });
    }
    return;
  }

  if (['watch-request', 'offer', 'answer', 'ice-candidate', 'ice-restart', 'watch-stopped'].includes(message.type)) {
    const target = clients.get(String(message.targetId || ''));
    if (!target || target.groupId !== client.groupId) return;
    if (message.type === 'watch-stopped') {
      consent.revoke('control', target.socket.user.id, userId);
      consent.revoke('record', target.socket.user.id, userId);
    }
    send(target.socket, { ...message, senderId: userId, targetId: undefined });
  }
}

function broadcastPresence(groupId) {
  if (!groupId) return;
  const participants = [];
  for (const [userId, client] of clients) {
    if (client.groupId !== groupId) continue;
    const user = store.findUserById(userId);
    if (user) participants.push({
      ...publicUser(user),
      sharing: client.sharing,
      sourceName: client.sourceName,
      shareQuality: client.shareQuality,
      sharingAudio: client.sharingAudio,
      controlCapable: client.controlCapable
    });
  }
  broadcastRoom(groupId, { type: 'presence', participants });
}

function broadcastRoom(groupId, message) {
  for (const client of clients.values()) {
    if (client.groupId === groupId) send(client.socket, message);
  }
}

function send(socket, message) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function authenticateRequest(request) {
  const header = request.headers.authorization || '';
  const tokenData = readToken(header.startsWith('Bearer ') ? header.slice(7) : '', TOKEN_SECRET);
  return tokenData ? store.findUserById(tokenData.userId) : null;
}

function publicUser(user) {
  return { id: user.id, username: user.username };
}

function publicGroup(group) {
  return {
    id: group.id,
    name: group.name,
    inviteCode: group.inviteCode,
    ownerId: group.ownerId,
    adminIds: group.adminIds || [],
    inviteExpiresAt: group.inviteExpiresAt || null,
    inviteMaxUses: group.inviteMaxUses || null,
    inviteUseCount: group.inviteUseCount || 0
  };
}

function isAdministrator(group, userId) {
  return Boolean(group && (group.ownerId === userId || group.adminIds?.includes(userId)));
}

function removeConnectedMember(groupId, userId, banned) {
  consent.clearUser(userId);
  const target = clients.get(userId);
  if (!target || target.groupId !== groupId) return;
  send(target.socket, { type: 'member-removed', groupId, banned });
  broadcastRoom(groupId, { type: 'participant-left', participantId: userId });
  target.groupId = null;
  target.sharing = false;
  target.sourceName = '';
  target.shareQuality = '';
  target.sharingAudio = false;
  target.controlCapable = false;
  target.approvedControllers.clear();
}

function sanitizeControlInput(input) {
  if (!input || typeof input !== 'object') return null;
  if (input.type === 'move') {
    const x = Number(input.x);
    const y = Number(input.y);
    return Number.isFinite(x) && Number.isFinite(y) ? { type: 'move', x: clamp(x, 0, 1), y: clamp(y, 0, 1) } : null;
  }
  if (input.type === 'mouse') return { type: 'mouse', button: input.button === 'right' ? 'right' : 'left', down: Boolean(input.down) };
  if (input.type === 'key') {
    const keyCode = Math.round(Number(input.keyCode));
    return Number.isInteger(keyCode) && keyCode >= 8 && keyCode <= 255 && ![91, 92].includes(keyCode)
      ? { type: 'key', keyCode, down: Boolean(input.down) }
      : null;
  }
  return null;
}

function allowRealtimeMessage(client) {
  const now = Date.now();
  if (now - client.realtimeWindowStartedAt >= 1_000) {
    client.realtimeWindowStartedAt = now;
    client.realtimeMessageCount = 0;
  }
  client.realtimeMessageCount += 1;
  return client.realtimeMessageCount <= 120;
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, Number.isFinite(value) ? value : minimum));
}

function validateCredentials(username, password) {
  if (typeof username !== 'string' || !/^[a-zA-Z0-9_.-]{3,24}$/.test(username.trim())) {
    return 'Use de 3 a 24 caracteres: letras, números, ponto, traço ou underline.';
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    return 'A senha deve ter entre 6 e 128 caracteres.';
  }
  return null;
}

function getIceServers() {
  // Dentro do Radmin, todos os participantes fazem parte da mesma LAN virtual.
  // Uma lista vazia faz o WebRTC usar somente os endereços locais dos adaptadores.
  return [];
}

function setCorsHeaders(response) {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
}

function respondJson(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(value));
}

function respondEmpty(response, status) {
  response.writeHead(status);
  response.end();
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 32_768) request.destroy();
    });
    request.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(Object.assign(new Error('JSON inválido'), { code: 'BAD_JSON' }));
      }
    });
    request.on('error', reject);
  });
}

server.listen(PORT, HOST, () => {
  console.log(`Discordia servidor disponível em http://${HOST}:${PORT}`);
  if (TOKEN_SECRET.includes('dev-secret')) {
    console.warn('Aviso: configure DISCORDIA_TOKEN_SECRET antes de publicar o servidor.');
  }
});

const heartbeat = setInterval(() => {
  for (const [userId, client] of clients) {
    if (client.socket.readyState !== WebSocket.OPEN) continue;
    if (!client.alive) {
      consent.clearUser(userId);
      client.socket.terminate();
      continue;
    }
    client.alive = false;
    client.socket.ping();
  }
}, 15_000);
heartbeat.unref();

server.on('close', () => clearInterval(heartbeat));

module.exports = { server };
