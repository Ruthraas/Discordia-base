const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Store, normalizeInviteCode } = require('../server/store');

test('cria usuário, grupo e entrada por convite', (context) => {
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'discordia-test-'));
  context.after(() => fs.rmSync(temporaryDirectory, { recursive: true, force: true }));
  const store = new Store(path.join(temporaryDirectory, 'data.json'));
  const owner = store.createUser('Arthur', 'hash-1');
  const friend = store.createUser('Amigo', 'hash-2');
  const guest = store.createUser('Convidado', 'hash-3');
  const group = store.createGroup('Jogos', owner.id);

  assert.equal(store.findUserByUsername('ARTHUR').id, owner.id);
  assert.equal(store.findGroupByInvite(group.inviteCode).id, group.id);
  assert.equal(store.findGroupByInvite(group.inviteCode.toLowerCase()).id, group.id);
  assert.equal(store.findGroupByInvite(`${group.inviteCode.slice(0, 5)}-${group.inviteCode.slice(5)}`).id, group.id);
  assert.equal(store.findGroupByInvite(`Convite Discordia: ${group.inviteCode}`).id, group.id);
  assert.equal(normalizeInviteCode('convite incorreto'), '');
  store.joinGroup(group, friend.id);
  assert.deepEqual(store.groupsForUser(friend.id).map((item) => item.id), [group.id]);
  assert.equal(group.inviteUseCount, 1);

  store.regenerateInvite(group, { expiresInHours: 24, maxUses: 1 });
  assert.equal(store.inspectInvite(group.inviteCode, guest.id).group.id, group.id);
  store.joinGroup(group, guest.id);
  assert.equal(store.inspectInvite(group.inviteCode, 'outro-usuario').error, 'limit');
  store.removeMember(group, guest.id, { ban: true });
  assert.equal(store.inspectInvite(group.inviteCode, guest.id).error, 'banned');
  store.unbanMember(group, guest.id);
  assert.equal(group.bannedUserIds.includes(guest.id), false);

  store.renameGroup(group, 'Noite de jogos');
  assert.equal(store.findGroupById(group.id).name, 'Noite de jogos');

  const reloaded = new Store(path.join(temporaryDirectory, 'data.json'));
  assert.equal(reloaded.findGroupById(group.id).memberIds.includes(friend.id), true);
  assert.equal(reloaded.deleteGroup(group.id), true);
  assert.equal(reloaded.findGroupById(group.id), undefined);
});
