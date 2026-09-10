(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ScreenShareIce = api;
})(typeof window !== 'undefined' ? window : null, () => ({
  getIceServers: () => [
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    {
      urls: [
        'turn:free.expressturn.com:3478?transport=udp',
        'turn:free.expressturn.com:3478?transport=tcp'
      ],
      username: '000000002104427943',
      credential: 'lQXP+kC9yrk2D6EbPIkRrvbL+cw='
    }
  ]
}));
