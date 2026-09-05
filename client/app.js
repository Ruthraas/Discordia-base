const { serverUrlFromRadminIp, serverIpForDisplay } = window.DiscordiaNetwork;

const QUALITY_PRESETS = {
  auto: { label: 'Automática', badge: 'AUTO', description: 'Ajusta conforme sua conexão', width: 1920, height: 1080, fps: 60, bitrate: 9_000_000, degradation: 'balanced' },
  data: { label: 'Leve · 720p 30', badge: '720P', description: 'Menos upload e mais estabilidade', width: 1280, height: 720, fps: 30, bitrate: 2_500_000, degradation: 'balanced' },
  balanced: { label: 'Nítida · 1080p 30', badge: '1080P', description: 'Texto nítido com upload moderado', width: 1920, height: 1080, fps: 30, bitrate: 5_000_000, degradation: 'maintain-resolution' },
  max: { label: 'Fluida · 1080p 60', badge: '60 FPS', description: 'Máxima fluidez para conexões rápidas', width: 1920, height: 1080, fps: 60, bitrate: 9_000_000, degradation: 'balanced' }
};
const DEFAULT_THEME = { accent: '#9ec9ac', base: '#0d0d0f', grain: 18 };

const elements = {
  splashView: document.querySelector('#splash-view'),
  authView: document.querySelector('#auth-view'),
  appView: document.querySelector('#app-view'),
  connectionChoice: document.querySelector('#connection-choice'),
  authCredentials: document.querySelector('#auth-credentials'),
  authPanelTitle: document.querySelector('#auth-panel-title'),
  authPanelCopy: document.querySelector('#auth-panel-copy'),
  joinModeButton: document.querySelector('#join-mode-button'),
  modeBackButton: document.querySelector('#mode-back-button'),
  connectionError: document.querySelector('#connection-error'),
  loginTab: document.querySelector('#login-tab'),
  registerTab: document.querySelector('#register-tab'),
  authForm: document.querySelector('#auth-form'),
  authSubmit: document.querySelector('#auth-submit'),
  authError: document.querySelector('#auth-error'),
  username: document.querySelector('#username'),
  password: document.querySelector('#password'),
  serverUrl: document.querySelector('#server-url'),
  radminStatus: document.querySelector('#radmin-status'),
  localIpButton: document.querySelector('#local-ip-button'),
  hostServerButton: document.querySelector('#host-server-button'),
  hostStatusCard: document.querySelector('#host-status-card'),
  hostAddress: document.querySelector('#host-address'),
  copyHostIpButton: document.querySelector('#copy-host-ip-button'),
  groupList: document.querySelector('#group-list'),
  groupCount: document.querySelector('#group-count'),
  profileAvatar: document.querySelector('#profile-avatar'),
  profileName: document.querySelector('#profile-name'),
  logoutButton: document.querySelector('#logout-button'),
  newGroupButton: document.querySelector('#new-group-button'),
  emptyCreateButton: document.querySelector('#empty-create-button'),
  groupTitle: document.querySelector('#group-title'),
  groupSubtitle: document.querySelector('#group-subtitle'),
  connectionStatus: document.querySelector('#connection-status'),
  updateButtons: document.querySelectorAll('[data-update-action]'),
  copyInviteButton: document.querySelector('#copy-invite-button'),
  manageGroupButton: document.querySelector('#manage-group-button'),
  emptyState: document.querySelector('#empty-state'),
  roomView: document.querySelector('#room-view'),
  shareBar: document.querySelector('#share-bar'),
  participantList: document.querySelector('#participant-list'),
  presenceBubbles: document.querySelector('#presence-bubbles'),
  onlineCount: document.querySelector('#online-count'),
  liveCount: document.querySelector('#live-count'),
  focusViewButton: document.querySelector('#focus-view-button'),
  gridViewButton: document.querySelector('#grid-view-button'),
  streamGrid: document.querySelector('#stream-grid'),
  minimizedStreams: document.querySelector('#minimized-streams'),
  shareButton: document.querySelector('#share-button'),
  shareDot: document.querySelector('#share-dot'),
  shareTitle: document.querySelector('#share-title'),
  shareDetail: document.querySelector('#share-detail'),
  shareMetrics: document.querySelector('#share-metrics'),
  shareQualityLabel: document.querySelector('#share-quality-label'),
  shareAudioLabel: document.querySelector('#share-audio-label'),
  videoPlaceholder: document.querySelector('#video-placeholder'),
  groupModal: document.querySelector('#group-modal'),
  createGroupForm: document.querySelector('#create-group-form'),
  groupName: document.querySelector('#group-name'),
  joinGroupForm: document.querySelector('#join-group-form'),
  inviteCode: document.querySelector('#invite-code'),
  groupError: document.querySelector('#group-error'),
  sourceModal: document.querySelector('#source-modal'),
  sourceGrid: document.querySelector('#source-grid'),
  sourceError: document.querySelector('#source-error'),
  selectedSourceName: document.querySelector('#selected-source-name'),
  confirmShareButton: document.querySelector('#confirm-share-button'),
  shareAudio: document.querySelector('#share-audio'),
  qualityDescription: document.querySelector('#quality-description'),
  qualityBadge: document.querySelector('#quality-badge'),
  manageGroupModal: document.querySelector('#manage-group-modal'),
  editGroupForm: document.querySelector('#edit-group-form'),
  editGroupName: document.querySelector('#edit-group-name'),
  deleteGroupButton: document.querySelector('#delete-group-button'),
  manageGroupError: document.querySelector('#manage-group-error'),
  settingsButton: document.querySelector('#settings-button'),
  compactSidebarButton: document.querySelector('#compact-sidebar-button'),
  settingsModal: document.querySelector('#settings-modal'),
  accentColor: document.querySelector('#accent-color'),
  baseColor: document.querySelector('#base-color'),
  accentValue: document.querySelector('#accent-value'),
  baseValue: document.querySelector('#base-value'),
  grainIntensity: document.querySelector('#grain-intensity'),
  grainValue: document.querySelector('#grain-value'),
  resetThemeButton: document.querySelector('#reset-theme-button'),
  toast: document.querySelector('#toast')
};

