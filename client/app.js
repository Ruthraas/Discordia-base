const { serverUrlFromRadminIp, serverIpForDisplay } = window.DiscordiaNetwork;
const { buildSmartInvite, parseSmartInvite, summarizeLatency } = window.DiscordiaAdvanced;
const peerLifecycle = new window.ScreenSharePeers.PeerLifecycle();

const QUALITY_PRESETS = {
  auto: { label: 'Automática', badge: 'AUTO', description: 'Prioriza nitidez; adapta FPS antes de reduzir a resolução', width: 1920, height: 1080, fps: 60, bitrate: 18_000_000, degradation: 'maintain-resolution' },
  data: { label: 'Leve · 720p 30', badge: '720P', description: 'Até 4 Mbps por espectador', width: 1280, height: 720, fps: 30, bitrate: 4_000_000, degradation: 'maintain-resolution' },
  balanced: { label: 'Nítida · 1080p 30', badge: '1080P', description: 'Texto nítido · até 10 Mbps por espectador', width: 1920, height: 1080, fps: 30, bitrate: 10_000_000, degradation: 'maintain-resolution' },
  max: { label: 'Fluida · 1080p 60', badge: '60 FPS', description: 'Até 18 Mbps por espectador; depende da fonte, rede e PC', width: 1920, height: 1080, fps: 60, bitrate: 18_000_000, degradation: 'maintain-resolution' }
};
const DEFAULT_THEME = { accent: '#9ec9ac', base: '#0d0d0f', panel: '#17191d', text: '#f5f7f2', grain: 0, radius: 6 };
const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' }
];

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
  recentServers: document.querySelector('#recent-servers'),
  smartInviteNotice: document.querySelector('#smart-invite-notice'),
  hostServerButton: document.querySelector('#host-server-button'),
  hostStatusCard: document.querySelector('#host-status-card'),
  hostAddress: document.querySelector('#host-address'),
  copyHostIpButton: document.querySelector('#copy-host-ip-button'),
  groupList: document.querySelector('#group-list'),
  groupCount: document.querySelector('#group-count'),
  profileAvatar: document.querySelector('#profile-avatar'),
  profileName: document.querySelector('#profile-name'),
  profileSettingsButton: document.querySelector('#profile-settings-button'),
  profileModal: document.querySelector('#profile-modal'),
  profileForm: document.querySelector('#profile-form'),
  profileDisplayName: document.querySelector('#profile-display-name'),
  profileBio: document.querySelector('#profile-bio'),
  profileColor: document.querySelector('#profile-color'),
  profileError: document.querySelector('#profile-error'),
  logoutButton: document.querySelector('#logout-button'),
  newGroupButton: document.querySelector('#new-group-button'),
  emptyCreateButton: document.querySelector('#empty-create-button'),
  groupTitle: document.querySelector('#group-title'),
  groupSubtitle: document.querySelector('#group-subtitle'),
  connectionStatus: document.querySelector('#connection-status'),
  diagnosticsButton: document.querySelector('#diagnostics-button'),
  updateButtons: document.querySelectorAll('[data-update-action]'),
  copyInviteButton: document.querySelector('#copy-invite-button'),
  manageGroupButton: document.querySelector('#manage-group-button'),
  quickDeleteGroupButton: document.querySelector('#quick-delete-group-button'),
  leaveGroupButton: document.querySelector('#leave-group-button'),
  emptyState: document.querySelector('#empty-state'),
  roomView: document.querySelector('#room-view'),
  shareBar: document.querySelector('#share-bar'),
  participantList: document.querySelector('#participant-list'),
  presenceBubbles: document.querySelector('#presence-bubbles'),
  onlineCount: document.querySelector('#online-count'),
  liveCount: document.querySelector('#live-count'),
  focusViewButton: document.querySelector('#focus-view-button'),
  gridViewButton: document.querySelector('#grid-view-button'),
  layoutSize: document.querySelector('#layout-size'),
  streamGrid: document.querySelector('#stream-grid'),
  minimizedStreams: document.querySelector('#minimized-streams'),
  shareButton: document.querySelector('#share-button'),
  shareDot: document.querySelector('#share-dot'),
  shareTitle: document.querySelector('#share-title'),
  shareDetail: document.querySelector('#share-detail'),
  shareMetrics: document.querySelector('#share-metrics'),
  shareQualityLabel: document.querySelector('#share-quality-label'),
  shareAudioLabel: document.querySelector('#share-audio-label'),
  networkQualityLabel: document.querySelector('#network-quality-label'),
  videoPlaceholder: document.querySelector('#video-placeholder'),
  groupModal: document.querySelector('#group-modal'),
  createGroupForm: document.querySelector('#create-group-form'),
  groupName: document.querySelector('#group-name'),
  joinGroupForm: document.querySelector('#join-group-form'),
  inviteCode: document.querySelector('#invite-code'),
  groupError: document.querySelector('#group-error'),
  joinServerHint: document.querySelector('#join-server-hint'),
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
  inviteUsageLabel: document.querySelector('#invite-usage-label'),
  inviteExpiry: document.querySelector('#invite-expiry'),
  inviteMaxUses: document.querySelector('#invite-max-uses'),
  renewInviteButton: document.querySelector('#renew-invite-button'),
  showInviteQrButton: document.querySelector('#show-invite-qr-button'),
  inviteQrImage: document.querySelector('#invite-qr-image'),
  manageMemberList: document.querySelector('#manage-member-list'),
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
  panelColor: document.querySelector('#panel-color'),
  panelValue: document.querySelector('#panel-value'),
  textColor: document.querySelector('#text-color'),
  textValue: document.querySelector('#text-value'),
  cornerRadius: document.querySelector('#corner-radius'),
  cornerRadiusValue: document.querySelector('#corner-radius-value'),
  interfaceSounds: document.querySelector('#interface-sounds'),
  profilePhoto: document.querySelector('#profile-photo'),
  profilePhotoPreview: document.querySelector('#profile-photo-preview'),
  loginBrightness: document.querySelector('#login-brightness'),
  loginBrightnessValue: document.querySelector('#login-brightness-value'),
  loginGrainIntensity: document.querySelector('#login-grain-intensity'),
  loginGrainValue: document.querySelector('#login-grain-value'),
  loginTextScale: document.querySelector('#login-text-scale'),
  desktopNotifications: document.querySelector('#desktop-notifications'),
  resetThemeButton: document.querySelector('#reset-theme-button'),
  diagnosticsModal: document.querySelector('#diagnostics-modal'),
  adminButton: document.querySelector('#admin-button'),
  adminModal: document.querySelector('#admin-modal'),
  adminUsageLabel: document.querySelector('#admin-usage-label'),
  adminUsageProgress: document.querySelector('#admin-usage-progress'),
  adminReads: document.querySelector('#admin-reads'),
  adminWrites: document.querySelector('#admin-writes'),
  adminSignals: document.querySelector('#admin-signals'),
  adminErrors: document.querySelector('#admin-errors'),
  adminLogList: document.querySelector('#admin-log-list'),
  diagnosticServer: document.querySelector('#diagnostic-server'),
  diagnosticPing: document.querySelector('#diagnostic-ping'),
  diagnosticJitter: document.querySelector('#diagnostic-jitter'),
  diagnosticLoss: document.querySelector('#diagnostic-loss'),
  diagnosticSummary: document.querySelector('#diagnostic-summary'),
  diagnosticDetails: document.querySelector('#diagnostic-details'),
  runDiagnosticsButton: document.querySelector('#run-diagnostics-button'),
  exportDiagnosticsButton: document.querySelector('#export-diagnostics-button'),
  toast: document.querySelector('#toast')
};

const state = {
  authMode: 'login',
  connectionMode: null,
  internet: false,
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
  clientId: crypto.randomUUID(),
  sessionSync: null,
  shouldReconnect: false,
  iceServers: [],
  captureSources: [],
  captureKind: 'screen',
  pendingCaptureSource: null,
  selectedQuality: 'auto',
  localStream: null,
  selectedSourceName: '',
  selectedSourceKind: '',
  sharingAudio: false,
  publisherConnections: new Map(),
  viewerConnections: new Map(),
  pendingIceCandidates: new Map(),
  watchingIds: new Set(),
  reconnectingWatchIds: new Set(),
  minimizedIds: new Set(),
  focusedId: null,
  viewMode: 'focus',
  gridLimit: 0,
  streamAudio: new Map(),
  mutedAll: false,
  recorders: new Map(),
  pendingRecordingIds: new Map(),
  pendingControls: new Map(),
  recordingViewers: new Set(),
  annotationTargets: new Set(),
  annotationHistory: new Map(),
  remoteCursors: new Map(),
  controllingId: null,
  authorizedControllers: new Set(),
  pendingInvite: null,
  previousSharingIds: new Set(),
  notificationsEnabled: localStorage.getItem('discordia-notifications') === 'true',
  localPreview: false,
  streamStats: new Map(),
  diagnostics: null,
  adaptiveTimer: null,
  effectiveQualityLabel: '',
  pendingProfilePhoto: null,
  sessionLogged: false,
  updateStatus: { state: 'idle', currentVersion: '0.7.11' }
};

function showAuthCredentials(mode) {
  state.connectionMode = mode;
  state.internet = mode === 'internet';
  configureAuthFields();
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
  if (state.internet) {
    state.isHost = false;
    elements.authPanelTitle.textContent = 'Bom ter você aqui.';
    elements.authPanelCopy.textContent = 'Use seu e-mail e sua senha para continuar.';
  }
  renderRecentServers();
  setTimeout(() => (state.internet ? document.querySelector('#email') : mode === 'host' ? elements.username : elements.serverUrl).focus(), 40);
}

function configureAuthFields() {
  document.querySelectorAll('.internet-field').forEach((item) => item.classList.toggle('hidden', !state.internet));
  const email = document.querySelector('#email');
  email.required = state.internet;
  const needsName = !state.internet || state.authMode === 'register';
  elements.username.required = needsName;
  elements.username.classList.toggle('hidden', !needsName);
  document.querySelector('label[for="username"]').classList.toggle('hidden', !needsName);
  elements.serverUrl.required = !state.internet;
  for (const selector of ['label[for="server-url"]', '.ip-field', '.field-help', '#recent-servers']) {
    document.querySelector(selector).classList.toggle('hidden', state.internet);
  }
}

function showConnectionChoice() {
  showAuthCredentials('internet');
}

function setAuthMode(mode) {
  state.authMode = mode;
  configureAuthFields();
  elements.loginTab.classList.toggle('active', mode === 'login');
  elements.registerTab.classList.toggle('active', mode === 'register');
  elements.authSubmit.textContent = mode === 'login' ? 'Entrar' : 'Criar conta';
  elements.password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  elements.authError.textContent = '';
}

function setTextScale(value) {
  const scale = Math.max(100, Math.min(140, Number(value) || 100));
  document.documentElement.style.setProperty('--ui-scale', String(scale / 100));
  document.querySelector('#text-scale').value = String(scale);
  document.querySelector('#text-scale-value').textContent = scale + '%';
  if (elements.loginTextScale) elements.loginTextScale.value = String(scale / 100);
  localStorage.setItem('discordia-text-scale', String(scale));
}

async function api(path, options = {}) {
  if (state.internet) return window.DiscordiaFirebase.request(path, options);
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
    if (!response.ok) throw Object.assign(new Error(data.error || `Erro ${response.status}`), { status: response.status });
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
    if (state.internet) {
      state.user = await window.DiscordiaFirebase.login(document.querySelector('#email').value, elements.password.value, elements.username.value, state.authMode === 'register');
      state.token = 'firebase'; // Firebase SDK owns and refreshes the actual tokens.
      state.serverUrl = 'firebase://' + window.DiscordiaFirebase.projectId;
      state.groups = [];
      localStorage.setItem('discordia-last-mode', 'internet');
      persistSession();
      await enterApplication();
      await joinPendingInvite();
      return;
    }
    state.serverUrl = serverUrlFromRadminIp(elements.serverUrl.value);
    const data = await api(state.authMode === 'login' ? '/api/login' : '/api/register', {
      method: 'POST',
      body: JSON.stringify({ username: elements.username.value.trim(), password: elements.password.value })
    });
    state.token = data.token;
    state.user = data.user;
    state.groups = data.groups || [];
    localStorage.setItem('discordia-last-mode', 'local');
    rememberServer(serverIpForDisplay(state.serverUrl));
    persistSession();
    await enterApplication();
    await joinPendingInvite();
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
  if (state.internet) state.iceServers = DEFAULT_ICE_SERVERS;
  document.querySelector('.people-tip p').textContent = state.internet
    ? 'A transmissão busca a melhor rota disponível. O modo automático reage quando a Internet oscila.'
    : 'Conexão direta pela sua rede Radmin. A qualidade depende da rede e do computador de quem transmite.';
  elements.authView.classList.add('hidden');
  elements.appView.classList.remove('hidden');
  elements.profileName.textContent = state.user.username;
  elements.profileAvatar.textContent = state.user.username.slice(0, 1).toUpperCase();
  applySavedProfile();
  elements.adminButton.classList.toggle('hidden', !window.DiscordiaFirebase?.isAdmin?.());
  updateConnectionStatus('reconnecting', 'CONECTANDO');
  renderGroups();
  connectSocket();
  if (!state.sessionLogged) {
    state.sessionLogged = true;
    window.DiscordiaFirebase?.recordAppLog?.('info', 'Aplicativo aberto', 'sessão');
  }
  if (state.groups.length === 1) selectGroup(state.groups[0]);
}

function persistSession() {
  const key = state.internet ? 'discordia-internet-session' : 'discordia-session';
  localStorage.setItem(key, JSON.stringify({ serverUrl: state.serverUrl, token: state.token, user: state.user, groups: state.groups }));
}

async function restoreSession() {
  if (localStorage.getItem('discordia-last-mode') === 'internet' || state.pendingInvite?.internet) {
    if (!window.DiscordiaFirebase?.configured || (state.pendingInvite && !state.pendingInvite.internet)) return;
    const restored = await window.DiscordiaFirebase.restore();
    if (!restored) { showAuthCredentials('internet'); return; }
    state.internet = true;
    state.isHost = false;
    state.user = restored;
    state.token = 'firebase';
    state.serverUrl = 'firebase://' + window.DiscordiaFirebase.projectId;
    try { state.groups = JSON.parse(localStorage.getItem('discordia-internet-session'))?.groups || []; } catch { state.groups = []; }
    state.iceServers = DEFAULT_ICE_SERVERS;
    await enterApplication();
    return;
  }
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem('discordia-session'));
  } catch { localStorage.removeItem('discordia-session'); return; }
  if (!saved?.token || !saved?.user?.username || !saved?.serverUrl) return;
  if (state.pendingInvite && serverIpForDisplay(saved.serverUrl) !== state.pendingInvite.host) return;
  state.serverUrl = saved.serverUrl;
  state.isHost = localStorage.getItem('discordia-host-mode') === 'true';
  state.token = saved.token;
  state.user = saved.user;
  elements.serverUrl.value = serverIpForDisplay(saved.serverUrl);
  state.groups = Array.isArray(saved.groups) ? saved.groups : [];
  await enterApplication();
}

