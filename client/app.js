const { serverUrlFromRadminIp, serverIpForDisplay } = window.DiscordiaNetwork;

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
  emptyState: document.querySelector('#empty-state'),
  roomView: document.querySelector('#room-view'),
  shareBar: document.querySelector('#share-bar'),
  participantList: document.querySelector('#participant-list'),
  onlineCount: document.querySelector('#online-count'),
  shareButton: document.querySelector('#share-button'),
  shareDot: document.querySelector('#share-dot'),
  shareTitle: document.querySelector('#share-title'),
  shareDetail: document.querySelector('#share-detail'),
  remoteVideo: document.querySelector('#remote-video'),
  videoPlaceholder: document.querySelector('#video-placeholder'),
  streamLabel: document.querySelector('#stream-label'),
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
  shouldReconnect: false,
  iceServers: [],
  captureSources: [],
  captureKind: 'screen',
  pendingCaptureSource: null,
  localStream: null,
  selectedSourceName: '',
  publisherConnections: new Map(),
  viewerConnections: new Map(),
  watchingId: null,
  updateStatus: { state: 'idle', currentVersion: '0.3.0' }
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
  const timeout = setTimeout(() => controller.abort(), 6500);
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
  localStorage.setItem('discordia-session', JSON.stringify({
    serverUrl: state.serverUrl,
    token: state.token,
    user: state.user
  }));
}

