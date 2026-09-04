const test = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, verifyPassword, createToken, readToken } = require('../server/auth');

test('senha é armazenada derivada e pode ser verificada', async () => {
  const stored = await hashPassword('segredo123');
  assert.equal(stored.includes('segredo123'), false);
  assert.equal(await verifyPassword('segredo123', stored), true);
  assert.equal(await verifyPassword('senha-errada', stored), false);
});

test('token válido identifica o usuário e rejeita adulteração', () => {
  const token = createToken('usuario-1', 'chave-secreta', 1_000);
  assert.equal(readToken(token, 'chave-secreta', 2_000).userId, 'usuario-1');
  assert.equal(readToken(`${token}x`, 'chave-secreta', 2_000), null);
  assert.equal(readToken(token, 'outra-chave', 2_000), null);
});
