// Realtime presence and signaling, isolated from account and group management.
function createInternetSocketClass({ initialize, uid, user, subscribeDatabaseConnection, friendly, restUpdate, read, at, onDisconnect, localProfile, write, onValue, onChildAdded, remove, push, set, serverTimestamp, usage, summarizePresence }) {
// Adapter for the existing WebRTC signaling messages. Only signaling is stored;
// neither video nor audio is uploaded to Firebase.
class InternetSocket extends EventTarget {
  readyState = 0;
  listeners = [];
  roomListeners = [];
  room = null;
  members = {};
  presence = {};
  known = new Map();
  seenSignals = new Set();
  instance = crypto.randomUUID();
  started = Date.now();
  queue = Promise.resolve();
  // Sharing state is re-applied to presence after every RTDB reconnect, so a
  // network blip does not silently drop a live transmission from the list.
  shareState = null;
  constructor() {
    super();
    queueMicrotask(() => this.start().catch((error) => { this.emit({ type: 'error', message: friendly(error).message }); this.close(); }));
  }
  emit(message) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(message) })); }
  async start() {
    await initialize();
    if (this.readyState === 3) return;
    this.me = uid();
    this.listeners.push(subscribeDatabaseConnection((connected) => {
      if (this.readyState === 3) return;
      if (!connected) {
        if (this.readyState === 1) {
          this.readyState = 0;
          this.dispatchEvent(new Event('offline'));
        }
        return;
      }
      if (this.readyState === 1) return;
      this.readyState = 1;
      // RTDB fired onDisconnect server-side during the drop: our presence node
      // and the one-shot onDisconnect handler are both gone. Restore them now
      // instead of waiting for a join-group that join() would treat as a no-op.
      if (this.room) this.enterPresence().catch((error) => this.emit({ type: 'error', message: friendly(error).message }));
      this.dispatchEvent(new Event('open'));
    }));
  }
  send(raw) {
    if (this.readyState !== 1) return;
    const message = JSON.parse(raw);
    if (message.type === 'ping') { this.emit({ type: 'pong' }); return; }
    const room = this.room;
    const pending = this.queue.then(() => {
      if (ALLOWED_MESSAGES.has(message.type) && room && this.room !== room) return;
      return this.handle(message);
    }).catch((error) => this.emit({ type: 'error', message: friendly(error).message }));
    // Room/presence transitions are ordered. Independent ICE candidates must
    // not each wait a full database round trip behind the previous candidate.
    if (!ALLOWED_MESSAGES.has(message.type)) this.queue = pending;
  }
  async leave() {
    this.roomListeners.splice(0).forEach((stop) => stop());
    const presencePath = this.presencePath;
    this.room = null;
    this.presencePath = null;
    this.shareState = null;
    this.members = {}; this.presence = {}; this.known.clear();
    if (presencePath) {
      // Leave must not wait forever on an offline SDK write queue.
      await restUpdate({ [presencePath]: null }).catch(() => {});
    }
  }
  // Writes (or rewrites) this session's presence node and re-arms the
  // server-side onDisconnect cleanup. Idempotent: safe to call on the initial
  // join and again after every reconnect or share toggle.
  async enterPresence() {
    const id = this.room;
    const presencePath = this.presencePath;
    if (!id || !presencePath || this.readyState !== 1) return;
    await onDisconnect(at(presencePath)).remove();
    const profile = localProfile();
    const basicPresence = {
      username: user().username,
      sharing: false,
      started: this.started,
      ...(this.shareState || {})
    };
    if (this.room !== id) return;
    try {
      await write(presencePath, {
        ...basicPresence,
        bio: String(profile.bio || '').slice(0, 80),
        profileColor: String(profile.color || '').slice(0, 9),
        profilePhoto: String(profile.photo || '').slice(0, 80000)
      });
    } catch (error) {
      // Keep group entry working while an installation still uses the rules
      // from releases prior to profile customization.
      await write(presencePath, basicPresence);
    }
  }
  async join(id) {
    if (this.room === id) return this.enterPresence();
    await this.leave();
    const meta = await read('rooms/' + id);
    if (!meta) throw new Error('Este grupo foi apagado.');
    if (this.readyState !== 1) return;
    this.room = id;
    const fail = () => {
      if (this.room !== id) return;
      this.emit({ type: 'member-removed', groupId: id });
      this.leave();
    };
    this.presencePath = 'presence/' + id + '/' + this.me + '/' + this.instance;
    await this.enterPresence();
    if (this.readyState !== 1 || this.room !== id) return;
    this.roomListeners.push(onValue(at('rooms/' + id), (snapshot) => {
      if (!snapshot.exists()) { this.emit({ type: 'group-deleted', groupId: id }); this.leave(); }
      else this.emit({ type: 'group-updated', group: { ...snapshot.val(), id, adminIds: [] } });
    }, fail));
    this.roomListeners.push(onValue(at('members/' + id), (snapshot) => { this.members = snapshot.val() || {}; this.renderPresence(); }, fail));
    this.roomListeners.push(onValue(at('presence/' + id), (snapshot) => { this.presence = snapshot.val() || {}; this.renderPresence(); }, fail));
    this.roomListeners.push(onChildAdded(at('signals/' + id + '/' + this.me), (snapshot) => {
      const signalId = id + '/' + snapshot.key;
      if (this.seenSignals.has(signalId)) return;
      this.seenSignals.add(signalId);
      if (this.seenSignals.size > 2048) this.seenSignals.delete(this.seenSignals.values().next().value);
      const envelope = snapshot.val();
      remove(snapshot.ref).catch(() => {});
      if (!envelope || Date.now() - envelope.createdAt > 30000) return;
      try {
        const message = JSON.parse(envelope.payload);
        if (!ALLOWED_MESSAGES.has(message.type)) return;
        // Sender is enforced by database rules, never trusted from JSON payload.
        this.emit({ ...message, senderId: envelope.senderId,
          ...(message.type === 'annotation' ? { streamId: message.targetId } : {}) });
      } catch { /* Ignore malformed signaling. */ }
    }, fail));
  }
  renderPresence() {
    const { participants, superseded } = summarizePresence(
      this.presence, this.members, { id: this.me, instance: this.instance, started: this.started });
    if (superseded) { this.close(4001); return; }
    const next = new Map(participants.map((participant) => [participant.id, participant]));
    for (const [id, old] of this.known) {
      if (!next.has(id)) this.emit({ type: 'participant-left', participantId: id });
      else if (old.sharing && !next.get(id).sharing) this.emit({ type: 'share-stopped', participantId: id });
    }
    this.known = next;
    this.emit({ type: 'presence', participants });
  }
  async handle(message) {
    if (message.type === 'ping') return this.emit({ type: 'pong' });
    if (message.type === 'leave') return this.leave();
    if (message.type === 'join-group') return this.join(message.groupId);
    if (!this.room || this.readyState !== 1) return;
    if (['share-started', 'share-stopped'].includes(message.type)) {
      this.shareState = message.type === 'share-started' ? {
        sharing: true,
        sourceName: String(message.sourceName || '').slice(0, 120),
        shareQuality: String(message.quality || '').slice(0, 50),
        sharingAudio: Boolean(message.audio),
        controlCapable: false
      } : null;
      // Full rewrite (not a partial update): the presence node may have been
      // removed by a reconnect, and a partial write would fail validation.
      return this.enterPresence();
    }
    if (!ALLOWED_MESSAGES.has(message.type)) return;
    usage.signals += 1;
    const targets = message.type === 'annotation' ? [...this.known.keys()] : [message.targetId];
    // The server rules authorize membership. A not-yet-loaded local snapshot
    // must not silently discard a watch request or offer.
    await Promise.all(targets.filter((target) => target && target !== this.me).map(async (target) => {
      const pending = push(at('signals/' + this.room + '/' + target));
      await set(pending, { senderId: this.me, payload: JSON.stringify(message), createdAt: serverTimestamp() });
      // A recipient removes immediately; this bounds leftovers if it goes away.
      setTimeout(() => remove(pending).catch(() => {}), 30000);
    }));
  }
  close(code = 1000) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.listeners.splice(0).forEach((stop) => stop());
    this.leave();
    this.dispatchEvent(new CloseEvent('close', { code }));
  }
}

const ALLOWED_MESSAGES = new Set(['watch-request', 'offer', 'answer', 'ice-candidate', 'ice-restart', 'watch-stopped', 'watch-unavailable',
  'record-request', 'record-response', 'record-stop', 'record-revoke', 'annotation']);


return InternetSocket;
}
module.exports = { createInternetSocketClass };
