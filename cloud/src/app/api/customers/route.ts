import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { getSessionFromCookies } from '@/lib/auth';

const customerSchema = z.object({
  organization_id: z.string().uuid(),
  full_name: z.string().min(2).max(120),
  phone: z.string().min(9).max(20),
  username: z.string().min(2).max(60).optional(),
  status: z.enum(['active', 'expired', 'suspended']).default('active'),
  package_id: z.string().uuid().optional().nullable(),
  expires_at: z.string().datetime().optional().nullable(),
});

function scopeCheck(session: { organizationId: string; role: string }, orgId: string) {
  return orgId === session.organizationId || session.role === 'platform_owner';
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const orgId = req.nextUrl.searchParams.get('organization_id') || session.organizationId;
    if (!scopeCheck(session, orgId)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const status = req.nextUrl.searchParams.get('status');
    const search = req.nextUrl.searchParams.get('search');
    const params: unknown[] = [orgId];
    let where = 'WHERE c.organization_id = $1';
    if (status) { params.push(status); where += ` AND c.status = $${params.length}`; }
    if (search) { params.push(`%${search}%`); where += ` AND (c.full_name ILIKE $${params.length} OR c.phone ILIKE $${params.length} OR c.username ILIKE $${params.length})`; }

    const res = await query(
      `SELECT c.*, p.name AS package_name, p.download_kbps, p.upload_kbps
       FROM customers c
       LEFT JOIN packages p ON p.id = c.package_id AND p.organization_id = c.organization_id
       ${where} ORDER BY c.created_at DESC LIMIT 500`,
      params
    );
    return NextResponse.json({ customers: res.rows });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const parsed = customerSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid customer data', issues: parsed.error.issues }, { status: 400 });
    const c = parsed.data;
    if (!scopeCheck(session, c.organization_id)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (c.package_id) {
      const packageResult = await query(
        'SELECT id FROM packages WHERE id = $1 AND organization_id = $2',
        [c.package_id, c.organization_id]
      );
      if (!packageResult.rowCount) return NextResponse.json({ error: 'Package not found in this organisation' }, { status: 400 });
    }

    const username = c.username || c.phone;
    const res = await query(
      `INSERT INTO customers (organization_id, full_name, phone, username, status, package_id, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [c.organization_id, c.full_name, c.phone, username, c.status, c.package_id ?? null, c.expires_at ?? null]
    );
    return NextResponse.json({ customer: res.rows[0] }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const updateSchema = z.object({
      id: z.string().uuid(),
      full_name: z.string().min(2).max(120).optional(),
      phone: z.string().min(9).max(20).optional(),
      username: z.string().min(2).max(60).optional(),
      status: z.enum(['active', 'expired', 'suspended']).optional(),
      package_id: z.string().uuid().nullable().optional(),
      expires_at: z.string().datetime().nullable().optional(),
    });
    const parsed = updateSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid customer update', issues: parsed.error.issues }, { status: 400 });
    const { id, ...updates } = parsed.data;

    // Verify ownership
    const existing = await query('SELECT organization_id FROM customers WHERE id = $1', [id]);
    if (!existing.rowCount) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (!scopeCheck(session, existing.rows[0].organization_id)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (updates.package_id) {
      const packageResult = await query(
        'SELECT id FROM packages WHERE id = $1 AND organization_id = $2',
        [updates.package_id, existing.rows[0].organization_id]
      );
      if (!packageResult.rowCount) return NextResponse.json({ error: 'Package not found in this organisation' }, { status: 400 });
    }

    const allowed: Array<keyof typeof updates> = ['full_name', 'phone', 'username', 'status', 'package_id', 'expires_at'];
    const sets: string[] = [];
    const params: unknown[] = [];
    for (const key of allowed) {
      if (updates[key] !== undefined) {
        params.push(updates[key]);
        sets.push(`${key} = $${params.length}`);
      }
    }
    if (sets.length === 0) return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    params.push(id);
    const res = await query(`UPDATE customers SET ${sets.join(', ')}, updated_at = now() WHERE id = $${params.length} RETURNING *`, params);
    return NextResponse.json({ customer: res.rows[0] });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const id = req.nextUrl.searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    const existing = await query('SELECT organization_id FROM customers WHERE id = $1', [id]);
    if (!existing.rowCount) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (!scopeCheck(session, existing.rows[0].organization_id)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await query('DELETE FROM customers WHERE id = $1', [id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}