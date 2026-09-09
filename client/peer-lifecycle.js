(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ScreenSharePeers = api;
})(typeof window !== 'undefined' ? window : null, () => {
  class PeerLifecycle {
    constructor({ now = () => Date.now(), maxActive = 18, maxCreations = 32, maxPerPeer = 4, windowMs = 30000 } = {}) {
      Object.assign(this, { now, maxActive, maxCreations, maxPerPeer, windowMs });
      this.active = new Map();
      this.pending = new Map();
      this.history = [];
      this.retired = new Map();
      this.created = 0;
    }
    run(key, task) {
      if (this.pending.has(key)) return this.pending.get(key);
      const pending = Promise.resolve().then(task).finally(() => {
        if (this.pending.get(key) === pending) this.pending.delete(key);
      });
      this.pending.set(key, pending);
      return pending;
    }
    create(key, factory) {
      if (this.active.has(key)) throw new Error('Uma conexão já está ativa para este participante.');
      const now = this.now();
      this.history = this.history.filter(item => now - item.at < this.windowMs);
      if (this.active.size >= this.maxActive || this.history.length >= this.maxCreations ||
          this.history.filter(item => item.key === key).length >= this.maxPerPeer) {
        throw new Error('Muitas tentativas de vídeo. Aguarde 30 segundos antes de tentar assistir novamente.');
      }
      // Failed native constructors consume the budget too.
      this.history.push({ key, at: now });
      const peer = factory();
      this.created++;
      peer.lifecycleKey = key;
      this.active.set(key, peer);
      return peer;
    }
    isRetired(key, id) {
      for (const [token, at] of this.retired) if (this.now() - at > this.windowMs) this.retired.delete(token);
      return Boolean(id && this.retired.has(key + ':' + id));
    }
    dispose(peer) {
      if (!peer || peer.disposed) return;
      peer.disposed = true;
      clearTimeout(peer.recoveryTimer);
      peer.listenerController?.abort();
      if (peer.negotiationId) this.retired.set(peer.lifecycleKey + ':' + peer.negotiationId, this.now());
      if (this.retired.size > 256) this.retired.delete(this.retired.keys().next().value);
      if (this.active.get(peer.lifecycleKey) === peer) this.active.delete(peer.lifecycleKey);
      for (const receiver of peer.getReceivers?.() || []) receiver.track?.stop();
      peer.close();
      peer.remoteStream = null;
      peer.queuedCandidates = [];
      peer.metricSamples?.clear();
      peer.remoteOfferChain = null;
    }
  }
  return { PeerLifecycle };
});
