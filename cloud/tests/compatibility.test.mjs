import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function recommendProfile(ramMb, flashFreeKb) {
  if (flashFreeKb < 1024 || ramMb < 32) return { compatible: false, profile: 'NONE' };
  if (ramMb >= 256 && flashFreeKb >= 32768) return { compatible: true, profile: 'ADVANCED' };
  if (ramMb >= 128 && flashFreeKb >= 8192) return { compatible: true, profile: 'STANDARD' };
  return { compatible: true, profile: 'LITE' };
}

test('resource profile recommendation classifies low, standard, and high-memory routers', () => {
  assert.deepEqual(recommendProfile(16, 512), { compatible: false, profile: 'NONE' });
  assert.deepEqual(recommendProfile(64, 2048), { compatible: true, profile: 'LITE' });
  assert.deepEqual(recommendProfile(128, 16384), { compatible: true, profile: 'STANDARD' });
  assert.deepEqual(recommendProfile(512, 65536), { compatible: true, profile: 'ADVANCED' });
});

test('compatibility matrix lists required targets and does not prematurely mark unverified devices', () => {
  const matrixPath = resolve(process.cwd(), 'router/build/compatibility-matrix.json');
  const matrix = JSON.parse(readFileSync(matrixPath, 'utf8'));
  const targetNames = matrix.targets.map((t) => t.target);

  for (const expected of ['ramips/mt76x8', 'ramips/mt7621', 'mediatek/filogic', 'ath79/generic', 'ipq40xx/generic', 'ipq806x/generic', 'x86/64']) {
    assert.ok(targetNames.includes(expected), `Missing target ${expected}`);
  }
  for (const t of matrix.targets) {
    assert.equal(t.status, 'investigate', `Target ${t.target} should remain 'investigate' until hardware-verified`);
  }
});
