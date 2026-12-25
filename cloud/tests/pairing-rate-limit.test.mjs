import test from 'node:test';
import assert from 'node:assert/strict';
import { getPairingClientAddress, recordPairingAttempt } from '../src/lib/router-pairing-rate-limit.ts';

test('pairing rate limit uses the last proxy-appended client address', () => {
  const request = {
    headers: new Headers({ 'x-forwarded-for': '203.0.113.99, 198.51.100.7' }),
  };
  assert.equal(getPairingClientAddress(request), '198.51.100.7');
  assert.equal(getPairingClientAddress({ headers: new Headers() }), null);
});

test('pairing attempts are counted in the database and stale windows are cleaned', async () => {
  const previousSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = 'test-session-secret-with-at-least-16-characters';
  const calls = [];
  const client = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes('INSERT INTO router_pairing_rate_limits')) {
        return { rows: [{ attempt_count: 1 }] };
      }
      return { rows: [] };
    },
  };
  try {
    assert.equal(await recordPairingAttempt(client, '198.51.100.7'), 1);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].params[0].length, 64);
    assert.notEqual(calls[0].params[0], '198.51.100.7');
    assert.match(calls[1].sql, /24 hours/);
  } finally {
    if (previousSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previousSecret;
  }
});
