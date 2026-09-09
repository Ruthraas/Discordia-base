// Real Chromium peers, actual application negotiation and RTP frames.
// Signaling is relayed in memory; this does not certify Firebase or WAN/TURN.
const { app, BrowserWindow, session } = require('electron');
const path = require('node:path');
const assert = require('node:assert/strict');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const windows = [];
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.whenReady().then(async () => {
  const testSession = session.fromPartition('webrtc-smoke');
  testSession.webRequest.onBeforeRequest({ urls: ['https://*/*', 'wss://*/*'] }, (_details, callback) => callback({ cancel: true }));
  for (const id of ['publisher', 'viewer']) {
    const window = new BrowserWindow({ show: false, width: 1280, height: 780, webPreferences: {
      session: testSession, sandbox: true, contextIsolation: true, nodeIntegration: false,
      offscreen: true, backgroundThrottling: false
    } });
    windows.push(window);
    await window.loadFile(path.join(__dirname, '../client/index.html'));
    await pause(1500);
    await window.webContents.executeJavaScript(`(() => {
      state.user = { id: ${JSON.stringify(id)}, username: ${JSON.stringify(id)} };
      state.internet = true; state.iceServers = []; state.selectedQuality = 'auto';
      state.activeGroup = { id: 'test', ownerId: 'publisher', name: 'Teste' };
      state.participants = [{ id: 'publisher', username: 'Publisher', sharing: true }, { id: 'viewer', username: 'Viewer', sharing: false }];
      window.testOutbox = [];
      state.socket = { readyState: 1, send: raw => testOutbox.push(JSON.parse(raw)) };
      elements.authView.classList.add('hidden'); elements.appView.classList.remove('hidden');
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
  const relay = async () => {
    for (let i = 0; i < windows.length; i++) {
      const messages = await windows[i].webContents.executeJavaScript('testOutbox.splice(0)');
      // Candidate messages deliberately arrive before descriptions when possible.
      messages.sort((a, b) => (a.type === 'ice-candidate' ? -1 : 0) - (b.type === 'ice-candidate' ? -1 : 0));
      for (const message of messages) {
        message.senderId = i === 0 ? 'publisher' : 'viewer';
        await windows[1 - i].webContents.executeJavaScript(`handleSocketMessage(${JSON.stringify(message)})`);
      }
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
  for (let count = 0; count < 150; count++) {
    await relay(); await pause(100); result = await receive();
    if (result.frames >= 10 && result.width > 0 && result.paused === false) break;
  }
  assert.ok(result.bytes > 0 && result.frames >= 10 && result.width > 0 && result.paused === false, JSON.stringify(result));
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
}).catch(error => { console.error(error); windows.forEach(window => window.destroy()); app.exit(1); });
setTimeout(() => { console.error('WebRTC smoke timeout'); app.exit(1); }, 45000).unref();
