import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { getSessionFromCookies } from '@/lib/auth';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Invalid customer id' }, { status: 400 });

    const customerResult = await query(
      `SELECT c.*, p.name AS package_name, p.download_kbps, p.upload_kbps
       FROM customers c
       LEFT JOIN packages p ON p.id = c.package_id AND p.organization_id = c.organization_id
       WHERE c.id = $1 AND c.organization_id = $2`,
      [id, session.organizationId]
    );
    if (!customerResult.rowCount) return NextResponse.json({ error: 'Customer not found' }, { status: 404 });

    const [payments, sessions] = await Promise.all([
      query(
        `SELECT id, provider, amount_ksh, status, mpesa_receipt, created_at, verified_at
         FROM payments
         WHERE customer_id = $1 AND organization_id = $2
         ORDER BY created_at DESC LIMIT 100`,
        [id, session.organizationId]
      ),
      query(
        `SELECT s.id, s.router_id, r.name AS router_name, s.mac_address, s.ip_address,
                s.status, s.started_at, s.ended_at, s.bytes_downloaded, s.bytes_uploaded
         FROM sessions s
         LEFT JOIN routers r ON r.id = s.router_id AND r.organization_id = s.organization_id
         WHERE s.customer_id = $1 AND s.organization_id = $2
         ORDER BY s.started_at DESC LIMIT 100`,
        [id, session.organizationId]
      ),
    ]);

    return NextResponse.json({
      customer: customerResult.rows[0],
      payments: payments.rows,
      sessions: sessions.rows,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