const state = {
  authMode: 'login',
  connectionMode: null,
  isHost: false,
  radminIp: null,
  serverUrl: '',
  token: null,
  user: null,
  groups: [],
  activeGroup: null,
  participants: [],
  socket: null,
  reconnectTimer: null,
  reconnectAttempts: 0,
  shouldReconnect: false,
  iceServers: [],
  captureSources: [],
  captureKind: 'screen',
  pendingCaptureSource: null,
  selectedQuality: 'auto',
  localStream: null,
  selectedSourceName: '',
  sharingAudio: false,
  publisherConnections: new Map(),
  viewerConnections: new Map(),
  pendingIceCandidates: new Map(),
  watchingIds: new Set(),
  minimizedIds: new Set(),
  focusedId: null,
  viewMode: 'focus',
  updateStatus: { state: 'idle', currentVersion: '0.4.1' }
};

function showAuthCredentials(mode) {
  state.connectionMode = mode;
  if (mode === 'join') {
    state.isHost = false;
    localStorage.removeItem('discordia-host-mode');
  }
  elements.connectionChoice.classList.add('hidden');
  elements.authCredentials.classList.remove('hidden');
  elements.hostStatusCard.classList.toggle('hidden', mode !== 'host');
  elements.serverUrl.readOnly = mode === 'host';
  elements.authPanelTitle.textContent = mode === 'host' ? 'Servidor pronto.' : 'Entre no servidor.';
  elements.authPanelCopy.textContent = mode === 'host'
    ? 'Agora entre na sua conta ou crie a primeira conta deste servidor.'
    : 'Use sua conta e o IP Radmin enviado pelo anfitrião.';
  setTimeout(() => (mode === 'host' ? elements.username : elements.serverUrl).focus(), 40);
}

function showConnectionChoice() {
  state.connectionMode = null;
  elements.authCredentials.classList.add('hidden');
  elements.connectionChoice.classList.remove('hidden');
  elements.authPanelTitle.textContent = 'Como você quer entrar?';
  elements.authPanelCopy.textContent = 'Escolha uma opção. Qualquer pessoa da rede Radmin pode hospedar.';
  elements.authError.textContent = '';
  elements.connectionError.textContent = '';
}

function setAuthMode(mode) {
  state.authMode = mode;
  elements.loginTab.classList.toggle('active', mode === 'login');
  elements.registerTab.classList.toggle('active', mode === 'register');
  elements.authSubmit.textContent = mode === 'login' ? 'Entrar' : 'Criar conta';
  elements.password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  elements.authError.textContent = '';
}

async function api(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(`${state.serverUrl}${path}`, {
      ...options,
      signal: options.signal || controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Erro ${response.status}`);
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

async function submitAuth(event) {
  event.preventDefault();
  elements.authError.textContent = '';
  elements.authSubmit.disabled = true;
  try {
    state.serverUrl = serverUrlFromRadminIp(elements.serverUrl.value);
    const data = await api(state.authMode === 'login' ? '/api/login' : '/api/register', {
      method: 'POST',
      body: JSON.stringify({ username: elements.username.value.trim(), password: elements.password.value })
    });
    state.token = data.token;
    state.user = data.user;
    state.groups = data.groups || [];
    persistSession();
    await enterApplication();
  } catch (error) {
    elements.authError.textContent = connectionFriendlyError(error);
  } finally {
    elements.authSubmit.disabled = false;
  }
}

function connectionFriendlyError(error) {
  if (error.name === 'AbortError' || (error instanceof TypeError && String(error.message).includes('fetch'))) {
    return 'Servidor indisponível. Confirme o IP, a rede Radmin e a liberação da porta 3210 no computador anfitrião.';
  }
  return error.message || 'Algo deu errado.';
}

async function enterApplication() {
  elements.authView.classList.add('hidden');
  elements.appView.classList.remove('hidden');
  elements.profileName.textContent = state.user.username;
  elements.profileAvatar.textContent = state.user.username.slice(0, 1).toUpperCase();
  updateConnectionStatus('reconnecting', 'CONECTANDO');
  renderGroups();
  try {
    const config = await api('/api/config');
    state.iceServers = Array.isArray(config.iceServers) ? config.iceServers : [];
  } catch {
    state.iceServers = [];
  }
  connectSocket();
  if (state.groups.length === 1) selectGroup(state.groups[0]);
}

function persistSession() {
  localStorage.setItem('discordia-session', JSON.stringify({ serverUrl: state.serverUrl, token: state.token, user: state.user }));
}

async function restoreSession() {
  try {
    const saved = JSON.parse(localStorage.getItem('discordia-session'));
    if (!saved?.token || !saved?.user || !saved?.serverUrl) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1_500);
    const response = await fetch(`${saved.serverUrl}/api/groups`, {
      headers: { Authorization: `Bearer ${saved.token}` }, signal: controller.signal
    });
    clearTimeout(timeout);
    if (!response.ok) throw new Error('Sessão expirada');
    const data = await response.json();
    state.serverUrl = saved.serverUrl;
    state.isHost = localStorage.getItem('discordia-host-mode') === 'true';
    state.token = saved.token;
    state.user = saved.user;
    elements.serverUrl.value = serverIpForDisplay(saved.serverUrl);
    state.groups = data.groups || [];
    await enterApplication();
  } catch {
    localStorage.removeItem('discordia-session');
    state.token = null;
    state.user = null;
  }
}

async function detectRadmin() {
  if (!window.discordiaDesktop?.getRadminInfo) return;
  try {
    const info = await window.discordiaDesktop.getRadminInfo();
    state.radminIp = info.ip || null;
    elements.radminStatus.textContent = info.ip ? `Radmin detectado neste PC: ${info.ip}` : 'Radmin não detectado. Abra-o e entre em uma rede.';
  } catch {
    elements.radminStatus.textContent = 'Todos precisam estar na mesma rede Radmin VPN.';
  }
}

async function hostOnThisComputer({ automatic = false } = {}) {
  if (!window.discordiaDesktop?.startServer) return;
  elements.authError.textContent = '';
  elements.connectionError.textContent = '';
  elements.hostServerButton.disabled = true;
  elements.radminStatus.textContent = 'Iniciando servidor privado…';
  try {
    const result = await window.discordiaDesktop.startServer();
    if (!result.ok) throw new Error(result.error);
    elements.serverUrl.value = result.ip;
    state.serverUrl = `http://${result.ip}:${result.port}`;
    state.radminIp = result.ip;
    state.isHost = true;
    localStorage.setItem('discordia-host-mode', 'true');
    const savedSession = JSON.parse(localStorage.getItem('discordia-session') || 'null');
    if (savedSession?.token && savedSession?.user) {
      savedSession.serverUrl = state.serverUrl;
      localStorage.setItem('discordia-session', JSON.stringify(savedSession));
    }
    elements.radminStatus.textContent = `Servidor ativo em ${result.ip}:${result.port}`;
    elements.hostAddress.textContent = `${result.ip}:${result.port}`;
    showAuthCredentials('host');
    if (!automatic) showToast(`Servidor Discordia ativo · envie o IP ${result.ip} aos seus amigos.`);
    return true;
  } catch (error) {
    if (!automatic) elements.connectionError.textContent = error.message || 'Não foi possível iniciar o servidor.';
    await detectRadmin();
    return false;
  } finally {
    elements.hostServerButton.disabled = false;
  }
}

function logout() {
  state.shouldReconnect = false;
  clearTimeout(state.reconnectTimer);
  stopSharing();
  stopWatching();
  state.socket?.close();
  state.socket = null;
  state.token = null;
  state.user = null;
  state.groups = [];
  state.activeGroup = null;
  localStorage.removeItem('discordia-session');
  elements.password.value = '';
  elements.appView.classList.add('hidden');
  elements.authView.classList.remove('hidden');
  if (state.isHost) showAuthCredentials('host');
  else showConnectionChoice();
}

function renderGroups() {
  elements.groupList.replaceChildren();
  elements.groupCount.textContent = String(state.groups.length);
  for (const group of state.groups) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = group.name;
    button.className = `group-item${state.activeGroup?.id === group.id ? ' active' : ''}`;
    const icon = document.createElement('span');
    icon.className = 'group-icon';
    icon.textContent = group.name.slice(0, 1).toUpperCase();
    const name = document.createElement('span');
    name.textContent = group.name;
    button.append(icon, name);
    button.addEventListener('click', () => selectGroup(group));
    elements.groupList.append(button);
  }
}

