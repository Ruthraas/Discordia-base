const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createGroupService } = require('../client/group-service.cjs');

function fixture(me = 'owner') {
  const data = {
    'rooms/g': { ownerId: 'owner', name: 'Grupo', inviteCode: 'ABCDEF1234', inviteExpiresAt: 0 },
    'presence/g': { guest: { session1: {}, session2: {} }, owner: { live: {} } },
    ['userRooms/' + me]: { g: true }
  };
  const changes = [];
  const service = createGroupService({
    uid: () => me, user: () => ({ id: me, username: 'Pessoa' }),
    read: async path => structuredClone(data[path] ?? null),
    write: async (path, value) => { changes.push({ [path]: value }); data[path] = value; },
    restUpdate: async values => { changes.push(values); Object.assign(data, values); },
    code: () => '123456ABCD', normalizeInviteCode: value => value,
    randomUUID: () => 'new-group'
  });
  return { ...service, changes, data };
}

test('session refresh preserves the configured TURN transports and credentials', async () => {
  const { iceServers } = await fixture().request('/api/session');
  const relay = iceServers.find(server => Array.isArray(server.urls) && server.urls.some(url => url.startsWith('turn:')));
  assert.ok(relay);
  assert.ok(relay.urls.includes('turn:free.expressturn.com:3478?transport=udp'));
  assert.ok(relay.urls.includes('turn:free.expressturn.com:3478?transport=tcp'));
  assert.ok(typeof relay.username === 'string' && relay.username.length > 0);
  assert.ok(typeof relay.credential === 'string' && relay.credential.length > 0);
});

test('editar grupo funciona sem conexão em tempo real', async () => {
  const f = fixture();
  const result = await f.request('/api/groups/g', { method: 'PATCH', body: '{"name":"Novo nome"}' });
  assert.equal(result.group.name, 'Novo nome');
  assert.equal(f.changes.length, 1);
});
test('exclusão do proprietário é uma única atualização atômica', async () => {
  const f = fixture();
  await f.request('/api/groups/g', { method: 'DELETE' });
  assert.equal(f.changes.length, 1);
  assert.deepEqual(Object.keys(f.changes[0]).sort(), ['members/g', 'bans/g', 'presence/g', 'signals/g', 'invites/ABCDEF1234', 'rooms/g', 'userRooms/owner/g'].sort());
  assert.ok(Object.values(f.changes[0]).every(value => value === null));
});
test('saída remove apenas as sessões do convidado, no nível autorizado pelas regras', async () => {
  const f = fixture('guest');
  await f.request('/api/groups/g/leave', { method: 'POST' });
  assert.deepEqual(f.changes, [{
    'members/g/guest': null, 'userRooms/guest/g': null,
    'presence/g/guest/session1': null, 'presence/g/guest/session2': null
  }]);
});
test('proprietário não abandona um grupo sem administração', async () => {
  const f = fixture();
  await assert.rejects(f.request('/api/groups/g/leave', { method: 'POST' }), /proprietário/);
  assert.equal(f.changes.length, 0);
});
test('convidado não edita nem apaga metadados', async () => {
  const f = fixture('guest');
  for (const method of ['PATCH', 'DELETE']) await assert.rejects(f.request('/api/groups/g', { method, body: '{"name":"Novo"}' }), /proprietário/);
  assert.equal(f.changes.length, 0);
});
test('rota inválida não pode cair na exclusão do grupo', async () => {
  const f = fixture();
  await assert.rejects(f.request('/api/groups/g/invite', { method: 'DELETE' }), /indisponível/);
  assert.equal(f.changes.length, 0);
});
test('convite rejeita validade não numérica sem escrever', async () => {
  const f = fixture();
  await assert.rejects(f.request('/api/groups/g/invite', { method: 'POST', body: '{"expiresInHours":"abc"}' }), /inválida/);
  assert.equal(f.changes.length, 0);
});
test('criação mantém ordem necessária para regras que consultam root', async () => {
  const f = fixture();
  await f.request('/api/groups', { method: 'POST', body: '{"name":"Novo grupo"}' });
  assert.deepEqual(f.changes.map(change => Object.keys(change)[0]), [
    'rooms/new-group', 'members/new-group/owner', 'userRooms/owner/new-group', 'invites/123456ABCD'
  ]);
});
