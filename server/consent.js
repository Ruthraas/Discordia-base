// Authorizations are tied to a live share, never to a saved account/session.
class ConsentRegistry {
  constructor(now = Date.now) {
    this.now = now;
    this.pending = new Map();
    this.grants = new Set();
  }

  key(kind, publisher, viewer) { return JSON.stringify([kind, publisher, viewer]); }

  request(kind, publisher, viewer, requestId) {
    if (!['control', 'record'].includes(kind) || publisher === viewer ||
        typeof requestId !== 'string' || !/^[a-zA-Z0-9-]{8,64}$/.test(requestId)) return false;
    const key = this.key(kind, publisher, viewer);
    if (this.pending.get(key)?.expires > this.now()) return false;
    this.pending.set(key, { requestId, expires: this.now() + 30_000 });
    return true;
  }

  respond(kind, publisher, viewer, requestId, accepted) {
    const key = this.key(kind, publisher, viewer);
    const request = this.pending.get(key);
    if (!request || request.requestId !== requestId || request.expires <= this.now()) return false;
    this.pending.delete(key);
    if (accepted) this.grants.add(key);
    else this.grants.delete(key);
    return true;
  }

  allowed(kind, publisher, viewer) { return this.grants.has(this.key(kind, publisher, viewer)); }
  revoke(kind, publisher, viewer) {
    const key = this.key(kind, publisher, viewer);
    this.pending.delete(key);
    this.grants.delete(key);
  }

  clearUser(userId) {
    for (const map of [this.pending, this.grants]) {
      for (const key of map.keys()) {
        const [, publisher, viewer] = JSON.parse(key);
        if (publisher === userId || viewer === userId) map.delete(key);
      }
    }
  }
}

module.exports = { ConsentRegistry };