function selectGroup(group) {
  if (state.activeGroup?.id === group.id) return;
  if (state.localStream) stopSharing();
  stopWatching();
  state.activeGroup = group;
  state.participants = [];
  renderGroups();
  renderParticipants();
  elements.groupTitle.textContent = group.name;
  elements.groupSubtitle.textContent = `CONVITE ${group.inviteCode}`;
  elements.copyInviteButton.classList.remove('hidden');
  elements.manageGroupButton.classList.toggle('hidden', group.ownerId !== state.user.id);
  elements.emptyState.classList.add('hidden');
  elements.roomView.classList.remove('hidden');
  sendSocket({ type: 'join-group', groupId: group.id });
}

function clearActiveGroup() {
  stopSharing();
  stopWatching();
  state.activeGroup = null;
  state.participants = [];
  elements.groupTitle.textContent = 'Selecione um grupo';
  elements.groupSubtitle.textContent = 'ESPAÇO PRIVADO';
  elements.copyInviteButton.classList.add('hidden');
  elements.manageGroupButton.classList.add('hidden');
  elements.roomView.classList.add('hidden');
  elements.emptyState.classList.remove('hidden');
  renderGroups();
}

async function createGroup(event) {
  event.preventDefault();
  elements.groupError.textContent = '';
  try {
    const data = await api('/api/groups', { method: 'POST', body: JSON.stringify({ name: elements.groupName.value }) });
    state.groups.push(data.group);
    elements.groupName.value = '';
    closeModal(elements.groupModal);
    renderGroups();
    selectGroup(data.group);
  } catch (error) {
    elements.groupError.textContent = error.message;
  }
}

async function joinGroup(event) {
  event.preventDefault();
  elements.groupError.textContent = '';
  try {
    const data = await api('/api/groups/join', { method: 'POST', body: JSON.stringify({ inviteCode: elements.inviteCode.value }) });
    if (!state.groups.some((group) => group.id === data.group.id)) state.groups.push(data.group);
    elements.inviteCode.value = '';
    closeModal(elements.groupModal);
    renderGroups();
    selectGroup(data.group);
  } catch (error) {
    elements.groupError.textContent = error.message;
  }
}

function openManageGroup() {
  if (!state.activeGroup || state.activeGroup.ownerId !== state.user.id) return;
  elements.editGroupName.value = state.activeGroup.name;
  elements.manageGroupError.textContent = '';
  openModal(elements.manageGroupModal);
  setTimeout(() => elements.editGroupName.select(), 30);
}

async function editGroup(event) {
  event.preventDefault();
  if (!state.activeGroup) return;
  elements.manageGroupError.textContent = '';
  try {
    const data = await api(`/api/groups/${state.activeGroup.id}`, { method: 'PATCH', body: JSON.stringify({ name: elements.editGroupName.value }) });
    applyGroupUpdate(data.group);
    closeModal(elements.manageGroupModal);
    showToast('Nome do grupo atualizado para todos.');
  } catch (error) {
    elements.manageGroupError.textContent = error.message;
  }
}

async function deleteGroup() {
  if (!state.activeGroup) return;
  const group = state.activeGroup;
  if (!window.confirm(`Apagar “${group.name}”? Essa ação remove o grupo para todos e não pode ser desfeita.`)) return;
  elements.deleteGroupButton.disabled = true;
  try {
    await api(`/api/groups/${group.id}`, { method: 'DELETE' });
    state.groups = state.groups.filter((item) => item.id !== group.id);
    closeModal(elements.manageGroupModal);
    clearActiveGroup();
    showToast('Grupo apagado.');
  } catch (error) {
    elements.manageGroupError.textContent = error.message;
  } finally {
    elements.deleteGroupButton.disabled = false;
  }
}

function applyGroupUpdate(group) {
  const index = state.groups.findIndex((item) => item.id === group.id);
  if (index >= 0) state.groups[index] = group;
  if (state.activeGroup?.id === group.id) {
    state.activeGroup = group;
    elements.groupTitle.textContent = group.name;
    elements.groupSubtitle.textContent = `CONVITE ${group.inviteCode}`;
  }
  renderGroups();
}

async function copyInvite() {
  if (!state.activeGroup) return;
  try {
    const copied = window.discordiaDesktop?.copyText
      ? await window.discordiaDesktop.copyText(state.activeGroup.inviteCode)
      : await navigator.clipboard.writeText(state.activeGroup.inviteCode).then(() => true);
    if (!copied) throw new Error('O clipboard não confirmou a cópia.');
    showToast(`Convite ${state.activeGroup.inviteCode} copiado.`);
  } catch {
    showToast(`Não foi possível copiar. Código: ${state.activeGroup.inviteCode}`);
  }
}

