import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

function encryptSecret(plaintext, keyBuf, keyVersion = 'v1') {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuf, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${keyVersion}:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(payload, keyBuf) {
  const [, ivHex, tagHex, cipherHex] = payload.split(':');
  const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuf, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(cipherHex, 'hex')), decipher.final()]).toString('utf8');
}

function maskSecret(value) {
  if (!value) return '';
  if (value.length <= 6) return '••••••';
  return `${value.slice(0, 3)}${'•'.repeat(Math.min(10, value.length - 6))}${value.slice(-3)}`;
}

test('AES-256-GCM encrypts and decrypts Daraja credentials with key version', () => {
  const key = crypto.randomBytes(32);
  const secret = 'test_daraja_consumer_secret_987654321';
  const enc = encryptSecret(secret, key, 'v1');
  assert.ok(enc.startsWith('v1:'));
  assert.equal(enc.includes(secret), false);
  assert.equal(decryptSecret(enc, key), secret);
});

test('AES-256-GCM rejects tampered ciphertext', () => {
  const key = crypto.randomBytes(32);
  const enc = encryptSecret('my_secret_passkey', key, 'v1');
  const parts = enc.split(':');
  parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith('00') ? 'ff' : '00');
  assert.throws(() => decryptSecret(parts.join(':'), key));
});

test('maskSecret hides middle characters of Daraja keys', () => {
  const masked = maskSecret('ABCDEF1234567890XYZ');
  assert.ok(masked.startsWith('ABC'));
  assert.ok(masked.endsWith('XYZ'));
  assert.equal(masked.includes('123456'), false);
});
