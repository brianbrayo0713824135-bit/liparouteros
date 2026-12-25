import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const VOUCHER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PAIRING_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates a unique random uppercase alphanumeric voucher code.
 * Strictly no hyphens or underscores.
 */
export function generateVoucherCode(length = 10): string {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += VOUCHER_ALPHABET[bytes[i] % VOUCHER_ALPHABET.length];
  }
  return code;
}

export function isValidVoucherCode(code: string): boolean {
  return /^[A-Z0-9]{6,20}$/.test(code);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function hashRouterSecret(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

export function generateRouterSecret(): { prefix: string; secret: string; hash: string } {
  const secret = 'lpr_' + crypto.randomBytes(24).toString('hex');
  return {
    prefix: secret.slice(0, 12),
    secret,
    hash: hashRouterSecret(secret),
  };
}

export function generatePairingCode(): { code: string; hash: string } {
  const bytes = crypto.randomBytes(16);
  let code = '';
  let value = 0;
  let bits = 0;
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      code += PAIRING_CODE_ALPHABET[(value >>> bits) & 31];
    }
  }
  if (bits > 0) code += PAIRING_CODE_ALPHABET[(value << (5 - bits)) & 31];
  return { code, hash: hashRouterSecret(code) };
}

export function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
