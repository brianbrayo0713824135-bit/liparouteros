import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/lib/db';
import { hashRouterSecret } from '@/lib/security';
import { getPairingClientAddress, recordPairingAttempt } from '@/lib/router-pairing-rate-limit';

export const runtime = 'nodejs';

const verificationSchema = z.object({
  pairing_code: z.string().regex(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{26}$/i),
});

export async function POST(req: NextRequest) {
  let data: z.infer<typeof verificationSchema>;
  try {
    const parsed = verificationSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Enter the complete 26-character pairing code.' }, { status: 400 });
    }
    data = parsed.data;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON pairing request.' }, { status: 400 });
  }

  const address = getPairingClientAddress(req);
  if (!address) {
    return NextResponse.json({ error: 'Could not determine the client address for rate limiting.' }, { status: 503 });
  }

  const client = await getPool().connect();
  try {
    const attemptCount = await recordPairingAttempt(client, address);
    if (attemptCount > 10) {
      return NextResponse.json(
        { error: 'Too many pairing-code checks. Wait one minute before trying again.' },
        { status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } }
      );
    }

    const result = await client.query<{
      router_id: string;
      router_uid: string;
      name: string;
      location: string | null;
      description: string | null;
      deployment_type: string;
      installation_status: string;
      registration_status: string;
      expires_at: Date;
      consumed_at: Date | null;
      revoked_at: Date | null;
      pairing_status: string;
    }>(
      `SELECT r.id AS router_id, r.router_uid, r.name, r.location, r.description,
              r.deployment_type, r.registration_status, r.installation_status,
              pc.expires_at, pc.consumed_at, pc.revoked_at,
              r.pairing_status
       FROM router_pairing_codes pc
       JOIN routers r ON r.id = pc.router_id AND r.organization_id = pc.organization_id
       WHERE pc.code_hash = $1`,
      [hashRouterSecret(data.pairing_code.toUpperCase())]
    );
    if (!result.rowCount) {
      return NextResponse.json({ error: 'Pairing code was not found.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    }
    const pairing = result.rows[0];
    if (pairing.revoked_at) {
      return NextResponse.json({ error: 'Pairing code has been revoked.' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
    }
    if (pairing.consumed_at) {
      return NextResponse.json({ error: 'Pairing code has already been used.' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
    }
    if (new Date(pairing.expires_at).getTime() <= Date.now()) {
      return NextResponse.json({ error: 'Pairing code has expired.' }, { status: 410, headers: { 'Cache-Control': 'no-store' } });
    }
    if (pairing.pairing_status !== 'pending') {
      return NextResponse.json({ error: 'Router is no longer awaiting pairing.' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
    }

    return NextResponse.json({
      router: {
        id: pairing.router_id,
        router_uid: pairing.router_uid,
        name: pairing.name,
        location: pairing.location,
        description: pairing.description,
        deployment_type: pairing.deployment_type,
        registration_status: pairing.registration_status,
        installation_status: pairing.installation_status,
      },
      expires_at: pairing.expires_at,
      cloud_url: process.env.NEXT_PUBLIC_APP_URL || 'https://liparouteros.ispflow.co.ke',
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('Router pairing-code verification failed.', err);
    return NextResponse.json({ error: 'Pairing-code verification is temporarily unavailable.' }, { status: 500 });
  } finally {
    client.release();
  }
}
