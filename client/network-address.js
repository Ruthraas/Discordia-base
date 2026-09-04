(function exposeNetworkAddress(globalScope) {
  function serverUrlFromRadminIp(value) {
    let address = String(value || '').trim();
    if (/^https?:\/\//i.test(address)) {
      try { address = new URL(address).hostname; } catch { /* valida abaixo */ }
    }

    if (address === 'localhost') address = '127.0.0.1';
    const parts = address.split('.');
    const isIpv4 = parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
    if (!isIpv4 || (parts[0] !== '26' && address !== '127.0.0.1')) {
      throw new Error('Digite o IP 26.x.x.x mostrado no Radmin VPN. Para testar neste PC, use 127.0.0.1.');
    }
    return `http://${address}:3210`;
  }

  function serverIpForDisplay(serverUrl) {
    try { return new URL(serverUrl).hostname; } catch { return ''; }
  }

  const api = { serverUrlFromRadminIp, serverIpForDisplay };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalScope.DiscordiaNetwork = api;
})(typeof window !== 'undefined' ? window : globalThis);
