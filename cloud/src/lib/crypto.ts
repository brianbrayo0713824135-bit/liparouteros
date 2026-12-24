import crypto from 'crypto';

const KEY_HEX_LENGTH = 64; // 32 bytes

export function getMasterKey(version = 'v1'): Buffer {
  const envName = version === 'v1' ? 'MPESA_MASTER_KEY' : `MPESA_MASTER_KEY_${version.toUpperCase()}`;
  const hex = process.env[envName] || '';
  if (hex.length !== KEY_HEX_LENGTH || !/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error(`${envName} must be a 64-character hex string (32 bytes).`);
  }
  return Buffer.from(hex, 'hex');
}

/**
 * Encrypts plaintext using AES-256-GCM.
 * Format: <keyVersion>:<ivHex>:<authTagHex>:<cipherHex>
 */
export function encryptSecret(plaintext: string, keyVersion = 'v1', keyOverride?: Buffer): string {
  const key = keyOverride ?? getMasterKey(keyVersion);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${keyVersion}:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts AES-256-GCM payload produced by encryptSecret.
 */
export function decryptSecret(payload: string, keyOverride?: Buffer): string {
  const parts = payload.split(':');
  if (parts.length !== 4) {
    throw new Error('Malformed encrypted credential payload.');
  }
  const [keyVersion, ivHex, tagHex, cipherHex] = parts;
  const key = keyOverride ?? getMasterKey(keyVersion);
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');
  const ciphertext = Buffer.from(cipherHex, 'hex');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

/**
 * Masks a sensitive string for safe dashboard display.
 */
export function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 6) return '••••••';
  return `${value.slice(0, 3)}${'•'.repeat(Math.min(10, value.length - 6))}${value.slice(-3)}`;
}