function connectSocket() {
  if (!state.token || !state.serverUrl) return;
  state.shouldReconnect = true;
  const previousSocket = state.socket;
  state.socket = null;
  previousSocket?.close();
  clearTimeout(state.reconnectTimer);
  const websocketUrl = new URL(state.serverUrl);
  websocketUrl.protocol = websocketUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  websocketUrl.pathname = '/ws';
  websocketUrl.search = new URLSearchParams({ token: state.token });
  const socket = new WebSocket(websocketUrl);
  state.socket = socket;
  const connectionTimeout = setTimeout(() => {
    if (socket.readyState !== WebSocket.OPEN) socket.close();
  }, 8_000);

  socket.addEventListener('open', () => {
    clearTimeout(connectionTimeout);
    state.reconnectAttempts = 0;
    const hostIp = serverIpForDisplay(state.serverUrl);
    updateConnectionStatus('connected', state.isHost ? `HOST · ${hostIp}` : `CONECTADO · ${hostIp}`);
    if (state.activeGroup) {
      sendSocket({ type: 'join-group', groupId: state.activeGroup.id });
      if (state.localStream) sendSharePresence();
      setTimeout(() => {
        for (const participantId of state.watchingIds) sendSocket({ type: 'watch-request', targetId: participantId });
      }, 180);
    }
  });

  socket.addEventListener('message', (event) => {
    try { handleSocketMessage(JSON.parse(event.data)); } catch { /* mensagem inválida é ignorada */ }
  });

  socket.addEventListener('close', () => {
    clearTimeout(connectionTimeout);
    if (socket !== state.socket || !state.shouldReconnect || !state.token) return;
    state.reconnectAttempts += 1;
    const delay = Math.min(15_000, 900 * (1.75 ** Math.min(state.reconnectAttempts, 6))) + Math.random() * 500;
    updateConnectionStatus('reconnecting', navigator.onLine ? `RECONECTANDO · ${Math.ceil(delay / 1000)}S` : 'SEM REDE');
    state.reconnectTimer = setTimeout(connectSocket, delay);
  });

  socket.addEventListener('error', () => updateConnectionStatus('reconnecting', 'SINAL INSTÁVEL'));
}

function sendSocket(message) {
  if (state.socket?.readyState === WebSocket.OPEN) state.socket.send(JSON.stringify(message));
}

function sendSharePresence() {
  const preset = QUALITY_PRESETS[state.selectedQuality];
  sendSocket({ type: 'share-started', sourceName: state.selectedSourceName, quality: preset.label, audio: state.sharingAudio });
}

async function handleSocketMessage(message) {
  if (message.type === 'presence') {
    state.participants = message.participants || [];
    for (const participantId of [...state.watchingIds]) {
      const participant = state.participants.find((item) => item.id === participantId);
      if (!participant?.sharing) stopWatchingParticipant(participantId, false);
    }
    renderParticipants();
    renderStreamGrid();
    return;
  }
  if (message.type === 'group-updated') {
    applyGroupUpdate(message.group);
    showToast(`O grupo agora se chama ${message.group.name}.`);
    return;
  }
  if (message.type === 'group-deleted') {
    state.groups = state.groups.filter((group) => group.id !== message.groupId);
    if (state.activeGroup?.id === message.groupId) {
      closeModal(elements.manageGroupModal);
      clearActiveGroup();
      showToast('Este grupo foi apagado pelo proprietário.');
    } else renderGroups();
    return;
  }
  if (message.type === 'watch-request' && state.localStream) {
    await createPublisherConnection(message.senderId);
    return;
  }
  if (message.type === 'offer' && state.watchingIds.has(message.senderId)) {
    await acceptOffer(message.senderId, message.sdp);
    return;
  }
  if (message.type === 'answer') {
    const connection = state.publisherConnections.get(message.senderId);
    if (connection) {
      await connection.setRemoteDescription(message.sdp);
      await flushIceCandidates(connection);
    }
    return;
  }
  if (message.type === 'ice-candidate') {
    const connection = state.viewerConnections.get(message.senderId) || state.publisherConnections.get(message.senderId);
    if (!connection) {
      const queued = state.pendingIceCandidates.get(message.senderId) || [];
      queued.push(message.candidate);
      state.pendingIceCandidates.set(message.senderId, queued.slice(-20));
      return;
    }
    if (connection.remoteDescription) await connection.addIceCandidate(message.candidate).catch(() => {});
    else connection.queuedCandidates.push(message.candidate);
    return;
  }
  if (message.type === 'watch-stopped') {
    closeConnection(state.publisherConnections, message.senderId);
    return;
  }
  if (message.type === 'share-stopped' || message.type === 'participant-left') {
    closeConnection(state.publisherConnections, message.participantId);
    stopWatchingParticipant(message.participantId, false);
    return;
  }
  if (message.type === 'error') showToast(message.message);
}

function makePeerConnection(remoteId, role) {
  const connection = new RTCPeerConnection({
    iceServers: state.iceServers,
    bundlePolicy: 'max-bundle',
    iceCandidatePoolSize: 4
  });
  connection.queuedCandidates = state.pendingIceCandidates.get(remoteId) || [];
  state.pendingIceCandidates.delete(remoteId);
  connection.addEventListener('icecandidate', (event) => {
    if (event.candidate) sendSocket({ type: 'ice-candidate', targetId: remoteId, candidate: event.candidate });
  });
  connection.addEventListener('connectionstatechange', () => {
    if (connection.connectionState === 'connected') {
      connection.recoveryAttempts = 0;
      renderStreamGrid();
      return;
    }
    if (!['failed', 'disconnected'].includes(connection.connectionState)) return;
    clearTimeout(connection.recoveryTimer);
    connection.recoveryTimer = setTimeout(() => {
      if (!['failed', 'disconnected'].includes(connection.connectionState)) return;
      if (role === 'viewer' && state.watchingIds.has(remoteId)) {
        closeConnection(state.viewerConnections, remoteId);
        renderStreamGrid();
        sendSocket({ type: 'watch-request', targetId: remoteId });
      } else {
        closeConnection(state.publisherConnections, remoteId);
      }
    }, connection.connectionState === 'failed' ? 700 : 4_500);
  });
  return connection;
}

