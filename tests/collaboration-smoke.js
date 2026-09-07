const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { version } = require('../package.json');
const { once } = require('node:events');
const { RecordingFiles } = require('../electron/recordings');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'discordia-collaboration-'));
const windows = [];
const recordings = new RecordingFiles();
let server, copied = '', injected = 0;
const transports = new Map();
app.setPath('userData', temporary);
app.commandLine.appendSwitch('disable-features', 'WebRtcHideLocalIpsWithMdns');
process.env.PORT = '0';
process.env.HOST = '127.0.0.1';
process.env.DISCORDIA_DATA_FILE = path.join(temporary, 'data.json');
process.env.DISCORDIA_TOKEN_SECRET = 'isolated-smoke-token';

app.whenReady().then(async () => {
  server = require('../server/server').server;
  if (!server.listening) await once(server, 'listening');
  server.on('upgrade', (request, socket) => {
    const clientId = new URL(request.url, 'http://localhost').searchParams.get('clientId');
    if (clientId) transports.set(clientId, socket);
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  ipcMain.handle('network:radmin-info', () => ({ ip: null, port: 3210 }));
  ipcMain.handle('app:version', () => version);
  ipcMain.handle('update:get-status', () => ({ state: 'development', currentVersion: version }));
  ipcMain.handle('invite:get-pending', () => null);
  ipcMain.handle('clipboard:write-text', (_event, value) => { copied = value; return true; });
  ipcMain.handle('remote-control:set-enabled', () => true);
  ipcMain.handle('remote-control:heartbeat', () => true);
  ipcMain.handle('remote-control:inject', () => { injected += 1; return true; });
  ipcMain.handle('recording:start', () => recordings.open(path.join(temporary, 'capture.webm')));
  ipcMain.handle('recording:append', (_event, id, bytes) => recordings.append(id, bytes));
  ipcMain.handle('recording:finish', (_event, id) => recordings.finish(id));
  const owner = await createClient('HostUser', base);
  const friend = await createClient('FriendUser', base);
  await evaluate(owner, "elements.groupName.value = 'Sala real'; createGroup(new Event('submit'))");
  const group = await poll(owner, 'state.activeGroup');
  await evaluate(owner, 'copyInvite()');
  assert.ok(copied.includes('discordia://join?host=127.0.0.1&code='));
  await evaluate(friend, 'elements.inviteCode.value = ' + JSON.stringify(copied) + "; joinGroup(new Event('submit'))");
  await poll(friend, 'state.activeGroup && state.participants.length === 2');
  const ownerId = await evaluate(owner, 'state.user.id');
  const friendId = await evaluate(friend, 'state.user.id');
  // Only synthetic canvas content is transmitted. No user's desktop/input is captured.
  await evaluate(owner, syntheticShare());
  await evaluate(friend, syntheticShare());
  await poll(friend, 'state.participants.some(p => p.sharing && p.id !== state.user.id)');
  await poll(owner, 'state.participants.some(p => p.sharing && p.id !== state.user.id)');
  await evaluate(friend, 'watchParticipant(state.participants.find(p => p.id !== state.user.id))');
  await evaluate(owner, 'watchParticipant(state.participants.find(p => p.id !== state.user.id))');
  await poll(friend, "[...state.viewerConnections.values()].some(c => c.connectionState === 'connected')", 15000);
  await poll(owner, "[...state.viewerConnections.values()].some(c => c.connectionState === 'connected')", 15000);
  await poll(friend, "document.querySelector('.stream-tile video')?.videoWidth > 0");
  assert.equal(await evaluate(friend, "window.savedVideo = document.querySelector('.stream-tile video'); renderStreamGrid(); window.savedVideo === document.querySelector('.stream-tile video')"), true);
  await poll(friend, "document.querySelector('.stream-tile video')?.videoWidth === 1920", 15000);
  await poll(owner, "[...state.publisherConnections.values()][0]?.getSenders().find(s=>s.track?.kind==='video')?.getParameters().encodings[0].maxBitrate === 18000000");
  await evaluate(friend, "window.savedPeer = [...state.viewerConnections.values()][0]; window.savedStream = savedPeer.remoteStream; window.oldSocket = state.socket; state.socket.close()");
  await poll(friend, 'state.socket !== window.oldSocket && state.socket?.readyState === WebSocket.OPEN', 5000);
  await delay(600);
  assert.equal(await evaluate(friend, '[...state.viewerConnections.values()][0] === savedPeer && savedPeer.remoteStream === savedStream && state.watchingIds.size === 1'), true);
  await evaluate(friend, "sendSocket({type:'ice-restart', targetId:[...state.watchingIds][0]})");
  await delay(800);
  await poll(friend, "savedPeer.connectionState === 'connected'");
  assert.equal(await evaluate(friend, "[...state.viewerConnections.values()][0] === savedPeer && document.querySelector('.stream-tile video') === savedVideo"), true);
  const blockedTransport = transports.get(await evaluate(friend, 'state.clientId'));
  await evaluate(friend, 'window.oldSocket = state.socket');
  blockedTransport.pause(); // Simulate a VPN path that accepts TCP but stops replying.
  await poll(friend, 'state.socket !== window.oldSocket && state.socket?.readyState === WebSocket.OPEN', 18000);
  blockedTransport.destroy();
  assert.equal(await evaluate(friend, '[...state.viewerConnections.values()][0] === savedPeer'), true);
  await evaluate(friend, "requestRecording(" + JSON.stringify(ownerId) + ")");
  await poll(friend, "state.recorders.get(" + JSON.stringify(ownerId) + ")?.recorder?.state === 'recording'");
  await delay(1400);
  await evaluate(friend, "stopLocalRecording(" + JSON.stringify(ownerId) + ")");
  await poll(friend, 'state.recorders.size === 0');
  const recorded = fs.readFileSync(path.join(temporary, 'capture.webm'));
  assert.equal(recorded.subarray(0, 4).toString('hex'), '1a45dfa3'); // WebM EBML header
  assert.ok(recorded.length > 500);
  await evaluate(friend, "requestRemoteControl(" + JSON.stringify(ownerId) + ")");
  await poll(friend, 'Boolean(state.controllingId)');
  await evaluate(friend, "sendSocket({ type: 'control-input', targetId: state.controllingId, input: { type: 'move', x: .5, y: .5 } })");
  await delay(100);
  assert.equal(injected, 1); // IPC stub; never calls Windows input functions.
  await evaluate(owner, 'revokeCollaboration()');
  await poll(friend, 'state.controllingId === null');
  await evaluate(friend, "sendSocket({ type: 'control-input', targetId: " + JSON.stringify(ownerId) + ", input: { type: 'move', x: .1, y: .1 } })");
  await delay(100);
  assert.equal(injected, 1);
  await evaluate(friend, "sendSocket({type:'annotation', targetId:" + JSON.stringify(ownerId) + ", action:'stroke', point:{x:.1,y:.2,down:true}})");
  await poll(owner, 'state.annotationHistory.size > 0');
  await evaluate(owner, "api('/api/groups/" + group.id + "/members/" + friendId + "', {method:'DELETE',body:JSON.stringify({ban:true})})");
  await poll(friend, 'state.activeGroup === null && state.watchingIds.size === 0');
  await poll(owner, 'state.publisherConnections.size === 0');
  assert.deepEqual(await evaluate(owner, 'window.smokeErrors'), []);
  assert.deepEqual(await evaluate(friend, 'window.smokeErrors'), []);
  await evaluate(friend, "(async()=>{await synchronizeSession();persistSession();stopSharing();state.shouldReconnect=false;state.socket.close();state.socket=null;state.user=null;state.token=null;window.realFetch=window.fetch;window.fetch=async()=>{throw new TypeError('Failed to fetch')};await restoreSession()})()");
  assert.equal(await evaluate(friend, "Boolean(state.user && JSON.parse(localStorage.getItem('discordia-session')).token) && !elements.appView.classList.contains('hidden')"), true);
  await evaluate(friend, "window.fetch=window.realFetch; synchronizeSession()");
  await evaluate(friend, "(async()=>{await state.sessionSync;state.token='invalid-token';persistSession();await synchronizeSession()})()");
  assert.equal(await evaluate(friend, "state.user === null && localStorage.getItem('discordia-session') === null"), true);
  console.log(JSON.stringify({ result: 'passed', checks: ['smart-invite', 'two-way-webrtc', '1080p-received', 'persistent-video', 'signaling-resume', 'ice-restart', 'half-open-recovery', 'offline-session', 'expired-session', 'webm-recording', 'consent-revoke', 'annotations', 'ban-disconnect'], recordingBytes: recorded.length }));
}).then(() => cleanup(0), (error) => { console.error(error); return cleanup(1); });

async function createClient(username, base) {
  const win = new BrowserWindow({ show: false, width: 1280, height: 780, webPreferences: {
    preload: path.join(__dirname, '..', 'electron', 'preload.js'), partition: 'smoke-' + username,
    contextIsolation: true, nodeIntegration: false, sandbox: true, offscreen: true, backgroundThrottling: false
  } });
  windows.push(win);
  await win.loadFile(path.join(__dirname, '..', 'client', 'index.html'));
  await poll(win, "document.querySelector('#splash-view').classList.contains('hidden')");
  await evaluate(win, "window.smokeErrors=[]; window.addEventListener('unhandledrejection',e=>smokeErrors.push(String(e.reason))); window.addEventListener('error',e=>smokeErrors.push(e.message)); window.confirm=()=>true; state.serverUrl=" + JSON.stringify(base));
  await evaluate(win, "(async()=>{const data=await api('/api/register',{method:'POST',body:JSON.stringify({username:" + JSON.stringify(username) + ",password:'test-password'})}); state.user=data.user;state.token=data.token;await enterApplication();})()");
  await poll(win, 'state.socket?.readyState === WebSocket.OPEN');
  return win;
}
function syntheticShare() {
  return "(async()=>{const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1080;window.testCanvas=canvas;let n=0;window.testPainter=setInterval(()=>{const c=canvas.getContext('2d');c.fillStyle='#23372b';c.fillRect(0,0,1920,1080);c.fillStyle='white';c.font='24px sans-serif';c.fillText('Full HD '+n++,30,50);c.fillRect(n%1800,100,60,60)},33);state.localStream=canvas.captureStream(60);state.localStream.getVideoTracks()[0].contentHint='detail';state.selectedSourceName='Synthetic';state.selectedSourceKind='screen';sendSharePresence();})()";
}
function evaluate(win, expression) { return win.webContents.executeJavaScript(expression, true); }
async function poll(win, expression, timeout = 8000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const result = await evaluate(win, expression);
    if (result) return result;
    await delay(60);
  }
  const snapshot = await evaluate(win, "({active:state.activeGroup?.name, people:state.participants.length, errors:smokeErrors, formError:elements.groupError.textContent, toast:elements.toast.textContent, socket:state.socket?.readyState})");
  throw new Error('Timed out: ' + expression + ' ' + JSON.stringify(snapshot));
}
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function cleanup(code) {
  for (const win of windows) {
    if (!win.isDestroyed()) {
      await evaluate(win, "state.shouldReconnect=false;stopSharing();stopWatching();state.socket?.close();clearInterval(window.testPainter)").catch(() => {});
      win.destroy();
    }
  }
  await recordings.finishAll();
  if (server) await new Promise((resolve) => server.close(resolve));
  // Electron owns temporary cache handles until exit; don't delete locked files.
  fs.rmSync(path.join(temporary, 'capture.webm'), { force: true });
  app.exit(code);
}
