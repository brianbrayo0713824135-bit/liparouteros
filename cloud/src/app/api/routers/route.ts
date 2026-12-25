import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool, query } from '@/lib/db';
import { generatePairingCode } from '@/lib/security';
import { getSessionFromCookies } from '@/lib/auth';

const createRouterSchema = z.object({
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().max(200).optional().nullable(),
  description: z.string().trim().max(1000).optional().nullable(),
  site_contact: z.string().trim().max(200).optional().nullable(),
  deployment_type: z.enum(['hotspot', 'pppoe', 'mixed', 'unspecified']).default('unspecified'),
  hardware_model: z.string().trim().min(2).max(128).default('unknown'),
});

export async function GET() {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const result = await query(
      `SELECT id, router_uid, name, location, description, site_contact, deployment_type,
              registration_status,
              installation_status, hardware_model, manufacturer, firmware_version,
              CASE WHEN status = 'maintenance' THEN status
                   WHEN pairing_status = 'paired' AND last_seen_at > now() - interval '90 seconds' THEN 'online'
                   ELSE 'offline' END AS status,
              pairing_status, hardware_revision, serial_number, management_mac,
              agent_version, agent_build_id, firmware_build_id, openwrt_subtarget,
              wan_status, connected_users, last_seen_at, config_version,
              cpu_arch, ram_mb, flash_free_kb, openwrt_version, openwrt_target,
              kernel_version, firewall_type, resource_profile, capabilities, created_at
       FROM routers
       WHERE organization_id = $1
       ORDER BY name ASC`,
      [session.organizationId]
    );
    return NextResponse.json({ routers: result.rows });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON router request' }, { status: 400 });
  }
  const parsed = createRouterSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid router details', issues: parsed.error.issues }, { status: 400 });
  }

  if (session.role === 'operator') {
    return NextResponse.json({ error: 'Administrator access is required to pair routers.' }, { status: 403 });
  }

  const client = await getPool().connect();
  try {
    const routerUid = `LPR${randomBytes(8).toString('hex').toUpperCase()}`;
    const pairingCode = generatePairingCode();
    await client.query('BEGIN');
    const routerResult = await client.query(
      `INSERT INTO routers (
         organization_id, router_uid, name, location, description, site_contact,
           deployment_type, hardware_model, pairing_status, installation_status, registration_status
       )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', 'PAIRING_CODE_ISSUED', 'registered')
       RETURNING id, router_uid, name, location, description, site_contact, deployment_type,
                   registration_status, installation_status, hardware_model, status, pairing_status, created_at`,
      [
        session.organizationId,
        routerUid,
        parsed.data.name,
        parsed.data.location ?? null,
        parsed.data.description ?? null,
        parsed.data.site_contact ?? null,
        parsed.data.deployment_type,
        parsed.data.hardware_model,
      ]
    );
    const router = routerResult.rows[0];
    const codeResult = await client.query<{ expires_at: Date }>(
      `INSERT INTO router_pairing_codes (organization_id, router_id, code_hash, expires_at, created_by)
       VALUES ($1, $2, $3, now() + interval '15 minutes', $4)
       RETURNING expires_at`,
      [session.organizationId, router.id, pairingCode.hash, session.userId]
    );
    await client.query(
      `INSERT INTO audit_logs (organization_id, actor_id, action, entity_type, entity_id)
       VALUES ($1, $2, 'router.registered', 'router', $3)`,
      [session.organizationId, session.userId, router.id]
    );
    await client.query('COMMIT');
    return NextResponse.json({
      router,
      pairing: {
        router_uid: routerUid,
        router_id: router.id,
        router_name: router.name,
        location: router.location,
        code: pairingCode.code,
        expires_at: codeResult.rows[0].expires_at,
        cloud_url: process.env.NEXT_PUBLIC_APP_URL || 'https://liparouteros.ispflow.co.ke',
      },
    }, { status: 201 });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if ((err as { code?: string }).code === '23505') {
      return NextResponse.json({ error: 'Router identifier collision. Please retry.' }, { status: 409 });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  } finally {
    client.release();
  }
}