async function restoreSession() {
  try {
    const saved = JSON.parse(localStorage.getItem('discordia-session'));
    if (!saved?.token || !saved?.user || !saved?.serverUrl) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1200);
    const response = await fetch(`${saved.serverUrl}/api/groups`, {
      headers: { Authorization: `Bearer ${saved.token}` },
      signal: controller.signal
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
    elements.radminStatus.textContent = info.ip
      ? `Radmin detectado neste PC: ${info.ip}`
      : 'Radmin não detectado. Abra-o e entre em uma rede.';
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
  for (const group of state.groups) {
    const button = document.createElement('button');
    button.type = 'button';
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
  elements.groupSubtitle.textContent = 'Grupo privado · somente convidados';
  elements.copyInviteButton.classList.remove('hidden');
  elements.emptyState.classList.add('hidden');
  elements.roomView.classList.remove('hidden');
  elements.shareBar.classList.remove('hidden');
  sendSocket({ type: 'join-group', groupId: group.id });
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
    const data = await api('/api/groups/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCode: elements.inviteCode.value.trim().toUpperCase() })
    });
    if (!state.groups.some((group) => group.id === data.group.id)) state.groups.push(data.group);
    elements.inviteCode.value = '';
    closeModal(elements.groupModal);
    renderGroups();
    selectGroup(data.group);
  } catch (error) {
    elements.groupError.textContent = error.message;
  }
}

async function copyInvite() {
  if (!state.activeGroup) return;
  try {
    await navigator.clipboard.writeText(state.activeGroup.inviteCode);
    showToast(`Convite ${state.activeGroup.inviteCode} copiado.`);
  } catch {
    showToast(`Código do convite: ${state.activeGroup.inviteCode}`);
  }
}

function connectSocket() {
  state.shouldReconnect = true;
  state.socket?.close();
  const websocketUrl = new URL(state.serverUrl);
  websocketUrl.protocol = websocketUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  websocketUrl.pathname = '/ws';
  websocketUrl.search = new URLSearchParams({ token: state.token });
  const socket = new WebSocket(websocketUrl);
  state.socket = socket;

  socket.addEventListener('open', () => {
    const hostIp = serverIpForDisplay(state.serverUrl);
    updateConnectionStatus('connected', state.isHost ? `HOST · ${hostIp}` : `CONECTADO · ${hostIp}`);
    if (state.activeGroup) {
      sendSocket({ type: 'join-group', groupId: state.activeGroup.id });
      if (state.localStream) sendSocket({ type: 'share-started', sourceName: state.selectedSourceName });
    }
  });

  socket.addEventListener('message', (event) => {
    try { handleSocketMessage(JSON.parse(event.data)); } catch { /* ignora mensagens quebradas */ }
  });

  socket.addEventListener('close', () => {
    updateConnectionStatus('reconnecting', 'RECONECTANDO');
    if (socket !== state.socket || !state.shouldReconnect || !state.token) return;
    clearTimeout(state.reconnectTimer);
    state.reconnectTimer = setTimeout(connectSocket, 2000);
  });
}

function sendSocket(message) {
  if (state.socket?.readyState === WebSocket.OPEN) {
    state.socket.send(JSON.stringify(message));
  }
}

async function handleSocketMessage(message) {
  if (message.type === 'presence') {
    state.participants = message.participants || [];
    const watched = state.participants.find((participant) => participant.id === state.watchingId);
    if (state.watchingId && !watched?.sharing) stopWatching(false);
    renderParticipants();
    return;
  }

  if (message.type === 'watch-request' && state.localStream) {
    await createPublisherConnection(message.senderId);
    return;
  }

  if (message.type === 'offer' && state.watchingId === message.senderId) {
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
    if (!connection) return;
    if (connection.remoteDescription) await connection.addIceCandidate(message.candidate).catch(() => { });
    else connection.queuedCandidates.push(message.candidate);
    return;
  }

  if (message.type === 'watch-stopped') {
    closeConnection(state.publisherConnections, message.senderId);
    return;
  }

  if (message.type === 'share-stopped' || message.type === 'participant-left') {
    closeConnection(state.publisherConnections, message.participantId);
    closeConnection(state.viewerConnections, message.participantId);
    if (state.watchingId === message.participantId) stopWatching(false);
    return;
  }

  if (message.type === 'error') showToast(message.message);
}

function makePeerConnection(remoteId, role) {
  const connection = new RTCPeerConnection({ iceServers: state.iceServers });
  connection.queuedCandidates = [];
  connection.addEventListener('icecandidate', (event) => {
    if (event.candidate) {
      sendSocket({ type: 'ice-candidate', targetId: remoteId, candidate: event.candidate });
    }
  });
  connection.addEventListener('connectionstatechange', () => {
    if (['failed', 'closed'].includes(connection.connectionState)) {
      if (role === 'viewer' && state.watchingId === remoteId) stopWatching(false);
      closeConnection(role === 'viewer' ? state.viewerConnections : state.publisherConnections, remoteId);
    }
  });
  return connection;
}

async function createPublisherConnection(viewerId) {
  closeConnection(state.publisherConnections, viewerId);
  const connection = makePeerConnection(viewerId, 'publisher');
  state.publisherConnections.set(viewerId, connection);
  for (const track of state.localStream.getTracks()) connection.addTrack(track, state.localStream);
  const offer = await connection.createOffer();
  await connection.setLocalDescription(offer);
  sendSocket({ type: 'offer', targetId: viewerId, sdp: connection.localDescription });
}

async function acceptOffer(broadcasterId, description) {
  closeConnection(state.viewerConnections, broadcasterId);
  const connection = makePeerConnection(broadcasterId, 'viewer');
  state.viewerConnections.set(broadcasterId, connection);
  connection.addEventListener('track', (event) => {
    elements.remoteVideo.srcObject = event.streams[0];
    elements.remoteVideo.classList.remove('hidden');
    elements.videoPlaceholder.classList.add('hidden');
    elements.streamLabel.classList.remove('hidden');
  });
  await connection.setRemoteDescription(description);
  await flushIceCandidates(connection);
  const answer = await connection.createAnswer();
  await connection.setLocalDescription(answer);
  sendSocket({ type: 'answer', targetId: broadcasterId, sdp: connection.localDescription });
}

async function flushIceCandidates(connection) {
  for (const candidate of connection.queuedCandidates.splice(0)) {
    await connection.addIceCandidate(candidate).catch(() => { });
  }
}

function watchParticipant(participant) {
  if (!participant.sharing || participant.id === state.user.id) return;
  stopWatching();
  state.watchingId = participant.id;
  elements.streamLabel.textContent = `${participant.username} · ${participant.sourceName || 'Tela'}`;
  elements.streamLabel.classList.remove('hidden');
  elements.videoPlaceholder.querySelector('h2').textContent = `Conectando com ${participant.username}…`;
  elements.videoPlaceholder.querySelector('p').textContent = 'A transmissão aparecerá em alguns instantes.';
  renderParticipants();
  sendSocket({ type: 'watch-request', targetId: participant.id });
}

function stopWatching(notify = true) {
  const oldId = state.watchingId;
  if (notify && oldId) sendSocket({ type: 'watch-stopped', targetId: oldId });
  for (const connection of state.viewerConnections.values()) connection.close();
  state.viewerConnections.clear();
  state.watchingId = null;
  elements.remoteVideo.pause();
  elements.remoteVideo.srcObject = null;
  elements.remoteVideo.classList.add('hidden');
  elements.streamLabel.classList.add('hidden');
  elements.videoPlaceholder.classList.remove('hidden');
  elements.videoPlaceholder.querySelector('h2').textContent = 'Nenhuma transmissão selecionada';
  elements.videoPlaceholder.querySelector('p').textContent = 'Escolha uma pessoa que esteja compartilhando a tela.';
  renderParticipants();
}

function closeConnection(map, participantId) {
  const connection = map.get(participantId);
  if (connection) connection.close();
  map.delete(participantId);
}

function renderParticipants() {
  elements.participantList.replaceChildren();
  elements.onlineCount.textContent = String(state.participants.length);
  const sorted = [...state.participants].sort((a, b) => Number(b.sharing) - Number(a.sharing));

  for (const participant of sorted) {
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
    status.textContent = participant.sharing ? `Transmitindo ${participant.sourceName || 'tela'}` : 'Online';
    copy.append(name, status);
    row.append(avatar, copy);

    if (participant.sharing && participant.id !== state.user.id) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'watch-button';
      button.textContent = state.watchingId === participant.id ? 'ASSISTINDO' : 'ASSISTIR';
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
  for (const card of elements.sourceGrid.querySelectorAll('.source-card')) {
    card.classList.toggle('selected', card.dataset.sourceId === source.id);
  }
}

async function startSharing(source) {
  elements.sourceError.textContent = '';
  try {
    await window.discordiaDesktop.selectCaptureSource(source.id);
    const stream = await navigator.mediaDevices.getDisplayMedia({
      audio: false,
      video: {
        width: { ideal: 1920, max: 3840 },
        height: { ideal: 1080, max: 2160 },
        frameRate: { ideal: 30, max: 60 }
      }
    });
    const track = stream.getVideoTracks()[0];
    if (!track) throw new Error('A fonte não forneceu vídeo.');
    track.contentHint = 'detail';
    track.addEventListener('ended', () => stopSharing(), { once: true });
    state.localStream = stream;
    state.selectedSourceName = source.name;
    closeModal(elements.sourceModal);
    updateShareStatus();
    sendSocket({ type: 'share-started', sourceName: source.name });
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
  updateShareStatus();
  sendSocket({ type: 'share-stopped' });
}

function updateShareStatus() {
  const sharing = Boolean(state.localStream);
  elements.shareDot.classList.toggle('live', sharing);
  elements.shareTitle.textContent = sharing ? 'Sua tela está ao vivo' : 'Você não está transmitindo';
  elements.shareDetail.textContent = sharing ? state.selectedSourceName : 'Janela específica ou tela inteira';
  elements.shareButton.textContent = sharing ? 'PARAR TRANSMISSÃO' : 'COMPARTILHAR TELA';
  elements.shareButton.className = sharing ? 'danger-button' : 'primary';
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
    const [version, status] = await Promise.all([
      window.discordiaDesktop.getAppVersion(),
      window.discordiaDesktop.getUpdateStatus()
    ]);
    renderUpdateStatus({ ...status, currentVersion: version });
  } catch {
    renderUpdateStatus(state.updateStatus);
  }
}

function openModal(modal) { modal.classList.remove('hidden'); }
function closeModal(modal) { modal.classList.add('hidden'); }

let toastTimer;
function showToast(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.remove('hidden');
  toastTimer = setTimeout(() => elements.toast.classList.add('hidden'), 3200);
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
elements.connectionStatus.addEventListener('click', () => state.isHost ? copyHostIp() : showToast(`Conectado a ${serverIpForDisplay(state.serverUrl)} pela rede Radmin.`));
for (const button of elements.updateButtons) button.addEventListener('click', handleUpdateAction);
elements.shareButton.addEventListener('click', () => state.localStream ? stopSharing() : openCapturePicker());
elements.confirmShareButton.addEventListener('click', () => {
  if (state.pendingCaptureSource) startSharing(state.pendingCaptureSource);
});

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

window.addEventListener('beforeunload', () => {
  state.shouldReconnect = false;
  stopSharing();
  stopWatching();
  state.socket?.close();
});

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function boot() {
  const minimumSplash = wait(1650);
  setupUpdaterUi();
  if (localStorage.getItem('discordia-host-mode') === 'true') {
    await hostOnThisComputer({ automatic: true });
  }
  await Promise.allSettled([restoreSession(), detectRadmin(), minimumSplash]);
  elements.splashView.classList.add('splash-exit');
  await wait(360);
  elements.splashView.classList.add('hidden');
  if (!state.user) elements.authView.classList.remove('hidden');
}

boot();
