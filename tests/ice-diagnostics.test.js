const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../client/app.js'), 'utf8');

function harness() {
  const trace = [], timers = [];
  class Peer extends EventTarget {
    constructor() { super(); this.iceConnectionState = 'new'; this.connectionState = 'new'; }
    async getStats() { return new Map(); }
  }
  const context = vm.createContext({
    RTCPeerConnection: Peer, AbortController, crypto: { randomUUID: () => 'test' },
    state: { iceServers: [], pendingIceCandidates: new Map() },
    peerLifecycle: { create: (_key, factory) => factory() },
    traceWebrtc: (...args) => trace.push(args),
    setTimeout: (...args) => timers.push(args), clearTimeout() {},
    renderStreamGrid() {}, describeSelectedPair: async () => null
  });
  for (const [start, end] of [
    ['function makePeerConnection(', '// Manual restart only'],
    ['async function addRemoteIceCandidate(', 'function watchParticipant('],
    ['function describeCandidate(', '// Pulls the nominated'],
    ['async function describeIcePairs(', 'async function describeSelectedPair(']
  ]) vm.runInContext(source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start))), context);
  return { context, trace, timers };
}

test('diagnostic baseline schedules no recovery during checking, disconnection or failure', async () => {
  const { context, timers } = harness();
  const peer = context.makePeerConnection('remote', 'viewer');
  for (const state of ['checking', 'disconnected', 'failed']) {
    peer.iceConnectionState = state;
    peer.connectionState = state === 'checking' ? 'connecting' : state;
    peer.dispatchEvent(new Event('iceconnectionstatechange'));
    peer.dispatchEvent(new Event('connectionstatechange'));
  }
  await Promise.resolve();
  assert.equal(timers.length, 0);
});

test('queued candidates record failures and continue applying remaining candidates', async () => {
  const { context, trace } = harness();
  const attempted = [];
  const peer = {
    queuedCandidates: [{ candidate: 'bad' }, { candidate: 'good' }],
    remoteDescription: { type: 'answer' }, signalingState: 'stable',
    async addIceCandidate(candidate) {
      attempted.push(candidate.candidate);
      if (candidate.candidate === 'bad') throw new Error('invalid candidate');
    }
  };
  await context.flushIceCandidates(peer);
  assert.deepEqual(attempted, ['bad', 'good']);
  assert.equal(peer.queuedCandidates.length, 0);
  assert.equal(trace[0][2], 'remote-candidate-error');
  assert.equal(trace[0][3].message, 'invalid candidate');
  assert.equal(trace[1][2], 'remote-candidate-added');
});

test('diagnostics retain failed pairs and STUN counters without requiring a selected pair', async () => {
  const { context } = harness();
  const result = await context.describeIcePairs({
    iceConnectionState: 'failed',
    async getStats() { return new Map([
      ['local', { candidateType: 'host', protocol: 'udp' }],
      ['remote', { candidateType: 'srflx', protocol: 'udp' }],
      ['pair', { id: 'pair', type: 'candidate-pair', state: 'failed', localCandidateId: 'local', remoteCandidateId: 'remote', requestsSent: 7, responsesReceived: 0 }]
    ]); }
  });
  assert.equal(result.pairs[0].state, 'failed');
  assert.equal(result.pairs[0].requestsSent, 7);
  assert.equal(result.pairs[0].responsesReceived, 0);
  assert.equal(result.pairs[0].remote.type, 'srflx');
});

test('watch-request retries preserve an existing ICE attempt beyond 60 seconds', () => {
  const timers = [], stopped = [];
  const context = vm.createContext({
    state: { watchingIds: new Set(['remote']), streamStats: new Map(), viewerConnections: new Map([['remote', { iceConnectionState: 'checking' }]]) },
    setTimeout: callback => { timers.push(callback); return callback; }, clearTimeout() {},
    stopWatchingParticipant: id => stopped.push(id), showToast() {}, sendSocket() {}
  });
  const start = source.indexOf('const watchRequestTimers =');
  vm.runInContext(source.slice(start, source.indexOf('function stopWatchingParticipant(', start)), context);
  context.retryWatchRequest('remote');
  for (let tick = 0; tick < 25 && timers.length; tick++) timers.shift()();
  assert.deepEqual(stopped, []);
});
