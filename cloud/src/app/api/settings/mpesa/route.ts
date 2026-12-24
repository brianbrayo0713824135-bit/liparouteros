import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { decryptSecret, encryptSecret, maskSecret } from '@/lib/crypto';

const configSchema = z.object({
  organization_id: z.string().uuid(),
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
export async function GET(req: NextRequest) {
  const orgId = req.nextUrl.searchParams.get('organization_id');
  if (!orgId) {
    return NextResponse.json({ error: 'organization_id is required' }, { status: 400 });
  }
  try {
    const res = await query(
      `SELECT id, organization_id, label, environment, transaction_type, shortcode,
              account_reference, transaction_description, consumer_key_enc,
              key_version, is_default, is_active, last_oauth_test_at,
              last_oauth_status, last_oauth_message, updated_at
       FROM mpesa_configurations
       WHERE organization_id = $1
       ORDER BY is_default DESC, created_at DESC`,
      [orgId]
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
      callback_url: 'https://liparouteros.ispflow.co.ke/api/payments/mpesa/callback',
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
    const parsed = configSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid Daraja configuration', issues: parsed.error.issues }, { status: 400 });
    }
    const d = parsed.data;
    const keyEnc = encryptSecret(d.consumer_key);
    const secretEnc = encryptSecret(d.consumer_secret);
    const passkeyEnc = encryptSecret(d.passkey);

    if (d.is_default) {
      await query('UPDATE mpesa_configurations SET is_default = false WHERE organization_id = $1', [d.organization_id]);
    }

    const res = await query(
      `INSERT INTO mpesa_configurations (
        organization_id, label, environment, transaction_type, shortcode,
        account_reference, transaction_description,
        consumer_key_enc, consumer_secret_enc, passkey_enc, is_default
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING id, label, environment, transaction_type, shortcode, is_default, is_active, created_at`,
      [
        d.organization_id,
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
    return NextResponse.json(
      {
        configuration: res.rows[0],
        callback_url: 'https://liparouteros.ispflow.co.ke/api/payments/mpesa/callback',
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
