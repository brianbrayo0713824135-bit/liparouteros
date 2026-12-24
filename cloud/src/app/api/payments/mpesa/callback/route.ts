import { NextRequest, NextResponse } from 'next/server';
import { getPool, query } from '@/lib/db';
import { decryptSecret } from '@/lib/crypto';
import { queryDarajaStkPayment } from '@/lib/daraja';

interface MpesaPayload {
  Body?: {
    stkCallback?: {
      CheckoutRequestID?: string;
      ResultCode?: number;
      ResultDesc?: string;
    };
  };
}

function retryResponse(message: string) {
  return NextResponse.json({ ResultCode: 1, ResultDesc: message }, { status: 503 });
}

export async function POST(req: NextRequest) {
  let payload: MpesaPayload;
  try {
    payload = (await req.json()) as MpesaPayload;
  } catch {
    return NextResponse.json({ ResultCode: 1, ResultDesc: 'Invalid JSON callback payload' }, { status: 400 });
  }

  const cb = payload?.Body?.stkCallback;
  if (!cb?.CheckoutRequestID) {
    return NextResponse.json({ ResultCode: 1, ResultDesc: 'Invalid callback payload' }, { status: 400 });
  }

  const paymentResult = await query<{
    id: string;
    organization_id: string;
    customer_id: string | null;
    package_id: string | null;
    voucher_id: string | null;
    phone: string | null;
    amount_ksh: string;
    status: string;
    mpesa_configuration_id: string | null;
    environment: 'sandbox' | 'production' | null;
    shortcode: string | null;
    consumer_key_enc: string | null;
    consumer_secret_enc: string | null;
    passkey_enc: string | null;
  }>(
    `SELECT p.id, p.organization_id, p.customer_id, p.package_id, p.voucher_id,
            p.phone, p.amount_ksh, p.status, p.mpesa_configuration_id,
            c.environment, c.shortcode, c.consumer_key_enc, c.consumer_secret_enc, c.passkey_enc
     FROM payments p
     LEFT JOIN mpesa_configurations c
       ON c.id = p.mpesa_configuration_id AND c.organization_id = p.organization_id
     WHERE p.checkout_request_id = $1
     LIMIT 1`,
    [cb.CheckoutRequestID]
  );

  if (!paymentResult.rowCount) {
    return NextResponse.json({ ResultCode: 0, ResultDesc: 'Ignored unknown CheckoutRequestID' });
  }
  const payment = paymentResult.rows[0];
  if (payment.status === 'confirmed') {
    return NextResponse.json({ ResultCode: 0, ResultDesc: 'Already processed' });
  }
  if (
    !payment.mpesa_configuration_id ||
    !payment.environment ||
    !payment.shortcode ||
    !payment.consumer_key_enc ||
    !payment.consumer_secret_enc ||
    !payment.passkey_enc
  ) {
    return retryResponse('Payment is not linked to verifiable Daraja credentials.');
  }

  let verification;
  try {
    verification = await queryDarajaStkPayment(
      {
        consumerKey: decryptSecret(payment.consumer_key_enc),
        consumerSecret: decryptSecret(payment.consumer_secret_enc),
        passkey: decryptSecret(payment.passkey_enc),
        shortcode: payment.shortcode,
        environment: payment.environment,
      },
      cb.CheckoutRequestID
    );
  } catch (err) {
    console.error('Could not verify M-Pesa callback credentials.', err);
    return retryResponse('Could not verify payment with Daraja.');
  }
  if (!verification.ok || verification.pending || verification.resultCode === undefined) {
    return retryResponse(verification.error ?? 'Daraja has not returned a final payment result.');
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const lockedResult = await client.query(
      'SELECT * FROM payments WHERE id = $1 FOR UPDATE',
      [payment.id]
    );
    if (!lockedResult.rowCount) {
      await client.query('ROLLBACK');
      return retryResponse('Pending payment disappeared during verification.');
    }
    const lockedPayment = lockedResult.rows[0];
    if (lockedPayment.status === 'confirmed') {
      await client.query('COMMIT');
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Already processed' });
    }
    if (lockedPayment.status !== 'pending') {
      await client.query('COMMIT');
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Payment is already terminal' });
    }

    if (verification.resultCode !== '0') {
      await client.query(
        `UPDATE payments SET status = 'failed', raw_callback = $1
         WHERE id = $2 AND status = 'pending'`,
        [JSON.stringify(payload), payment.id]
      );
      await client.query('COMMIT');
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Provider-verified failure recorded' });
    }

    await client.query(
      `UPDATE payments
       SET status = 'confirmed', verified_at = now(), raw_callback = $1
       WHERE id = $2 AND status = 'pending'`,
      [JSON.stringify(payload), payment.id]
    );

    await client.query(
      `INSERT INTO transactions (organization_id, payment_id, tx_type, amount_ksh, reference, description)
       VALUES ($1, $2, 'sale', $3, $4, 'Daraja-verified STK Push payment')
       ON CONFLICT (reference) DO NOTHING`,
      [
        payment.organization_id,
        payment.id,
        payment.amount_ksh,
        cb.CheckoutRequestID,
      ]
    );

    if (payment.voucher_id) {
      const voucher = await client.query(
        `UPDATE vouchers
         SET sold_at = now(), customer_id = COALESCE(customer_id, $1)
         WHERE id = $2 AND organization_id = $3
           AND status = 'unused' AND sold_at IS NULL
         RETURNING id`,
        [payment.customer_id, payment.voucher_id, payment.organization_id]
      );
      if (!voucher.rowCount) {
        await client.query('ROLLBACK');
        return retryResponse('Payment verified, but the voucher is no longer available for activation.');
      }
    }

    if (payment.customer_id && payment.package_id) {
      const customer = await client.query(
        `UPDATE customers c
         SET package_id = p.id, status = 'active',
             expires_at = now() + make_interval(days => p.validity_days),
             updated_at = now()
         FROM packages p
         WHERE c.id = $1 AND c.organization_id = $2
           AND p.id = $3 AND p.organization_id = c.organization_id
         RETURNING c.id`,
        [payment.customer_id, payment.organization_id, payment.package_id]
      );
      if (!customer.rowCount) {
        await client.query('ROLLBACK');
        return retryResponse('Payment verified, but the customer package could not be activated.');
      }
    }

    await client.query('COMMIT');
    return NextResponse.json({ ResultCode: 0, ResultDesc: 'Daraja-verified payment accepted' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('M-Pesa callback processing failed.', err);
    return retryResponse('Payment processing failed; callback may be retried.');
  } finally {
    client.release();
  }
}