async function createPublisherConnection(viewerId) {
  closeConnection(state.publisherConnections, viewerId);
  const connection = makePeerConnection(viewerId, 'publisher');
  state.publisherConnections.set(viewerId, connection);
  for (const track of state.localStream.getTracks()) {
    const sender = connection.addTrack(track, state.localStream);
    if (track.kind === 'video') await applySenderQuality(sender).catch(() => {});
  }
  const offer = await connection.createOffer();
  await connection.setLocalDescription(offer);
  sendSocket({ type: 'offer', targetId: viewerId, sdp: connection.localDescription });
}

async function applySenderQuality(sender) {
  const preset = QUALITY_PRESETS[state.selectedQuality];
  const parameters = sender.getParameters();
  parameters.encodings ??= [{}];
  parameters.encodings[0].maxBitrate = preset.bitrate;
  parameters.encodings[0].maxFramerate = preset.fps;
  parameters.degradationPreference = preset.degradation;
  await sender.setParameters(parameters);
}

async function acceptOffer(broadcasterId, description) {
  closeConnection(state.viewerConnections, broadcasterId);
  const connection = makePeerConnection(broadcasterId, 'viewer');
  state.viewerConnections.set(broadcasterId, connection);
  connection.addEventListener('track', (event) => {
    connection.remoteStream = event.streams[0];
    renderStreamGrid();
  });
  await connection.setRemoteDescription(description);
  await flushIceCandidates(connection);
  const answer = await connection.createAnswer();
  await connection.setLocalDescription(answer);
  sendSocket({ type: 'answer', targetId: broadcasterId, sdp: connection.localDescription });
}

async function flushIceCandidates(connection) {
  for (const candidate of connection.queuedCandidates.splice(0)) {
    await connection.addIceCandidate(candidate).catch(() => {});
  }
}

function watchParticipant(participant) {
  if (!participant.sharing || participant.id === state.user.id) return;
  if (state.watchingIds.has(participant.id)) {
    if (state.minimizedIds.has(participant.id) || (state.viewMode === 'focus' && state.focusedId !== participant.id)) {
      restoreStream(participant.id);
      return;
    }
    stopWatchingParticipant(participant.id);
    return;
  }
  if (state.viewMode === 'focus') stopWatching();
  if (state.watchingIds.size >= 6) {
    showToast('O modo multitelas aceita até seis transmissões simultâneas.');
    return;
  }
  state.watchingIds.add(participant.id);
  state.focusedId = participant.id;
  renderParticipants();
  renderStreamGrid();
  sendSocket({ type: 'watch-request', targetId: participant.id });
}

function stopWatchingParticipant(participantId, notify = true) {
  if (!state.watchingIds.has(participantId) && !state.viewerConnections.has(participantId)) return;
  if (notify) sendSocket({ type: 'watch-stopped', targetId: participantId });
  state.watchingIds.delete(participantId);
  state.minimizedIds.delete(participantId);
  state.pendingIceCandidates.delete(participantId);
  if (state.focusedId === participantId) state.focusedId = [...state.watchingIds][0] || null;
  closeConnection(state.viewerConnections, participantId);
  renderParticipants();
  renderStreamGrid();
}

function stopWatching(notify = true) {
  for (const participantId of [...state.watchingIds]) {
    if (notify) sendSocket({ type: 'watch-stopped', targetId: participantId });
  }
  for (const connection of state.viewerConnections.values()) {
    clearTimeout(connection.recoveryTimer);
    connection.close();
  }
  state.viewerConnections.clear();
  state.watchingIds.clear();
  state.minimizedIds.clear();
  state.focusedId = null;
  renderParticipants();
  renderStreamGrid();
}

function closeConnection(map, participantId) {
  const connection = map.get(participantId);
  if (connection) {
    clearTimeout(connection.recoveryTimer);
    map.delete(participantId);
    connection.close();
  }
}

function setViewMode(mode) {
  state.viewMode = mode;
  if (mode === 'focus') state.focusedId = state.focusedId || [...state.watchingIds][0] || null;
  elements.focusViewButton.classList.toggle('active', mode === 'focus');
  elements.gridViewButton.classList.toggle('active', mode === 'grid');
  renderStreamGrid();
}

function minimizeStream(participantId) {
  state.minimizedIds.add(participantId);
  if (state.focusedId === participantId) state.focusedId = [...state.watchingIds].find((id) => !state.minimizedIds.has(id)) || null;
  renderStreamGrid();
  renderParticipants();
}

function restoreStream(participantId) {
  state.minimizedIds.delete(participantId);
  state.focusedId = participantId;
  renderStreamGrid();
  renderParticipants();
}

function focusStream(participantId) {
  state.focusedId = participantId;
  state.minimizedIds.delete(participantId);
  setViewMode('focus');
}

function visibleStreamIds() {
  const available = [...state.watchingIds].filter((id) => !state.minimizedIds.has(id));
  if (state.viewMode === 'grid') return available;
  const focused = state.focusedId && available.includes(state.focusedId) ? state.focusedId : available[0];
  return focused ? [focused] : [];
}

function renderStreamGrid() {
  const visibleIds = visibleStreamIds();
  elements.videoPlaceholder.classList.toggle('hidden', visibleIds.length > 0);
  elements.streamGrid.replaceChildren();
  elements.streamGrid.className = `stream-grid ${state.viewMode === 'grid' ? 'grid-mode' : 'focus-mode'}`;
  elements.streamGrid.dataset.count = String(visibleIds.length);
  for (const participantId of visibleIds) {
    const participant = state.participants.find((item) => item.id === participantId) || { id: participantId, username: 'Convidado', sourceName: 'Tela' };
    const connection = state.viewerConnections.get(participantId);
    const tile = document.createElement('article');
    tile.className = `stream-tile${connection?.remoteStream ? '' : ' connecting'}`;
    tile.dataset.participantId = participantId;
    if (connection?.remoteStream) {
      const video = document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.srcObject = connection.remoteStream;
      tile.append(video);
    }
    const toolbar = document.createElement('div');
    toolbar.className = 'stream-toolbar';
    if (state.viewMode === 'grid') toolbar.append(makeStreamTool('□', 'Destacar esta tela', () => focusStream(participantId)));
    toolbar.append(makeStreamTool('↙', 'Minimizar transmissão', () => minimizeStream(participantId)));
    toolbar.append(makeStreamTool('⛶', 'Tela cheia', () => tile.requestFullscreen().catch(() => {})));
    toolbar.append(makeStreamTool('×', 'Parar de assistir', () => stopWatchingParticipant(participantId)));
    const label = document.createElement('div');
    label.className = 'stream-label';
    const live = document.createElement('i');
    const name = document.createElement('span');
    name.textContent = participant.username;
    const details = document.createElement('small');
    details.textContent = `${participant.sourceName || 'Tela'} · ${participant.shareQuality || 'Auto'}${participant.sharingAudio ? ' · Áudio' : ''}`;
    label.append(live, name, details);
    tile.append(toolbar, label);
    elements.streamGrid.append(tile);
  }
  renderMinimizedStreams(visibleIds);
}

