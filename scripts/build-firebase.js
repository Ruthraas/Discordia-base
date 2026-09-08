const path = require('node:path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const { version } = require(path.join(root, 'package.json'));

// The renderer bundle has no access to package.json at runtime, so the app
// version is inlined here as `__APP_VERSION__` (used by recordAppLog).
esbuild.buildSync({
  absWorkingDir: root,
  entryPoints: ['client/firebase-client.js'],
  bundle: true,
  minify: true,
  platform: 'browser',
  target: 'chrome140',
  define: { __APP_VERSION__: JSON.stringify(version) },
  outfile: 'client/vendor/firebase.js'
});

console.log(`bundle Firebase gerado (versão ${version})`);
