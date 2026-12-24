// 7za wrapper: adds -snl- so Windows can extract symlinked archives (winCodeSign)
// without admin privileges, and forwards all other arguments unchanged.
const { spawnSync } = require('child_process');
const path = require('path');

const real7za = path.join(__dirname, '7za-real.exe');
const args = process.argv.slice(2);

// Insert -snl- before the first switch that expects a value, i.e. right after 'x'/'a'/'e' command.
const out = [];
let inserted = false;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  out.push(a);
  if (!inserted && /^(x|a|e|u)$/.test(a)) {
    out.push('-snl-');
    inserted = true;
  }
}

const res = spawnSync(real7za, out, { stdio: 'inherit' });
process.exit(res.status === null ? 1 : res.status);