function makeStreamTool(symbol, title, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stream-tool';
  button.title = title;
  button.setAttribute('aria-label', title);
  button.textContent = symbol;
  button.addEventListener('click', onClick);
  return button;
}

function renderMinimizedStreams(visibleIds) {
  const hiddenIds = [...state.watchingIds].filter((id) => !visibleIds.includes(id));
  elements.minimizedStreams.replaceChildren();
  elements.minimizedStreams.classList.toggle('hidden', hiddenIds.length === 0);
  for (const id of hiddenIds) {
    const participant = state.participants.find((item) => item.id === id) || { username: 'Convidado' };
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'minimized-chip';
    button.title = 'Restaurar transmissão';
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = participant.username.slice(0, 1).toUpperCase();
    const name = document.createElement('span');
    name.textContent = participant.username;
    button.append(avatar, name);
    button.addEventListener('click', () => restoreStream(id));
    elements.minimizedStreams.append(button);
  }
}

function renderParticipants() {
  elements.participantList.replaceChildren();
  elements.presenceBubbles.replaceChildren();
  elements.onlineCount.textContent = String(state.participants.length);
  const liveTotal = state.participants.filter((participant) => participant.sharing).length;
  elements.liveCount.textContent = `${liveTotal} AO VIVO`;
  const sorted = [...state.participants].sort((a, b) => Number(b.sharing) - Number(a.sharing));
  for (const participant of sorted) {
    const bubble = document.createElement(participant.sharing && participant.id !== state.user.id ? 'button' : 'span');
    if (bubble instanceof HTMLButtonElement) bubble.type = 'button';
    bubble.className = `presence-bubble${participant.sharing ? ' live' : ''}`;
    bubble.textContent = participant.username.slice(0, 1).toUpperCase();
    bubble.title = `${participant.username} · ${participant.sharing ? 'transmitindo' : 'online'}`;
    if (participant.sharing && participant.id !== state.user.id) bubble.addEventListener('click', () => watchParticipant(participant));
    elements.presenceBubbles.append(bubble);

    const row = document.createElement('div');
    row.className = `participant${participant.sharing ? ' live-card' : ''}`;
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = participant.username.slice(0, 1).toUpperCase();
    const copy = document.createElement('div');
    copy.className = 'participant-copy';
    const name = document.createElement('span');
    name.className = 'participant-name';
    name.textContent = participant.id === state.user.id ? `${participant.username} (você)` : participant.username;
    const status = document.createElement('span');
    status.className = `participant-state${participant.sharing ? ' live' : ''}`;
    status.textContent = participant.sharing ? `Transmitindo ${participant.sourceName || 'tela'}` : 'Disponível no espaço';
    copy.append(name, status);
    if (participant.sharing) {
      const meta = document.createElement('span');
      meta.className = 'participant-meta';
      meta.textContent = `${participant.shareQuality || 'Automática'} · ${participant.sharingAudio ? 'COM ÁUDIO' : 'SEM ÁUDIO'}`;
      copy.append(meta);
    }
    row.append(avatar, copy);
    if (participant.sharing && participant.id !== state.user.id) {
      const button = document.createElement('button');
      const watching = state.watchingIds.has(participant.id);
      button.type = 'button';
      button.className = `watch-button${watching ? ' watching' : ''}`;
      const hiddenInFocus = state.viewMode === 'focus' && state.focusedId !== participant.id;
      button.textContent = state.minimizedIds.has(participant.id) ? 'RESTAURAR' : watching && hiddenInFocus ? 'DESTACAR' : watching ? 'OCULTAR' : 'ASSISTIR';
      button.addEventListener('click', () => watchParticipant(participant));
      row.append(button);
    }
    elements.participantList.append(row);
  }
}

async function openCapturePicker() {
  if (!window.discordiaDesktop) {
    showToast('A seleção de janelas funciona dentro do aplicativo Discordia para Windows.');
    return;
  }
  elements.sourceError.textContent = '';
  state.pendingCaptureSource = null;
  elements.selectedSourceName.textContent = 'Escolha uma tela ou janela';
  elements.confirmShareButton.disabled = true;
  elements.sourceGrid.innerHTML = '<div class="source-empty">Carregando telas e janelas…</div>';
  openModal(elements.sourceModal);
  try {
    state.captureSources = await window.discordiaDesktop.listCaptureSources();
    renderCaptureSources();
  } catch (error) {
    elements.sourceError.textContent = `Não foi possível listar as telas: ${error.message}`;
  }
}

function renderCaptureSources() {
  elements.sourceGrid.replaceChildren();
  const sources = state.captureSources.filter((source) => source.kind === state.captureKind);
  if (!sources.length) {
    elements.sourceGrid.innerHTML = '<div class="source-empty">Nenhuma fonte encontrada.</div>';
    return;
  }
  for (const source of sources) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `source-card${state.pendingCaptureSource?.id === source.id ? ' selected' : ''}`;
    button.dataset.sourceId = source.id;
    const thumbnail = document.createElement('img');
    thumbnail.className = 'source-thumbnail';
    thumbnail.src = source.thumbnail;
    thumbnail.alt = '';
    const nameRow = document.createElement('span');
    nameRow.className = 'source-name';
    if (source.icon) {
      const icon = document.createElement('img');
      icon.src = source.icon;
      icon.alt = '';
      nameRow.append(icon);
    }
    const name = document.createElement('span');
    name.textContent = source.name;
    nameRow.append(name);
    button.append(thumbnail, nameRow);
    button.addEventListener('click', () => selectCaptureSource(source));
    elements.sourceGrid.append(button);
  }
}

function selectCaptureSource(source) {
  state.pendingCaptureSource = source;
  elements.selectedSourceName.textContent = source.name;
  elements.confirmShareButton.disabled = false;
  for (const card of elements.sourceGrid.querySelectorAll('.source-card')) card.classList.toggle('selected', card.dataset.sourceId === source.id);
}

