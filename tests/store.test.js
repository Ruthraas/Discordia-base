const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Store } = require('../server/store');

test('cria usuário, grupo e entrada por convite', (context) => {
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'discordia-test-'));
  context.after(() => fs.rmSync(temporaryDirectory, { recursive: true, force: true }));
  const store = new Store(path.join(temporaryDirectory, 'data.json'));
  const owner = store.createUser('Arthur', 'hash-1');
  const friend = store.createUser('Amigo', 'hash-2');
  const group = store.createGroup('Jogos', owner.id);

  assert.equal(store.findUserByUsername('ARTHUR').id, owner.id);
  assert.equal(store.findGroupByInvite(group.inviteCode).id, group.id);
  store.joinGroup(group, friend.id);
  assert.deepEqual(store.groupsForUser(friend.id).map((item) => item.id), [group.id]);

  const reloaded = new Store(path.join(temporaryDirectory, 'data.json'));
  assert.equal(reloaded.findGroupById(group.id).memberIds.includes(friend.id), true);
});