function synchronizeSession() {
  if (state.sessionSync || !state.token) return state.sessionSync;
  const token = state.token, serverUrl = state.serverUrl;
  const current = () => state.token === token && state.serverUrl === serverUrl;
  const pending = (async () => {
    try {
      const data = await api('/api/session').catch(async (error) => {
        if (error.status !== 404) throw error;
        return { ...await api('/api/groups'), ...await api('/api/config') };
      });
      if (!current()) return;
      state.groups = data.groups || [];
      state.iceServers = data.iceServers || [];
      state.token = data.token || token;
      state.user = data.user || state.user;
      persistSession();
      if (state.activeGroup) {
        const group = state.groups.find((item) => item.id === state.activeGroup.id);
        if (group) applyGroupUpdate(group);
        // A transient PERMISSION_DENIED (expired token / rules race on reconnect)
        // makes groups() drop a room we are really in. Keep it open; a genuine
        // deletion still arrives as a 'group-deleted' message from the room listener.
        else if (state.internet) state.groups = [...state.groups, state.activeGroup];
        else clearActiveGroup();
      } else if (state.groups.length === 1) selectGroup(state.groups[0]);
      renderGroups();
      await joinPendingInvite();
    } catch (error) {
      // An unreachable host is not an expired login. Keep credentials for retry.
      if (error.status === 401 && current()) {
        logout();
        showToast('Sua sessão expirou neste servidor. Entre novamente.');
      }
    }
  })();
  state.sessionSync = pending;
  pending.finally(() => { if (state.sessionSync === pending) state.sessionSync = null; });
  return pending;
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
  if (state.internet) {
    window.DiscordiaFirebase.logout().catch(() => {});
    localStorage.removeItem('discordia-internet-session');
  }
  sendSocket({ type: 'leave' });
  state.sessionSync = null;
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
  if (!state.internet) localStorage.removeItem('discordia-session');
  elements.password.value = '';
  elements.appView.classList.add('hidden');
  elements.authView.classList.remove('hidden');
  if (state.isHost) showAuthCredentials('host');
  else if (state.internet) showAuthCredentials('internet');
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
  state.previousSharingIds.clear();
  state.annotationHistory.clear();
  renderGroups();
  renderParticipants();
  elements.groupTitle.textContent = group.name;
  elements.groupSubtitle.textContent = `CONVITE ${group.inviteCode}`;
  elements.copyInviteButton.classList.remove('hidden');
  elements.manageGroupButton.classList.toggle('hidden', !isGroupAdministrator(group));
  elements.quickDeleteGroupButton.classList.toggle('hidden', !(group.ownerId === state.user?.id));
  elements.leaveGroupButton.classList.toggle('hidden', group.ownerId === state.user?.id);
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
  elements.quickDeleteGroupButton.classList.add('hidden');
  elements.leaveGroupButton.classList.add('hidden');
  elements.roomView.classList.add('hidden');
  elements.emptyState.classList.remove('hidden');
  renderGroups();
}

