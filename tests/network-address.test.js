const test = require('node:test');
const assert = require('node:assert/strict');
const { serverUrlFromRadminIp, serverIpForDisplay } = require('../client/network-address');

test('aceita somente IP Radmin 26/8 ou loopback de desenvolvimento', () => {
  assert.equal(serverUrlFromRadminIp('26.139.154.175'), 'http://26.139.154.175:3210');
  assert.equal(serverUrlFromRadminIp('localhost'), 'http://127.0.0.1:3210');
  assert.equal(serverIpForDisplay('http://26.1.2.3:3210'), '26.1.2.3');
  assert.throws(() => serverUrlFromRadminIp('192.168.1.10'), /Radmin VPN/);
  assert.throws(() => serverUrlFromRadminIp('google.com'), /Radmin VPN/);
  assert.throws(() => serverUrlFromRadminIp('26.999.1.1'), /Radmin VPN/);
});
