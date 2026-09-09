const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PeerLifecycle } = require('../client/peer-lifecycle');

function fakePeer() {
  return { closed: 0, stopped: 0, close() { this.closed++; },
    getReceivers() { return [{ track: { stop: () => this.stopped++ } }]; },
    listenerController: new AbortController(), queuedCandidates: [{}], metricSamples: new Map([['sample', 1]]) };
}
test('500 negociações simultâneas do mesmo par executam uma única tarefa', async () => {
  const lifecycle = new PeerLifecycle(); let calls = 0;
  await Promise.all(Array.from({ length: 500 }, () => lifecycle.run('viewer:a', async () => { calls++; await Promise.resolve(); })));
  assert.equal(calls, 1); assert.equal(lifecycle.pending.size, 0);
});
test('500 recriações rápidas ficam limitadas antes de chegar ao construtor nativo', () => {
  const lifecycle = new PeerLifecycle(); let calls = 0;
  for (let i = 0; i < 500; i++) {
    try { lifecycle.dispose(lifecycle.create('viewer:a', () => { calls++; return fakePeer(); })); } catch {}
  }
  assert.equal(calls, 4); assert.equal(lifecycle.active.size, 0);
});
test('libera listeners, timer e tracks recebidas; descarte é idempotente', () => {
  const lifecycle = new PeerLifecycle();
  const peer = lifecycle.create('viewer:a', fakePeer); peer.negotiationId = 'old'; peer.remoteStream = {};
  lifecycle.dispose(peer); lifecycle.dispose(peer);
  assert.equal(peer.closed, 1); assert.equal(peer.stopped, 1);
  assert.equal(peer.listenerController.signal.aborted, true);
  assert.equal(peer.remoteStream, null); assert.equal(peer.queuedCandidates.length, 0);
  assert.equal(peer.metricSamples.size, 0); assert.equal(lifecycle.isRetired('viewer:a', 'old'), true);
});
test('limite global também vale para participantes diferentes', () => {
  const lifecycle = new PeerLifecycle({ maxActive: 2 });
  lifecycle.create('a', fakePeer); lifecycle.create('b', fakePeer);
  assert.throws(() => lifecycle.create('c', fakePeer), /Muitas tentativas/);
});
test('falhas do construtor também são limitadas e expiram após cooldown', () => {
  let now = 0, calls = 0;
  const lifecycle = new PeerLifecycle({ now: () => now });
  for (let i = 0; i < 100; i++) {
    assert.throws(() => lifecycle.create('a', () => { calls++; throw new Error('native error'); }));
  }
  assert.equal(calls, 4); now = 30001;
  const peer = lifecycle.create('a', fakePeer); assert.equal(lifecycle.active.size, 1); lifecycle.dispose(peer);
});
