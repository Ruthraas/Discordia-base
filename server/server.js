const http = require('node:http');
const path = require('node:path');
const { WebSocketServer, WebSocket } = require('ws');
const { Store } = require('./store');
const { hashPassword, verifyPassword, createToken, readToken } = require('./auth');

const PORT = Number(process.env.PORT || 3210);
const HOST = process.env.HOST || '0.0.0.0';
const TOKEN_SECRET = process.env.DISCORDIA_TOKEN_SECRET || 'discordia-dev-secret-change-in-production';
const store = new Store(process.env.DISCORDIA_DATA_FILE || path.join(__dirname, 'data', 'discordia.json'));

// userId -> { socket, groupId, sharing, sourceName, shareQuality, sharingAudio, alive }
const clients = new Map();

const server = http.createServer(async (request, response) => {
  setCorsHeaders(response);
  if (request.method === 'OPTIONS') return respondEmpty(response, 204);

  try {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

    if (request.method === 'GET' && url.pathname === '/api/health') {
      return respondJson(response, 200, { ok: true, name: 'Discordia' });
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
      const group = typeof body.inviteCode === 'string' ? store.findGroupByInvite(body.inviteCode) : null;
      if (!group) {
        return respondJson(response, 404, {
          error: 'Convite não encontrado neste servidor. Confira o código e confirme se você entrou pelo IP do anfitrião que criou o grupo.'
        });
      }
      return respondJson(response, 200, { group: publicGroup(store.joinGroup(group, user.id)) });
    }

    const groupMatch = url.pathname.match(/^\/api\/groups\/([^/]+)$/);
    if (request.method === 'PATCH' && groupMatch) {
      const group = store.findGroupById(groupMatch[1]);
      if (!group || group.ownerId !== user.id) {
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
      return respondJson(response, 200, { members });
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
      websocketServer.emit('connection', websocket);
    });
  } catch {
    socket.destroy();
  }
});

websocketServer.on('connection', (socket) => {
  const userId = socket.user.id;
  const previous = clients.get(userId);
  if (previous) previous.socket.close(4001, 'Nova sessão iniciada');
  clients.set(userId, {
    socket,
    groupId: null,
    sharing: false,
    sourceName: '',
    shareQuality: '',
    sharingAudio: false,
    alive: true
  });

  socket.on('pong', () => {
    const client = clients.get(userId);
    if (client?.socket === socket) client.alive = true;
  });

  socket.on('message', (raw) => {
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
    const oldGroupId = client.groupId;
    clients.delete(userId);
    if (oldGroupId) broadcastRoom(oldGroupId, { type: 'participant-left', participantId: userId });
    broadcastPresence(oldGroupId);
  });

  send(socket, { type: 'connected', participant: publicUser(socket.user) });
});

function handleSocketMessage(userId, message) {
  const client = clients.get(userId);
  if (!client) return;

  if (message.type === 'join-group') {
    const group = store.findGroupById(String(message.groupId || ''));
    if (!group || !group.memberIds.includes(userId)) {
      return send(client.socket, { type: 'error', message: 'Você não faz parte desse grupo.' });
    }

    const oldGroupId = client.groupId;
    client.groupId = group.id;
    client.sharing = false;
    client.sourceName = '';
    client.shareQuality = '';
    client.sharingAudio = false;
    if (oldGroupId && oldGroupId !== group.id) broadcastPresence(oldGroupId);
    broadcastPresence(group.id);
    return;
  }

  if (!client.groupId) return;

  if (message.type === 'share-started') {
    client.sharing = true;
    client.sourceName = String(message.sourceName || 'Tela');
    client.shareQuality = String(message.quality || 'Automática').slice(0, 32);
    client.sharingAudio = Boolean(message.audio);
    broadcastPresence(client.groupId);
    return;
  }

  if (message.type === 'share-stopped') {
    client.sharing = false;
    client.sourceName = '';
    client.shareQuality = '';
    client.sharingAudio = false;
    broadcastRoom(client.groupId, { type: 'share-stopped', participantId: userId });
    broadcastPresence(client.groupId);
    return;
  }

  if (['watch-request', 'offer', 'answer', 'ice-candidate', 'watch-stopped'].includes(message.type)) {
    const target = clients.get(String(message.targetId || ''));
    if (!target || target.groupId !== client.groupId) return;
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
      sharingAudio: client.sharingAudio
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
  return { id: group.id, name: group.name, inviteCode: group.inviteCode, ownerId: group.ownerId };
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
    if (!client.alive) {
      client.socket.terminate();
      clients.delete(userId);
      if (client.groupId) broadcastPresence(client.groupId);
      continue;
    }
    client.alive = false;
    client.socket.ping();
  }
}, 15_000);
heartbeat.unref();

server.on('close', () => clearInterval(heartbeat));

module.exports = { server };
