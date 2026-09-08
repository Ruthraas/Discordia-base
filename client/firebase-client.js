import { initializeApp } from 'firebase/app';
import { initializeAuth, browserLocalPersistence, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, updateProfile, sendPasswordResetEmail } from 'firebase/auth';
import { getDatabase, ref, get, set, update, remove, onValue, onChildAdded,
  onDisconnect, push, serverTimestamp } from 'firebase/database';

let auth, db, stopConnectionMonitor;
let databaseConnected = false;
const connectionListeners = new Set();
const connectionWaiters = new Set();
// Inlined by scripts/build-firebase.js (esbuild --define) from package.json.
const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0-dev';
const ADMIN_EMAIL = 'ruhtraaas@gmail.com';
const usage = { reads: 0, writes: 0, signals: 0, errors: 0, startedAt: Date.now() };
const config = window.DISCORDIA_FIREBASE_CONFIG || {};
const configured = Boolean(config.apiKey && config.projectId && config.databaseURL && config.appId);
const uid = () => { if (!auth?.currentUser) throw new Error('Entre na sua conta Firebase.'); return auth.currentUser.uid; };
const at = (path) => ref(db, path);
const read = async (path) => { usage.reads += 1; return (await get(at(path))).val(); };
const write = (path, value) => { usage.writes += 1; return set(at(path), value); };
const writeMany = (values) => {
  usage.writes += Object.keys(values).length;
  return update(ref(db), values);
};
const code = () => crypto.randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase();
const user = () => ({ id: uid(), username: auth.currentUser.displayName || 'Integrante' });
const localProfile = () => {
  try { return JSON.parse(localStorage.getItem('screenshare-profile')) || {}; }
  catch { return {}; }
};
const databaseRestUrl = () => String(config.databaseURL || '').replace(/\/$/, '');

async function restDatabase(path, options = {}) {
  const token = await auth.currentUser.getIdToken();
  const segments = String(path || '').split('/').filter(Boolean).map(encodeURIComponent).join('/');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(`${databaseRestUrl()}/${segments}.json?auth=${encodeURIComponent(token)}`, {
      ...options,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(typeof data === 'string' ? data : data?.error || `Erro ${response.status}`);
      error.code = response.status === 401 || response.status === 403 ? 'PERMISSION_DENIED' : 'database/unavailable';
      throw error;
    }
    return data;
  } catch (error) {
    if (error.name === 'AbortError') error.code = 'database/unavailable';
    throw error;
  } finally { clearTimeout(timer); }
}

const restRead = async (path) => { usage.reads += 1; return restDatabase(path); };
const restUpdate = async (values) => {
  usage.writes += Object.keys(values).length;
  await restDatabase('', { method: 'PATCH', body: JSON.stringify(values) });
};

async function requestGroupOverRest(path, options) {
  const me = uid();
  const body = options.body ? JSON.parse(options.body) : {};
  if (path === '/api/groups') {
    const name = String(body.name || '').trim();
    if (name.length < 2 || name.length > 40) throw new Error('Use um nome de grupo de 2 a 40 caracteres.');
    const id = crypto.randomUUID(), inviteCode = code();
    const group = { name, ownerId: me, inviteCode, inviteExpiresAt: 0 };
    await restUpdate({ ['rooms/' + id]: group });
    await restUpdate({ ['members/' + id + '/' + me]: { username: user().username, inviteCode } });
    await restUpdate({ ['userRooms/' + me + '/' + id]: true });
    await restUpdate({ ['invites/' + inviteCode]: id });
    return { group: { ...group, id, adminIds: [] } };
  }
  const inviteCode = window.DiscordiaAdvanced.normalizeInviteCode(body.inviteCode);
  if (!inviteCode) throw new Error('Código de convite inválido.');
  const id = await restRead('invites/' + inviteCode);
  if (!id) throw new Error('Convite inexistente ou revogado.');
  // A guest cannot read the room until its membership exists.
  await restUpdate({ ['members/' + id + '/' + me]: { username: user().username, inviteCode } });
  await restUpdate({ ['userRooms/' + me + '/' + id]: true });
  const group = await restRead('rooms/' + id);
  if (!group) throw new Error('Grupo não encontrado.');
  return { group: { ...group, id, adminIds: [] } };
}

