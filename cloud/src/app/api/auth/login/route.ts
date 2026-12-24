import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { verifyPassword } from '@/lib/security';
import { getSessionCookieOptions, signSession } from '@/lib/auth';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = loginSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid email and password are required.' }, { status: 400 });
    }
    const email = parsed.data.email.trim().toLowerCase();
    const res = await query<{
      id: string;
      organization_id: string;
      email: string;
      password_hash: string;
      role: string;
      is_active: boolean;
    }>(
      `SELECT id, organization_id, email, password_hash, role, is_active
       FROM administrators
       WHERE email = $1
       LIMIT 1`,
      [email]
    );
    if (!res.rowCount || !res.rows[0].is_active) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }
    const user = res.rows[0];
    const ok = await verifyPassword(parsed.data.password, user.password_hash);
    if (!ok) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    await query('UPDATE administrators SET last_login_at = now() WHERE id = $1', [user.id]);

    const token = await signSession({
      userId: user.id,
      organizationId: user.organization_id,
      email: user.email,
      role: user.role,
    });
    const response = NextResponse.json({ ok: true, redirect: '/dashboard' });
    response.cookies.set({ ...getSessionCookieOptions(), value: token });
    return response;
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
