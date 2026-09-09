const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSmartInvite, chooseAdaptiveTier, advanceAdaptiveQuality, parseSmartInvite, summarizeLatency, normalizeInviteCode, videoArea, summarizePresence } = require('../client/advanced');

test('cria e interpreta convite inteligente com IP e código', () => {
  const link = buildSmartInvite('26.10.20.30', 'a1b2c-3d4e5');
  assert.equal(link, 'discordia://join?host=26.10.20.30&code=A1B2C3D4E5');
  assert.deepEqual(parseSmartInvite(`Entre aqui: ${link}`), { host: '26.10.20.30', code: 'A1B2C3D4E5' });
  assert.equal(parseSmartInvite('discordia://join?host=google.com&code=A1B2C3D4E5'), null);
  assert.equal(parseSmartInvite('discordia://join?host=26.999.1.1&code=A1B2C3D4E5'), null);
  assert.equal(parseSmartInvite('discordia://join?host=26..1.1&code=A1B2C3D4E5'), null);
  assert.equal(normalizeInviteCode('A1B2C3D4E5F'), '');
  assert.equal(normalizeInviteCode('discordia://entrar?host=26.1.2.3&grupo=A1B2C3D4E5'), 'A1B2C3D4E5');
});

test('auto preserva resolução no início, tolera oscilações e volta a testar qualidade superior', () => {
  const poor = { availableBitrate: 1_000_000, rtt: .3, loss: .1 };
  const peer = { connectedAt: 0, adaptiveTier: 'max' };
  assert.equal(advanceAdaptiveQuality(peer, poor, 2_000), 'max');
  assert.equal(advanceAdaptiveQuality(peer, poor, 12_000), 'max');
  assert.equal(advanceAdaptiveQuality(peer, poor, 16_000), 'max');
  assert.equal(advanceAdaptiveQuality(peer, poor, 18_000), 'data');
  peer.adaptiveTier = 'data';
  const recovered = { availableBitrate: 2_500_000, rtt: .03, loss: 0 };
  assert.equal(advanceAdaptiveQuality(peer, recovered, 20_000), 'data');
  assert.equal(advanceAdaptiveQuality(peer, recovered, 36_000), 'balanced');
  peer.adaptiveTier = 'balanced';
  assert.equal(advanceAdaptiveQuality(peer, recovered, 52_000), 'max');
  assert.equal(chooseAdaptiveTier({ availableBitrate: 1_000_000, rtt: .3, loss: 0 }), 'max');
});

test('coordenadas ignoram as faixas pretas de vídeos com proporções diferentes', () => {
  assert.deepEqual(videoArea(400, 600, 1920, 1080), { x: 0, y: 187.5, width: 400, height: 225 });
  assert.deepEqual(videoArea(800, 600, 400, 600), { x: 200, y: 0, width: 400, height: 600 });
});

test('presença lista todos os membros e escolhe a sessão mais recente', () => {
  const self = { id: 'me', instance: 'i1', started: 1_000 };
  const presence = {
    me: { i1: { username: 'Eu', sharing: false, started: 1_000 } },
    arthur: {
      old: { username: 'Arthur', sharing: false, started: 500 },
      cur: { username: 'Arthur', sharing: true, started: 2_000 }
    }
  };
  const members = { me: { username: 'Eu' }, arthur: { username: 'Arthur' } };
  const { participants, superseded } = summarizePresence(presence, members, self);
  assert.equal(superseded, false);
  assert.deepEqual(participants.map((p) => p.id).sort(), ['arthur', 'me']);
  assert.equal(participants.find((p) => p.id === 'arthur').sharing, true);
  assert.equal(participants.find((p) => p.id === 'arthur').started, 2_000);
});

test('presença não some quando o snapshot de members ainda não chegou (reconexão)', () => {
  const self = { id: 'me', instance: 'i1', started: 1_000 };
  const presence = {
    me: { i1: { username: 'Eu', sharing: false, started: 1_000 } },
    guest: { g1: { username: 'Convidada', sharing: true, started: 1_500 } }
  };
  const { participants } = summarizePresence(presence, {}, self);
  assert.deepEqual(participants.map((p) => p.username).sort(), ['Convidada', 'Eu']);
});

test('presença filtra não-membros só quando a lista de members está carregada', () => {
  const self = { id: 'me', instance: 'i1', started: 1_000 };
  const presence = {
    me: { i1: { username: 'Eu', sharing: false, started: 1_000 } },
    intruso: { x1: { username: 'X', sharing: false, started: 1_000 } }
  };
  const { participants } = summarizePresence(presence, { me: { username: 'Eu' } }, self);
  assert.deepEqual(participants.map((p) => p.id), ['me']);
});

test('presença só encerra a sessão quando outra instância é claramente mais nova', () => {
  const self = { id: 'me', instance: 'i1', started: 1_000 };
  const members = { me: { username: 'Eu' } };
  // mesma instância: nunca supera
  assert.equal(summarizePresence({ me: { i1: { username: 'Eu', sharing: false, started: 99_000 } } }, members, self).superseded, false);
  // outra instância, mas dentro da margem de 10s: não supera (tolera clock skew)
  assert.equal(summarizePresence({ me: { i2: { username: 'Eu', sharing: false, started: 6_000 } } }, members, self).superseded, false);
  // outra instância, claramente mais nova: supera
  assert.equal(summarizePresence({ me: { i2: { username: 'Eu', sharing: false, started: 20_000 } } }, members, self).superseded, true);
});

test('resume latência e escolhe qualidade adaptativa', () => {
  assert.deepEqual(summarizeLatency([20, 24, 22, 21]), { average: 22, jitter: 2, loss: 0, quality: 'excellent' });
  assert.equal(summarizeLatency([100, null, 160, null]).quality, 'unstable');
  assert.equal(chooseAdaptiveTier({ availableBitrate: 9_000_000, rtt: 0.04, loss: 0 }), 'max');
  assert.equal(chooseAdaptiveTier({ availableBitrate: 5_000_000, rtt: 0.08, loss: 0.03 }), 'balanced');
  assert.equal(chooseAdaptiveTier({ availableBitrate: 2_000_000, rtt: 0.3, loss: 0.1 }), 'data');
});

test('auto reduz carga quando RTT cresce mesmo sem perda reportada', () => {
  assert.equal(chooseAdaptiveTier({ rtt: .9, loss: 0 }), 'data');
  assert.equal(chooseAdaptiveTier({ rtt: .4, loss: 0 }), 'balanced');
  const peer = { connectedAt: 0, adaptiveTier: 'balanced' };
  assert.equal(advanceAdaptiveQuality(peer, { rtt: .9, loss: 0 }, 4000), 'balanced');
  assert.equal(advanceAdaptiveQuality(peer, { rtt: .9, loss: 0 }, 6000), 'data');
});
