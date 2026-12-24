import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { getSessionFromCookies } from '@/lib/auth';

const packageSchema = z.object({
  organization_id: z.string().uuid(),
  name: z.string().min(2).max(80),
  price_ksh: z.number().nonnegative(),
  download_kbps: z.number().int().positive(),
  upload_kbps: z.number().int().positive(),
  duration_minutes: z.number().int().positive(),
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
    const orgId = req.nextUrl.searchParams.get('organization_id') || session.organizationId;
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
    if (p.organization_id !== session.organizationId && session.role !== 'platform_owner') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const res = await query(
      `INSERT INTO packages (
        organization_id, name, price_ksh, download_kbps, upload_kbps,
        duration_minutes, data_limit_mb, fup_threshold_mb, fup_speed_kbps,
        validity_days, is_active
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING *`,
      [
        p.organization_id,
        p.name,
        p.price_ksh,
        p.download_kbps,
        p.upload_kbps,
        p.duration_minutes,
        p.data_limit_mb ?? null,
        p.fup_threshold_mb ?? null,
        p.fup_speed_kbps ?? null,
        p.validity_days,
        p.is_active,
      ]
    );
    return NextResponse.json({ package: res.rows[0] }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
