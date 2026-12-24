import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { hashRouterSecret, safeCompare } from '@/lib/security';

const syncSchema = z.object({
  router_uid: z.string().min(3).max(64),
  firmware_version: z.string().max(64).default('unknown'),
  wan_status: z.enum(['up', 'down', 'unknown']).default('up'),
  connected_users: z.number().int().nonnegative().default(0),
  hardware: z
    .object({
      manufacturer: z.string().max(64).optional(),
      model: z.string().max(128).optional(),
      cpu_arch: z.string().max(64).optional(),
      ram_mb: z.number().int().nonnegative().optional(),
      flash_free_kb: z.number().int().nonnegative().optional(),
      openwrt_version: z.string().max(64).optional(),
      openwrt_target: z.string().max(64).optional(),
      kernel_version: z.string().max(64).optional(),
      firewall_type: z.enum(['fw4', 'fw3', 'unknown']).optional(),
      recommended_profile: z.enum(['LITE', 'STANDARD', 'ADVANCED']).optional(),
      captive_portal: z.string().max(64).optional(),
    })
    .optional(),
  events: z
    .array(
      z.object({
        event_id: z.string().min(4).max(128),
        event_type: z.string().min(2).max(64),
        occurred_at: z.string().datetime().optional(),
        payload: z.record(z.unknown()).default({}),
      })
    )
    .max(200)
    .default([]),
});

/**
 * Outbound HTTPS sync endpoint called by OpenWrt routers.
 * Authenticates via `Authorization: Bearer <router_secret>`.
 */
export async function POST(req: NextRequest) {
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Missing router bearer token' }, { status: 401 });
  }
  const token = auth.slice(7).trim();
  const parsed = syncSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid sync payload', issues: parsed.error.issues }, { status: 400 });
  }

  const body = parsed.data;
  const routerRes = await query<{
    id: string;
    organization_id: string;
    config_version: number;
    desired_config: Record<string, unknown>;
    secret_hash: string;
  }>(
    `SELECT r.id, r.organization_id, r.config_version, r.desired_config, c.secret_hash
     FROM routers r
     JOIN router_credentials c ON c.router_id = r.id AND c.is_active = true
     WHERE r.router_uid = $1
     LIMIT 1`,
    [body.router_uid]
  );

  if (!routerRes.rowCount) {
    return NextResponse.json({ error: 'Router not registered' }, { status: 401 });
  }

  const router = routerRes.rows[0];
  if (!safeCompare(hashRouterSecret(token), router.secret_hash)) {
    return NextResponse.json({ error: 'Invalid router credentials' }, { status: 403 });
  }

  await query(
    `UPDATE routers
     SET status = 'online', wan_status = $1, connected_users = $2, firmware_version = $3,
         manufacturer = COALESCE($4, manufacturer),
         hardware_model = COALESCE($5, hardware_model),
         cpu_arch = COALESCE($6, cpu_arch),
         ram_mb = COALESCE($7, ram_mb),
         flash_free_kb = COALESCE($8, flash_free_kb),
         openwrt_version = COALESCE($9, openwrt_version),
         openwrt_target = COALESCE($10, openwrt_target),
         kernel_version = COALESCE($11, kernel_version),
         firewall_type = COALESCE($12, firewall_type),
         resource_profile = COALESCE($13, resource_profile),
         capabilities = COALESCE($14::jsonb, capabilities),
         last_seen_at = now(), updated_at = now()
     WHERE id = $15`,
    [
      body.wan_status,
      body.connected_users,
      body.firmware_version,
      body.hardware?.manufacturer ?? null,
      body.hardware?.model ?? null,
      body.hardware?.cpu_arch ?? null,
      body.hardware?.ram_mb ?? null,
      body.hardware?.flash_free_kb ?? null,
      body.hardware?.openwrt_version ?? null,
      body.hardware?.openwrt_target ?? null,
      body.hardware?.kernel_version ?? null,
      body.hardware?.firewall_type ?? null,
      body.hardware?.recommended_profile ?? null,
      body.hardware ? JSON.stringify(body.hardware) : null,
      router.id,
    ]
  );

  let processed = 0;
  for (const ev of body.events) {
    const ins = await query(
      `INSERT INTO router_events (organization_id, router_id, event_id, event_type, payload, occurred_at)
       VALUES ($1, $2, $3, $4, $5, COALESCE($6::timestamptz, now()))
       ON CONFLICT (event_id) DO NOTHING`,
      [router.organization_id, router.id, ev.event_id, ev.event_type, JSON.stringify(ev.payload), ev.occurred_at ?? null]
    );
    if (ins.rowCount) processed++;
  }

  await query(
    `INSERT INTO sync_records (router_id, sync_type, status, items_processed)
     VALUES ($1, 'heartbeat', 'ok', $2)`,
    [router.id, processed]
  );

  const vouchersRes = await query(
    `SELECT v.code, v.status, p.download_kbps, p.upload_kbps, p.duration_minutes, p.data_limit_mb
     FROM vouchers v
     JOIN packages p ON p.id = v.package_id
     WHERE v.organization_id = $1 AND v.status IN ('unused', 'active')
     ORDER BY v.created_at DESC
     LIMIT 250`,
    [router.organization_id]
  );

  return NextResponse.json({
    ok: true,
    server_time: new Date().toISOString(),
    config_version: router.config_version,
    desired_config: router.desired_config,
    events_accepted: processed,
    voucher_cache: vouchersRes.rows,
  });
}
