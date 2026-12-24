import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { decryptSecret } from '@/lib/crypto';
import { fetchDarajaOAuthToken, formatDarajaTimestamp } from '@/lib/daraja';
import { getSessionFromCookies } from '@/lib/auth';

const stkSchema = z.object({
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
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const parsed = stkSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid STK Push request', issues: parsed.error.issues }, { status: 400 });
    }
    const d = parsed.data;

    const cfgRes = await query(
      `SELECT id, environment, transaction_type, shortcode, consumer_key_enc, consumer_secret_enc, passkey_enc
       FROM mpesa_configurations
       WHERE id = $1 AND organization_id = $2 AND is_active = true`,
      [d.configuration_id, session.organizationId]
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

    if (d.customer_id && !d.package_id && !d.voucher_id) {
      return NextResponse.json({ error: 'A package or voucher is required when paying for a customer.' }, { status: 400 });
    }
    if (d.customer_id) {
      const customer = await query(
        'SELECT id FROM customers WHERE id = $1 AND organization_id = $2',
        [d.customer_id, session.organizationId]
      );
      if (!customer.rowCount) {
        return NextResponse.json({ error: 'Customer not found in this organization.' }, { status: 404 });
      }
    }
    if (d.package_id) {
      const pkg = await query<{ price_ksh: string; is_active: boolean }>(
        'SELECT price_ksh, is_active FROM packages WHERE id = $1 AND organization_id = $2',
        [d.package_id, session.organizationId]
      );
      if (!pkg.rowCount) return NextResponse.json({ error: 'Package not found in this organization.' }, { status: 404 });
      if (!pkg.rows[0].is_active) return NextResponse.json({ error: 'Package is inactive.' }, { status: 409 });
      if (Number(pkg.rows[0].price_ksh) !== d.amount_ksh) {
        return NextResponse.json({ error: 'Payment amount does not match the selected package price.' }, { status: 400 });
      }
    }
    if (d.voucher_id) {
      const voucher = await query<{ price_ksh: string; status: string; package_id: string; sold_at: Date | null }>(
        `SELECT price_ksh, status, package_id, sold_at
         FROM vouchers WHERE id = $1 AND organization_id = $2`,
        [d.voucher_id, session.organizationId]
      );
      if (!voucher.rowCount) return NextResponse.json({ error: 'Voucher not found in this organization.' }, { status: 404 });
      if (voucher.rows[0].status !== 'unused') {
        return NextResponse.json({ error: 'Voucher is not available for payment.' }, { status: 409 });
      }
      if (voucher.rows[0].sold_at) {
        return NextResponse.json({ error: 'Voucher has already been sold or paid for.' }, { status: 409 });
      }
      if (Number(voucher.rows[0].price_ksh) !== d.amount_ksh) {
        return NextResponse.json({ error: 'Payment amount does not match the voucher price.' }, { status: 400 });
      }
      if (d.package_id && d.package_id !== voucher.rows[0].package_id) {
        return NextResponse.json({ error: 'Voucher and package do not match.' }, { status: 400 });
      }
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
    const callbackUrl = process.env.MPESA_CALLBACK_URL
      || `${process.env.NEXT_PUBLIC_APP_URL || 'https://liparouteros.ispflow.co.ke'}/api/payments/mpesa/callback`;
    if (!callbackUrl.startsWith('https://')) {
      return NextResponse.json({ error: 'M-Pesa callback URL must use HTTPS.' }, { status: 500 });
    }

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
        organization_id, customer_id, package_id, voucher_id, mpesa_configuration_id, provider,
        phone, amount_ksh, status, checkout_request_id
      ) VALUES ($1,$2,$3,$4,$5,'mpesa',$6,$7,'pending',$8)`,
      [
        session.organizationId,
        d.customer_id ?? null,
        d.package_id ?? null,
        d.voucher_id ?? null,
        cfg.id,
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
