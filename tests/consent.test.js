const test = require('node:test');
const assert = require('node:assert/strict');
const { ConsentRegistry } = require('../server/consent');

test('consentimento rejeita respostas espontâneas, expiradas e reuso após desconexão', () => {
  let now = 0;
  const registry = new ConsentRegistry(() => now);
  assert.equal(registry.respond('control', 'host', 'friend', 'request-123', true), false);
  assert.equal(registry.request('control', 'host', 'friend', 'request-123'), true);
  assert.equal(registry.respond('control', 'host', 'friend', 'outro-id', true), false);
  assert.equal(registry.respond('control', 'host', 'friend', 'request-123', true), true);
  assert.equal(registry.allowed('control', 'host', 'friend'), true);
  registry.clearUser('friend');
  assert.equal(registry.allowed('control', 'host', 'friend'), false);
  assert.equal(registry.respond('control', 'host', 'friend', 'request-123', true), false);
  registry.request('record', 'host', 'friend', 'request-456');
  now = 31_000;
  assert.equal(registry.respond('record', 'host', 'friend', 'request-456', true), false);
});
