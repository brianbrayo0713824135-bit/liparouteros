import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool, query } from '@/lib/db';
import { hashRouterSecret, safeCompare } from '@/lib/security';

const redeemSchema = z.object({
  router_uid: z.string().min(3).max(64),
  code: z.string().regex(/^[A-Z0-9]{6,20}$/),
  mac_address: z.string().regex(/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i),
});

export async function POST(req: NextRequest) {
  const token = (req.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!token) return NextResponse.json({ error: 'Missing router bearer token' }, { status: 401 });

  let body: z.infer<typeof redeemSchema>;
  try {
    const parsed = redeemSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid voucher redemption request', issues: parsed.error.issues }, { status: 400 });
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const credentials = await query<{ router_id: string; organization_id: string; secret_hash: string }>(
    `SELECT r.id AS router_id, r.organization_id, c.secret_hash
     FROM routers r
     JOIN router_credentials c ON c.router_id = r.id AND c.is_active = true
     WHERE r.router_uid = $1 AND r.pairing_status = 'paired'`,
    [body.router_uid]
  );
  const credential = credentials.rows.find((row) => safeCompare(hashRouterSecret(token), row.secret_hash));
  if (!credential) return NextResponse.json({ error: 'Invalid router credentials' }, { status: 403 });

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const voucherResult = await client.query(
      `SELECT v.id, v.status, v.sold_at, v.expires_at, v.organization_id, v.package_id,
              p.duration_minutes, p.download_kbps, p.upload_kbps, p.service_type
       FROM vouchers v
       JOIN packages p ON p.id = v.package_id AND p.organization_id = v.organization_id
       WHERE v.code = $1 AND v.organization_id = $2
       FOR UPDATE OF v`,
      [body.code, credential.organization_id]
    );
    if (!voucherResult.rowCount) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Voucher not found' }, { status: 404 });
    }
    const voucher = voucherResult.rows[0];
    if (!voucher.sold_at) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Voucher has not been sold or paid for.' }, { status: 409 });
    }
    if (voucher.service_type !== 'hotspot') {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'This voucher is not valid for hotspot redemption.' }, { status: 409 });
    }
    if (voucher.status !== 'unused') {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Voucher has already been redeemed or is unavailable' }, { status: 409 });
    }
    if (voucher.expires_at && new Date(voucher.expires_at).getTime() <= Date.now()) {
      await client.query(`UPDATE vouchers SET status = 'expired' WHERE id = $1`, [voucher.id]);
      await client.query('COMMIT');
      return NextResponse.json({ error: 'Voucher has expired' }, { status: 410 });
    }

    const updated = await client.query(
      `UPDATE vouchers
       SET status = 'active', activated_at = now(), expires_at = now() + make_interval(mins => $1),
           router_id = $2, bound_mac = $3
       WHERE id = $4
       RETURNING id, code, activated_at, expires_at`,
      [voucher.duration_minutes, credential.router_id, body.mac_address.toLowerCase(), voucher.id]
    );
    const session = await client.query(
      `INSERT INTO sessions (organization_id, router_id, voucher_id, mac_address, status)
       VALUES ($1, $2, $3, $4, 'active')
       RETURNING id, started_at`,
      [credential.organization_id, credential.router_id, voucher.id, body.mac_address.toLowerCase()]
    );
    await client.query('COMMIT');
    return NextResponse.json({
      ok: true,
      voucher: updated.rows[0],
      session: session.rows[0],
      limits: {
        duration_minutes: voucher.duration_minutes,
        download_kbps: voucher.download_kbps,
        upload_kbps: voucher.upload_kbps,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  } finally {
    client.release();
  }
}
