const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeInput } = require('../electron/remote-control');

test('limita comandos de controle remoto à tela e bloqueia tecla Windows', () => {
  const bounds = { x: 100, y: 50, width: 1000, height: 500 };
  assert.deepEqual(normalizeInput({ type: 'move', x: 2, y: -1 }, bounds), { type: 'move', x: 1099, y: 50 });
  assert.deepEqual(normalizeInput({ type: 'mouse', button: 'right', down: true }, bounds), { type: 'mouse', button: 'right', down: true });
  assert.equal(normalizeInput({ type: 'key', keyCode: 91, down: true }, bounds), null);
  assert.deepEqual(normalizeInput({ type: 'key', keyCode: 65, down: true }, bounds), { type: 'key', keyCode: 65, down: true });
});
