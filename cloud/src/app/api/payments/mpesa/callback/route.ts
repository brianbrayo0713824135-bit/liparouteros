import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

interface StkCallbackItem {
  Name: string;
  Value?: string | number;
}

interface MpesaPayload {
  Body?: {
    stkCallback?: {
      CheckoutRequestID?: string;
      ResultCode?: number;
      ResultDesc?: string;
      CallbackMetadata?: { Item?: StkCallbackItem[] };
    };
  };
}

/**
 * Server-side M-Pesa STK Push callback handler.
 * Never activates packages based on client-side responses.
 * Idempotent via checkout_request_id + mpesa_receipt unique constraints.
 */
export async function POST(req: NextRequest) {
  const payload = (await req.json()) as MpesaPayload;
  const cb = payload?.Body?.stkCallback;
  if (!cb?.CheckoutRequestID) {
    return NextResponse.json({ ResultCode: 1, ResultDesc: 'Invalid callback payload' }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');

    const payRes = await client.query(
      'SELECT * FROM payments WHERE checkout_request_id = $1 FOR UPDATE',
      [cb.CheckoutRequestID]
    );
    if (!payRes.rowCount) {
      await client.query('ROLLBACK');
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Ignored unknown CheckoutRequestID' });
    }

    const payment = payRes.rows[0];
    if (payment.status === 'confirmed') {
      await client.query('COMMIT');
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Already processed' });
    }

    if (cb.ResultCode !== 0) {
      await client.query(
        'UPDATE payments SET status = $1, raw_callback = $2 WHERE id = $3',
        ['failed', JSON.stringify(payload), payment.id]
      );
      await client.query('COMMIT');
      return NextResponse.json({ ResultCode: 0, ResultDesc: 'Failure recorded' });
    }

    const items = cb.CallbackMetadata?.Item ?? [];
    const receipt = String(items.find((i) => i.Name === 'MpesaReceiptNumber')?.Value ?? '');
    if (!receipt) {
      await client.query('ROLLBACK');
      return NextResponse.json({ ResultCode: 1, ResultDesc: 'Missing MpesaReceiptNumber' }, { status: 400 });
    }

    await client.query(
      `UPDATE payments
       SET status = 'confirmed', mpesa_receipt = $1, verified_at = now(), raw_callback = $2
       WHERE id = $3`,
      [receipt, JSON.stringify(payload), payment.id]
    );

    await client.query(
      `INSERT INTO transactions (organization_id, payment_id, tx_type, amount_ksh, reference, description)
       VALUES ($1, $2, 'sale', $3, $4, 'M-Pesa STK Push payment')
       ON CONFLICT (reference) DO NOTHING`,
      [payment.organization_id, payment.id, payment.amount_ksh, receipt]
    );

    if (payment.voucher_id) {
      await client.query(
        `UPDATE vouchers
         SET status = 'active', sold_at = now(), activated_at = now()
         WHERE id = $1 AND status = 'unused'`,
        [payment.voucher_id]
      );
    }

    await client.query('COMMIT');
    return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  } catch (err) {
    await client.query('ROLLBACK');
    return NextResponse.json({ ResultCode: 1, ResultDesc: (err as Error).message }, { status: 500 });
  } finally {
    client.release();
  }
}
