import test from 'node:test';
import assert from 'node:assert/strict';
import { queryDarajaStkPayment } from '../src/lib/daraja.ts';

const credentials = {
  consumerKey: 'consumer-key',
  consumerSecret: 'consumer-secret',
  shortcode: '123456',
  passkey: 'test-passkey-value',
  environment: 'sandbox',
};

async function withFetch(handler, callback) {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = handler;
  try {
    await callback();
  } finally {
    globalThis.fetch = previousFetch;
  }
}

test('STK status returns provider-confirmed success only after Daraja query succeeds', async () => {
  await withFetch(async (url, options) => {
    if (String(url).includes('/oauth/')) {
      return Response.json({ access_token: 'token', expires_in: '3599' });
    }
    assert.match(String(url), /stkpushquery\/v1\/query$/);
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer token');
    const request = JSON.parse(options.body);
    assert.equal(request.CheckoutRequestID, 'ws_CO_test');
    return Response.json({ ResponseCode: '0', ResultCode: 0 });
  }, async () => {
    const result = await queryDarajaStkPayment(credentials, 'ws_CO_test');
    assert.deepEqual(result, { ok: true, pending: false, resultCode: '0' });
  });
});

test('accepted-but-incomplete Daraja query remains pending, not paid', async () => {
  await withFetch(async (url) => {
    if (String(url).includes('/oauth/')) return Response.json({ access_token: 'token' });
    return Response.json({ ResponseCode: '0', ResponseDescription: 'Accepted' });
  }, async () => {
    const result = await queryDarajaStkPayment(credentials, 'ws_CO_pending');
    assert.deepEqual(result, { ok: true, pending: true });
  });
});

test('Daraja query rejection is not treated as a payment result', async () => {
  await withFetch(async (url) => {
    if (String(url).includes('/oauth/')) return Response.json({ access_token: 'token' });
    return Response.json({ ResponseCode: '1', errorMessage: 'Invalid checkout request' });
  }, async () => {
    const result = await queryDarajaStkPayment(credentials, 'ws_CO_invalid');
    assert.equal(result.ok, false);
    assert.match(result.error, /Invalid checkout request/);
  });
});
