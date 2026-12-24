import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { decryptSecret } from '@/lib/crypto';
import { fetchDarajaOAuthToken, formatDarajaTimestamp } from '@/lib/daraja';

const stkSchema = z.object({
  organization_id: z.string().uuid(),
  configuration_id: z.string().uuid(),
  phone: z.string().regex(/^254\d{9}$/, 'Phone must be in format 2547XXXXXXXX'),
  amount_ksh: z.number().int().min(1).max(150000),
  account_reference: z.string().min(1).max(24).default('LipaRouter'),
  description: z.string().min(1).max(40).default('WiFi Package'),
  package_id: z.string().uuid().optional(),
  customer_id: z.string().uuid().optional(),
  voucher_id: z.string().uuid().optional(),
  confirm_production: z.boolean().default(false),
});

/**
 * Initiates an M-Pesa Daraja STK Push using the organization's OWN encrypted credentials.
 * Production pushes require explicit confirm_production: true.
 * Never activates internet access on STK acceptance — only the verified callback activates.
 */
export async function POST(req: NextRequest) {
  try {
    const parsed = stkSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid STK Push request', issues: parsed.error.issues }, { status: 400 });
    }
    const d = parsed.data;

    const cfgRes = await query(
      `SELECT id, environment, transaction_type, shortcode, consumer_key_enc, consumer_secret_enc, passkey_enc
       FROM mpesa_configurations
       WHERE id = $1 AND organization_id = $2 AND is_active = true`,
      [d.configuration_id, d.organization_id]
    );
    if (!cfgRes.rowCount) {
      return NextResponse.json({ error: 'Active Daraja configuration not found for this organization' }, { status: 404 });
    }
    const cfg = cfgRes.rows[0];

    if (cfg.environment === 'production' && !d.confirm_production) {
      return NextResponse.json(
        { error: 'Production STK Push requires explicit confirmation (confirm_production: true).' },
        { status: 400 }
      );
    }

    const consumerKey = decryptSecret(cfg.consumer_key_enc);
    const consumerSecret = decryptSecret(cfg.consumer_secret_enc);
    const passkey = decryptSecret(cfg.passkey_enc);

    const tokenRes = await fetchDarajaOAuthToken(consumerKey, consumerSecret, cfg.environment);
    if (!tokenRes.ok || !tokenRes.accessToken) {
      return NextResponse.json({ error: tokenRes.error ?? 'Failed to acquire Daraja OAuth token' }, { status: 502 });
    }

    const timestamp = formatDarajaTimestamp();
    const password = Buffer.from(`${cfg.shortcode}${passkey}${timestamp}`).toString('base64');
    const baseUrl =
      cfg.environment === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
    const callbackUrl =
      process.env.MPESA_CALLBACK_URL || 'https://liparouteros.ispflow.co.ke/api/payments/mpesa/callback';

    const stkRes = await fetch(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenRes.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        BusinessShortCode: cfg.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: cfg.transaction_type,
        Amount: d.amount_ksh,
        PartyA: d.phone,
        PartyB: cfg.shortcode,
        PhoneNumber: d.phone,
        CallBackURL: callbackUrl,
        AccountReference: d.account_reference,
        TransactionDesc: d.description,
      }),
    });

    const stkData = (await stkRes.json()) as {
      CheckoutRequestID?: string;
      ResponseCode?: string;
      CustomerMessage?: string;
      errorMessage?: string;
    };

    if (!stkRes.ok || stkData.ResponseCode !== '0' || !stkData.CheckoutRequestID) {
      return NextResponse.json(
        { error: stkData.errorMessage || 'Daraja rejected STK Push request', details: stkData },
        { status: 502 }
      );
    }

    await query(
      `INSERT INTO payments (
        organization_id, customer_id, package_id, voucher_id, provider,
        phone, amount_ksh, status, checkout_request_id
      ) VALUES ($1,$2,$3,$4,'mpesa',$5,$6,'pending',$7)`,
      [
        d.organization_id,
        d.customer_id ?? null,
        d.package_id ?? null,
        d.voucher_id ?? null,
        d.phone,
        d.amount_ksh,
        stkData.CheckoutRequestID,
      ]
    );

    return NextResponse.json({
      ok: true,
      checkout_request_id: stkData.CheckoutRequestID,
      customer_message: stkData.CustomerMessage ?? 'STK Push sent. Waiting for verified callback.',
      callback_url: callbackUrl,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