async function createGroup(event) {
  event.preventDefault();
  const submit = elements.createGroupForm.querySelector('button[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  submit.textContent = 'CRIANDO…';
  elements.groupError.textContent = 'Criando seu grupo…';
  try {
    const data = await api('/api/groups', { method: 'POST', body: JSON.stringify({ name: elements.groupName.value }) });
    state.groups.push(data.group);
    persistSession();
    elements.groupName.value = '';
    closeModal(elements.groupModal);
    renderGroups();
    selectGroup(data.group);
    window.DiscordiaFirebase?.recordAppLog?.('info', 'Grupo criado', 'grupos');
  } catch (error) {
    elements.groupError.textContent = error.message;
  } finally {
    submit.disabled = false;
    submit.textContent = 'CRIAR';
  }
}

async function joinGroup(event) {
  event.preventDefault();
  const submit = elements.joinGroupForm.querySelector('button[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  submit.textContent = 'ENTRANDO…';
  elements.groupError.textContent = 'Procurando o grupo…';
  try {
    const smartInvite = parseSmartInvite(elements.inviteCode.value);
    if (smartInvite && smartInvite.host !== serverIpForDisplay(state.serverUrl)) {
      closeModal(elements.groupModal);
      prepareSmartInvite(elements.inviteCode.value);
      return;
    }
    const group = await joinGroupByCode(smartInvite?.code || elements.inviteCode.value);
    state.pendingInvite = null;
    elements.inviteCode.value = '';
    closeModal(elements.groupModal);
    selectGroup(group);
  } catch (error) {
    elements.groupError.textContent = error.message;
  } finally {
    submit.disabled = false;
    submit.textContent = 'ENTRAR';
  }
}

function openManageGroup() {
  if (!isGroupAdministrator(state.activeGroup)) return;
  elements.deleteGroupButton.closest('.danger-zone').classList.toggle('hidden', state.activeGroup.ownerId !== state.user.id);
  elements.editGroupName.value = state.activeGroup.name;
  elements.manageGroupError.textContent = '';
  elements.inviteExpiry.value = '';
  elements.inviteMaxUses.value = '';
  elements.inviteMaxUses.disabled = state.internet;
  elements.inviteMaxUses.title = state.internet ? 'No modo Internet use validade ou renovação do convite.' : '';
  elements.inviteQrImage.classList.add('hidden');
  updateInviteUsage();
  loadGroupMembers();
  openModal(elements.manageGroupModal);
  setTimeout(() => elements.editGroupName.select(), 30);
}

function updateInviteUsage() {
  const group = state.activeGroup;
  if (!group) return;
  const pieces = [];
  if (group.inviteExpiresAt) pieces.push(`expira ${new Date(group.inviteExpiresAt).toLocaleString('pt-BR')}`);
  if (group.inviteMaxUses) pieces.push(`${group.inviteUseCount || 0}/${group.inviteMaxUses} usos`);
  elements.inviteUsageLabel.textContent = pieces.length ? pieces.join(' · ') : 'Sem expiração ou limite';
}

async function renewInvite() {
  if (!state.activeGroup) return;
  if (!window.confirm('O código atual deixará de funcionar. Gerar um novo convite?')) return;
  elements.renewInviteButton.disabled = true;
  try {
    const data = await api(`/api/groups/${state.activeGroup.id}/invite`, {
      method: 'POST',
      body: JSON.stringify({
        expiresInHours: elements.inviteExpiry.value || null,
        maxUses: elements.inviteMaxUses.value || null
      })
    });
    applyGroupUpdate(data.group);
    updateInviteUsage();
    elements.inviteQrImage.classList.add('hidden');
    await copyInvite();
  } catch (error) {
    elements.manageGroupError.textContent = error.message;
  } finally {
    elements.renewInviteButton.disabled = false;
  }
}

async function showInviteQr() {
  if (!state.activeGroup || !window.discordiaDesktop?.createInviteQr) return;
  const link = currentInviteLink();
  const dataUrl = await window.discordiaDesktop.createInviteQr(link);
  if (!dataUrl) return;
  elements.inviteQrImage.src = dataUrl;
  elements.inviteQrImage.classList.toggle('hidden');
}

async function loadGroupMembers() {
  if (!state.activeGroup) return;
  elements.manageMemberList.innerHTML = '<span class="muted">Carregando…</span>';
  try {
    const data = await api(`/api/groups/${state.activeGroup.id}/members`);
    renderManagedMembers(data.members || [], data.banned || []);
  } catch (error) {
    elements.manageMemberList.textContent = error.message;
  }
}

function renderManagedMembers(members, banned) {
  elements.manageMemberList.replaceChildren();
  for (const member of members) {
    const row = managedMemberRow(member, false);
    if (member.id !== state.user.id) {
      const actions = row.querySelector('.member-actions');
      actions.append(
        memberAction('REMOVER', () => removeMember(member, false)),
        memberAction('BLOQUEAR', () => removeMember(member, true), 'ban')
      );
      if (!state.internet && state.activeGroup.ownerId === state.user.id && member.id !== state.activeGroup.ownerId) {
        const admin = state.activeGroup.adminIds?.includes(member.id);
        actions.append(memberAction(admin ? 'RETIRAR ADMIN' : 'TORNAR ADMIN', () => changeAdministrator(member, !admin)));
      }
    }
    elements.manageMemberList.append(row);
  }
  for (const member of banned) {
    const row = managedMemberRow(member, true);
    row.querySelector('.member-actions').append(memberAction('DESBLOQUEAR', () => unbanMember(member)));
    elements.manageMemberList.append(row);
  }
}

function managedMemberRow(member, banned) {
  const row = document.createElement('div');
  row.className = 'manage-member';
  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.textContent = member.username.slice(0, 1).toUpperCase();
  const name = document.createElement('span');
  name.textContent = member.username + (banned ? ' · bloqueado' : member.id === state.activeGroup.ownerId ? ' · proprietário' : state.activeGroup.adminIds?.includes(member.id) ? ' · admin' : '');
  const actions = document.createElement('div');
  actions.className = 'member-actions';
  row.append(avatar, name, actions);
  return row;
}

function memberAction(label, callback, className = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `quiet-button ${className}`;
  button.textContent = label;
  button.addEventListener('click', callback);
  return button;
}

function isGroupAdministrator(group) {
  return Boolean(group && state.user && (group.ownerId === state.user.id || group.adminIds?.includes(state.user.id)));
}

async function changeAdministrator(member, administrator) {
  try {
    const data = await api('/api/groups/' + state.activeGroup.id + '/members/' + member.id, {
      method: 'PATCH', body: JSON.stringify({ action: 'role', administrator })
    });
    applyGroupUpdate(data.group);
    await loadGroupMembers();
  } catch (error) { elements.manageGroupError.textContent = error.message; }
}

async function removeMember(member, ban) {
  if (!state.activeGroup || !window.confirm(`${ban ? 'Bloquear' : 'Remover'} ${member.username} deste grupo?`)) return;
  try {
    await api(`/api/groups/${state.activeGroup.id}/members/${member.id}`, { method: 'DELETE', body: JSON.stringify({ ban }) });
    await loadGroupMembers();
    showToast(`${member.username} foi ${ban ? 'bloqueado' : 'removido'}.`);
  } catch (error) { elements.manageGroupError.textContent = error.message; }
}

async function unbanMember(member) {
  if (!state.activeGroup) return;
  try {
    await api(`/api/groups/${state.activeGroup.id}/members/${member.id}`, { method: 'PATCH', body: JSON.stringify({ action: 'unban' }) });
    await loadGroupMembers();
    showToast(`${member.username} pode usar novos convites novamente.`);
  } catch (error) { elements.manageGroupError.textContent = error.message; }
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

async function leaveGroup() {
  if (!state.activeGroup || state.activeGroup.ownerId === state.user?.id) return;
  const group = state.activeGroup;
  if (!window.confirm(`Sair de “${group.name}”? Você poderá entrar novamente com um novo convite.`)) return;
  try {
    await api(`/api/groups/${group.id}/leave`, { method: 'POST' });
    state.groups = state.groups.filter((item) => item.id !== group.id);
    clearActiveGroup();
    showToast('Você saiu do grupo.');
  } catch (error) { showToast(error.message); }
}

function applyGroupUpdate(group) {
  const index = state.groups.findIndex((item) => item.id === group.id);
  if (index >= 0) state.groups[index] = group;
  if (state.activeGroup?.id === group.id) {
    state.activeGroup = group;
    elements.groupTitle.textContent = group.name;
    elements.groupSubtitle.textContent = `CONVITE ${group.inviteCode}`;
    updateInviteUsage();
    elements.manageGroupButton.classList.toggle('hidden', !isGroupAdministrator(group));
    elements.quickDeleteGroupButton.classList.toggle('hidden', group.ownerId !== state.user?.id);
    elements.leaveGroupButton.classList.toggle('hidden', group.ownerId === state.user?.id);
  }
  renderGroups();
}

async function copyInvite() {
  if (!state.activeGroup) return;
  const link = currentInviteLink();
  const invite = link || state.activeGroup.inviteCode;
  try {
    const copied = window.discordiaDesktop?.copyText
      ? await window.discordiaDesktop.copyText(invite)
      : await navigator.clipboard.writeText(invite).then(() => true);
    if (!copied) throw new Error('O clipboard não confirmou a cópia.');
    showToast(state.internet ? 'Convite copiado. Envie para quem você quer chamar.' : 'Convite copiado · endereço e código incluídos.');
  } catch {
    showToast(`Não foi possível copiar. Código: ${state.activeGroup.inviteCode}`);
  }
}

function currentInviteLink() {
  return state.internet
    ? `discordia://join?project=${encodeURIComponent(window.DiscordiaFirebase.projectId)}&code=${state.activeGroup.inviteCode}`
    : buildSmartInvite(serverIpForDisplay(state.serverUrl), state.activeGroup.inviteCode);
}

async function joinGroupByCode(inviteCode) {
  const data = await api('/api/groups/join', { method: 'POST', body: JSON.stringify({ inviteCode }) });
  if (!state.groups.some((group) => group.id === data.group.id)) state.groups.push(data.group);
  else state.groups = state.groups.map((group) => group.id === data.group.id ? data.group : group);
  persistSession();
  renderGroups();
  window.DiscordiaFirebase?.recordAppLog?.('info', 'Entrada em grupo', 'grupos');
  return data.group;
}

function prepareSmartInvite(value) {
  const invitation = parseSmartInvite(value);
  if (!invitation) {
    showToast('Este link de convite não é válido.');
    return false;
  }
  if (invitation.internet && invitation.host !== window.DiscordiaFirebase?.projectId) {
    showToast('Este convite pertence a outro projeto Firebase. Use o instalador fornecido pelo seu grupo.');
    return false;
  }
  state.pendingInvite = invitation;
  if (state.user && ((invitation.internet && state.internet && invitation.host === window.DiscordiaFirebase?.projectId) ||
      (!invitation.internet && !state.internet && serverIpForDisplay(state.serverUrl) === invitation.host))) {
    joinPendingInvite();
    return true;
  }
  if (state.user) logout();
  state.isHost = false;
  localStorage.removeItem('discordia-host-mode');
  elements.serverUrl.value = invitation.host;
  elements.smartInviteNotice.classList.remove('hidden');
  showAuthCredentials(invitation.internet ? 'internet' : 'join');
  elements.authView.classList.remove('hidden');
  return true;
}

async function joinPendingInvite() {
  if (!state.user || !state.pendingInvite) return;
  if (state.pendingInvite.internet) {
    if (!state.internet || state.pendingInvite.host !== window.DiscordiaFirebase?.projectId) return;
  } else if (state.internet || serverIpForDisplay(state.serverUrl) !== state.pendingInvite.host) return;
  const invitation = state.pendingInvite;
  state.pendingInvite = null;
  elements.smartInviteNotice.classList.add('hidden');
  try {
    const group = await joinGroupByCode(invitation.code);
    selectGroup(group);
    showToast(`Você entrou em “${group.name}” pelo convite inteligente.`);
  } catch (error) {
    state.pendingInvite = invitation;
    elements.inviteCode.value = invitation.code;
    openGroupDialog();
    elements.groupError.textContent = error.message;
  }
}

function rememberServer(host) {
  if (!host) return;
  const servers = readRecentServers().filter((item) => item.host !== host);
  servers.unshift({ host, favorite: readRecentServers().find((item) => item.host === host)?.favorite || false, usedAt: Date.now() });
  localStorage.setItem('discordia-recent-servers', JSON.stringify(servers.slice(0, 8)));
  renderRecentServers();
}

function readRecentServers() {
  try {
    const value = JSON.parse(localStorage.getItem('discordia-recent-servers'));
    return Array.isArray(value) ? value.filter((item) => item?.host).slice(0, 8) : [];
  } catch { return []; }
}

function renderRecentServers() {
  const servers = readRecentServers().sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.usedAt - a.usedAt);
  elements.recentServers.replaceChildren();
  elements.recentServers.classList.toggle('hidden', servers.length === 0 || state.connectionMode !== 'join');
  for (const server of servers) {
    const entry = document.createElement('span');
    entry.className = 'recent-server-entry';
    const choose = document.createElement('button');
    choose.type = 'button';
    choose.className = 'recent-server';
    choose.textContent = server.host;
    choose.title = 'Usar este servidor';
    choose.addEventListener('click', () => { elements.serverUrl.value = server.host; });
    const favorite = document.createElement('button');
    favorite.type = 'button';
    favorite.className = `favorite-server${server.favorite ? ' active' : ''}`;
    favorite.textContent = server.favorite ? '★' : '☆';
    favorite.title = server.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
    favorite.addEventListener('click', () => {
      server.favorite = !server.favorite;
      localStorage.setItem('discordia-recent-servers', JSON.stringify(servers));
      renderRecentServers();
    });
    entry.append(choose, favorite);
    elements.recentServers.append(entry);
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
  websocketUrl.search = new URLSearchParams({ token: state.token, clientId: state.clientId });
  const socket = state.internet ? window.DiscordiaFirebase.connect() : new WebSocket(websocketUrl);
  state.socket = socket;
  const connectionTimeout = setTimeout(() => {
    if (socket.readyState === WebSocket.OPEN || socket !== state.socket) return;
    if (state.internet) {
      updateConnectionStatus('reconnecting', 'TEMPO REAL INDISPONÍVEL');
      return; // The Firebase SDK owns reconnection; keep its listeners alive.
    }
    reconnect();
  }, state.internet ? 12_000 : 4_000);
  let lastResponse = Date.now(), lastTick = Date.now();
  const heartbeat = setInterval(() => {
    const now = Date.now();
    if (now - lastTick > 12_000) lastResponse = now; // Windows resumed from sleep.
    lastTick = now;
    if (socket !== state.socket || socket.readyState !== WebSocket.OPEN) return;
    if (!state.internet && now - lastResponse > 12_000) { reconnect(); return; }
    socket.send(JSON.stringify({ type: 'ping' }));
  }, 3_000);

  socket.addEventListener('open', () => {
    if (socket !== state.socket) return;
    clearTimeout(connectionTimeout);
    lastResponse = Date.now();
    state.reconnectAttempts = 0;
    const hostIp = serverIpForDisplay(state.serverUrl);
    updateConnectionStatus('connected', state.internet ? 'ONLINE' : state.isHost ? `HOST · ${hostIp}` : `CONECTADO · ${hostIp}`);
    if (state.activeGroup) {
      sendSocket({ type: 'join-group', groupId: state.activeGroup.id });
      if (state.localStream) sendSharePresence();
      for (const participantId of state.watchingIds) {
        const peer = state.viewerConnections.get(participantId);
        if (peer?.connectionState !== 'connected') sendSocket({ type: 'watch-request', targetId: participantId });
      }
      for (const [id, peer] of state.publisherConnections) {
        if (['failed', 'disconnected'].includes(peer.connectionState)) restartPublisherConnection(id);
      }
    }
    synchronizeSession();
  });

  socket.addEventListener('message', (event) => {
    if (socket !== state.socket) return;
    lastResponse = Date.now();
    try {
      handleSocketMessage(JSON.parse(event.data)).catch((error) => {
        recordClientError(error, 'conexão');
        showToast(error.message);
      });
    } catch { /* mensagem inválida é ignorada */ }
  });

  function reconnect(event = {}) {
    clearTimeout(connectionTimeout);
    clearInterval(heartbeat);
    if (socket !== state.socket || !state.shouldReconnect || !state.token) return;
    revokeCollaboration();
    for (const id of [...state.recorders.keys()]) stopLocalRecording(id);
    if (event.code === 4001) {
      logout();
      showToast('Sua conta foi aberta em outra janela. Entre novamente para continuar aqui.');
      return;
    }
    // Do not wait for the TCP close handshake on a black-holed VPN route.
    state.socket = null;
    socket.close();
    state.reconnectAttempts += 1;
    const delay = Math.min(4_000, 250 * (2 ** Math.min(state.reconnectAttempts - 1, 5))) + Math.random() * 150;
    updateConnectionStatus('reconnecting', navigator.onLine ? `RECONECTANDO · ${Math.ceil(delay / 1000)}S` : 'SEM REDE');
    state.reconnectTimer = setTimeout(connectSocket, delay);
    synchronizeSession();
  }
  socket.addEventListener('close', reconnect);

  socket.addEventListener('error', () => {
    if (socket === state.socket) updateConnectionStatus('reconnecting', state.internet ? 'TEMPO REAL INDISPONÍVEL' : 'RECONECTANDO AO HOST');
  });

  socket.addEventListener('offline', () => {
    if (socket === state.socket) updateConnectionStatus('reconnecting', navigator.onLine ? 'RECONECTANDO' : 'SEM REDE');
  });
}

function sendSocket(message) {
  if (state.socket?.readyState === WebSocket.OPEN) state.socket.send(JSON.stringify(message));
}

function sendSharePresence() {
  const preset = QUALITY_PRESETS[state.selectedQuality];
  sendSocket({
    type: 'share-started',
    sourceName: state.selectedSourceName,
    quality: state.effectiveQualityLabel || preset.label,
    audio: state.sharingAudio,
    controlCapable: !state.internet && state.selectedSourceKind === 'screen'
  });
}

async function handleSocketMessage(message) {
  if (message.type === 'participant-reconnecting') {
    state.authorizedControllers.delete(message.participantId);
    if (!state.authorizedControllers.size) window.discordiaDesktop?.setRemoteControlEnabled(false);
    state.recordingViewers.delete(message.participantId);
    stopLocalRecording(message.participantId);
    if (state.controllingId === message.participantId) stopRemoteControl(false);
    updateCollaborationStatus();
    return;
  }
  if (message.type === 'presence') {
    const nextParticipants = message.participants || [];
    for (const participant of nextParticipants) {
      if (participant.sharing && participant.id !== state.user.id && !state.previousSharingIds.has(participant.id)) notifyNewShare(participant);
    }
    state.previousSharingIds = new Set(nextParticipants.filter((participant) => participant.sharing).map((participant) => participant.id));
    state.participants = nextParticipants;
    for (const participantId of [...state.watchingIds]) {
      const participant = state.participants.find((item) => item.id === participantId);
      if (participant?.sharing) { cancelWatchTeardown(participantId); continue; }
      const peer = state.viewerConnections.get(participantId);
      // A brief presence / `sharing` flap during an RTDB reconnect must not tear
      // down a working video connection: the media keeps flowing over the blip.
      if (peer && !['failed', 'closed'].includes(peer.connectionState)) {
        deferWatchTeardown(participantId);
      } else {
        state.reconnectingWatchIds.add(participantId);
        stopWatchingParticipant(participantId, false);
      }
    }
    for (const participant of nextParticipants) {
      if (participant.sharing && state.reconnectingWatchIds.delete(participant.id)) watchParticipant(participant);
    }
    renderParticipants();
    renderStreamGrid();
    return;
  }
  if (message.type === 'group-updated') {
    applyGroupUpdate(message.group);
    if (!elements.manageGroupModal.classList.contains('hidden')) loadGroupMembers();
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
  if (message.type === 'member-removed') {
    state.groups = state.groups.filter((group) => group.id !== message.groupId);
    if (state.activeGroup?.id === message.groupId) clearActiveGroup();
    showToast(message.banned ? 'Você foi removido e bloqueado deste grupo.' : 'Você foi removido deste grupo.');
    return;
  }
  if (message.type === 'annotation') {
    applyAnnotationMessage(message);
    return;
  }
  if (message.type === 'record-request' && state.localStream) {
    const stream = state.localStream;
    const participant = state.participants.find((item) => item.id === message.senderId);
    const accepted = window.confirm(`${participant?.username || 'Um integrante'} quer gravar sua transmissão localmente. Permitir?`);
    if (state.localStream !== stream) return;
    if (accepted) state.recordingViewers.add(message.senderId);
    sendSocket({ type: 'record-response', targetId: message.senderId, requestId: message.requestId, accepted });
    updateCollaborationStatus();
    return;
  }
  if (message.type === 'record-response') {
    const pending = state.pendingRecordingIds.get(message.senderId);
    if (!pending || pending.id !== message.requestId || pending.expires < Date.now()) return;
    state.pendingRecordingIds.delete(message.senderId);
    if (message.accepted) await startLocalRecording(message.senderId);
    else showToast('A pessoa que transmite não autorizou a gravação.');
    renderStreamGrid();
    return;
  }
  if (message.type === 'control-request' && state.localStream) {
    if (state.internet) return;
    const stream = state.localStream;
    const participant = state.participants.find((item) => item.id === message.senderId);
    const capable = state.selectedSourceKind === 'screen';
    const accepted = capable && window.confirm(`${participant?.username || 'Um integrante'} pediu controle temporário da sua tela. Permitir até o fim desta transmissão?`);
    if (accepted) {
      if (state.localStream !== stream) return;
      const enabled = await window.discordiaDesktop?.setRemoteControlEnabled(true);
      if (!enabled || state.localStream !== stream) {
        await window.discordiaDesktop?.setRemoteControlEnabled(false);
        sendSocket({ type: 'control-response', targetId: message.senderId, requestId: message.requestId, accepted: false });
        return;
      }
      state.authorizedControllers.add(message.senderId);
    }
    sendSocket({ type: 'control-response', targetId: message.senderId, requestId: message.requestId, accepted });
    updateCollaborationStatus();
    if (!capable) showToast('Controle remoto só está disponível ao compartilhar uma tela inteira.');
    return;
  }
  if (message.type === 'control-response') {
    const pending = state.pendingControls.get(message.senderId);
    if (!pending || pending.id !== message.requestId || pending.expires < Date.now()) return;
    state.pendingControls.delete(message.senderId);
    if (message.accepted) {
      stopRemoteControl();
      state.controllingId = message.senderId;
      showToast('Controle remoto autorizado. Pressione Esc para encerrar.');
    } else {
      showToast('O controle remoto não foi autorizado.');
    }
    renderStreamGrid();
    return;
  }
  if (message.type === 'control-input' && state.localStream && state.authorizedControllers.has(message.senderId)) {
    await window.discordiaDesktop?.injectRemoteInput(message.input);
    return;
  }
  if (message.type === 'control-stop') {
    state.authorizedControllers.delete(message.senderId);
    if (!state.authorizedControllers.size) await window.discordiaDesktop?.setRemoteControlEnabled(false);
    updateCollaborationStatus();
    showToast('O controle remoto foi encerrado.');
    return;
  }
  if (message.type === 'control-revoke') {
    if (state.controllingId === message.senderId) stopRemoteControl(false);
    return;
  }
  if (message.type === 'record-revoke') {
    stopLocalRecording(message.senderId);
    showToast('A autorização de gravação foi encerrada.');
    return;
  }
  if (message.type === 'record-stop') {
    state.recordingViewers.delete(message.senderId);
    updateCollaborationStatus();
    return;
  }
  if (message.type === 'watch-request' && state.localStream) {
    await createPublisherConnection(message.senderId);
    return;
  }
  if (message.type === 'ice-restart' && state.localStream) {
    const peer = state.publisherConnections.get(message.senderId);
    if (message.connectionId && peer?.negotiationId !== message.connectionId) return;
    await restartPublisherConnection(message.senderId);
    return;
  }
  if (message.type === 'offer' && state.watchingIds.has(message.senderId)) {
    await acceptOffer(message.senderId, message.sdp, message.connectionId);
    return;
  }
  if (message.type === 'answer') {
    const connection = state.publisherConnections.get(message.senderId);
    if (connection && (!message.connectionId || message.connectionId === connection.negotiationId) && connection.signalingState === 'have-local-offer') {
      await connection.setRemoteDescription(message.sdp);
      await flushIceCandidates(connection);
    }
    return;
  }
  if (message.type === 'ice-candidate') {
    const role = message.role === 'viewer' ? 'publisher' : 'viewer';
    const connection = (role === 'viewer' ? state.viewerConnections : state.publisherConnections).get(message.senderId);
    const key = message.senderId + ':' + role + ':' + (message.connectionId || 'legacy');
    if (!connection || (message.connectionId && connection.negotiationId !== message.connectionId)) {
      const queued = state.pendingIceCandidates.get(key) || [];
      queued.push(message.candidate);
      state.pendingIceCandidates.set(key, queued.slice(-64));
      if (state.pendingIceCandidates.size > 128) state.pendingIceCandidates.delete(state.pendingIceCandidates.keys().next().value);
      return;
    }
    if (connection.remoteDescription) await connection.addIceCandidate(message.candidate).catch(() => {});
    else connection.queuedCandidates.push(message.candidate);
    return;
  }
  if (message.type === 'watch-unavailable') {
    const peer = state.viewerConnections.get(message.senderId);
    if (message.connectionId && peer && peer.negotiationId !== message.connectionId) return;
    if (state.watchingIds.has(message.senderId)) {
      stopWatchingParticipant(message.senderId);
      showToast('Não foi possível estabelecer o vídeo. Confira a conexão dos dois participantes e tente novamente.');
    }
    return;
  }
  if (message.type === 'watch-stopped') {
    const peer = state.publisherConnections.get(message.senderId);
    if (message.connectionId && peer?.negotiationId !== message.connectionId) return;
    state.authorizedControllers.delete(message.senderId);
    state.recordingViewers.delete(message.senderId);
    if (!state.authorizedControllers.size) await window.discordiaDesktop?.setRemoteControlEnabled(false);
    updateCollaborationStatus();
    closeConnection(state.publisherConnections, message.senderId);
    return;
  }
  if (message.type === 'share-stopped' || message.type === 'participant-left') {
    const id = message.participantId;
    state.authorizedControllers.delete(id);
    if (!state.authorizedControllers.size) await window.discordiaDesktop?.setRemoteControlEnabled(false);
    closeConnection(state.publisherConnections, id);
    stopLocalRecording(id);
    state.recordingViewers.delete(id);
    updateCollaborationStatus();
    state.annotationHistory.delete(id);
    state.annotationTargets.delete(id);
    if (state.controllingId === id) stopRemoteControl(false);
    const peer = state.viewerConnections.get(id);
    if (message.type === 'participant-left' && state.watchingIds.has(id) &&
        peer && !['failed', 'closed'].includes(peer.connectionState)) {
      // Their presence node vanished — most often an RTDB reconnect, not a real
      // exit. Hold the working connection briefly; a genuine departure still
      // lands via deferWatchTeardown or the recovery timer's terminal state.
      deferWatchTeardown(id);
    } else {
      if (message.type === 'participant-left' && state.watchingIds.has(id)) state.reconnectingWatchIds.add(id);
      if (message.type === 'share-stopped') state.reconnectingWatchIds.delete(id);
      cancelWatchTeardown(id);
      stopWatchingParticipant(id, false);
    }
    return;
  }
  if (message.type === 'error') showToast(message.message);
}

function makePeerConnection(remoteId, role, negotiationId = crypto.randomUUID()) {
  const connection = peerLifecycle.create(role + ':' + remoteId, () => new RTCPeerConnection({
    iceServers: state.iceServers,
    bundlePolicy: 'max-bundle',
    iceCandidatePoolSize: 0
  }));
  connection.listenerController = new AbortController();
  const listenerOptions = { signal: connection.listenerController.signal };
  connection.negotiationId = negotiationId;
  const candidateKey = remoteId + ':' + role + ':' + (negotiationId || 'legacy');
  const legacyKey = remoteId + ':' + role + ':legacy';
  connection.queuedCandidates = state.pendingIceCandidates.get(candidateKey) || state.pendingIceCandidates.get(legacyKey) || [];
  state.pendingIceCandidates.delete(candidateKey);
  state.pendingIceCandidates.delete(legacyKey);
  connection.addEventListener('icecandidate', (event) => {
    if (event.candidate) sendSocket({ type: 'ice-candidate', targetId: remoteId, candidate: event.candidate, role, connectionId: connection.negotiationId });
  }, listenerOptions);
  connection.addEventListener('connectionstatechange', () => {
    if (connection.disposed) return;
    if (connection.connectionState === 'connected') {
      clearTimeout(connection.recoveryTimer);
      connection.recoveryAttempts = 0;
      connection.recoveryTicks = 0;
      connection.connectedAt ||= Date.now();
      if (role === 'publisher') {
        const sender = connection.getSenders().find((item) => item.track?.kind === 'video');
        if (sender) applySenderQuality(sender, connection.adaptiveTier).catch((error) => showToast('Limite de qualidade: ' + error.message));
      }
      renderStreamGrid();
      return;
    }
    if (!['failed', 'disconnected'].includes(connection.connectionState)) return;
    schedulePeerRecovery(connection, remoteId, role);
  }, listenerOptions);
  // A negotiation can stall without ever becoming 'failed'.
  schedulePeerRecovery(connection, remoteId, role, 8_000);
  return connection;
}

function schedulePeerRecovery(connection, remoteId, role, delay = 1_200) {
  clearTimeout(connection.recoveryTimer);
  connection.recoveryTimer = setTimeout(async () => {
    const peers = role === 'viewer' ? state.viewerConnections : state.publisherConnections;
    if (connection.disposed || peers.get(remoteId) !== connection || ['connected', 'closed'].includes(connection.connectionState)) return;
    connection.recoveryTicks = (connection.recoveryTicks || 0) + 1;
    if (connection.recoveryTicks > 5) {
      if (role === 'viewer') {
        stopWatchingParticipant(remoteId);
        showToast('A rede não estabeleceu uma rota de vídeo. Tente novamente após verificar a conexão.');
      } else {
        sendSocket({ type: 'watch-unavailable', targetId: remoteId, connectionId: connection.negotiationId });
        closeConnection(peers, remoteId);
      }
      return;
    }
    try {
      if (state.socket?.readyState === WebSocket.OPEN) {
        if (role === 'viewer' && state.watchingIds.has(remoteId)) {
          sendSocket({ type: 'ice-restart', targetId: remoteId, connectionId: connection.negotiationId });
        } else if (role === 'publisher') await restartPublisherConnection(remoteId);
      }
    } catch { /* Retry while this is still the active peer. */ }
    if (peers.get(remoteId) === connection) schedulePeerRecovery(connection, remoteId, role, 5_000);
  }, delay);
}

function restartPublisherConnection(viewerId) {
  return peerLifecycle.run('publisher:' + viewerId, async () => {
    const connection = state.publisherConnections.get(viewerId);
    if (!connection || connection.disposed || !state.localStream) return;
    if (connection.negotiating || Date.now() - (connection.lastRestart || 0) < 5000) return;
    if ((connection.recoveryAttempts || 0) >= 3) {
      sendSocket({ type: 'watch-unavailable', targetId: viewerId, connectionId: connection.negotiationId });
      closeConnection(state.publisherConnections, viewerId);
      return;
    }
    connection.negotiating = true;
    connection.lastRestart = Date.now();
    connection.recoveryAttempts = (connection.recoveryAttempts || 0) + 1;
    try {
      if (connection.signalingState !== 'stable') {
        // Resend the unanswered offer instead of rolling it back while its
        // answer is still travelling through the signaling service.
        if (connection.signalingState === 'have-local-offer') {
          sendSocket({ type: 'offer', targetId: viewerId, sdp: connection.localDescription, connectionId: connection.negotiationId });
        }
        return;
      }
      const offer = await connection.createOffer({ iceRestart: true });
      if (state.publisherConnections.get(viewerId) !== connection) return;
      await connection.setLocalDescription(offer);
      if (state.publisherConnections.get(viewerId) === connection) {
        sendSocket({ type: 'offer', targetId: viewerId, sdp: connection.localDescription, connectionId: connection.negotiationId });
      }
    } finally { connection.negotiating = false; }
  });
}

function createPublisherConnection(viewerId) {
  return peerLifecycle.run('publisher:' + viewerId, async () => {
    if (!state.localStream) return;
    const existing = state.publisherConnections.get(viewerId);
    if (existing && !existing.disposed) {
      // A repeated watch request is idempotent, never an implicit ICE restart.
      if (existing.connectionState !== 'connected' && existing.localDescription &&
          Date.now() - (existing.lastOfferSent || 0) >= 2000) {
        existing.lastOfferSent = Date.now();
        sendSocket({ type: 'offer', targetId: viewerId, sdp: existing.localDescription, connectionId: existing.negotiationId });
      }
      return;
    }
    let connection;
    try {
      connection = makePeerConnection(viewerId, 'publisher');
      connection.adaptiveTier = 'balanced';
      connection.negotiating = true;
      state.publisherConnections.set(viewerId, connection);
      const stream = state.localStream;
      for (const track of stream.getTracks()) {
        if (track.readyState !== 'live') continue;
        const sender = connection.addTrack(track, stream);
        if (track.kind === 'video') await applySenderQuality(sender).catch(() => {});
      }
      if (state.publisherConnections.get(viewerId) !== connection || state.localStream !== stream) return;
      const offer = await connection.createOffer();
      if (state.publisherConnections.get(viewerId) !== connection) return;
      await connection.setLocalDescription(offer);
      if (state.publisherConnections.get(viewerId) !== connection) return;
      connection.lastOfferSent = Date.now();
      sendSocket({ type: 'offer', targetId: viewerId, sdp: connection.localDescription, connectionId: connection.negotiationId });
    } catch (error) {
      if (state.publisherConnections.get(viewerId) === connection) closeConnection(state.publisherConnections, viewerId);
      sendSocket({ type: 'watch-unavailable', targetId: viewerId });
      recordClientError(error, 'criar conexão de vídeo');
    } finally { if (connection) connection.negotiating = false; }
  });
}

async function applySenderQuality(sender, adaptiveTier = null) {
  const tier = state.selectedQuality === 'auto' ? (adaptiveTier || 'balanced') : state.selectedQuality;
  const preset = QUALITY_PRESETS[tier];
  const parameters = sender.getParameters();
  parameters.encodings ??= [{}];
  if (!parameters.encodings.length) parameters.encodings.push({});
  parameters.encodings[0].maxBitrate = preset.bitrate;
  parameters.encodings[0].maxFramerate = preset.fps;
  const settings = sender.track?.getSettings() || {};
  parameters.encodings[0].scaleResolutionDownBy = Math.max(1, (settings.width || preset.width) / preset.width, (settings.height || preset.height) / preset.height);
  parameters.degradationPreference = preset.degradation;
  await sender.setParameters(parameters);
}

function acceptOffer(broadcasterId, description, connectionId) {
  return peerLifecycle.run('viewer:' + broadcasterId, async () => {
    if (!state.watchingIds.has(broadcasterId)) return;
    const id = connectionId || 'legacy';
    if (peerLifecycle.isRetired('viewer:' + broadcasterId, id)) return;
    let connection = state.viewerConnections.get(broadcasterId);
    try {
      if (description?.type !== 'offer' || typeof description.sdp !== 'string' || !description.sdp.startsWith('v=0')) {
        throw new Error('Oferta de vídeo inválida.');
      }
      if (!connection || connection.disposed || connection.negotiationId !== id) {
        closeConnection(state.viewerConnections, broadcasterId);
        connection = makePeerConnection(broadcasterId, 'viewer', id);
        connection.addEventListener('track', event => {
          if (state.viewerConnections.get(broadcasterId) !== connection || connection.disposed) return;
          connection.remoteStream ||= event.streams[0] || new MediaStream();
          if (!connection.remoteStream.getTracks().includes(event.track)) connection.remoteStream.addTrack(event.track);
          // Prefer low playout delay where Chromium supports the hint.
          if (event.receiver && 'jitterBufferTarget' in event.receiver) {
            try { event.receiver.jitterBufferTarget = 50; } catch { /* Optional Chromium hint. */ }
          }
          renderStreamGrid();
        }, { signal: connection.listenerController.signal });
        state.viewerConnections.set(broadcasterId, connection);
      }
      // Duplicate offers reuse the already computed answer. This also bounds
      // CPU work when Firebase replays its inbox after a reconnect.
      if (connection.lastRemoteSdp === description.sdp && connection.localDescription?.type === 'answer') {
        if (Date.now() - (connection.lastAnswerSent || 0) >= 2000) {
          connection.lastAnswerSent = Date.now();
          sendSocket({ type: 'answer', targetId: broadcasterId, sdp: connection.localDescription, connectionId: id });
        }
        return;
      }
      await connection.setRemoteDescription(description);
      if (state.viewerConnections.get(broadcasterId) !== connection) return;
      await flushIceCandidates(connection);
      const answer = await connection.createAnswer();
      if (state.viewerConnections.get(broadcasterId) !== connection) return;
      await connection.setLocalDescription(answer);
      if (state.viewerConnections.get(broadcasterId) === connection) {
        connection.lastRemoteSdp = description.sdp;
        connection.lastAnswerSent = Date.now();
        sendSocket({ type: 'answer', targetId: broadcasterId, sdp: connection.localDescription, connectionId: id });
      }
    } catch (error) {
      if (!connection || state.viewerConnections.get(broadcasterId) === connection) {
        // A negotiation error is terminal for this watch attempt. Never feed
        // it back into an immediate watch-request / offer creation loop.
        stopWatchingParticipant(broadcasterId);
        showToast('Não foi possível iniciar o vídeo. Aguarde um pouco e tente assistir novamente.');
        recordClientError(error, 'negociação de vídeo');
      }
    }
  });
}

async function flushIceCandidates(connection) {
  for (const candidate of connection.queuedCandidates.splice(0)) {
    await connection.addIceCandidate(candidate).catch(() => {});
  }
}

function watchParticipant(participant) {
  if (!participant.sharing || participant.id === state.user.id) return;
  if (state.socket?.readyState !== WebSocket.OPEN) {
    showToast('Aguarde a conexão em tempo real para assistir.');
    return;
  }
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
  retryWatchRequest(participant.id);
}

// A watched participant whose presence briefly drops (RTDB reconnect) keeps its
// live connection for this window before the tile is actually torn down.
const watchTeardownTimers = new Map();
function deferWatchTeardown(participantId) {
  if (watchTeardownTimers.has(participantId)) return;
  const timer = setTimeout(() => {
    watchTeardownTimers.delete(participantId);
    if (!state.watchingIds.has(participantId)) return;
    if (state.participants.find((item) => item.id === participantId)?.sharing) return;
    state.reconnectingWatchIds.add(participantId);
    stopWatchingParticipant(participantId, false);
  }, 9000);
  watchTeardownTimers.set(participantId, timer);
}
function cancelWatchTeardown(participantId) {
  clearTimeout(watchTeardownTimers.get(participantId));
  watchTeardownTimers.delete(participantId);
}

const watchRequestTimers = new Map();
function retryWatchRequest(id, attempt = 0) {
  clearTimeout(watchRequestTimers.get(id));
  const timer = setTimeout(() => {
    if (watchRequestTimers.get(id) !== timer) return;
    watchRequestTimers.delete(id);
    if (!state.watchingIds.has(id) || state.streamStats.get(id)?.videoBytes > 0) return;
    const peer = state.viewerConnections.get(id);
    if ((!peer && attempt >= 4) || attempt >= 14) {
      stopWatchingParticipant(id);
      showToast(peer ? 'Nenhum vídeo recebido. Verifique a rede dos dois participantes; esta rota pode exigir TURN. Tente assistir novamente.' : 'A transmissão não respondeu. Clique em assistir para tentar novamente.');
      return;
    }
    if (!peer) sendSocket({ type: 'watch-request', targetId: id });
    retryWatchRequest(id, attempt + 1);
  }, 3000);
  watchRequestTimers.set(id, timer);
}

function stopWatchingParticipant(participantId, notify = true) {
  clearTimeout(watchRequestTimers.get(participantId));
  watchRequestTimers.delete(participantId);
  cancelWatchTeardown(participantId);
  state.streamStats.delete(participantId);
  if (notify) state.reconnectingWatchIds.delete(participantId);
  if (!state.watchingIds.has(participantId) && !state.viewerConnections.has(participantId)) return;
  if (notify) sendSocket({ type: 'watch-stopped', targetId: participantId, connectionId: state.viewerConnections.get(participantId)?.negotiationId });
  state.watchingIds.delete(participantId);
  state.minimizedIds.delete(participantId);
  for (const key of state.pendingIceCandidates.keys()) if (key.startsWith(participantId + ':')) state.pendingIceCandidates.delete(key);
  stopLocalRecording(participantId);
  state.annotationTargets.delete(participantId);
  state.annotationHistory.delete(participantId);
  if (state.controllingId === participantId) stopRemoteControl(notify);
  if (state.focusedId === participantId) state.focusedId = [...state.watchingIds][0] || null;
  closeConnection(state.viewerConnections, participantId);
  renderParticipants();
  renderStreamGrid();
}

function stopWatching(notify = true) {
  for (const timer of watchRequestTimers.values()) clearTimeout(timer);
  watchRequestTimers.clear();
  for (const timer of watchTeardownTimers.values()) clearTimeout(timer);
  watchTeardownTimers.clear();
  state.streamStats.clear();
  state.reconnectingWatchIds.clear();
  for (const participantId of [...state.watchingIds]) {
    if (notify) sendSocket({ type: 'watch-stopped', targetId: participantId });
  }
  for (const id of [...state.viewerConnections.keys()]) closeConnection(state.viewerConnections, id);
  for (const participantId of [...state.recorders.keys()]) stopLocalRecording(participantId);
  state.pendingRecordingIds.clear();
  if (state.controllingId) stopRemoteControl(notify);
  state.watchingIds.clear();
  state.minimizedIds.clear();
  state.focusedId = null;
  renderParticipants();
  renderStreamGrid();
}

function closeConnection(map, participantId) {
  const connection = map.get(participantId);
  if (connection) {
    map.delete(participantId);
    const stream = connection.remoteStream;
    if (stream) for (const video of elements.streamGrid.querySelectorAll('video')) {
      if (video.srcObject === stream) { video.pause(); video.srcObject = null; }
    }
    peerLifecycle.dispose(connection);
    if (map === state.publisherConnections) {
      state.authorizedControllers.delete(participantId);
      if (!state.authorizedControllers.size) window.discordiaDesktop?.setRemoteControlEnabled(false).catch(() => {});
      updateCollaborationStatus();
    }
  }
}

function setViewMode(mode) {
  state.viewMode = mode;
  localStorage.setItem('discordia-layout', JSON.stringify({ mode, limit: state.gridLimit }));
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
  if (state.viewMode === 'grid' && state.gridLimit) {
    state.watchingIds = new Set([participantId, ...state.watchingIds]);
  }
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
  if (state.localPreview && state.localStream) available.unshift(state.user.id);
  if (state.viewMode === 'grid') return state.gridLimit ? available.slice(0, state.gridLimit) : available;
  const focused = state.focusedId && available.includes(state.focusedId) ? state.focusedId : available[0];
  return focused ? [focused] : [];
}

function renderStreamGrid() {
  const visibleIds = visibleStreamIds();
  elements.videoPlaceholder.classList.toggle('hidden', visibleIds.length > 0);
  const retainedIds = new Set(state.watchingIds);
  if (state.localStream && state.localPreview) retainedIds.add(state.user.id);
  for (const tile of elements.streamGrid.children) {
    if (!retainedIds.has(tile.dataset.participantId)) tile.remove();
  }
  elements.streamGrid.className = `stream-grid ${state.viewMode === 'grid' ? 'grid-mode' : 'focus-mode'}`;
  elements.streamGrid.dataset.count = String(visibleIds.length);
  elements.streamGrid.dataset.layout = state.gridLimit ? String(state.gridLimit) : 'auto';
  for (const participantId of retainedIds) {
    const own = participantId === state.user?.id;
    const participant = state.participants.find((item) => item.id === participantId) || { id: participantId, username: 'Convidado', sourceName: 'Tela' };
    const connection = own ? { remoteStream: state.localStream } : state.viewerConnections.get(participantId);
    let tile = [...elements.streamGrid.children].find((node) => node.dataset.participantId === participantId);
    if (!tile) {
      tile = document.createElement('article');
      elements.streamGrid.append(tile);
    }
    // Toggle only the classes this render owns — never reset className, or an
    // active `theater-fullscreen` (the fallback for the local preview) is wiped.
    tile.classList.add('stream-tile');
    tile.classList.toggle('connecting', !connection?.remoteStream);
    tile.dataset.participantId = participantId;
    const inTheater = tile.classList.contains('theater-fullscreen');
    tile.classList.toggle('hidden', !inTheater && !visibleIds.includes(participantId));
    tile.style.order = String(Math.max(0, visibleIds.indexOf(participantId)));
    for (const old of tile.querySelectorAll('.stream-toolbar, .stream-label, .recording-badge')) old.remove();
    if (connection?.remoteStream) {
      const video = tile.querySelector('video') || document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      if (video.srcObject !== connection.remoteStream) video.srcObject = connection.remoteStream;
      const audio = getStreamAudio(participantId);
      video.volume = audio.volume;
      video.muted = own || state.mutedAll || audio.muted || (!visibleIds.includes(participantId) && document.pictureInPictureElement !== video);
      if (!video.parentNode) tile.append(video);
      if (video.paused) video.play().catch(() => {
        // Autoplay with audio may require a second user gesture. Keep video
        // visible and let the existing audio control enable sound explicitly.
        video.muted = true;
        audio.muted = true;
        video.play().catch(() => {});
      });
    } else tile.querySelector('video')?.remove();
    let collaborationLayer = tile.querySelector('canvas');
    if (!collaborationLayer) {
      collaborationLayer = document.createElement('canvas');
      setupCollaborationLayer(collaborationLayer, participantId);
      tile.append(collaborationLayer);
    }
    collaborationLayer.className = `collaboration-layer${state.annotationTargets.has(participantId) ? ' drawing' : ''}${state.controllingId === participantId ? ' controlling' : ''}`;
    const toolbar = document.createElement('div');
    toolbar.className = 'stream-toolbar';
    if (state.viewMode === 'grid') toolbar.append(makeStreamTool('□', 'Destacar esta tela', () => focusStream(participantId)));
    if (connection?.remoteStream) {
      if (!own) toolbar.append(makeAudioControl(tile.querySelector('video'), participantId));
      toolbar.append(makeStreamTool('◩', 'Abrir Picture-in-Picture', () => togglePictureInPicture(tile.querySelector('video'))));
      toolbar.append(makeStreamTool('✎', 'Apontar ou desenhar · duplo clique limpa', () => toggleAnnotations(participantId), state.annotationTargets.has(participantId)));
      if (!own) toolbar.append(makeStreamTool('●', state.recorders.has(participantId) ? 'Parar gravação' : 'Solicitar gravação local', () => requestRecording(participantId), state.recorders.has(participantId) || state.pendingRecordingIds.has(participantId)));
      if (!own && participant.controlCapable) toolbar.append(makeStreamTool('↗', 'Solicitar controle remoto', () => requestRemoteControl(participantId), state.controllingId === participantId));
    }
    if (!own) toolbar.append(makeStreamTool('↙', 'Minimizar transmissão', () => minimizeStream(participantId)));
    toolbar.append(makeStreamTool('⛶', 'Tela cheia', () => toggleStreamFullscreen(tile)));
    if (!own) toolbar.append(makeStreamTool('×', 'Parar de assistir', () => stopWatchingParticipant(participantId)));
    const label = document.createElement('div');
    label.className = 'stream-label';
    const live = document.createElement('i');
    const name = document.createElement('span');
    name.textContent = participant.username;
    const details = document.createElement('small');
    details.textContent = `${participant.sourceName || 'Tela'} · ${participant.shareQuality || 'Auto'}${participant.sharingAudio ? ' · Áudio' : ''}`;
    label.append(live, name, details);
    const telemetry = document.createElement('small');
    telemetry.className = 'stream-telemetry';
    label.append(telemetry);
    if (state.recorders.has(participantId)) {
      const badge = document.createElement('span');
      badge.className = 'recording-badge';
      badge.textContent = '● GRAVANDO';
      tile.append(badge);
    }
    tile.append(toolbar, label);
    requestAnimationFrame(() => redrawAnnotations(participantId, collaborationLayer));
  }
  renderMinimizedStreams(visibleIds);
}

function makeStreamTool(symbol, title, onClick, active = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `stream-tool${active ? ' active' : ''}`;
  button.title = title;
  button.setAttribute('aria-label', title);
  button.textContent = symbol;
  button.addEventListener('click', onClick);
  return button;
}

async function toggleStreamFullscreen(tile) {
  if (!tile?.isConnected) return;
  const video = tile.querySelector('video');
  if (document.fullscreenElement && (document.fullscreenElement === tile || tile.contains(document.fullscreenElement))) {
    await document.exitFullscreen().catch(() => {});
    return;
  }
  if (tile.classList.contains('theater-fullscreen')) {
    tile.classList.remove('theater-fullscreen');
    return;
  }
  // Some Windows/Electron builds refuse an element-fullscreen request for the
  // local preview tile but accept the <video> element itself. Remote tiles keep
  // article fullscreen so the annotation layer stays visible. A single request
  // keeps the user-gesture (transient activation) valid; the CSS theater mode is
  // the last resort and now survives re-renders.
  const own = tile.dataset.participantId === state.user?.id;
  const target = (own && video) ? video : tile;
  try {
    await target.requestFullscreen({ navigationUI: 'hide' });
  } catch (error) {
    recordClientError(error, 'tela cheia');
    tile.classList.add('theater-fullscreen');
    tile.focus({ preventScroll: true });
  }
}

function getStreamAudio(participantId) {
  if (!state.streamAudio.has(participantId)) {
    try {
      const saved = JSON.parse(localStorage.getItem('discordia-stream-audio') || '{}')[participantId];
      state.streamAudio.set(participantId, { volume: Number.isFinite(saved?.volume) ? saved.volume : 1, muted: Boolean(saved?.muted) });
    } catch { state.streamAudio.set(participantId, { volume: 1, muted: false }); }
  }
  return state.streamAudio.get(participantId);
}

function saveStreamAudio() {
  localStorage.setItem('discordia-stream-audio', JSON.stringify(Object.fromEntries(state.streamAudio)));
}

function makeAudioControl(video, participantId) {
  const preference = getStreamAudio(participantId);
  const wrapper = document.createElement('span');
  wrapper.className = 'stream-audio';
  const mute = document.createElement('button');
  mute.type = 'button';
  mute.textContent = state.mutedAll || preference.muted ? '×' : '♪';
  mute.title = 'Silenciar esta transmissão';
  const range = document.createElement('input');
  range.type = 'range';
  range.min = '0';
  range.max = '1';
  range.step = '0.05';
  range.value = String(preference.volume);
  mute.addEventListener('click', () => {
    preference.muted = !preference.muted;
    video.muted = state.mutedAll || preference.muted;
    mute.textContent = video.muted ? '×' : '♪';
    saveStreamAudio();
  });
  range.addEventListener('input', () => {
    preference.volume = Number(range.value);
    preference.muted = false;
    video.volume = preference.volume;
    video.muted = state.mutedAll;
    mute.textContent = video.muted ? '×' : '♪';
    saveStreamAudio();
  });
  wrapper.append(mute, range);
  return wrapper;
}

async function togglePictureInPicture(video) {
  if (!video) return;
  try {
    if (document.pictureInPictureElement === video) await document.exitPictureInPicture();
    else await video.requestPictureInPicture();
  } catch { showToast('Picture-in-Picture não está disponível para esta transmissão.'); }
}

function toggleAnnotations(participantId) {
  if (state.controllingId) stopRemoteControl();
  if (state.annotationTargets.has(participantId)) state.annotationTargets.delete(participantId);
  else state.annotationTargets.add(participantId);
  renderStreamGrid();
}

function setupCollaborationLayer(canvas, participantId) {
  let drawing = false;
  let lastMove = 0;
  const pointFromEvent = (event) => {
    const rect = canvas.getBoundingClientRect();
    const video = canvas.parentNode.querySelector('video');
    const area = window.DiscordiaAdvanced.videoArea(rect.width, rect.height, video?.videoWidth, video?.videoHeight);
    const x = (event.clientX - rect.left - area.x) / area.width;
    const y = (event.clientY - rect.top - area.y) / area.height;
    return { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
  };
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    const point = pointFromEvent(event);
    if (state.controllingId === participantId) {
      sendSocket({ type: 'control-input', targetId: participantId, input: { type: 'move', ...point } });
      sendSocket({ type: 'control-input', targetId: participantId, input: { type: 'mouse', button: event.button === 2 ? 'right' : 'left', down: true } });
    } else if (state.annotationTargets.has(participantId)) {
      drawing = true;
      sendSocket({ type: 'annotation', targetId: participantId, action: 'stroke', point: { ...point, down: true } });
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    const now = performance.now();
    if (now - lastMove < 24) return;
    lastMove = now;
    const point = pointFromEvent(event);
    if (state.controllingId === participantId) sendSocket({ type: 'control-input', targetId: participantId, input: { type: 'move', ...point } });
    else if (drawing) sendSocket({ type: 'annotation', targetId: participantId, action: 'stroke', point: { ...point, down: false } });
    else if (state.annotationTargets.has(participantId)) sendSocket({ type: 'annotation', targetId: participantId, action: 'cursor', point });
  });
  const finish = (event) => {
    if (state.controllingId === participantId) {
      sendSocket({ type: 'control-input', targetId: participantId, input: { type: 'mouse', button: event.button === 2 ? 'right' : 'left', down: false } });
    }
    drawing = false;
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', finish);
  canvas.addEventListener('dblclick', () => {
    if (state.annotationTargets.has(participantId)) sendSocket({ type: 'annotation', targetId: participantId, action: 'clear' });
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

function applyAnnotationMessage(message) {
  if (!state.activeGroup) return;
  if (message.action === 'cursor') {
    state.remoteCursors.set(message.streamId + ':' + message.senderId, { ...message, timestamp: Date.now() });
    return;
  }
  if (message.action === 'clear') state.annotationHistory.delete(message.streamId);
  else {
    const history = state.annotationHistory.get(message.streamId) || [];
    history.push({ ...message.point, senderId: message.senderId, timestamp: Date.now() });
    state.annotationHistory.set(message.streamId, history.slice(-1_500));
  }
  const canvas = elements.streamGrid.querySelector(`[data-participant-id="${CSS.escape(message.streamId)}"] .collaboration-layer`);
  if (canvas) redrawAnnotations(message.streamId, canvas);
}

function redrawAnnotations(participantId, canvas) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, width, height);
  context.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#9ec9ac';
  context.lineWidth = 3;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const video = canvas.parentNode.querySelector('video');
  const area = window.DiscordiaAdvanced.videoArea(width, height, video?.videoWidth, video?.videoHeight);
  context.save();
  context.translate(area.x, area.y);
  const history = (state.annotationHistory.get(participantId) || []).filter((point) => Date.now() - point.timestamp < 15_000);
  state.annotationHistory.set(participantId, history);
  const lastPoints = new Map();
  for (const point of history) {
    const previous = lastPoints.get(point.senderId);
    if (point.down) {
      context.beginPath();
    } else if (previous) {
      context.beginPath();
      context.moveTo(previous.x * area.width, previous.y * area.height);
      context.lineTo(point.x * area.width, point.y * area.height);
      context.stroke();
    }
    lastPoints.set(point.senderId, point);
  }
  for (const [key, cursor] of state.remoteCursors) {
    if (Date.now() - cursor.timestamp > 1_500) { state.remoteCursors.delete(key); continue; }
    if (cursor.streamId !== participantId) continue;
    context.beginPath();
    context.arc(cursor.point.x * area.width, cursor.point.y * area.height, 5, 0, 2 * Math.PI);
    context.fillStyle = context.strokeStyle;
    context.fill();
  }
  context.restore();
}

function requestRecording(participantId) {
  if (state.recorders.has(participantId)) return stopLocalRecording(participantId);
  if (state.pendingRecordingIds.has(participantId)) return;
  requestConsent('record', participantId, state.pendingRecordingIds);
  renderStreamGrid();
  showToast('Pedido enviado. A pessoa que transmite precisa autorizar.');
}

function requestConsent(kind, participantId, pendingMap) {
  const id = crypto.randomUUID();
  pendingMap.set(participantId, { id, expires: Date.now() + 30_000 });
  sendSocket({ type: kind + '-request', targetId: participantId, requestId: id });
  setTimeout(() => {
    if (pendingMap.get(participantId)?.id !== id) return;
    pendingMap.delete(participantId);
    showToast('O pedido expirou. Você pode tentar novamente.');
    renderStreamGrid();
  }, 30_000);
}

async function startLocalRecording(participantId) {
  const stream = state.viewerConnections.get(participantId)?.remoteStream;
  if (!stream || state.recorders.has(participantId) || !window.discordiaDesktop?.startRecording) return;
  // Reserve while the save dialog is open; stopping the stream cancels this start.
  const entry = { recorder: null, canceled: false, tail: Promise.resolve(), queued: 0, fileId: null };
  state.recorders.set(participantId, entry);
  try {
    entry.fileId = await window.discordiaDesktop.startRecording('Discordia-' + Date.now() + '.webm');
    if (!entry.fileId || entry.canceled || state.viewerConnections.get(participantId)?.remoteStream !== stream) {
      if (entry.fileId) await window.discordiaDesktop.finishRecording(entry.fileId);
      state.recorders.delete(participantId);
      sendSocket({ type: 'record-stop', targetId: participantId });
      renderStreamGrid();
      return;
    }
    const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      .find((value) => MediaRecorder.isTypeSupported(value));
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
    entry.recorder = recorder;
    recorder.addEventListener('dataavailable', (event) => {
      if (!event.data.size) return;
      entry.queued += event.data.size;
      if (entry.queued > 24 * 1024 * 1024) stopLocalRecording(participantId);
      entry.tail = entry.tail.then(async () => {
        if (entry.failed) return;
        await window.discordiaDesktop.appendRecording(entry.fileId, new Uint8Array(await event.data.arrayBuffer()));
      }).catch((error) => {
        entry.failed = true;
        showToast('Falha ao salvar gravação: ' + error.message);
        stopLocalRecording(participantId);
      }).finally(() => { entry.queued -= event.data.size; });
    });
    recorder.addEventListener('error', () => {
      showToast('O gravador foi interrompido. Salvando o vídeo disponível.');
      stopLocalRecording(participantId);
    });
    recorder.addEventListener('stop', async () => {
      await entry.tail;
      try {
        await window.discordiaDesktop.finishRecording(entry.fileId);
        if (!entry.failed) showToast('Gravação salva.');
      } catch (error) { showToast(error.message); }
      state.recorders.delete(participantId);
      sendSocket({ type: 'record-stop', targetId: participantId });
      renderStreamGrid();
    }, { once: true });
    recorder.start(1_000);
    renderStreamGrid();
    showToast('Gravação autorizada · salvando diretamente no disco.');
  } catch (error) {
    state.recorders.delete(participantId);
    if (entry.fileId) await window.discordiaDesktop.finishRecording(entry.fileId).catch(() => {});
    sendSocket({ type: 'record-stop', targetId: participantId });
    showToast('Não foi possível gravar: ' + error.message);
  }
}

function stopLocalRecording(participantId) {
  state.pendingRecordingIds.delete(participantId);
  const entry = state.recorders.get(participantId);
  if (!entry) return;
  entry.canceled = true;
  if (entry.recorder && entry.recorder.state !== 'inactive') entry.recorder.stop();
}

function requestRemoteControl(participantId) {
  if (state.internet) { showToast('Controle remoto disponível apenas no modo local nesta versão.'); return; }
  if (state.controllingId === participantId) return stopRemoteControl();
  const participant = state.participants.find((item) => item.id === participantId);
  if (!participant?.controlCapable || state.pendingControls.has(participantId)) return;
  requestConsent('control', participantId, state.pendingControls);
  showToast('Pedido de controle enviado. Aguarde a autorização.');
}

function stopRemoteControl(notify = true) {
  if (!state.controllingId) return;
  if (notify) sendSocket({ type: 'control-stop', targetId: state.controllingId });
  state.controllingId = null;
  renderStreamGrid();
}

function revokeCollaboration() {
  for (const id of state.authorizedControllers) sendSocket({ type: 'control-revoke', targetId: id });
  for (const id of state.recordingViewers) sendSocket({ type: 'record-revoke', targetId: id });
  state.authorizedControllers.clear();
  state.recordingViewers.clear();
  state.pendingControls.clear();
  state.pendingRecordingIds.clear();
  window.discordiaDesktop?.setRemoteControlEnabled(false).catch(() => {});
  stopRemoteControl();
  updateCollaborationStatus();
}

function updateCollaborationStatus() {
  const button = document.querySelector('#revoke-collaboration');
  button.classList.toggle('hidden', !state.authorizedControllers.size && !state.recordingViewers.size);
  button.textContent = 'ENCERRAR PERMISSÕES · ' + (state.authorizedControllers.size + state.recordingViewers.size);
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
    decorateAvatar(avatar, participant);
    const name = document.createElement('span');
    name.textContent = participant.username;
    button.append(avatar, name);
    button.addEventListener('click', () => restoreStream(id));
    elements.minimizedStreams.append(button);
  }
}

function decorateAvatar(element, participant) {
  if (participant.profileColor) element.style.backgroundColor = participant.profileColor;
  if (participant.profilePhoto?.startsWith('data:image/')) {
    element.textContent = '';
    element.style.backgroundImage = `url("${participant.profilePhoto}")`;
    element.style.backgroundSize = 'cover';
    element.style.backgroundPosition = 'center';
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
    decorateAvatar(bubble, participant);
    bubble.title = `${participant.username} · ${participant.sharing ? 'transmitindo' : 'online'}`;
    if (participant.sharing && participant.id !== state.user.id) bubble.addEventListener('click', () => watchParticipant(participant));
    elements.presenceBubbles.append(bubble);

    const row = document.createElement('div');
    row.className = `participant${participant.sharing ? ' live-card' : ''}`;
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = participant.username.slice(0, 1).toUpperCase();
    decorateAvatar(avatar, participant);
    const copy = document.createElement('div');
    copy.className = 'participant-copy';
    const name = document.createElement('span');
    name.className = 'participant-name';
    name.textContent = participant.id === state.user.id ? `${participant.username} (você)` : participant.username;
    const status = document.createElement('span');
    status.className = `participant-state${participant.sharing ? ' live' : ''}`;
    status.textContent = participant.sharing ? `Transmitindo ${participant.sourceName || 'tela'}` : (participant.bio || 'Disponível no espaço');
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
  let stream;
  try {
    await window.discordiaDesktop.selectCaptureSource(source.id, wantsAudio);
    stream = await navigator.mediaDevices.getDisplayMedia({
      audio: wantsAudio,
      video: {
        width: { ideal: preset.width, max: preset.width },
        height: { ideal: preset.height, max: preset.height },
        frameRate: { ideal: preset.fps, max: preset.fps }
      }
    });
    const track = stream.getVideoTracks()[0];
    if (!track) throw new Error('A fonte não forneceu vídeo.');
    await track.applyConstraints({
      width: { ideal: preset.width, max: preset.width },
      height: { ideal: preset.height, max: preset.height },
      frameRate: { ideal: preset.fps, max: preset.fps }
    });
    track.contentHint = 'detail';
    track.addEventListener('ended', () => stopSharing(), { once: true });
    state.localStream = stream;
    state.selectedSourceName = source.name;
    state.selectedSourceKind = source.kind;
    state.sharingAudio = stream.getAudioTracks().length > 0;
    state.effectiveQualityLabel = preset.label;
    if (wantsAudio && !state.sharingAudio) showToast('A fonte foi iniciada sem áudio. Tente compartilhar a tela inteira ou confira o áudio do Windows.');
    closeModal(elements.sourceModal);
    updateShareStatus();
    sendSharePresence();
    startAdaptiveMonitor();
    playInterfaceSound('start');
    window.DiscordiaFirebase?.recordAppLog?.('info', 'Transmissão iniciada', 'transmissão');
  } catch (error) {
    recordClientError(error, 'transmissão');
    if (stream && state.localStream !== stream) stream.getTracks().forEach((track) => track.stop());
    elements.sourceError.textContent = error.name === 'NotAllowedError'
      ? 'O compartilhamento foi cancelado.'
      : `Não foi possível compartilhar: ${error.message}`;
  }
}

function stopSharing() {
  if (!state.localStream) return;
  revokeCollaboration();
  const stream = state.localStream;
  state.localStream = null;
  for (const track of stream.getTracks()) track.stop();
  for (const id of [...state.publisherConnections.keys()]) closeConnection(state.publisherConnections, id);
  clearInterval(state.adaptiveTimer);
  state.adaptiveTimer = null;
  state.authorizedControllers.clear();
  window.discordiaDesktop?.setRemoteControlEnabled(false);
  state.selectedSourceName = '';
  state.selectedSourceKind = '';
  state.sharingAudio = false;
  state.effectiveQualityLabel = '';
  updateShareStatus();
  renderStreamGrid();
  sendSocket({ type: 'share-stopped' });
  playInterfaceSound('stop');
  window.DiscordiaFirebase?.recordAppLog?.('info', 'Transmissão encerrada', 'transmissão');
}

function updateShareStatus() {
  const sharing = Boolean(state.localStream);
  document.querySelector('#preview-button').classList.toggle('hidden', !sharing);
  const preset = QUALITY_PRESETS[state.selectedQuality];
  elements.shareDot.classList.toggle('live', sharing);
  elements.shareTitle.textContent = sharing ? 'Sua tela está ao vivo' : 'Seu palco está livre';
  const captured = state.localStream?.getVideoTracks()[0]?.getSettings();
  elements.shareDetail.textContent = sharing
    ? `${state.selectedSourceName} · captura ${captured?.width || '?'}×${captured?.height || '?'} · até ${Math.round(captured?.frameRate || 0)} fps`
    : 'Escolha tela, áudio e qualidade antes de transmitir';
  elements.shareButton.textContent = sharing ? 'PARAR TRANSMISSÃO' : '●  COMPARTILHAR TELA';
  elements.shareButton.className = sharing ? 'danger-button broadcast-button' : 'primary broadcast-button';
  elements.shareMetrics.classList.toggle('hidden', !sharing);
  elements.shareQualityLabel.textContent = (state.effectiveQualityLabel || preset.label).toUpperCase();
  elements.shareAudioLabel.textContent = state.sharingAudio ? '♫ COM ÁUDIO' : 'SEM ÁUDIO';
}

function startAdaptiveMonitor() {
  clearInterval(state.adaptiveTimer);
  if (state.selectedQuality !== 'auto') return;
  state.adaptiveTimer = setInterval(adaptPublisherConnections, 2_000);
  adaptPublisherConnections();
}

async function adaptPublisherConnections() {
  if (!state.localStream || state.selectedQuality !== 'auto') return;
  if (state.adapting) return;
  state.adapting = true;
  try {
  const previousLabel = state.effectiveQualityLabel;
  const tiers = [];
  for (const connection of state.publisherConnections.values()) {
    if (connection.connectionState !== 'connected') continue;
    const metrics = await readPeerMetrics(connection).catch(() => ({}));
    const nextTier = window.DiscordiaAdvanced.advanceAdaptiveQuality(connection, metrics, Date.now());
    if (connection.adaptiveTier !== nextTier) {
      const sender = connection.getSenders().find((item) => item.track?.kind === 'video');
      if (sender) {
        try { await applySenderQuality(sender, nextTier); connection.adaptiveTier = nextTier; }
        catch { /* Keep the last successfully applied quality. */ }
      }
    }
    tiers.push(connection.adaptiveTier || nextTier);
  }
  const tier = tiers.includes('data') ? 'data' : tiers.includes('balanced') ? 'balanced' : 'max';
  state.effectiveQualityLabel = tiers.length ? `Auto · ${QUALITY_PRESETS[tier].label}` : 'Automática';
  elements.networkQualityLabel.textContent = tiers.length
    ? `AUTO · ${tier === 'max' ? 'NITIDEZ + FLUIDEZ' : tier === 'balanced' ? 'PRIORIDADE NITIDEZ' : 'ECONOMIA'}`
    : 'REDE · AGUARDANDO';
  updateShareStatus();
  if (state.effectiveQualityLabel !== previousLabel) sendSharePresence();
  } finally { state.adapting = false; }
}

async function readPeerMetrics(connection) {
  const reports = await connection.getStats();
  const previous = connection.metricSamples || new Map();
  let availableBitrate = null, rtt = null, loss = null, bitrate = 0, fps = 0, width = 0, height = 0, qualityLimitationReason = null;
  let videoBytes = 0, decodedFrames = 0, measured = false;
  reports.forEach((report) => {
    if (report.type === 'candidate-pair' && (report.nominated || report.selected) && report.state === 'succeeded') {
      availableBitrate = report.availableOutgoingBitrate ?? null;
      rtt = report.currentRoundTripTime ?? null;
    }
    if (['outbound-rtp', 'inbound-rtp', 'remote-inbound-rtp'].includes(report.type) && (report.kind || report.mediaType) === 'video') {
      const old = previous.get(report.id);
      qualityLimitationReason = report.qualityLimitationReason ?? qualityLimitationReason;
      const bytes = report.bytesSent ?? report.bytesReceived ?? 0;
      if (report.type === 'inbound-rtp') {
        videoBytes += report.bytesReceived || 0;
        decodedFrames += report.framesDecoded || 0;
      }
      if (report.type !== 'remote-inbound-rtp' && old && report.timestamp > old.timestamp) measured = true;
      if (report.type !== 'remote-inbound-rtp' && old && report.timestamp > old.timestamp && bytes >= old.bytes) bitrate += (bytes - old.bytes) * 8000 / (report.timestamp - old.timestamp);
      if (report.frameWidth) { width = report.frameWidth; height = report.frameHeight; fps = report.framesPerSecond || 0; }
      rtt = report.roundTripTime ?? rtt;
      if (report.fractionLost !== undefined) loss = report.fractionLost;
      else if (old && report.packetsReceived !== undefined) {
        const lost = Math.max(0, (report.packetsLost || 0) - old.lost);
        const received = Math.max(0, report.packetsReceived - old.received);
        if (lost + received) loss = lost / (lost + received);
      }
      previous.set(report.id, { timestamp: report.timestamp, bytes, lost: report.packetsLost || 0, received: report.packetsReceived || 0 });
    }
  });
  connection.metricSamples = previous;
  return { availableBitrate, rtt, loss, bitrate: Math.round(bitrate), fps, width, height, qualityLimitationReason, videoBytes, decodedFrames, measured };
}

function formatStreamMetrics(metrics) {
  if (!metrics.videoBytes) return 'Aguardando dados de vídeo';
  const rate = !metrics.measured ? 'Medindo taxa' : metrics.bitrate < 100000
    ? (metrics.bitrate / 1000).toFixed(1) + ' kbps' : (metrics.bitrate / 1000000).toFixed(2) + ' Mbps';
  return (metrics.width ? metrics.width + '×' + metrics.height + ' · ' + metrics.fps + ' fps · ' : '') + rate +
    (metrics.rtt !== null ? ' · ' + Math.round(metrics.rtt * 1000) + ' ms RTT' : '');
}

async function refreshStreamStats() {
  if (state.collectingStats) return;
  state.collectingStats = true;
  try {
    for (const [id, connection] of state.viewerConnections) {
      if (!connection.getStats) continue;
      const metrics = await readPeerMetrics(connection);
      state.streamStats.set(id, metrics);
      const tile = [...elements.streamGrid.children].find((item) => item.dataset.participantId === id);
      const label = tile?.querySelector('.stream-telemetry');
      if (label) label.textContent = formatStreamMetrics(metrics);
    }
  } catch { /* The peer may close while a report is in flight. */ }
  finally { state.collectingStats = false; }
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
    if (window.discordiaDesktop?.copyText) await window.discordiaDesktop.copyText(ip);
    else await navigator.clipboard.writeText(ip);
    showToast(`IP ${ip} copiado. Envie aos seus amigos.`);
  } catch {
    showToast(`IP do anfitrião: ${ip}`);
  }
}

function notifyNewShare(participant) {
  playInterfaceSound('notice');
  if (!state.notificationsEnabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const notification = new Notification('Transmissão iniciada', {
    body: `${participant.username} começou a compartilhar ${participant.sourceName || 'a tela'}.`,
    silent: true
  });
  notification.onclick = () => {
    window.focus();
    watchParticipant(participant);
    notification.close();
  };
}

function playInterfaceSound(kind = 'notice') {
  if (localStorage.getItem('screenshare-sounds') === 'false') return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    const context = new AudioContextClass();
    const sequence = kind === 'start' ? [392, 523] : kind === 'stop' ? [392, 294] : [523, 659];
    sequence.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const started = context.currentTime + index * .11;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, started);
      gain.gain.exponentialRampToValueAtTime(.055, started + .015);
      gain.gain.exponentialRampToValueAtTime(.0001, started + .16);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(started);
      oscillator.stop(started + .18);
    });
    setTimeout(() => context.close().catch(() => {}), 600);
  } catch { /* Som é um detalhe opcional. */ }
}

async function updateNotificationPreference() {
  let enabled = elements.desktopNotifications.checked;
  if (enabled && typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
    enabled = (await Notification.requestPermission()) === 'granted';
  }
  state.notificationsEnabled = enabled;
  elements.desktopNotifications.checked = enabled;
  localStorage.setItem('discordia-notifications', enabled ? 'true' : 'false');
  if (!enabled && typeof Notification !== 'undefined' && Notification.permission === 'denied') showToast('As notificações estão bloqueadas nas permissões do Windows.');
}

async function openDiagnostics() {
  elements.diagnosticServer.textContent = serverIpForDisplay(state.serverUrl) || '—';
  openModal(elements.diagnosticsModal);
  await runDiagnostics();
}

async function runDiagnostics() {
  if (!state.serverUrl) return;
  if (state.internet) {
    if (elements.runDiagnosticsButton.disabled) return;
    elements.runDiagnosticsButton.disabled = true;
    elements.diagnosticSummary.textContent = 'Testando sua Internet e as transmissões ativas…';
    const serviceStarted = performance.now();
    let serviceLatency = null;
    try {
      await fetch('https://securetoken.googleapis.com/', { mode: 'no-cors', cache: 'no-store' });
      serviceLatency = Math.round(performance.now() - serviceStarted);
    } catch { /* The friendly summary below handles an unreachable service. */ }
    const peers = await Promise.all([...state.viewerConnections, ...state.publisherConnections].map(async ([participantId, peer]) => ({ participantId, ...await readPeerMetrics(peer).catch(() => ({})) })));
    const rtts = peers.map((peer) => peer.rtt).filter((rtt) => Number.isFinite(rtt));
    const peerLatency = rtts.length ? Math.round(rtts.reduce((a, b) => a + b, 0) / rtts.length * 1000) : null;
    elements.diagnosticPing.textContent = `${peerLatency ?? serviceLatency ?? '—'}${peerLatency !== null || serviceLatency !== null ? ' ms' : ''}`;
    elements.diagnosticJitter.textContent = '—';
    elements.diagnosticLoss.textContent = '—';
    elements.diagnosticSummary.textContent = serviceLatency === null ? 'Não conseguimos alcançar o serviço agora. Verifique sua Internet, firewall ou VPN.'
      : peerLatency !== null ? (peerLatency < 180 ? 'A transmissão está respondendo bem.' : 'A transmissão está lenta. O modo automático reduzirá a qualidade para tentar estabilizar.')
        : 'Sua Internet está respondendo. Inicie ou assista a uma transmissão para medir a conexão entre as telas.';
    state.diagnostics = { mode: 'internet', signalingConnected: state.socket?.readyState === 1, serviceLatency, peers, sampledAt: new Date().toISOString() };
    elements.diagnosticDetails.textContent = peers.length
      ? peers.map((peer) => `${peer.state || 'conectando'} · ${Number.isFinite(peer.rtt) ? Math.round(peer.rtt * 1000) + ' ms' : 'medindo'}`).join('\n')
      : 'Nenhuma transmissão ativa agora.';
    elements.runDiagnosticsButton.disabled = false;
    return;
  }
  if (elements.runDiagnosticsButton.disabled) return;
  elements.runDiagnosticsButton.disabled = true;
  elements.diagnosticSummary.textContent = 'Medindo seis amostras até o anfitrião…';
  const samples = [];
  for (let index = 0; index < 6; index += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1_800);
    const started = performance.now();
    try {
      const response = await fetch(`${state.serverUrl}/api/health?sample=${Date.now()}`, { cache: 'no-store', signal: controller.signal });
      const health = await response.json();
      samples.push(response.ok && health.ok && health.name === 'Discordia' ? Math.round(performance.now() - started) : null);
    } catch { samples.push(null); }
    finally { clearTimeout(timeout); }
    if (index < 5) await wait(90);
  }
  const summary = summarizeLatency(samples);
  const peers = [];
  for (const [participantId, connection] of [...state.viewerConnections, ...state.publisherConnections]) {
    const metrics = await readPeerMetrics(connection).catch(() => ({}));
    peers.push({ participantId, state: connection.connectionState, ...metrics });
  }
  state.diagnostics = {
    generatedAt: new Date().toISOString(),
    server: state.serverUrl,
    socket: state.socket?.readyState === WebSocket.OPEN ? 'connected' : 'disconnected',
    samples,
    summary,
    peers,
    online: navigator.onLine,
    platform: window.discordiaDesktop?.platform || navigator.platform
  };
  elements.diagnosticPing.textContent = summary.average === null ? 'SEM RESPOSTA' : `${summary.average} ms`;
  elements.diagnosticJitter.textContent = summary.jitter === null ? '—' : `${summary.jitter} ms`;
  elements.diagnosticLoss.textContent = `${summary.loss}%`;
  const descriptions = {
    excellent: 'Resposta rápida do anfitrião. A qualidade do vídeo também depende do upload, das perdas WebRTC e do computador.',
    good: 'Conexão boa. O modo Auto pode ajustar a qualidade em oscilações.',
    unstable: 'Conexão instável. Confira o ping do Radmin e prefira 720p30.',
    offline: 'O anfitrião não respondeu. Confira Radmin, firewall e porta 3210.'
  };
  elements.diagnosticSummary.textContent = descriptions[summary.quality] + ' As falhas acima são de requisições HTTP, não uma medição de perda de pacotes.';
  elements.diagnosticDetails.textContent = peers.length
    ? peers.map((peer) => `${peer.participantId.slice(0, 8)} · ${peer.state} · RTT ${Math.round((peer.rtt || 0) * 1000)}ms · ${(peer.availableBitrate || 0) / 1_000_000 || 0}Mbps`).join('\n')
    : 'Nenhuma conexão WebRTC ativa no momento.';
  elements.runDiagnosticsButton.disabled = false;
}

async function exportDiagnostics() {
  if (!state.diagnostics) await runDiagnostics();
  if (!state.diagnostics || !window.discordiaDesktop?.saveFile) return;
  const result = await window.discordiaDesktop.saveFile({
    text: JSON.stringify(state.diagnostics, null, 2),
    defaultName: `discordia-diagnostico-${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
    filters: [{ name: 'Diagnóstico JSON', extensions: ['json'] }]
  });
  if (result?.ok) showToast('Diagnóstico exportado.');
}

async function handleShortcut(action) {
  if (action === 'finish-recordings') {
    for (const id of state.recorders.keys()) stopLocalRecording(id);
    while (state.recorders.size) await wait(50);
    await window.discordiaDesktop?.finishClose();
    return;
  }
  if (action === 'revoke-control') return revokeCollaboration();
  if (!state.user) return;
  if (action === 'toggle-share') state.localStream ? stopSharing() : openCapturePicker();
  if (action === 'toggle-mute') {
    state.mutedAll = !state.mutedAll;
    renderStreamGrid();
    showToast(state.mutedAll ? 'Todas as transmissões foram silenciadas.' : 'Áudio das transmissões restaurado.');
  }
  if (action === 'diagnostics') openDiagnostics();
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
  root.setProperty('--panel', next.panel);
  root.setProperty('--panel-strong', `color-mix(in srgb, ${next.panel} 84%, white)`);
  root.setProperty('--panel-soft', `color-mix(in srgb, ${next.panel} 88%, ${next.base})`);
  root.setProperty('--text', next.text);
  root.setProperty('--radius', `${next.radius}px`);
  root.setProperty('--grain-opacity', String(next.grain / 100));
  elements.accentColor.value = next.accent;
  elements.baseColor.value = next.base;
  elements.grainIntensity.value = String(next.grain);
  elements.panelColor.value = next.panel;
  elements.textColor.value = next.text;
  elements.cornerRadius.value = String(next.radius);
  elements.accentValue.textContent = next.accent.toUpperCase();
  elements.baseValue.textContent = next.base.toUpperCase();
  elements.grainValue.textContent = `${next.grain}%`;
  elements.panelValue.textContent = next.panel.toUpperCase();
  elements.textValue.textContent = next.text.toUpperCase();
  elements.cornerRadiusValue.textContent = `${next.radius}px`;
  if (elements.loginGrainIntensity) {
    elements.loginGrainIntensity.value = String(next.grain);
    elements.loginGrainValue.textContent = `${next.grain}%`;
  }
  if (persist) localStorage.setItem('discordia-theme', JSON.stringify(next));
}

function setLoginBrightness(value, persist = true) {
  const brightness = Math.max(0, Math.min(100, Number(value) || 0));
  document.documentElement.style.setProperty('--login-brightness', String(brightness));
  if (elements.loginBrightness) elements.loginBrightness.value = String(brightness);
  if (elements.loginBrightnessValue) elements.loginBrightnessValue.textContent = `${Math.round(brightness)}%`;
  if (persist) localStorage.setItem('discordia-login-brightness', String(brightness));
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
  applyTheme({
    accent: elements.accentColor.value,
    base: elements.baseColor.value,
    panel: elements.panelColor.value,
    text: elements.textColor.value,
    grain: Number(elements.grainIntensity.value),
    radius: Number(elements.cornerRadius.value)
  });
}

function readSavedProfile() {
  try { return JSON.parse(localStorage.getItem('screenshare-profile')) || {}; }
  catch { return {}; }
}

function applySavedProfile() {
  if (!state.user) return;
  const profile = readSavedProfile();
  const name = String(profile.name || state.user.username).trim();
  elements.profileName.textContent = name;
  elements.profileAvatar.textContent = name.slice(0, 1).toUpperCase();
  elements.profileAvatar.style.background = profile.color || '';
  elements.profileAvatar.style.backgroundImage = profile.photo ? `url("${profile.photo}")` : '';
  elements.profileAvatar.style.backgroundSize = 'cover';
  elements.profileAvatar.style.backgroundPosition = 'center';
  if (profile.photo) elements.profileAvatar.textContent = '';
  elements.profileAvatar.title = profile.bio || name;
}

function openProfileSettings() {
  const profile = readSavedProfile();
  elements.profileDisplayName.value = profile.name || state.user?.username || '';
  elements.profileBio.value = profile.bio || '';
  elements.profileColor.value = profile.color || '#9ec9ac';
  state.pendingProfilePhoto = profile.photo || null;
  elements.profilePhotoPreview.textContent = profile.photo ? '' : (profile.name || state.user?.username || 'S').slice(0, 1).toUpperCase();
  elements.profilePhotoPreview.style.backgroundImage = profile.photo ? `url("${profile.photo}")` : '';
  elements.profileError.textContent = '';
  openModal(elements.settingsModal);
}

async function saveProfile(event) {
  event.preventDefault();
  const name = elements.profileDisplayName.value.trim();
  if (name.length < 3) { elements.profileError.textContent = 'Escolha um nome com pelo menos 3 letras.'; return; }
  elements.profileForm.querySelector('button[type="submit"]').disabled = true;
  try {
    if (state.internet) await window.DiscordiaFirebase.updateAccountProfile(name);
    localStorage.setItem('screenshare-profile', JSON.stringify({ name, bio: elements.profileBio.value.trim(), color: elements.profileColor.value, photo: state.pendingProfilePhoto }));
    state.user.username = name;
    persistSession();
    applySavedProfile();
    if (state.activeGroup) {
      sendSocket({ type: 'leave' });
      sendSocket({ type: 'join-group', groupId: state.activeGroup.id });
      if (state.localStream) sendSharePresence();
    }
    closeModal(elements.settingsModal);
    showToast('Perfil atualizado. Ele aparecerá assim na próxima entrada no grupo.');
  } catch (error) { elements.profileError.textContent = error.message || 'Não foi possível salvar seu perfil.'; }
  finally { elements.profileForm.querySelector('button[type="submit"]').disabled = false; }
}

async function selectProfilePhoto(file) {
  if (!file) return;
  if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
    elements.profileError.textContent = 'Escolha uma imagem PNG, JPG ou WebP de até 8 MB.';
    return;
  }
  const source = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const image = await new Promise((resolve, reject) => {
    const value = new Image();
    value.onload = () => resolve(value);
    value.onerror = reject;
    value.src = source;
  });
  const canvas = document.createElement('canvas');
  canvas.width = 192; canvas.height = 192;
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  canvas.getContext('2d').drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 192, 192);
  state.pendingProfilePhoto = canvas.toDataURL('image/jpeg', .78);
  elements.profilePhotoPreview.textContent = '';
  elements.profilePhotoPreview.style.backgroundImage = `url("${state.pendingProfilePhoto}")`;
}

async function testLoginConnection() {
  const button = document.querySelector('#login-connection-test');
  const result = document.querySelector('#login-connection-result');
  if (!navigator.onLine) { result.textContent = 'Você está sem Internet. Reconecte e tente novamente.'; return; }
  button.disabled = true;
  result.textContent = 'Testando sua conexão…';
  const started = performance.now();
  try {
    await fetch('https://securetoken.googleapis.com/', { mode: 'no-cors', cache: 'no-store' });
    const latency = Math.round(performance.now() - started);
    result.textContent = latency < 180 ? `Sua Internet está respondendo bem · ${latency} ms`
      : latency < 450 ? `Sua Internet está funcionando, mas oscila um pouco · ${latency} ms`
        : `Sua Internet está lenta agora · ${latency} ms`;
  } catch {
    result.textContent = 'Não conseguimos alcançar o serviço. Verifique firewall, DNS ou VPN.';
  } finally { button.disabled = false; }
}

function openGroupDialog() {
  elements.groupError.textContent = '';
  elements.joinServerHint.textContent = state.internet ? 'Cole o convite que você recebeu de um amigo.' : state.serverUrl
    ? `Este convite será procurado no servidor ${serverIpForDisplay(state.serverUrl)}.`
    : '';
  openModal(elements.groupModal);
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

function localAppLogs() {
  try { return JSON.parse(localStorage.getItem('screenshare-error-logs')) || []; }
  catch { return []; }
}

function recordClientError(error, context = 'aplicativo') {
  const message = String(error?.message || error || 'Erro desconhecido').slice(0, 500);
  const logs = [{ message, context, createdAt: Date.now() }, ...localAppLogs()].slice(0, 80);
  localStorage.setItem('screenshare-error-logs', JSON.stringify(logs));
  if (state.internet && state.user) window.DiscordiaFirebase?.recordAppLog?.('error', message, context);
}

async function refreshAdminPanel() {
  if (!window.DiscordiaFirebase?.isAdmin?.()) return;
  openModal(elements.adminModal);
  const usage = window.DiscordiaFirebase.usage();
  const total = usage.reads + usage.writes + usage.signals;
  elements.adminReads.textContent = String(usage.reads);
  elements.adminWrites.textContent = String(usage.writes);
  elements.adminSignals.textContent = String(usage.signals);
  elements.adminErrors.textContent = String(usage.errors + localAppLogs().length);
  elements.adminUsageLabel.textContent = `${total} operações locais`;
  elements.adminUsageProgress.style.width = `${Math.min(100, total / 10)}%`;
  elements.adminLogList.innerHTML = '<p class="muted">Buscando erros recentes…</p>';
  try {
    const remote = await window.DiscordiaFirebase.readAdminLogs();
    const logs = remote.length ? remote : localAppLogs();
    elements.adminLogList.replaceChildren();
    if (!logs.length) elements.adminLogList.innerHTML = '<p class="muted">Nenhum erro registrado.</p>';
    for (const log of logs.slice(0, 50)) {
      const row = document.createElement('div');
      row.className = 'admin-log-entry';
      const title = document.createElement('strong');
      title.textContent = log.message;
      const meta = document.createElement('span');
      meta.textContent = `${log.context || 'aplicativo'} · ${new Date(log.createdAt || Date.now()).toLocaleString('pt-BR')}`;
      row.append(title, meta);
      elements.adminLogList.append(row);
    }
  } catch (error) {
    elements.adminLogList.replaceChildren();
    const message = document.createElement('p');
    message.className = 'muted';
    message.textContent = localAppLogs().length ? 'Mostrando apenas os erros deste computador. Publique as regras para reunir todos.' : 'Os registros centralizados serão exibidos depois que as regras forem publicadas.';
    elements.adminLogList.append(message);
    for (const log of localAppLogs().slice(0, 50)) {
      const row = document.createElement('div');
      row.className = 'admin-log-entry';
      const title = document.createElement('strong');
      title.textContent = log.message;
      const meta = document.createElement('span');
      meta.textContent = `${log.context} · ${new Date(log.createdAt).toLocaleString('pt-BR')}`;
      row.append(title, meta);
      elements.adminLogList.append(row);
    }
  }
}

elements.loginTab.addEventListener('click', () => setAuthMode('login'));
elements.registerTab.addEventListener('click', () => setAuthMode('register'));
elements.joinModeButton.addEventListener('click', () => showAuthCredentials('join'));
document.querySelector('#internet-mode-button').addEventListener('click', () => {
  if (!window.DiscordiaFirebase?.configured) {
    elements.connectionError.textContent = 'O serviço online não está disponível nesta instalação. Atualize o aplicativo e tente novamente.';
    return;
  }
  showAuthCredentials('internet');
});
document.querySelector('#reset-password-button').addEventListener('click', async (event) => {
  const email = document.querySelector('#email');
  if (!email.value || !email.reportValidity()) { email.focus(); return; }
  event.currentTarget.disabled = true;
  try {
    await window.DiscordiaFirebase.resetPassword(email.value);
    elements.authError.textContent = 'Se houver uma conta com esse e-mail, você receberá instruções para redefinir a senha.';
  } catch (error) { elements.authError.textContent = error.message; }
  finally { document.querySelector('#reset-password-button').disabled = false; }
});
elements.modeBackButton.addEventListener('click', showConnectionChoice);
elements.authForm.addEventListener('submit', submitAuth);
elements.hostServerButton.addEventListener('click', () => hostOnThisComputer());
elements.copyHostIpButton.addEventListener('click', copyHostIp);
elements.localIpButton.addEventListener('click', () => {
  elements.serverUrl.value = '127.0.0.1';
  elements.radminStatus.textContent = 'Modo local selecionado para desenvolvimento.';
});
elements.logoutButton.addEventListener('click', () => {
  if (!window.confirm('Tem certeza de que deseja sair da sua conta? A transmissão será encerrada.')) return;
  document.querySelector('#profile-menu').hidePopover();
  logout();
});
elements.serverUrl.addEventListener('paste', (event) => {
  const text = event.clipboardData.getData('text');
  if (parseSmartInvite(text)) { event.preventDefault(); prepareSmartInvite(text); }
});
elements.newGroupButton.addEventListener('click', openGroupDialog);
elements.emptyCreateButton.addEventListener('click', openGroupDialog);
elements.createGroupForm.addEventListener('submit', createGroup);
elements.joinGroupForm.addEventListener('submit', joinGroup);
elements.copyInviteButton.addEventListener('click', copyInvite);
elements.manageGroupButton.addEventListener('click', openManageGroup);
elements.renewInviteButton.addEventListener('click', renewInvite);
elements.showInviteQrButton.addEventListener('click', showInviteQr);
elements.editGroupForm.addEventListener('submit', editGroup);
elements.deleteGroupButton.addEventListener('click', deleteGroup);
elements.quickDeleteGroupButton.addEventListener('click', deleteGroup);
elements.leaveGroupButton.addEventListener('click', leaveGroup);
elements.connectionStatus.addEventListener('click', () => {
  if (state.internet) return showToast('Tudo certo: sua conta está online e pronta para entrar nos grupos.');
  if (state.isHost) return copyHostIp();
  showToast(`Conectado a ${serverIpForDisplay(state.serverUrl)} pela rede Radmin.`);
});
for (const button of elements.updateButtons) button.addEventListener('click', handleUpdateAction);
elements.shareButton.addEventListener('click', () => state.localStream ? stopSharing() : openCapturePicker());
document.querySelector('#revoke-collaboration').addEventListener('click', revokeCollaboration);
document.querySelector('#preview-button').addEventListener('click', () => {
  state.localPreview = !state.localPreview;
  if (state.localPreview) state.focusedId = state.user.id;
  renderStreamGrid();
});
elements.confirmShareButton.addEventListener('click', () => {
  if (state.pendingCaptureSource) startSharing(state.pendingCaptureSource);
});
elements.focusViewButton.addEventListener('click', () => setViewMode('focus'));
elements.gridViewButton.addEventListener('click', () => setViewMode('grid'));
elements.layoutSize.addEventListener('change', () => {
  state.gridLimit = Number(elements.layoutSize.value) || 0;
  if (state.gridLimit !== 1) setViewMode('grid');
  renderStreamGrid();
});
elements.settingsButton.addEventListener('click', openProfileSettings);
elements.profileSettingsButton.addEventListener('click', () => {
  document.querySelector('#profile-menu').hidePopover();
  openProfileSettings();
});
elements.profileForm.addEventListener('submit', saveProfile);
elements.adminButton.addEventListener('click', refreshAdminPanel);
document.querySelector('#refresh-admin-button').addEventListener('click', refreshAdminPanel);
document.querySelector('#clear-local-logs').addEventListener('click', () => {
  localStorage.removeItem('screenshare-error-logs');
  refreshAdminPanel();
});
document.querySelector('#login-connection-test').addEventListener('click', testLoginConnection);
elements.diagnosticsButton.addEventListener('click', openDiagnostics);
document.querySelector('#preflight-button').addEventListener('click', openDiagnostics);
elements.runDiagnosticsButton.addEventListener('click', runDiagnostics);
elements.exportDiagnosticsButton.addEventListener('click', exportDiagnostics);
elements.compactSidebarButton.addEventListener('click', () => setCompactSidebar(!elements.appView.classList.contains('sidebar-compact')));
elements.accentColor.addEventListener('input', readThemeControls);
elements.baseColor.addEventListener('input', readThemeControls);
elements.panelColor.addEventListener('input', readThemeControls);
elements.textColor.addEventListener('input', readThemeControls);
elements.grainIntensity.addEventListener('input', readThemeControls);
elements.cornerRadius.addEventListener('input', readThemeControls);
document.querySelector('#text-scale').addEventListener('input', (event) => setTextScale(event.target.value));
elements.loginBrightness?.addEventListener('input', (event) => setLoginBrightness(event.target.value));
elements.loginGrainIntensity?.addEventListener('input', (event) => {
  elements.grainIntensity.value = event.target.value;
  readThemeControls();
});
elements.loginTextScale?.addEventListener('input', (event) => setTextScale(Number(event.target.value) * 100));
elements.desktopNotifications.addEventListener('change', updateNotificationPreference);
elements.interfaceSounds.addEventListener('change', () => {
  localStorage.setItem('screenshare-sounds', elements.interfaceSounds.checked ? 'true' : 'false');
  if (elements.interfaceSounds.checked) playInterfaceSound('notice');
});
elements.profilePhoto.addEventListener('change', (event) => selectProfilePhoto(event.target.files?.[0]).catch(() => {
  elements.profileError.textContent = 'Não foi possível abrir essa imagem.';
}));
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
window.addEventListener('focus', () => {
  if (state.token && state.shouldReconnect && (!state.socket || state.socket.readyState === WebSocket.CLOSED)) {
    state.reconnectAttempts = 0;
    connectSocket();
  }
});
window.addEventListener('offline', () => {
  revokeCollaboration();
  updateConnectionStatus('reconnecting', 'SEM REDE');
});
window.addEventListener('error', (event) => recordClientError(event.error || event.message, 'janela'));
window.addEventListener('unhandledrejection', (event) => recordClientError(event.reason, 'tarefa'));
window.addEventListener('blur', () => { if (state.controllingId) stopRemoteControl(); });
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    const theater = document.querySelector('.stream-tile.theater-fullscreen');
    if (theater) { theater.classList.remove('theater-fullscreen'); return; }
  }
  if (event.key === 'Escape' && state.controllingId) {
    event.preventDefault();
    stopRemoteControl();
    return;
  }
  if (event.key === 'Escape' && state.authorizedControllers.size) {
    revokeCollaboration();
    return;
  }
  if (!state.controllingId || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  event.preventDefault();
  sendSocket({ type: 'control-input', targetId: state.controllingId, input: { type: 'key', keyCode: event.keyCode, down: true } });
});
window.addEventListener('keyup', (event) => {
  if (!state.controllingId || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  event.preventDefault();
  sendSocket({ type: 'control-input', targetId: state.controllingId, input: { type: 'key', keyCode: event.keyCode, down: false } });
});
window.addEventListener('beforeunload', () => {
  state.shouldReconnect = false;
  stopSharing();
  stopWatching();
  state.socket?.close();
});

function wait(milliseconds) { return new Promise((resolve) => setTimeout(resolve, milliseconds)); }
setInterval(() => {
  if (state.authorizedControllers.size && state.localStream && state.socket?.readyState === WebSocket.OPEN) {
    window.discordiaDesktop?.remoteControlHeartbeat?.().catch(() => {});
  }
}, 1_000);
setInterval(() => {
  if (!state.annotationHistory.size && !state.remoteCursors.size) return;
  for (const tile of elements.streamGrid.children) {
    if (!tile.classList.contains('hidden')) redrawAnnotations(tile.dataset.participantId, tile.querySelector('canvas'));
  }
}, 150);
setInterval(refreshStreamStats, 2_000);

async function boot() {
  localStorage.setItem('discordia-last-mode', 'internet');
  setTextScale(localStorage.getItem('discordia-text-scale'));
  loadTheme();
  setLoginBrightness(localStorage.getItem('discordia-login-brightness') || 48, false);
  setCompactSidebar(localStorage.getItem('discordia-compact-sidebar') === 'true', false);
  selectQuality('auto');
  try {
    const savedLayout = JSON.parse(localStorage.getItem('discordia-layout'));
    if (savedLayout && [0, 2, 4, 6].includes(savedLayout.limit)) {
      state.gridLimit = savedLayout.limit;
      elements.layoutSize.value = String(state.gridLimit);
      setViewMode(savedLayout.mode === 'grid' ? 'grid' : 'focus');
    }
  } catch { /* Use the default layout. */ }
  elements.desktopNotifications.checked = state.notificationsEnabled;
  elements.interfaceSounds.checked = localStorage.getItem('screenshare-sounds') !== 'false';
  renderRecentServers();
  window.discordiaDesktop?.onInviteReceived?.(prepareSmartInvite);
  window.discordiaDesktop?.onShortcut?.(handleShortcut);
  const pendingInviteUrl = await window.discordiaDesktop?.getPendingInvite?.().catch(() => null);
  if (pendingInviteUrl) prepareSmartInvite(pendingInviteUrl);
  if (window.discordiaDesktop?.platform && window.discordiaDesktop.platform !== 'win32') {
    elements.shareAudio.disabled = true;
    elements.shareAudio.closest('.audio-setting').title = 'A captura direta de áudio desta versão está disponível no Windows.';
  }
  const minimumSplash = wait(1_650);
  setupUpdaterUi();
  await Promise.allSettled([restoreSession(), minimumSplash]);
  elements.splashView.classList.add('splash-exit');
  await wait(360);
  elements.splashView.classList.add('hidden');
  if (!state.user) {
    showAuthCredentials('internet');
    elements.authView.classList.remove('hidden');
  }
}

boot();
