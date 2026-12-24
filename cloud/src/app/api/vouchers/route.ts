import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { generateVoucherCode } from '@/lib/security';
import { getSessionFromCookies } from '@/lib/auth';

const bulkSchema = z.object({
  organization_id: z.string().uuid(),
  package_id: z.string().uuid(),
  count: z.number().int().min(1).max(500),
  code_length: z.number().int().min(8).max(16).default(10),
  batch_label: z.string().max(64).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const orgId = req.nextUrl.searchParams.get('organization_id') || session.organizationId;
    if (orgId !== session.organizationId && session.role !== 'platform_owner') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const status = req.nextUrl.searchParams.get('status');
    const search = req.nextUrl.searchParams.get('search');
    if (status && !['unused', 'active', 'expired', 'disabled'].includes(status)) {
      return NextResponse.json({ error: 'Invalid voucher status' }, { status: 400 });
    }
    const params: unknown[] = [orgId];
    let where = 'WHERE v.organization_id = $1';
    if (status) {
      params.push(status);
      where += ` AND v.status = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      where += ` AND (v.code ILIKE $${params.length} OR COALESCE(v.batch_label, '') ILIKE $${params.length} OR p.name ILIKE $${params.length})`;
    }
    const res = await query(
      `SELECT v.*, p.name AS package_name, p.download_kbps, p.upload_kbps, p.duration_minutes
       FROM vouchers v
       JOIN packages p ON p.id = v.package_id AND p.organization_id = v.organization_id
       ${where} ORDER BY v.created_at DESC LIMIT 500`,
      params
    );
    return NextResponse.json({ vouchers: res.rows });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const parsed = bulkSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request', issues: parsed.error.issues }, { status: 400 });
    }
    const { organization_id, package_id, count, code_length, batch_label } = parsed.data;
    if (organization_id !== session.organizationId && session.role !== 'platform_owner') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const pkgRes = await query<{ price_ksh: string; is_active: boolean; service_type: string }>(
      'SELECT price_ksh, is_active, service_type FROM packages WHERE id = $1 AND organization_id = $2',
      [package_id, organization_id]
    );
    if (!pkgRes.rowCount) {
      return NextResponse.json({ error: 'Package not found' }, { status: 404 });
    }
    if (!pkgRes.rows[0].is_active) {
      return NextResponse.json({ error: 'Vouchers can only be generated for active packages.' }, { status: 409 });
    }
    if (pkgRes.rows[0].service_type !== 'hotspot') {
      return NextResponse.json({ error: 'Vouchers can only be generated for hotspot packages.' }, { status: 400 });
    }
    const price = pkgRes.rows[0].price_ksh;

    const codes = new Set<string>();
    while (codes.size < count) {
      codes.add(generateVoucherCode(code_length));
    }

    const inserted = [];
    for (const code of codes) {
      const r = await query(
        `INSERT INTO vouchers (organization_id, code, package_id, price_ksh, batch_label)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (code) DO NOTHING
         RETURNING id, code, status, price_ksh, batch_label, created_at`,
        [organization_id, code, package_id, price, batch_label ?? null]
      );
      if (r.rowCount) inserted.push(r.rows[0]);
    }

    return NextResponse.json({ created: inserted.length, vouchers: inserted }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
