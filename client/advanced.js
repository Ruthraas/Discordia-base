(function initializeAdvancedFeatures(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DiscordiaAdvanced = api;
})(typeof window !== 'undefined' ? window : null, () => {
  function normalizeInviteCode(value) {
    if (typeof value !== 'string' || value.length > 1000) return '';
    const link = value.match(/discordia:\/\/(?:join|entrar)\?[^\s]+/i);
    if (link) {
      try {
        const url = new URL(link[0]);
        return normalizeInviteCode(url.searchParams.get('code') || url.searchParams.get('grupo'));
      } catch { return ''; }
    }
    const input = value.trim().toUpperCase();
    const direct = input.replace(/[\s-]+/g, '');
    if (/^[A-F0-9]{10}$/.test(direct)) return direct;
    const embedded = input.match(/(?:^|[^A-Z0-9])([A-F0-9]{5}[\s-]?[A-F0-9]{5})(?![A-Z0-9])/);
    return embedded ? embedded[1].replace(/[\s-]+/g, '') : '';
  }

  function parseSmartInvite(value) {
    const raw = String(value || '').trim();
    const match = raw.match(/discordia:\/\/(?:join|entrar)\?[^\s]+/i);
    if (!match) return null;
    try {
      const url = new URL(match[0]);
      const host = url.searchParams.get('host') || '';
      const code = normalizeInviteCode(url.searchParams.get('code') || url.searchParams.get('grupo'));
      const project = url.searchParams.get('project');
      if (project && /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project) && code) return { host: project, code, internet: true };
      if (!isAllowedHost(host) || !code) return null;
      return { host: host === 'localhost' ? '127.0.0.1' : host, code };
    } catch {
      return null;
    }
  }

  function buildSmartInvite(host, code) {
    const safeHost = String(host || '').trim();
    const safeCode = normalizeInviteCode(code);
    if (!isAllowedHost(safeHost) || !safeCode) return '';
    return `discordia://join?host=${encodeURIComponent(safeHost)}&code=${safeCode}`;
  }

  function summarizeLatency(samples) {
    const valid = samples.filter((sample) => Number.isFinite(sample));
    const loss = samples.length ? Math.round(((samples.length - valid.length) / samples.length) * 100) : 100;
    if (!valid.length) return { average: null, jitter: null, loss, quality: 'offline' };
    const average = valid.reduce((sum, value) => sum + value, 0) / valid.length;
    const jitter = valid.length > 1
      ? valid.slice(1).reduce((sum, value, index) => sum + Math.abs(value - valid[index]), 0) / (valid.length - 1)
      : 0;
    const quality = loss > 15 || average > 180 || jitter > 70
      ? 'unstable'
      : loss > 3 || average > 90 || jitter > 30 ? 'good' : 'excellent';
    return { average: Math.round(average), jitter: Math.round(jitter), loss, quality };
  }

  function chooseAdaptiveTier(metrics = {}) {
    const bitrate = Number(metrics.availableBitrate) || Infinity;
    const rtt = Number(metrics.rtt) || 0;
    const loss = Number(metrics.loss) || 0;
    if (rtt >= 0.8 || loss >= 0.08 || (bitrate < 2_000_000 && (loss >= 0.025 || rtt >= 0.45))) return 'data';
    if (rtt >= 0.35 || loss >= 0.025 || metrics.qualityLimitationReason === 'cpu' ||
        (bitrate < 7_000_000 && metrics.qualityLimitationReason === 'bandwidth')) return 'balanced';
    return 'max';
  }

  function advanceAdaptiveQuality(peer, metrics, now) {
    const current = peer.adaptiveTier || 'max';
    // Congestion estimates start low: give WebRTC time to probe the path.
    const severeCongestion = metrics.rtt >= 0.8 || metrics.loss >= 0.2;
    if (now - (peer.connectedAt ?? now) < (severeCongestion ? 4000 : 12_000)) return current;
    const candidate = chooseAdaptiveTier(metrics);
    if (peer.adaptiveCandidate !== candidate) {
      peer.adaptiveCandidate = candidate;
      peer.candidateSince = now;
    }
    const order = ['data', 'balanced', 'max'];
    const loss = metrics.loss, rtt = metrics.rtt;
    const healthy = loss !== null && loss !== undefined && loss < 0.015 && rtt !== null && rtt !== undefined && rtt < 0.25;
    if (!healthy) peer.healthySince = null;
    else peer.healthySince ??= now;
    if (order.indexOf(candidate) < order.indexOf(current) && now - peer.candidateSince >= (severeCongestion ? 2000 : 6_000)) {
      peer.healthySince = null;
      return candidate;
    }
    // A bitrate ceiling also caps the estimate. Periodically probe one tier up
    // on a demonstrably healthy path instead of locking forever at 720p.
    if (healthy && now - peer.healthySince >= 16_000 && current !== 'max') {
      peer.healthySince = now;
      peer.candidateSince = now;
      return order[order.indexOf(current) + 1];
    }
    return current;
  }

  function isAllowedHost(host) {
    if (host === 'localhost' || host === '127.0.0.1') return true;
    if (!/^26(?:\.\d{1,3}){3}$/.test(host)) return false;
    const parts = String(host).split('.').map(Number);
    return parts.length === 4 && parts[0] === 26 && parts.every((part) => Number.isInteger(part) && part >= 0 && part <= 255);
  }

  // The "host" of the active connection, used to match a group invite against
  // the project the client is signed in to. `state.serverUrl` is always
  // `firebase://<projectId>`, so this returns the Firebase project id.
  function serverIpForDisplay(serverUrl) {
    try { return new URL(serverUrl).hostname; } catch { return ''; }
  }

  function videoArea(width, height, videoWidth, videoHeight) {
    const ratio = Math.min(width / (videoWidth || width), height / (videoHeight || height));
    const w = (videoWidth || width) * ratio, h = (videoHeight || height) * ratio;
    return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
  }

  // Turns the raw Realtime Database `presence` and `members` maps into the roster
  // the room UI renders. `self` is `{ id, instance, started }` for this session.
  // Kept pure so the reconnect/flapping rules stay covered by unit tests.
  function summarizePresence(presence, members, self) {
    const presenceMap = presence && typeof presence === 'object' ? presence : {};
    const memberMap = members && typeof members === 'object' ? members : {};
    const me = self || {};
    // While a reconnect refreshes `members` and `presence` independently, an
    // empty `members` snapshot must not blank the whole list: trust the name in
    // the presence payload until `members` catches up.
    const membersLoaded = Object.keys(memberMap).length > 0;
    const participants = [];
    let superseded = false;
    for (const [id, sessions] of Object.entries(presenceMap)) {
      const ranked = Object.entries(sessions && typeof sessions === 'object' ? sessions : {})
        .filter(([, session]) => session && typeof session === 'object')
        .sort(([, a], [, b]) => (Number(b.started) || 0) - (Number(a.started) || 0));
      const [latestKey, latest] = ranked[0] || [];
      if (!latest) continue;
      if (membersLoaded && !memberMap[id]) continue;
      const username = memberMap[id]?.username || latest.username || 'Integrante';
      participants.push({ ...latest, id, username, controlCapable: false });
      // Another live session for this account replaced us — but only if it is a
      // different instance and clearly newer, so clock skew between two of the
      // user's own machines cannot ping-pong logins.
      if (id === me.id && latestKey !== me.instance && Number(latest.started) > (Number(me.started) || 0) + 10_000) {
        superseded = true;
      }
    }
    return { participants, superseded };
  }

  return { normalizeInviteCode, parseSmartInvite, buildSmartInvite, summarizeLatency, chooseAdaptiveTier, advanceAdaptiveQuality, isAllowedHost, videoArea, summarizePresence, serverIpForDisplay };
});
