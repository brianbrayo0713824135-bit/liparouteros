import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { decryptSecret } from '@/lib/crypto';
import { fetchDarajaOAuthToken } from '@/lib/daraja';
import { getSessionFromCookies } from '@/lib/auth';

const testSchema = z.object({
  configuration_id: z.string().uuid(),
});

/**
 * Tests saved Daraja OAuth credentials server-side for a single organization.
 * Note: OAuth success confirms Consumer Key/Secret only — not shortcode/passkey.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const parsed = testSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request', issues: parsed.error.issues }, { status: 400 });
    }
    const { configuration_id } = parsed.data;
    const res = await query(
      `SELECT id, environment, consumer_key_enc, consumer_secret_enc
       FROM mpesa_configurations
       WHERE id = $1 AND organization_id = $2`,
      [configuration_id, session.organizationId]
    );
    if (!res.rowCount) {
      return NextResponse.json({ error: 'Configuration not found for this organization' }, { status: 404 });
    }
    const cfg = res.rows[0];
    const consumerKey = decryptSecret(cfg.consumer_key_enc);
    const consumerSecret = decryptSecret(cfg.consumer_secret_enc);
    const result = await fetchDarajaOAuthToken(consumerKey, consumerSecret, cfg.environment);

    await query(
      `UPDATE mpesa_configurations
       SET last_oauth_test_at = now(), last_oauth_status = $1, last_oauth_message = $2, updated_at = now()
       WHERE id = $3`,
      [result.ok ? 'ok' : 'error', result.ok ? 'OAuth token acquired' : result.error ?? 'Failed', cfg.id]
    );

    if (!result.ok) {
      return NextResponse.json({ ok: false, message: result.error }, { status: 502 });
    }
    return NextResponse.json({
      ok: true,
      environment: cfg.environment,
      message: 'OAuth credentials verified. Run a separate STK Push test to confirm Shortcode and Passkey.',
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
