const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createDatabaseHttp } = require('../client/database-http.cjs');
const baseUrl = 'https://example-default-rtdb.firebaseio.com';

test('HTTPS autenticado, sem cache e sem redirecionamento de credenciais', async () => {
  const request = createDatabaseHttp({ baseUrl, getToken: async () => 'test-token', fetchImpl: async (url, options) => {
    assert.equal(new URL(url).searchParams.get('auth'), 'test-token');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.method, 'PATCH');
    return { ok: true, json: async () => ({ ok: true }) };
  } });
  assert.deepEqual(await request('', { method: 'PATCH', body: '{}' }), { ok: true });
});
test('timeout também cobre renovação de token travada', async () => {
  let fetched = false;
  const request = createDatabaseHttp({ baseUrl, timeoutMs: 15, getToken: () => new Promise(() => {}), fetchImpl: () => { fetched = true; } });
  await assert.rejects(request('rooms/g'), { code: 'database/unavailable' });
  assert.equal(fetched, false);
});
test('não repete mutação quando o servidor demora', async () => {
  let calls = 0;
  const request = createDatabaseHttp({ baseUrl, timeoutMs: 15, getToken: async () => 'token', fetchImpl: () => { calls++; return new Promise(() => {}); } });
  await assert.rejects(request('', { method: 'PATCH' }), { code: 'database/unavailable' });
  assert.equal(calls, 1);
});
test('negação de regras é distinguida de falha de rede', async () => {
  const request = createDatabaseHttp({ baseUrl, getToken: async () => 'token', fetchImpl: async () => ({ ok: false, status: 403 }) });
  await assert.rejects(request('rooms/g'), { code: 'PERMISSION_DENIED' });
});
test('não envia token para HTTP ou domínio não Firebase', () => {
  for (const baseUrl of ['http://example.firebaseio.com', 'https://example.com', 'https://example.firebaseio.com.evil.test']) {
    assert.throws(() => createDatabaseHttp({ baseUrl }), /inválido/);
  }
});
