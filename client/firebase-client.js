import { createInternetSocketClass } from './internet-socket.cjs';
import { createGroupService } from './group-service.cjs';
import { createDatabaseHttp } from './database-http.cjs';
import { initializeApp } from 'firebase/app';
import { initializeAuth, browserLocalPersistence, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, updateProfile, sendPasswordResetEmail } from 'firebase/auth';
import { getDatabase, ref, get, set, remove, onValue, onChildAdded,
  onDisconnect, push, serverTimestamp, forceWebSockets } from 'firebase/database';

let auth, db, stopConnectionMonitor;
let databaseConnected = false;
const connectionListeners = new Set();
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
const code = () => crypto.randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase();
const user = () => ({ id: uid(), username: auth.currentUser.displayName || 'Integrante' });
const localProfile = () => {
  try { return JSON.parse(localStorage.getItem('screenshare-profile')) || {}; }
  catch { return {}; }
};
let http;
const restDatabase = (path, options) => {
  http ||= createDatabaseHttp({
    baseUrl: config.databaseURL,
    getToken: () => { uid(); return auth.currentUser.getIdToken(); }
  });
  return http(path, options);
};

const restRead = async (path) => { usage.reads += 1; return restDatabase(path); };
const restUpdate = async (values) => {
  usage.writes += Object.keys(values).length;
  await restDatabase('', { method: 'PATCH', body: JSON.stringify(values) });
};

function publishConnectionState(connected) {
  databaseConnected = connected;
  for (const listener of connectionListeners) listener(connected);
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

async function initialize() {
  if (!configured) throw new Error('Configure client/firebase-config.js seguindo docs/FIREBASE.md.');
  if (!auth) {
    const app = initializeApp(config);
    auth = initializeAuth(app, { persistence: browserLocalPersistence });
    auth.languageCode = 'pt-BR';
    // JSONP long polling is incompatible with script-src 'self'. Explicit WSS
    // prevents a remembered websocket failure from trapping the SDK in JSONP.
    forceWebSockets();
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
  return Object.assign(new Error(messages[error.code] || error.message || 'Não foi possível acessar o Firebase.'), { code: error.code });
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
  const data = await restDatabase('appLogs') || {};
  return Object.entries(data).flatMap(([userId, entries]) => Object.entries(entries || {}).map(([id, entry]) => ({ id, userId, ...entry })))
    .sort((a, b) => Number(b.createdAt) - Number(a.createdAt)).slice(0, 100);
}

const groupService = createGroupService({
  uid, user, read: restRead,
  write: (path, value) => restUpdate({ [path]: value }),
  restUpdate, code,
  normalizeInviteCode: (value) => window.DiscordiaAdvanced.normalizeInviteCode(value)
});
async function request(path, options) {
  await initialize();
  return groupService.request(path, options);
}

const InternetSocket = createInternetSocketClass({
  initialize, uid, user, subscribeDatabaseConnection, friendly, restUpdate, read, at, onDisconnect, localProfile, write, onValue, onChildAdded, remove, push, set, serverTimestamp, usage,
  summarizePresence: (...args) => window.DiscordiaAdvanced.summarizePresence(...args)
});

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