function publishConnectionState(connected) {
  databaseConnected = connected;
  for (const listener of connectionListeners) listener(connected);
  if (!connected) return;
  for (const resolve of connectionWaiters) resolve();
  connectionWaiters.clear();
}

function subscribeDatabaseConnection(listener) {
  connectionListeners.add(listener);
  listener(databaseConnected);
  return () => connectionListeners.delete(listener);
}

function startConnectionMonitor() {
  if (stopConnectionMonitor) return;
  stopConnectionMonitor = onValue(at('.info/connected'),
    (snapshot) => publishConnectionState(snapshot.val() === true),
    () => publishConnectionState(false));
}

function waitForDatabaseConnection(timeoutMs = 5_000) {
  if (databaseConnected) return Promise.resolve();
  if (navigator.onLine === false) return Promise.reject(Object.assign(new Error('Sem Internet. Reconecte e tente novamente.'), { code: 'database/unavailable' }));
  return new Promise((resolve, reject) => {
    let timer;
    const ready = () => {
      clearTimeout(timer);
      connectionWaiters.delete(ready);
      resolve();
    };
    connectionWaiters.add(ready);
    timer = setTimeout(() => {
      connectionWaiters.delete(ready);
      reject(Object.assign(new Error('O serviço de grupos não respondeu. Confira sua Internet ou VPN e tente novamente.'), { code: 'database/unavailable' }));
    }, timeoutMs);
  });
}

async function initialize() {
  if (!configured) throw new Error('Configure client/firebase-config.js seguindo docs/FIREBASE.md.');
  if (!auth) {
    const app = initializeApp(config);
    auth = initializeAuth(app, { persistence: browserLocalPersistence });
    auth.languageCode = 'pt-BR';
    db = getDatabase(app);
    startConnectionMonitor();
  }
  await auth.authStateReady();
}

function friendly(error) {
  const messages = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/email-already-in-use': 'Este e-mail já tem uma conta. Use Entrar ou recupere a senha.',
    'auth/invalid-email': 'Digite um e-mail válido.',
    'auth/weak-password': 'Use uma senha com pelo menos 6 caracteres.',
    'auth/network-request-failed': 'Sem conexão com o Firebase. Sua sessão salva será preservada.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde um pouco antes de tentar novamente.',
    'auth/operation-not-allowed': 'Ative E-mail/senha no Firebase Authentication.',
    'auth/invalid-api-key': 'A apiKey do Firebase não foi configurada corretamente.',
    'database/unavailable': error.message,
    'PERMISSION_DENIED': 'Sem permissão. Confira as regras do Realtime Database e seu acesso ao grupo.'
  };
  return new Error(messages[error.code] || error.message || 'Não foi possível acessar o Firebase.');
}

async function login(email, password, name, register) {
  try {
    await initialize();
    if (register) {
      if (name.trim().length < 3 || name.trim().length > 24) throw new Error('Use um nome de 3 a 24 caracteres.');
      const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(result.user, { displayName: name.trim() });
    } else await signInWithEmailAndPassword(auth, email.trim(), password);
    return user();
  } catch (error) { throw friendly(error); }
}

async function updateAccountProfile(name) {
  await initialize();
  const displayName = String(name || '').trim();
  if (displayName.length < 3 || displayName.length > 24) throw new Error('Use um nome de 3 a 24 caracteres.');
  await updateProfile(auth.currentUser, { displayName });
  return user();
}

function isAdmin() {
  return Boolean(auth?.currentUser?.email && auth.currentUser.email.toLowerCase() === ADMIN_EMAIL);
}

async function recordAppLog(level, message, context = '') {
  try {
    await initialize();
    const entry = push(at('appLogs/' + uid()));
    usage.writes += 1;
    if (level === 'error') usage.errors += 1;
    await set(entry, {
      level: String(level || 'info').slice(0, 12),
      message: String(message || '').slice(0, 500),
      context: String(context || '').slice(0, 120),
      version: APP_VERSION,
      createdAt: serverTimestamp()
    });
  } catch { /* Logging must never interrupt the app. */ }
}

