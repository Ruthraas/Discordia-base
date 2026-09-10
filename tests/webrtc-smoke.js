// Real Chromium peers, actual application negotiation and RTP frames.
// Signaling is relayed in memory; this does not certify Firebase or WAN/TURN.
const { app, BrowserWindow, session } = require('electron');
const path = require('node:path');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const adapterSource = fs.readFileSync(path.join(__dirname, '../client/internet-socket.cjs'), 'utf8');
const delayed = process.argv.includes('--delayed');
const turn = process.argv.includes('--turn');
const envelopes = [];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const windows = [];
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.whenReady().then(async () => {
  for (const id of ['publisher', 'viewer']) {
    const testSession = session.fromPartition('webrtc-smoke-' + id);
    testSession.webRequest.onBeforeRequest({ urls: ['https://*/*', 'wss://*/*'] }, (_details, callback) => callback({ cancel: true }));
    const window = new BrowserWindow({ show: false, width: 1280, height: 780, webPreferences: {
      session: testSession, sandbox: true, contextIsolation: true, nodeIntegration: false,
      offscreen: true, backgroundThrottling: false
    } });
    windows.push(window);
    await window.loadFile(path.join(__dirname, '../client/index.html'));
    await pause(1500);
    await window.webContents.executeJavaScript(`(() => {
      state.user = { id: ${JSON.stringify(id)}, username: ${JSON.stringify(id)} };
      state.internet = true; state.iceServers = ${turn ? 'window.ScreenShareIce.getIceServers()' : '[]'}; state.selectedQuality = 'auto';
      ${turn ? `const NativePeer = window.RTCPeerConnection;
      window.RTCPeerConnection = class extends NativePeer {
        constructor(config) { super({ ...config, iceTransportPolicy: 'relay' }); }
      };` : ''}
      state.activeGroup = { id: 'test', ownerId: 'publisher', name: 'Teste' };
      state.participants = [{ id: 'publisher', username: 'Publisher', sharing: true }, { id: 'viewer', username: 'Viewer', sharing: false }];
      window.testOutbox = [];
      elements.authView.classList.add('hidden'); elements.appView.classList.remove('hidden');
    })()`);
    // Exercise the production signaling adapter, with a simulated database
    // transport. Firebase authentication/rules and WAN remain outside this test.
    await window.webContents.executeJavaScript(`(async () => {
      const module = { exports: {} };
      ${adapterSource}
      const Socket = module.exports.createInternetSocketClass({
        initialize: async () => {}, uid: () => state.user.id, user: () => state.user,
        subscribeDatabaseConnection: callback => { callback(true); return () => {}; },
        friendly: error => error, restUpdate: async () => {}, read: async () => ({ name: 'Test' }),
        at: path => path, onDisconnect: () => ({ remove: async () => {} }),
        localProfile: () => ({}), write: async () => {}, onValue: () => () => {},
        onChildAdded: (_path, callback) => { window.testInbox = callback; return () => {}; },
        remove: async () => {}, push: path => path + '/' + crypto.randomUUID(),
        set: async (path, value) => testOutbox.push({ path, value }),
        serverTimestamp: () => Date.now(), usage: { signals: 0 }, summarizePresence: () => ({ participants: [] })
      });
      state.socket = new Socket();
      window.testErrors = [];
      state.socket.addEventListener('message', event => {
        handleSocketMessage(JSON.parse(event.data)).catch(error => testErrors.push(String(error)));
      });
      await new Promise(resolve => state.socket.addEventListener('open', resolve, { once: true }));
      await state.socket.join('test');
    })()`);
  }
  const [publisher, viewer] = windows;
  await publisher.webContents.executeJavaScript(`(() => {
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 360;
    const ctx = canvas.getContext('2d'); let frame = 0;
    window.testDraw = setInterval(() => {
      ctx.fillStyle = 'hsl(' + ((frame++ * 11) % 360) + ',70%,40%)'; ctx.fillRect(0,0,640,360);
      ctx.fillStyle = 'white'; ctx.fillRect((frame * 7) % 600, 120, 40, 40);
    }, 50);
    state.localStream = canvas.captureStream(20);
  })()`);
  await viewer.webContents.executeJavaScript("watchParticipant(state.participants[0])");
  const started = Date.now();
  const relay = async () => {
    for (let i = 0; i < windows.length; i++) {
      const messages = await windows[i].webContents.executeJavaScript('testOutbox.splice(0)');
      // Candidate messages deliberately arrive before descriptions when possible.
      for (const envelope of messages) {
        const message = JSON.parse(envelope.value.payload);
        const hold = delayed && ['offer', 'answer'].includes(message.type) ? 12000 : 0;
        envelopes.push({ ...envelope, destination: 1 - i, due: Date.now() + hold });
      }
    }
    for (let index = 0; index < envelopes.length;) {
      const envelope = envelopes[index];
      if (envelope.due > Date.now()) { index++; continue; }
      envelopes.splice(index, 1);
      await windows[envelope.destination].webContents.executeJavaScript(`testInbox({
        key: ${JSON.stringify(envelope.path)}, ref: ${JSON.stringify(envelope.path)},
        val: () => (${JSON.stringify(envelope.value)})
      })`);
    }
  };
  const receive = () => viewer.webContents.executeJavaScript(`(async () => {
    const peer = state.viewerConnections.get('publisher'); if (!peer) return {};
    const reports = await peer.getStats(); let bytes = 0, frames = 0;
    reports.forEach(report => { if (report.type === 'inbound-rtp' && report.kind === 'video') { bytes += report.bytesReceived || 0; frames += report.framesDecoded || 0; } });
    const video = elements.streamGrid.querySelector('video');
    return { bytes, frames, state: peer.connectionState, width: video?.videoWidth || 0, paused: video?.paused };
  })()`);
  let result;
  for (let count = 0; count < 400; count++) {
    await relay(); await pause(100); result = await receive();
    if (result.frames >= 10 && result.width > 0 && result.paused === false) break;
  }
  assert.ok(result.bytes > 0 && result.frames >= 10 && result.width > 0 && result.paused === false, JSON.stringify(result));
  const diagnostics = [];
  for (const window of windows) {
    const diagnostic = await window.webContents.executeJavaScript(`(async () => ({
      errors: testErrors, trace: state.webrtcTrace,
      peers: await Promise.all([...state.publisherConnections.values(), ...state.viewerConnections.values()].map(describeIcePairs))
    }))()`);
    assert.equal(diagnostic.errors.length, 0, JSON.stringify(diagnostic.errors));
    assert.equal(diagnostic.trace.filter(entry => entry.event === 'peer-created').length, 1);
    assert.equal(diagnostic.trace.filter(entry => entry.event === 'ice-restart').length, 0);
    assert.equal(diagnostic.trace.filter(entry => entry.event === 'remote-candidate-error').length, 0);
    if (turn) assert.ok(diagnostic.peers.some(report => report.pairs.some(pair => pair.selected && pair.local.type === 'relay')), 'TURN relay must carry the video');
    diagnostics.push(diagnostic);
  }
  fs.mkdirSync(path.join(__dirname, '../artifacts'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '../artifacts/webrtc-' + (turn ? 'turn' : delayed ? 'delayed' : 'baseline') + '.json'), JSON.stringify({ elapsedMs: Date.now() - started, result, diagnostics }, null, 2));
  if (delayed || turn) {
    console.log(JSON.stringify({ delayed, turn, elapsedMs: Date.now() - started, result }));
    windows.forEach(window => window.destroy()); app.quit(); return;
  }
  await publisher.webContents.executeJavaScript("restartPublisherConnection('viewer')");
  for (let count = 0; count < 20; count++) { await relay(); await pause(100); }
  const recovered = await receive();
  assert.ok(recovered.bytes > result.bytes && recovered.frames > result.frames, JSON.stringify(recovered));
  const metricLabel = await viewer.webContents.executeJavaScript("formatStreamMetrics({ videoBytes: 100, measured: true, bitrate: 15000, width: 640, height: 360, fps: 20, rtt: null })");
  assert.ok(metricLabel.includes('15.0 kbps'), metricLabel);
  // A late candidate belonging to a replaced peer must not contaminate the live peer.
  await viewer.webContents.executeJavaScript("handleSocketMessage({ type: 'ice-candidate', senderId: 'publisher', role: 'publisher', connectionId: 'obsolete', candidate: { candidate: 'invalid' } })");
  console.log(JSON.stringify({ initial: result, afterIceRestart: recovered }));
  windows.forEach(window => window.destroy()); app.quit();
}).catch(async error => {
  console.error(error);
  const diagnostics = [];
  for (const window of windows) {
    diagnostics.push(await window.webContents.executeJavaScript(`(async () => ({
      trace: state.webrtcTrace,
      peers: await Promise.all([...state.publisherConnections.values(), ...state.viewerConnections.values()].map(describeIcePairs))
    }))()`).catch(() => null));
  }
  fs.mkdirSync(path.join(__dirname, '../artifacts'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '../artifacts/webrtc-failure.json'), JSON.stringify(diagnostics, null, 2));
  windows.forEach(window => window.destroy()); app.exit(1);
});
setTimeout(() => { console.error('WebRTC smoke timeout'); app.exit(1); }, 60000).unref();
