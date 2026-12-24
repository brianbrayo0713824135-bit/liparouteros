'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { query } from '@/lib/db';
import { verifyPassword } from '@/lib/security';
import { getSessionCookieOptions, signSession } from '@/lib/auth';
import { cookies } from 'next/headers';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function loginAction(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return { error: 'Valid email and password are required.' };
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
    return { error: 'Invalid email or password.' };
  }
  const user = res.rows[0];
  const ok = await verifyPassword(parsed.data.password, user.password_hash);
  if (!ok) {
    return { error: 'Invalid email or password.' };
  }

  await query('UPDATE administrators SET last_login_at = now() WHERE id = $1', [user.id]);

  const token = await signSession({
    userId: user.id,
    organizationId: user.organization_id,
    email: user.email,
    role: user.role,
  });

  const cookieStore = await cookies();
  const opts = getSessionCookieOptions();
  cookieStore.set(opts.name, token, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
    maxAge: opts.maxAge,
  });

const rawNext = formData.get('next');
  const next = typeof rawNext === 'string' && rawNext.startsWith('/') && !rawNext.startsWith('//')
    ? rawNext
    : '/dashboard';

  redirect(next);
}