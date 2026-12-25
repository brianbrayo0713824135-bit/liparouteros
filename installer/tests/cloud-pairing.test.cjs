const test = require('node:test');
const assert = require('node:assert/strict');
const { PAIRING_VERIFY_URL, verifyPairingCode } = require('../electron/cloud-pairing.cjs');

const code = 'ABCDEFGHJKLMNPQRSTUVWXYZ23';
const router = {
  id: '67e55044-10b1-426f-9247-bb680e5fe0c8',
  router_uid: 'LPR0123456789ABCD',
  name: 'Warehouse router',
  location: 'Warehouse',
  deployment_type: 'hotspot',
};

test('pairing code verification retrieves only the registered router identity', async () => {
  let request;
  const result = await verifyPairingCode(code, async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      json: async () => ({ router, expires_at: '2026-12-25T03:00:00.000Z', organization_id: 'not-returned' }),
    };
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.router, router);
  assert.equal(result.expires_at, '2026-12-25T03:00:00.000Z');
  assert.equal(request.url, PAIRING_VERIFY_URL);
  assert.equal(request.options.method, 'POST');
  assert.deepEqual(JSON.parse(request.options.body), { pairing_code: code });
  assert.equal(JSON.stringify(result).includes('organization_id'), false);
});

test('invalid pairing codes never reach the cloud verification endpoint', async () => {
  let called = false;
  const result = await verifyPairingCode('A'.repeat(24), async () => {
    called = true;
  });

  assert.equal(result.ok, false);
  assert.match(result.error, /26-character/);
  assert.equal(called, false);
});

test('expired, used, and rate-limited pairing responses remain explicit', async (t) => {
  for (const [status, message] of [
    [410, /expired/],
    [409, /already been used/],
    [429, /Too many/],
  ]) {
    await t.test(`HTTP ${status}`, async () => {
      const result = await verifyPairingCode(code, async () => ({
        ok: false,
        status,
        json: async () => ({ error: status === 429 ? 'Too many pairing-code checks.' : status === 410 ? 'Pairing code has expired.' : 'Pairing code has already been used.' }),
      }));
      assert.equal(result.ok, false);
      assert.equal(result.status, status);
      assert.match(result.error, message);
    });
  }
});

test('network and invalid response failures do not report success', async (t) => {
  await t.test('network failure', async () => {
    const result = await verifyPairingCode(code, async () => {
      throw new Error('connection refused');
    });
    assert.equal(result.ok, false);
    assert.match(result.error, /HTTPS/);
  });

  await t.test('malformed success response', async () => {
    const result = await verifyPairingCode(code, async () => ({
      ok: true,
      json: async () => ({ router: {}, expires_at: 'soon' }),
    }));
    assert.equal(result.ok, false);
    assert.match(result.error, /missing the registered router details/);
  });
});
