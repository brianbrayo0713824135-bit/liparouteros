const test = require('node:test');
const assert = require('node:assert/strict');
const { classify } = require('../electron/compatibility.cjs');

const device = {
  manufacturer: 'Example',
  model: 'Router 100',
  hardware_revision: 'v2',
  cpu_arch: 'mipsel_24kc',
  openwrt_target: 'ramips/mt7621',
};

const verifiedEntry = {
  ...device,
  verification_status: 'verified',
};

test('firmware selection requires an exact complete identity', () => {
  const result = classify({ ...device, hardware_revision: null }, { devices: [verifiedEntry] });
  assert.equal(result.matched, false);
  assert.match(result.reason, /hardware revision/i);
});

test('firmware selection rejects a different hardware revision or target', () => {
  const revision = classify({ ...device, hardware_revision: 'v1' }, { devices: [verifiedEntry] });
  const target = classify({ ...device, openwrt_target: 'ramips/mt76x8' }, { devices: [verifiedEntry] });
  assert.equal(revision.matched, false);
  assert.equal(target.matched, false);
});

test('an exact profile is still rejected unless its physical verification status is verified', () => {
  const result = classify(device, { devices: [{ ...verifiedEntry, verification_status: 'under_investigation' }] });
  assert.equal(result.matched, false);
  assert.match(result.reason, /not verified/i);
});

test('an exact verified profile is selected', () => {
  const result = classify(device, { devices: [verifiedEntry] });
  assert.equal(result.matched, true);
  assert.equal(result.device, verifiedEntry);
});