async function readAdminLogs() {
  await initialize();
  if (!isAdmin()) throw new Error('Esta área é exclusiva da conta administradora.');
  usage.reads += 1;
  const data = (await get(at('appLogs'))).val() || {};
  return Object.entries(data).flatMap(([userId, entries]) => Object.entries(entries || {}).map(([id, entry]) => ({ id, userId, ...entry })))
    .sort((a, b) => Number(b.createdAt) - Number(a.createdAt)).slice(0, 100);
}

async function groups() {
  const ids = await read('userRooms/' + uid()) || {};
  const found = await Promise.all(Object.keys(ids).map(async (id) => {
    try { const meta = await read('rooms/' + id); return meta ? { ...meta, id, adminIds: [] } : null; }
    catch (error) { if (error.code === 'PERMISSION_DENIED') return null; throw error; }
  }));
  return found.filter(Boolean);
}

async function request(path, options = {}) {
  await initialize();
  const method = options.method || 'GET';
  if ((path === '/api/groups' && method === 'POST') || path === '/api/groups/join') {
    return requestGroupOverRest(path, options);
  }
  await waitForDatabaseConnection();
  const me = uid();
  const body = options.body ? JSON.parse(options.body) : {};
  if (path === '/api/session') return {
    user: user(),
    token: 'firebase',
    groups: await groups(),
    iceServers: [
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  };
  if (path === '/api/groups' && method === 'GET') return { groups: await groups() };
  const match = path.match(/^\/api\/groups\/([^/]+)(?:\/(invite|members|leave)(?:\/([^/]+))?)?$/);
  if (!match) throw new Error('Operação indisponível no modo Internet.');
  const [, id, action, target] = match;
  if (path.endsWith('/leave') && method === 'POST') {
    await restUpdate({ ['members/' + id + '/' + me]: null, ['userRooms/' + me + '/' + id]: null, ['presence/' + id + '/' + me]: null });
    return { ok: true };
  }
  const group = await read('rooms/' + id);
  if (!group) throw new Error('Grupo não encontrado.');
  if (group.ownerId !== me) throw new Error('Somente o proprietário administra grupos no modo Internet.');
  if (action === 'members' && method === 'GET') {
    const members = await read('members/' + id) || {}, banned = await read('bans/' + id) || {};
    return { members: Object.entries(members).filter(([key]) => !banned[key]).map(([id, data]) => ({ id, username: data.username })),
      banned: Object.entries(banned).map(([id, data]) => ({ id, username: data.username || 'Integrante' })) };
  }
  if (action === 'members' && target) {
    if (target === group.ownerId) throw new Error('O proprietário não pode ser removido.');
    if (method === 'DELETE') {
      if (body.ban) await write('bans/' + id + '/' + target, { username: (await read('members/' + id + '/' + target))?.username || 'Integrante' });
      await remove(at('members/' + id + '/' + target));
      return { ok: true };
    }
    if (method === 'PATCH' && body.action === 'unban') { await remove(at('bans/' + id + '/' + target)); return { ok: true }; }
    throw new Error('Delegação de administradores está disponível apenas no modo local nesta versão.');
  }
  if (action === 'invite') {
    if (body.maxUses) throw new Error('Limite de usos está disponível apenas no modo local. Use validade ou revogue o convite.');
    const previous = group.inviteCode;
    group.inviteCode = code();
    group.inviteExpiresAt = body.expiresInHours ? Date.now() + Math.min(8760, Number(body.expiresInHours)) * 3600000 : 0;
    await write('rooms/' + id, group);
    await remove(at('invites/' + previous));
    await write('invites/' + group.inviteCode, id);
  } else if (method === 'DELETE') {
    // Delete data while the owner still has permission; remove metadata last.
    await Promise.all(['members', 'bans', 'presence', 'signals'].map((key) => remove(at(key + '/' + id))));
    await remove(at('invites/' + group.inviteCode));
    await remove(at('rooms/' + id));
    await remove(at('userRooms/' + me + '/' + id));
    return { ok: true };
  } else if (method === 'PATCH') {
    group.name = String(body.name || '').trim();
    if (group.name.length < 2 || group.name.length > 40) throw new Error('Use um nome de 2 a 40 caracteres.');
    await write('rooms/' + id, group);
  } else throw new Error('Operação indisponível.');
  return { group: { ...group, id, adminIds: [] } };
}

// Adapter for the existing WebRTC signaling messages. Only signaling is stored;
// neither video nor audio is uploaded to Firebase.
class InternetSocket extends EventTarget {
  readyState = 0;
  listeners = [];
  roomListeners = [];
  room = null;
  members = {};
  presence = {};
  known = new Map();
  instance = crypto.randomUUID();
  started = Date.now();
  queue = Promise.resolve();
  // Sharing state is re-applied to presence after every RTDB reconnect, so a
  // network blip does not silently drop a live transmission from the list.
  shareState = null;
  constructor() {
    super();
    queueMicrotask(() => this.start().catch((error) => { this.emit({ type: 'error', message: friendly(error).message }); this.close(); }));
  }
  emit(message) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(message) })); }
  async start() {
    await initialize();
    this.me = uid();
    this.listeners.push(subscribeDatabaseConnection((connected) => {
      if (this.readyState === 3) return;
      if (!connected) {
        if (this.readyState === 1) {
          this.readyState = 0;
          this.dispatchEvent(new Event('offline'));
        }
        return;
      }
      if (this.readyState === 1) return;
      this.readyState = 1;
      // RTDB fired onDisconnect server-side during the drop: our presence node
      // and the one-shot onDisconnect handler are both gone. Restore them now
      // instead of waiting for a join-group that join() would treat as a no-op.
      if (this.room) this.enterPresence().catch((error) => this.emit({ type: 'error', message: friendly(error).message }));
      this.dispatchEvent(new Event('open'));
    }));
  }
  send(raw) {
    if (this.readyState !== 1) return;
    this.queue = this.queue.then(() => this.handle(JSON.parse(raw))).catch((error) => this.emit({ type: 'error', message: friendly(error).message }));
  }
  async leave() {
    this.roomListeners.splice(0).forEach((stop) => stop());
    const presencePath = this.presencePath;
    this.room = null;
    this.presencePath = null;
    this.shareState = null;
    this.members = {}; this.presence = {}; this.known.clear();
    if (presencePath) await remove(at(presencePath)).catch(() => {});
  }
  // Writes (or rewrites) this session's presence node and re-arms the
  // server-side onDisconnect cleanup. Idempotent: safe to call on the initial
  // join and again after every reconnect or share toggle.
  async enterPresence() {
    const id = this.room;
    const presencePath = this.presencePath;
    if (!id || !presencePath || this.readyState !== 1) return;
    await onDisconnect(at(presencePath)).remove();
    const profile = localProfile();
    const basicPresence = {
      username: user().username,
      sharing: false,
      started: this.started,
      ...(this.shareState || {})
    };
    if (this.room !== id) return;
    try {
      await write(presencePath, {
        ...basicPresence,
        bio: String(profile.bio || '').slice(0, 80),
        profileColor: String(profile.color || '').slice(0, 9),
        profilePhoto: String(profile.photo || '').slice(0, 80000)
      });
    } catch (error) {
      // Keep group entry working while an installation still uses the rules
      // from releases prior to profile customization.
      await write(presencePath, basicPresence);
    }
  }
  async join(id) {
    if (this.room === id) return this.enterPresence();
    await this.leave();
    const meta = await read('rooms/' + id);
    if (!meta) throw new Error('Este grupo foi apagado.');
    if (this.readyState !== 1) return;
    this.room = id;
    const fail = () => {
      if (this.room !== id) return;
      this.emit({ type: 'member-removed', groupId: id });
      this.leave();
    };
    this.presencePath = 'presence/' + id + '/' + this.me + '/' + this.instance;
    await this.enterPresence();
    if (this.readyState !== 1 || this.room !== id) return;
    this.roomListeners.push(onValue(at('rooms/' + id), (snapshot) => {
      if (!snapshot.exists()) { this.emit({ type: 'group-deleted', groupId: id }); this.leave(); }
      else this.emit({ type: 'group-updated', group: { ...snapshot.val(), id, adminIds: [] } });
    }, fail));
    this.roomListeners.push(onValue(at('members/' + id), (snapshot) => { this.members = snapshot.val() || {}; this.renderPresence(); }, fail));
    this.roomListeners.push(onValue(at('presence/' + id), (snapshot) => { this.presence = snapshot.val() || {}; this.renderPresence(); }, fail));
    this.roomListeners.push(onChildAdded(at('signals/' + id + '/' + this.me), (snapshot) => {
      const envelope = snapshot.val();
      remove(snapshot.ref).catch(() => {});
      if (!envelope || Date.now() - envelope.createdAt > 30000) return;
      try {
        const message = JSON.parse(envelope.payload);
        if (!ALLOWED_MESSAGES.has(message.type)) return;
        // Sender is enforced by database rules, never trusted from JSON payload.
        this.emit({ ...message, senderId: envelope.senderId,
          ...(message.type === 'annotation' ? { streamId: message.targetId } : {}) });
      } catch { /* Ignore malformed signaling. */ }
    }, fail));
  }
  renderPresence() {
    const { participants, superseded } = window.DiscordiaAdvanced.summarizePresence(
      this.presence, this.members, { id: this.me, instance: this.instance, started: this.started });
    if (superseded) { this.close(4001); return; }
    const next = new Map(participants.map((participant) => [participant.id, participant]));
    for (const [id, old] of this.known) {
      if (!next.has(id)) this.emit({ type: 'participant-left', participantId: id });
      else if (old.sharing && !next.get(id).sharing) this.emit({ type: 'share-stopped', participantId: id });
    }
    this.known = next;
    this.emit({ type: 'presence', participants });
  }
  async handle(message) {
    if (message.type === 'ping') return this.emit({ type: 'pong' });
    if (message.type === 'leave') return this.leave();
    if (message.type === 'join-group') return this.join(message.groupId);
    if (!this.room || this.readyState !== 1) return;
    if (['share-started', 'share-stopped'].includes(message.type)) {
      this.shareState = message.type === 'share-started' ? {
        sharing: true,
        sourceName: String(message.sourceName || '').slice(0, 120),
        shareQuality: String(message.quality || '').slice(0, 50),
        sharingAudio: Boolean(message.audio),
        controlCapable: false
      } : null;
      // Full rewrite (not a partial update): the presence node may have been
      // removed by a reconnect, and a partial write would fail validation.
      return this.enterPresence();
    }
    if (!ALLOWED_MESSAGES.has(message.type)) return;
    usage.signals += 1;
    const targets = message.type === 'annotation' ? [...this.known.keys()] : [message.targetId];
    await Promise.all(targets.filter((target) => target && target !== this.me && this.members[target]).map(async (target) => {
      const pending = push(at('signals/' + this.room + '/' + target));
      await set(pending, { senderId: this.me, payload: JSON.stringify(message), createdAt: serverTimestamp() });
      // A recipient removes immediately; this bounds leftovers if it goes away.
      setTimeout(() => remove(pending).catch(() => {}), 30000);
    }));
  }
  close(code = 1000) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.listeners.splice(0).forEach((stop) => stop());
    this.leave();
    this.dispatchEvent(new CloseEvent('close', { code }));
  }
}

const ALLOWED_MESSAGES = new Set(['watch-request', 'offer', 'answer', 'ice-candidate', 'ice-restart', 'watch-stopped',
  'record-request', 'record-response', 'record-stop', 'record-revoke', 'annotation']);

window.DiscordiaFirebase = {
  configured, projectId: config.projectId,
  login, updateAccountProfile,
  isAdmin,
  usage: () => ({ ...usage }),
  recordAppLog,
  readAdminLogs,
  restore: async () => { await initialize(); return auth.currentUser ? user() : null; },
  logout: async () => { if (auth) await signOut(auth); },
  resetPassword: async (email) => { try { await initialize(); await sendPasswordResetEmail(auth, email.trim()); } catch (error) { throw friendly(error); } },
  request: async (...args) => { try { return await request(...args); } catch (error) { throw friendly(error); } },
  connect: () => new InternetSocket()
};
