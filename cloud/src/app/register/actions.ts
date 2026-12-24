'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getPool } from '@/lib/db';
import { hashPassword } from '@/lib/security';
import { getSessionCookieOptions, signSession } from '@/lib/auth';
import { cookies } from 'next/headers';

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

export async function registerAction(formData: FormData) {
  const parsed = registerSchema.safeParse({
    business_name: formData.get('business_name'),
    owner_name: formData.get('owner_name'),
    email: formData.get('email'),
    phone: formData.get('phone') || undefined,
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return { error: 'Invalid registration details' };
  }
  const { business_name, owner_name, email, password } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  const client = await getPool().connect();
  let orgId: string;
  let adminId: string;
  let adminRole: string;
  try {
    await client.query('BEGIN');

    const existing = await client.query('SELECT id FROM administrators WHERE email = $1', [normalizedEmail]);
    if (existing.rowCount) {
      await client.query('ROLLBACK');
      return { error: 'An account with this email already exists.' };
    }

    const orgRes = await client.query<{ id: string }>(
      `INSERT INTO organizations (name, slug) VALUES ($1, $2) RETURNING id`,
      [business_name.trim(), slugify(business_name)]
    );
    orgId = orgRes.rows[0].id;
    const passwordHash = await hashPassword(password);

    const adminRes = await client.query<{ id: string; role: string }>(
      `INSERT INTO administrators (organization_id, email, full_name, password_hash, role)
       VALUES ($1, $2, $3, $4, 'admin')
       RETURNING id, role`,
      [orgId, normalizedEmail, owner_name.trim(), passwordHash]
    );
    adminId = adminRes.rows[0].id;
    adminRole = adminRes.rows[0].role;

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return { error: (err as Error).message };
  } finally {
    client.release();
  }

  const token = await signSession({
    userId: adminId,
    organizationId: orgId,
    email: normalizedEmail,
    role: adminRole,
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

  redirect('/dashboard');
}