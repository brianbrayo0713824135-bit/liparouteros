import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool, query } from '@/lib/db';
import { generateRouterSecret } from '@/lib/security';
import { getSessionFromCookies } from '@/lib/auth';

const createRouterSchema = z.object({
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().max(200).optional().nullable(),
  hardware_model: z.string().trim().min(2).max(128).default('unknown'),
});

export async function GET() {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const result = await query(
      `SELECT id, router_uid, name, location, hardware_model, manufacturer, firmware_version,
              status, wan_status, connected_users, last_seen_at, config_version,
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

  const parsed = createRouterSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid router details', issues: parsed.error.issues }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    const routerUid = `LPR${randomBytes(8).toString('hex').toUpperCase()}`;
    const credential = generateRouterSecret();
    await client.query('BEGIN');
    const routerResult = await client.query(
      `INSERT INTO routers (organization_id, router_uid, name, location, hardware_model)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, router_uid, name, location, hardware_model, status, created_at`,
      [session.organizationId, routerUid, parsed.data.name, parsed.data.location ?? null, parsed.data.hardware_model]
    );
    const router = routerResult.rows[0];
    await client.query(
      `INSERT INTO router_credentials (router_id, key_prefix, secret_hash)
       VALUES ($1, $2, $3)`,
      [router.id, credential.prefix, credential.hash]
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
        secret: credential.secret,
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
