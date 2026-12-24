import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/lib/db';
import { hashPassword } from '@/lib/security';
import { getSessionCookieOptions, signSession } from '@/lib/auth';

const registerSchema = z.object({
  business_name: z.string().min(2).max(120),
  owner_name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().min(9).max(20).optional(),
  password: z.string().min(8).max(128),
});

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 48) +
    '-' +
    Math.random().toString(36).slice(2, 6)
  );
}

export async function POST(req: NextRequest) {
  let client;
  try {
    const parsed = registerSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid registration details', issues: parsed.error.issues }, { status: 400 });
    }
    const { business_name, owner_name, email, password } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();

    client = await getPool().connect();
    await client.query('BEGIN');

    const existing = await client.query('SELECT id FROM administrators WHERE email = $1', [normalizedEmail]);
    if (existing.rowCount) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const orgRes = await client.query<{ id: string }>(
      `INSERT INTO organizations (name, slug) VALUES ($1, $2) RETURNING id`,
      [business_name.trim(), slugify(business_name)]
    );
    const orgId = orgRes.rows[0].id;
    const passwordHash = await hashPassword(password);

    const adminRes = await client.query<{ id: string; role: string }>(
      `INSERT INTO administrators (organization_id, email, full_name, password_hash, role)
       VALUES ($1, $2, $3, $4, 'admin')
       RETURNING id, role`,
      [orgId, normalizedEmail, owner_name.trim(), passwordHash]
    );

    await client.query('COMMIT');

    const token = await signSession({
      userId: adminRes.rows[0].id,
      organizationId: orgId,
      email: normalizedEmail,
      role: adminRes.rows[0].role,
    });

    const res = NextResponse.json(
      { ok: true, organization_id: orgId, redirect: '/dashboard' },
      { status: 201 }
    );
    res.cookies.set({ ...getSessionCookieOptions(), value: token });
    return res;
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  } finally {
    client?.release();
  }
}