function selectQuality(quality) {
  if (!QUALITY_PRESETS[quality]) return;
  state.selectedQuality = quality;
  const preset = QUALITY_PRESETS[quality];
  elements.qualityDescription.textContent = preset.description;
  elements.qualityBadge.textContent = preset.badge;
  for (const option of document.querySelectorAll('[data-quality]')) option.classList.toggle('active', option.dataset.quality === quality);
}

async function startSharing(source) {
  elements.sourceError.textContent = '';
  const preset = QUALITY_PRESETS[state.selectedQuality];
  const wantsAudio = elements.shareAudio.checked;
  try {
    await window.discordiaDesktop.selectCaptureSource(source.id, wantsAudio);
    const stream = await navigator.mediaDevices.getDisplayMedia({
      audio: wantsAudio,
      video: {
        width: { ideal: preset.width, max: preset.width },
        height: { ideal: preset.height, max: preset.height },
        frameRate: { ideal: preset.fps, max: preset.fps }
      }
    });
    const track = stream.getVideoTracks()[0];
    if (!track) throw new Error('A fonte não forneceu vídeo.');
    track.contentHint = 'detail';
    track.addEventListener('ended', () => stopSharing(), { once: true });
    state.localStream = stream;
    state.selectedSourceName = source.name;
    state.sharingAudio = stream.getAudioTracks().length > 0;
    if (wantsAudio && !state.sharingAudio) showToast('A fonte foi iniciada sem áudio. Tente compartilhar a tela inteira ou confira o áudio do Windows.');
    closeModal(elements.sourceModal);
    updateShareStatus();
    sendSharePresence();
  } catch (error) {
    elements.sourceError.textContent = error.name === 'NotAllowedError'
      ? 'O compartilhamento foi cancelado.'
      : `Não foi possível compartilhar: ${error.message}`;
  }
}

function stopSharing() {
  if (!state.localStream) return;
  const stream = state.localStream;
  state.localStream = null;
  for (const track of stream.getTracks()) track.stop();
  for (const connection of state.publisherConnections.values()) connection.close();
  state.publisherConnections.clear();
  state.selectedSourceName = '';
  state.sharingAudio = false;
  updateShareStatus();
  sendSocket({ type: 'share-stopped' });
}

function updateShareStatus() {
  const sharing = Boolean(state.localStream);
  const preset = QUALITY_PRESETS[state.selectedQuality];
  elements.shareDot.classList.toggle('live', sharing);
  elements.shareTitle.textContent = sharing ? 'Sua tela está ao vivo' : 'Seu palco está livre';
  elements.shareDetail.textContent = sharing ? state.selectedSourceName : 'Escolha tela, áudio e qualidade antes de transmitir';
  elements.shareButton.textContent = sharing ? 'PARAR TRANSMISSÃO' : '●  COMPARTILHAR TELA';
  elements.shareButton.className = sharing ? 'danger-button broadcast-button' : 'primary broadcast-button';
  elements.shareMetrics.classList.toggle('hidden', !sharing);
  elements.shareQualityLabel.textContent = preset.label.toUpperCase();
  elements.shareAudioLabel.textContent = state.sharingAudio ? '♫ COM ÁUDIO' : 'SEM ÁUDIO';
}

function updateConnectionStatus(kind, label) {
  elements.connectionStatus.classList.toggle('connected', kind === 'connected');
  elements.connectionStatus.classList.toggle('reconnecting', kind === 'reconnecting');
  elements.connectionStatus.querySelector('span').textContent = label;
}

async function copyHostIp() {
  const ip = state.radminIp || serverIpForDisplay(state.serverUrl);
  if (!ip) return;
  try {
    await navigator.clipboard.writeText(ip);
    showToast(`IP ${ip} copiado. Envie aos seus amigos.`);
  } catch {
    showToast(`IP do anfitrião: ${ip}`);
  }
}

function renderUpdateStatus(status) {
  if (!status) return;
  state.updateStatus = status;
  const labels = {
    idle: `ATUALIZADO · ${status.currentVersion}`,
    development: `VERSÃO ${status.currentVersion}`,
    checking: 'VERIFICANDO…',
    available: `BAIXAR · ${status.version}`,
    downloading: `BAIXANDO · ${status.percent || 0}%`,
    downloaded: 'REINICIAR E INSTALAR',
    installing: 'INSTALANDO…',
    error: 'TENTAR ATUALIZAR'
  };
  for (const button of elements.updateButtons) {
    button.textContent = labels[status.state] || `VERSÃO ${status.currentVersion}`;
    button.title = status.message || 'Atualizações pelo GitHub Releases';
    button.disabled = ['checking', 'downloading', 'installing'].includes(status.state);
    button.classList.toggle('available', status.state === 'available');
    button.classList.toggle('downloading', status.state === 'downloading');
    button.classList.toggle('downloaded', status.state === 'downloaded');
  }
}

async function handleUpdateAction() {
  if (!window.discordiaDesktop?.checkForUpdates) return;
  let status;
  if (state.updateStatus.state === 'available') status = await window.discordiaDesktop.downloadUpdate();
  else if (state.updateStatus.state === 'downloaded') status = await window.discordiaDesktop.installUpdate();
  else status = await window.discordiaDesktop.checkForUpdates();
  renderUpdateStatus(status);
  if (status?.message) showToast(status.message);
}

async function setupUpdaterUi() {
  if (!window.discordiaDesktop) return;
  window.discordiaDesktop.onUpdateStatus?.((status) => renderUpdateStatus(status));
  try {
    const [version, status] = await Promise.all([window.discordiaDesktop.getAppVersion(), window.discordiaDesktop.getUpdateStatus()]);
    renderUpdateStatus({ ...status, currentVersion: version });
  } catch {
    renderUpdateStatus(state.updateStatus);
  }
}

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  return `${parseInt(value.slice(0, 2), 16)}, ${parseInt(value.slice(2, 4), 16)}, ${parseInt(value.slice(4, 6), 16)}`;
}

