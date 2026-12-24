import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const cataloguePath = new URL('../../router/build/device-catalogue.json', import.meta.url);
const catalogue = JSON.parse(readFileSync(cataloguePath, 'utf8'));

test('device catalogue includes required manufacturers and honest verification statuses', () => {
  const requiredBrands = ['TP-Link', 'Netis', 'Xiaomi', 'GL.iNet', 'Linksys', 'D-Link', 'ASUS', 'Zyxel', 'Tenda', 'Cudy', 'Ubiquiti', 'MikroTik'];
  for (const brand of requiredBrands) {
    assert.ok(catalogue.manufacturers.includes(brand), `Missing manufacturer ${brand}`);
  }
  const allowedStatuses = new Set(['verified', 'community_tested', 'experimental', 'unsupported', 'under_investigation']);
  for (const dev of catalogue.devices) {
    assert.ok(allowedStatuses.has(dev.verification_status), `Invalid status for ${dev.model}`);
    assert.ok(dev.recovery_procedure && dev.recovery_procedure.length > 5, `Missing recovery procedure for ${dev.model}`);
    assert.ok(dev.supported_openwrt_releases.includes(dev.recommended_release), `Recommended release missing for ${dev.model}`);
  }
});

test('unverified devices do not claim verified status', () => {
  for (const dev of catalogue.devices) {
    assert.notEqual(dev.verification_status, 'verified', `${dev.model} must not be marked verified without physical hardware testing`);
  }
});

test('Vercel ignores only the root installer artifacts', () => {
  const ignorePath = new URL('../../.vercelignore', import.meta.url);
  const patterns = readFileSync(ignorePath, 'utf8').split(/\r?\n/);
  assert.ok(patterns.includes('/installer/'));
  assert.ok(!patterns.includes('installer/'));
});
