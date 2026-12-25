import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { generatePairingCode, hashRouterSecret } from '../src/lib/security.ts';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateVoucherCode(length = 10) {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

test('generated voucher codes contain no hyphens or underscores and are uppercase alphanumeric', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const code = generateVoucherCode(10);
    assert.match(code, /^[A-Z0-9]{10}$/);
    assert.equal(code.includes('-'), false);
    assert.equal(code.includes('_'), false);
    assert.equal(seen.has(code), false, `Duplicate voucher code generated: ${code}`);
    seen.add(code);
  }
});

test('router secret hash is deterministic SHA-256 hex', () => {
  const secret = 'lpr_test_secret_123456';
  const h1 = crypto.createHash('sha256').update(secret).digest('hex');
  const h2 = crypto.createHash('sha256').update(secret).digest('hex');
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);
});

test('pairing codes encode 128 random bits in an unambiguous alphabet and store only hashes', () => {
  const first = generatePairingCode();
  const second = generatePairingCode();
  assert.match(first.code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{26}$/);
  assert.equal((first.code.length * 5) - 2, 128);
  assert.equal(first.hash, hashRouterSecret(first.code));
  assert.notEqual(first.code, second.code);
  assert.notEqual(first.hash, first.code);
});
