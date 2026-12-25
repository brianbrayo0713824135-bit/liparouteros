import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import type { NextRequest } from 'next/server';
import type { PoolClient } from 'pg';

export function getPairingClientAddress(req: NextRequest): string | null {
  const forwardedAddresses = req.headers.get('x-forwarded-for')?.split(',').map((value) => value.trim()) ?? [];
  const address = forwardedAddresses.at(-1);
  return address && isIP(address) ? address : null;
}

export async function recordPairingAttempt(client: PoolClient, address: string): Promise<number> {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('SESSION_SECRET environment variable is not configured.');
  }
  const ipHash = createHmac('sha256', secret).update(address).digest('hex');
  const result = await client.query<{ attempt_count: number }>(
    `INSERT INTO router_pairing_rate_limits (ip_hash, window_started_at, attempt_count)
     VALUES ($1, date_trunc('minute', now()), 1)
     ON CONFLICT (ip_hash) DO UPDATE
     SET attempt_count = CASE
           WHEN router_pairing_rate_limits.window_started_at < date_trunc('minute', now()) THEN 1
           ELSE router_pairing_rate_limits.attempt_count + 1
         END,
         window_started_at = CASE
           WHEN router_pairing_rate_limits.window_started_at < date_trunc('minute', now())
           THEN date_trunc('minute', now())
           ELSE router_pairing_rate_limits.window_started_at
         END
     RETURNING attempt_count`,
    [ipHash]
  );
  if (result.rows[0].attempt_count === 1) {
    await client.query(
      `DELETE FROM router_pairing_rate_limits
       WHERE window_started_at < now() - interval '24 hours'`
    );
  }
  return result.rows[0].attempt_count;
}
