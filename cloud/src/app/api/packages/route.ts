import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { getSessionFromCookies } from '@/lib/auth';

const packageSchema = z.object({
  organization_id: z.string().uuid().optional(),
  name: z.string().min(2).max(80),
  price_ksh: z.number().nonnegative(),
  download_kbps: z.number().int().positive(),
  upload_kbps: z.number().int().positive(),
  duration_minutes: z.number().int().positive(),
  service_type: z.enum(['hotspot', 'pppoe']).default('hotspot'),
  data_limit_mb: z.number().int().positive().nullable().optional(),
  fup_threshold_mb: z.number().int().positive().nullable().optional(),
  fup_speed_kbps: z.number().int().positive().nullable().optional(),
  validity_days: z.number().int().positive().default(30),
  is_active: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const requestedOrgId = req.nextUrl.searchParams.get('organization_id');
    const orgId = requestedOrgId || session.organizationId;
    if (orgId !== session.organizationId && session.role !== 'platform_owner') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const res = await query('SELECT * FROM packages WHERE organization_id = $1 ORDER BY price_ksh ASC, created_at DESC', [orgId]);
    return NextResponse.json({ packages: res.rows });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const parsed = packageSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid package data', issues: parsed.error.issues }, { status: 400 });
    }
    const p = parsed.data;
    const orgId = p.organization_id || session.organizationId;
    if (orgId !== session.organizationId && session.role !== 'platform_owner') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const res = await query(
      `INSERT INTO packages (
        organization_id, name, price_ksh, download_kbps, upload_kbps,
        duration_minutes, service_type, data_limit_mb, fup_threshold_mb, fup_speed_kbps,
        validity_days, is_active
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      RETURNING *`,
      [
        orgId,
        p.name,
        p.price_ksh,
        p.download_kbps,
        p.upload_kbps,
        p.duration_minutes,
        p.service_type,
        p.data_limit_mb ?? null,
        p.fup_threshold_mb ?? null,
        p.fup_speed_kbps ?? null,
        p.validity_days,
        p.is_active,
      ]
    );
    return NextResponse.json({ package: res.rows[0] }, { status: 201 });
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      return NextResponse.json({ error: 'A package with this name already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

const packageUpdateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(2).max(80).optional(),
  price_ksh: z.number().nonnegative().optional(),
  download_kbps: z.number().int().positive().optional(),
  upload_kbps: z.number().int().positive().optional(),
  duration_minutes: z.number().int().positive().optional(),
  service_type: z.enum(['hotspot', 'pppoe']).optional(),
  data_limit_mb: z.number().int().positive().nullable().optional(),
  fup_threshold_mb: z.number().int().positive().nullable().optional(),
  fup_speed_kbps: z.number().int().positive().nullable().optional(),
  validity_days: z.number().int().positive().optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const parsed = packageUpdateSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid package data', issues: parsed.error.issues }, { status: 400 });

    const { id, ...updates } = parsed.data;
    const fields = Object.entries(updates).filter(([, value]) => value !== undefined);
    if (fields.length === 0) return NextResponse.json({ error: 'No fields to update' }, { status: 400 });

    const values: unknown[] = [];
    const setters = fields.map(([field, value]) => {
      values.push(value);
      return `${field} = $${values.length}`;
    });
    values.push(id, session.organizationId);
    const result = await query(
      `UPDATE packages SET ${setters.join(', ')}, updated_at = now()
       WHERE id = $${values.length - 1} AND organization_id = $${values.length}
       RETURNING *`,
      values
    );
    if (!result.rowCount) return NextResponse.json({ error: 'Package not found' }, { status: 404 });
    return NextResponse.json({ package: result.rows[0] });
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      return NextResponse.json({ error: 'A package with this name already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const id = req.nextUrl.searchParams.get('id');
    if (!id || !z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: 'Valid package id required' }, { status: 400 });
    }
    const result = await query(
      'DELETE FROM packages WHERE id = $1 AND organization_id = $2 RETURNING id',
      [id, session.organizationId]
    );
    if (!result.rowCount) return NextResponse.json({ error: 'Package not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if ((err as { code?: string }).code === '23503') {
      return NextResponse.json({ error: 'Package is assigned to existing vouchers and cannot be deleted.' }, { status: 409 });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
