const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const asar = require('@electron/asar');

const root = path.resolve(__dirname, '..');
const release = path.join(root, 'release');
const required = [
  path.join(release, 'win-unpacked', 'resources', 'app.asar'),
  path.join(release, 'win-unpacked', 'resources', 'resources', 'device-catalogue.json'),
  path.join(release, 'win-unpacked', 'resources', 'resources', 'compatibility-matrix.json'),
  path.join(release, 'win-unpacked', 'resources', 'resources', 'icon.png'),
  path.join(release, 'win-unpacked', 'resources', 'router-agent', 'install.sh'),
  path.join(release, 'win-unpacked', 'resources', 'router-agent', 'detect.sh'),
  path.join(release, 'win-unpacked', 'resources', 'router-agent', 'sync.sh'),
  path.join(release, 'win-unpacked', 'resources', 'router-agent', 'init.d', 'liparouter-sync'),
];

for (const file of required) {
  if (!fs.existsSync(file) || fs.statSync(file).size === 0) {
    throw new Error(`Packaged installer is missing a required resource: ${file}`);
  }
}

const archive = path.join(release, 'win-unpacked', 'resources', 'app.asar');
for (const entry of ['dist/index.html', 'electron/main.cjs', 'electron/preload.cjs', 'electron/compatibility.cjs', 'electron/pairing.cjs', 'electron/cloud-pairing.cjs']) {
  if (asar.statFile(archive, entry).size === 0) {
    throw new Error(`Packaged application entry is empty: ${entry}`);
  }
}

const installers = fs.readdirSync(release)
  .filter((file) => file.toLowerCase().endsWith('.exe'))
  .map((file) => path.join(release, file))
  .filter((file) => fs.statSync(file).size > 0);
if (installers.length !== 1) {
  throw new Error(`Expected one non-empty setup executable, found ${installers.length}.`);
}

const digest = crypto.createHash('sha256').update(fs.readFileSync(installers[0])).digest('hex');
if (digest.length !== 64) throw new Error('Could not compute the installer SHA-256.');
console.log(`Packaged resources found; setup size=${fs.statSync(installers[0]).size}; sha256=${digest}`);
