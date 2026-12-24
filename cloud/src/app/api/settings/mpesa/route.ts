import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool, query } from '@/lib/db';
import { decryptSecret, encryptSecret, maskSecret } from '@/lib/crypto';
import { getSessionFromCookies } from '@/lib/auth';

const configSchema = z.object({
  label: z.string().min(2).max(80).default('Default M-Pesa'),
  environment: z.enum(['sandbox', 'production']).default('sandbox'),
  transaction_type: z.enum(['CustomerPayBillOnline', 'CustomerBuyGoodsOnline']).default('CustomerPayBillOnline'),
  shortcode: z.string().min(5).max(12),
  account_reference: z.string().max(24).optional(),
  transaction_description: z.string().max(40).optional(),
  consumer_key: z.string().min(8),
  consumer_secret: z.string().min(8),
  passkey: z.string().min(16),
  is_default: z.boolean().default(true),
});

/**
 * Lists an organization's Daraja configurations with masked credentials.
 * Never returns plaintext secrets.
 */
export async function GET() {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const res = await query(
      `SELECT id, organization_id, label, environment, transaction_type, shortcode,
              account_reference, transaction_description, consumer_key_enc,
              key_version, is_default, is_active, last_oauth_test_at,
              last_oauth_status, last_oauth_message, updated_at
       FROM mpesa_configurations
       WHERE organization_id = $1
       ORDER BY is_default DESC, created_at DESC`,
      [session.organizationId]
    );
    const configs = res.rows.map((r) => ({
      id: r.id,
      organization_id: r.organization_id,
      label: r.label,
      environment: r.environment,
      transaction_type: r.transaction_type,
      shortcode: r.shortcode,
      account_reference: r.account_reference,
      transaction_description: r.transaction_description,
      consumer_key_masked: (() => {
        try {
          return maskSecret(decryptSecret(r.consumer_key_enc));
        } catch {
          return '••••••••';
        }
      })(),
      key_version: r.key_version,
      is_default: r.is_default,
      is_active: r.is_active,
      callback_url: `${process.env.NEXT_PUBLIC_APP_URL || 'https://liparouteros.ispflow.co.ke'}/api/payments/mpesa/callback`,
      last_oauth_test_at: r.last_oauth_test_at,
      last_oauth_status: r.last_oauth_status,
      last_oauth_message: r.last_oauth_message,
      updated_at: r.updated_at,
    }));
    return NextResponse.json({ configurations: configs });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

/**
 * Saves an encrypted per-organization Daraja configuration.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (session.role === 'operator') {
      return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
    }
    const parsed = configSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid Daraja configuration', issues: parsed.error.issues }, { status: 400 });
    }
    const d = parsed.data;
    const keyEnc = encryptSecret(d.consumer_key);
    const secretEnc = encryptSecret(d.consumer_secret);
    const passkeyEnc = encryptSecret(d.passkey);

    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      if (d.is_default) {
        await client.query(
          'UPDATE mpesa_configurations SET is_default = false WHERE organization_id = $1',
          [session.organizationId]
        );
      }
      const result = await client.query(
        `INSERT INTO mpesa_configurations (
           organization_id, label, environment, transaction_type, shortcode,
           account_reference, transaction_description,
           consumer_key_enc, consumer_secret_enc, passkey_enc, is_default
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING id, label, environment, transaction_type, shortcode, is_default, is_active, created_at`,
        [
          session.organizationId,
          d.label,
          d.environment,
          d.transaction_type,
          d.shortcode,
          d.account_reference ?? null,
          d.transaction_description ?? null,
          keyEnc,
          secretEnc,
          passkeyEnc,
          d.is_default,
        ]
      );
      await client.query('COMMIT');
      return NextResponse.json(
        {
          configuration: result.rows[0],
          callback_url: `${process.env.NEXT_PUBLIC_APP_URL || 'https://liparouteros.ispflow.co.ke'}/api/payments/mpesa/callback`,
        },
        { status: 201 }
      );
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
