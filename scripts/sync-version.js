const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const { version } = require(path.join(root, 'package.json'));
const minor = version.split('.').slice(0, 2).join('.');

// Single source of truth = package.json "version". This propagates it to the
// static strings that can't read it at runtime. Runs from `prebuild:firebase`
// and the npm `version` lifecycle hook.
const files = [
  ['client/app.js', [
    [/currentVersion: '[\d.]+' }/g, `currentVersion: '${version}' }`]
  ]],
  ['client/index.html', [
    [/VERSÃO [\d.]+/g, `VERSÃO ${version}`],
    [/SCREEN SHARE \/ \d+(?:\.\d+)+/g, `SCREEN SHARE / ${minor}`]
  ]],
  ['README.md', [
    [/A versão atual é a `[\d.]+`/g, `A versão atual é a \`${version}\``],
    [/Screen-Share-Setup-[\d.]+\.exe/g, `Screen-Share-Setup-${version}.exe`],
    [/Screen-Share-[\d.]+-x86_64\.AppImage/g, `Screen-Share-${version}-x86_64.AppImage`],
    [/docs\/releases\/[\d.]+\.md/g, `docs/releases/${version}.md`]
  ]],
  ['docs/FIREBASE.md', [
    [/da versão [\d.]+/g, `da versão ${version}`]
  ]]
];

let changed = false;
for (const [relative, replacements] of files) {
  const full = path.join(root, relative);
  const before = fs.readFileSync(full, 'utf8');
  let after = before;
  for (const [pattern, replacement] of replacements) after = after.replace(pattern, replacement);
  if (after !== before) {
    fs.writeFileSync(full, after);
    changed = true;
    console.log(`versão sincronizada em ${relative} → ${version}`);
  }
}
if (!changed) console.log(`strings de versão já em ${version}`);