function accentInk(hex) {
  const channels = hexToRgb(hex).split(',').map(Number).map((value) => {
    const channel = value / 255;
    return channel <= .03928 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  const luminance = .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
  return luminance > .42 ? '#10120c' : '#ffffff';
}

function applyTheme(theme, persist = true) {
  const next = { ...DEFAULT_THEME, ...theme };
  const root = document.documentElement.style;
  root.setProperty('--accent', next.accent);
  root.setProperty('--accent-rgb', hexToRgb(next.accent));
  root.setProperty('--accent-ink', accentInk(next.accent));
  root.setProperty('--base', next.base);
  root.setProperty('--base-rgb', hexToRgb(next.base));
  root.setProperty('--grain-opacity', String(next.grain / 100));
  elements.accentColor.value = next.accent;
  elements.baseColor.value = next.base;
  elements.grainIntensity.value = String(next.grain);
  elements.accentValue.textContent = next.accent.toUpperCase();
  elements.baseValue.textContent = next.base.toUpperCase();
  elements.grainValue.textContent = `${next.grain}%`;
  if (persist) localStorage.setItem('discordia-theme', JSON.stringify(next));
}

function loadTheme() {
  try { applyTheme(JSON.parse(localStorage.getItem('discordia-theme')) || DEFAULT_THEME, false); }
  catch { applyTheme(DEFAULT_THEME, false); }
}

function setCompactSidebar(compact, persist = true) {
  elements.appView.classList.toggle('sidebar-compact', compact);
  elements.compactSidebarButton.textContent = compact ? '◨' : '◧';
  elements.compactSidebarButton.title = compact ? 'Expandir barra de espaços' : 'Recolher barra de espaços';
  elements.compactSidebarButton.setAttribute('aria-label', elements.compactSidebarButton.title);
  if (persist) localStorage.setItem('discordia-compact-sidebar', compact ? 'true' : 'false');
}

function readThemeControls() {
  applyTheme({ accent: elements.accentColor.value, base: elements.baseColor.value, grain: Number(elements.grainIntensity.value) });
}

function openModal(modal) { modal.classList.remove('hidden'); }
function closeModal(modal) { modal.classList.add('hidden'); }

let toastTimer;
function showToast(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.remove('hidden');
  toastTimer = setTimeout(() => elements.toast.classList.add('hidden'), 3_800);
}

elements.loginTab.addEventListener('click', () => setAuthMode('login'));
elements.registerTab.addEventListener('click', () => setAuthMode('register'));
elements.joinModeButton.addEventListener('click', () => showAuthCredentials('join'));
elements.modeBackButton.addEventListener('click', showConnectionChoice);
elements.authForm.addEventListener('submit', submitAuth);
elements.hostServerButton.addEventListener('click', () => hostOnThisComputer());
elements.copyHostIpButton.addEventListener('click', copyHostIp);
elements.localIpButton.addEventListener('click', () => {
  elements.serverUrl.value = '127.0.0.1';
  elements.radminStatus.textContent = 'Modo local selecionado para desenvolvimento.';
});
elements.logoutButton.addEventListener('click', logout);
elements.newGroupButton.addEventListener('click', () => openModal(elements.groupModal));
elements.emptyCreateButton.addEventListener('click', () => openModal(elements.groupModal));
elements.createGroupForm.addEventListener('submit', createGroup);
elements.joinGroupForm.addEventListener('submit', joinGroup);
elements.copyInviteButton.addEventListener('click', copyInvite);
elements.manageGroupButton.addEventListener('click', openManageGroup);
elements.editGroupForm.addEventListener('submit', editGroup);
elements.deleteGroupButton.addEventListener('click', deleteGroup);
elements.connectionStatus.addEventListener('click', () => state.isHost ? copyHostIp() : showToast(`Conectado a ${serverIpForDisplay(state.serverUrl)} pela rede Radmin.`));
for (const button of elements.updateButtons) button.addEventListener('click', handleUpdateAction);
elements.shareButton.addEventListener('click', () => state.localStream ? stopSharing() : openCapturePicker());
elements.confirmShareButton.addEventListener('click', () => {
  if (state.pendingCaptureSource) startSharing(state.pendingCaptureSource);
});
elements.focusViewButton.addEventListener('click', () => setViewMode('focus'));
elements.gridViewButton.addEventListener('click', () => setViewMode('grid'));
elements.settingsButton.addEventListener('click', () => openModal(elements.settingsModal));
elements.compactSidebarButton.addEventListener('click', () => setCompactSidebar(!elements.appView.classList.contains('sidebar-compact')));
elements.accentColor.addEventListener('input', readThemeControls);
elements.baseColor.addEventListener('input', readThemeControls);
elements.grainIntensity.addEventListener('input', readThemeControls);
elements.resetThemeButton.addEventListener('click', () => applyTheme(DEFAULT_THEME));

for (const button of document.querySelectorAll('[data-close-modal]')) {
  button.addEventListener('click', () => closeModal(document.querySelector(`#${button.dataset.closeModal}`)));
}
for (const modal of document.querySelectorAll('.modal-backdrop')) {
  modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(modal); });
}
for (const tab of document.querySelectorAll('[data-source-kind]')) {
  tab.addEventListener('click', () => {
    state.captureKind = tab.dataset.sourceKind;
    state.pendingCaptureSource = null;
    elements.selectedSourceName.textContent = 'Escolha uma tela ou janela';
    elements.confirmShareButton.disabled = true;
    for (const sibling of document.querySelectorAll('[data-source-kind]')) sibling.classList.toggle('active', sibling === tab);
    renderCaptureSources();
  });
}
for (const option of document.querySelectorAll('[data-quality]')) option.addEventListener('click', () => selectQuality(option.dataset.quality));

window.addEventListener('online', () => {
  if (!state.token || state.socket?.readyState === WebSocket.OPEN) return;
  state.reconnectAttempts = 0;
  connectSocket();
});
window.addEventListener('offline', () => updateConnectionStatus('reconnecting', 'SEM REDE'));
window.addEventListener('beforeunload', () => {
  state.shouldReconnect = false;
  stopSharing();
  stopWatching();
  state.socket?.close();
});

function wait(milliseconds) { return new Promise((resolve) => setTimeout(resolve, milliseconds)); }

async function boot() {
  loadTheme();
  setCompactSidebar(localStorage.getItem('discordia-compact-sidebar') === 'true', false);
  selectQuality('auto');
  if (window.discordiaDesktop?.platform && window.discordiaDesktop.platform !== 'win32') {
    elements.shareAudio.disabled = true;
    elements.shareAudio.closest('.audio-setting').title = 'A captura direta de áudio desta versão está disponível no Windows.';
  }
  const minimumSplash = wait(1_650);
  setupUpdaterUi();
  if (localStorage.getItem('discordia-host-mode') === 'true') await hostOnThisComputer({ automatic: true });
  await Promise.allSettled([restoreSession(), detectRadmin(), minimumSplash]);
  elements.splashView.classList.add('splash-exit');
  await wait(360);
  elements.splashView.classList.add('hidden');
  if (!state.user) elements.authView.classList.remove('hidden');
}

boot();
