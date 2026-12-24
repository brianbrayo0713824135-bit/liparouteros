import { NextResponse } from 'next/server';
import { getSessionCookieOptions } from '@/lib/auth';

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set({ ...getSessionCookieOptions(), value: '', maxAge: 0 });
  return res;
}
