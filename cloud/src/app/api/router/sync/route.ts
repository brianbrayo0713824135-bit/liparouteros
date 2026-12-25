import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool, query } from '@/lib/db';
import { hashRouterSecret, safeCompare } from '@/lib/security';

const syncSchema = z.object({
  router_uid: z.string().min(3).max(64),
  device_id: z.string().uuid().optional(),
  firmware_version: z.string().max(64).optional(),
  firmware_build_id: z.string().max(128).optional(),
  agent_version: z.string().max(64).optional(),
  agent_build_id: z.string().max(128).optional(),
  wan_status: z.enum(['up', 'down', 'unknown']).optional(),
  connected_users: z.number().int().nonnegative().nullable().optional(),
  telemetry: z.object({
    cpu_percent: z.number().min(0).max(100).nullable().optional(),
    memory_total_mb: z.number().int().nonnegative().nullable().optional(),
    memory_used_mb: z.number().int().nonnegative().nullable().optional(),
    storage_total_mb: z.number().int().nonnegative().nullable().optional(),
    storage_used_mb: z.number().int().nonnegative().nullable().optional(),
    uptime_seconds: z.number().int().nonnegative().nullable().optional(),
    wan_rx_bytes: z.number().int().nonnegative().nullable().optional(),
    wan_tx_bytes: z.number().int().nonnegative().nullable().optional(),
    hotspot_sessions: z.number().int().nonnegative().nullable().optional(),
    pppoe_sessions: z.number().int().nonnegative().nullable().optional(),
  }).optional(),
  hardware: z
    .object({
      manufacturer: z.string().max(64).optional(),
      model: z.string().max(128).optional(),
      hardware_revision: z.string().max(64).optional(),
      serial_number: z.string().max(128).nullable().optional(),
      management_mac: z.string().max(32).nullable().optional(),
      cpu_arch: z.string().max(64).optional(),
      ram_mb: z.number().int().nonnegative().optional(),
      flash_free_kb: z.number().int().nonnegative().optional(),
      openwrt_version: z.string().max(64).optional(),
      openwrt_target: z.string().max(64).optional(),
      openwrt_subtarget: z.string().max(64).optional(),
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
        payload: z.record(z.string(), z.unknown()).default({}),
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
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON sync payload' }, { status: 400 });
  }
  const parsed = syncSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid sync payload', issues: parsed.error.issues }, { status: 400 });
  }

  const body = parsed.data;
  const routerRes = await query<{
    id: string;
    organization_id: string;
    device_id: string | null;
    pairing_status: string;
    installation_status: string;
    config_version: number;
    desired_config: Record<string, unknown>;
    secret_hash: string;
  }>(
    `SELECT r.id, r.organization_id, r.device_id, r.pairing_status,
            r.installation_status,
            r.config_version, r.desired_config, c.secret_hash
     FROM routers r
     JOIN router_credentials c ON c.router_id = r.id AND c.is_active = true
     WHERE r.router_uid = $1 AND r.pairing_status = 'paired'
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
  if (router.device_id && body.device_id !== router.device_id) {
    return NextResponse.json({ error: 'Device identity does not match the paired router.' }, { status: 403 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE routers
     SET status = 'online', wan_status = COALESCE($1, wan_status),
         installation_status = CASE
           WHEN $32 = 'PAIRING_COMPLETED' THEN 'FIRST_HEARTBEAT_RECEIVED'
           WHEN $32 = 'FIRST_HEARTBEAT_RECEIVED' THEN 'ACTIVE'
           ELSE $32
         END,
         connected_users = COALESCE($2, connected_users),
         firmware_version = COALESCE($3, firmware_version),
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
         hardware_revision = COALESCE($15, hardware_revision),
         serial_number = COALESCE($16, serial_number),
         management_mac = COALESCE($17, management_mac),
         openwrt_subtarget = COALESCE($18, openwrt_subtarget),
         agent_version = COALESCE($19, agent_version),
         agent_build_id = COALESCE($20, agent_build_id),
         firmware_build_id = COALESCE($21, firmware_build_id),
         cpu_percent = COALESCE($22, cpu_percent),
         memory_total_mb = COALESCE($23, memory_total_mb),
         memory_used_mb = COALESCE($24, memory_used_mb),
         storage_total_mb = COALESCE($25, storage_total_mb),
         storage_used_mb = COALESCE($26, storage_used_mb),
         uptime_seconds = COALESCE($27, uptime_seconds),
         wan_rx_bytes = COALESCE($28, wan_rx_bytes),
         wan_tx_bytes = COALESCE($29, wan_tx_bytes),
         hotspot_sessions = COALESCE($30, hotspot_sessions),
         pppoe_sessions = COALESCE($31, pppoe_sessions),
         last_seen_at = now(), updated_at = now()
     WHERE id = $33 AND organization_id = $34`,
      [
        body.wan_status ?? null,
        body.connected_users ?? null,
        body.firmware_version ?? null,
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
        body.hardware?.hardware_revision ?? null,
        body.hardware?.serial_number ?? null,
        body.hardware?.management_mac ?? null,
        body.hardware?.openwrt_subtarget ?? null,
        body.agent_version ?? null,
        body.agent_build_id ?? null,
        body.firmware_build_id ?? null,
        body.telemetry?.cpu_percent ?? null,
        body.telemetry?.memory_total_mb ?? null,
        body.telemetry?.memory_used_mb ?? null,
        body.telemetry?.storage_total_mb ?? null,
        body.telemetry?.storage_used_mb ?? null,
        body.telemetry?.uptime_seconds ?? null,
        body.telemetry?.wan_rx_bytes ?? null,
        body.telemetry?.wan_tx_bytes ?? null,
        body.telemetry?.hotspot_sessions ?? null,
        body.telemetry?.pppoe_sessions ?? null,
        router.installation_status,
        router.id,
        router.organization_id,
      ]
    );

    let processed = 0;
    let rejected = 0;
    for (const ev of body.events) {
      const ins = await client.query(
        `INSERT INTO router_events (organization_id, router_id, event_id, event_type, payload, occurred_at)
       VALUES ($1, $2, $3, $4, $5, COALESCE($6::timestamptz, to_timestamp($7), now()))
       ON CONFLICT (event_id) DO NOTHING`,
        [
          router.organization_id,
          router.id,
          ev.event_id,
          ev.event_type,
          JSON.stringify(ev.payload),
          ev.occurred_at ?? null,
          typeof ev.payload.redeemed_at === 'number' ? ev.payload.redeemed_at : null,
        ]
      );
      if (!ins.rowCount) continue;
      processed++;

      if (ev.event_type === 'voucher_redeemed') {
        const code = typeof ev.payload.code === 'string' ? ev.payload.code.toUpperCase() : '';
        const mac = typeof ev.payload.mac === 'string' ? ev.payload.mac.toLowerCase() : '';
        const ip = typeof ev.payload.ip === 'string' ? ev.payload.ip : null;
        const redeemedAt = typeof ev.payload.redeemed_at === 'number' && Number.isSafeInteger(ev.payload.redeemed_at)
          ? ev.payload.redeemed_at
          : Math.floor(Date.now() / 1000);
        let rejectionReason: string | null = null;

        if (!/^[A-Z0-9]{6,20}$/.test(code) || !/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/.test(mac)) {
          rejectionReason = 'Invalid voucher code or client MAC.';
        } else {
          const voucherResult = await client.query<{
            id: string;
            status: string;
            bound_mac: string | null;
            expires_at: Date | null;
            duration_minutes: number;
            service_type: string;
          }>(
            `SELECT v.id, v.status, v.bound_mac, v.expires_at,
                    p.duration_minutes, p.service_type
             FROM vouchers v
             JOIN packages p ON p.id = v.package_id AND p.organization_id = v.organization_id
             WHERE v.code = $1 AND v.organization_id = $2 AND v.sold_at IS NOT NULL
             FOR UPDATE OF v`,
            [code, router.organization_id]
          );
          if (!voucherResult.rowCount) {
            rejectionReason = 'Voucher is not owned by this organization.';
          } else {
            const voucher = voucherResult.rows[0];
            if (voucher.service_type !== 'hotspot') {
              rejectionReason = 'Voucher is not a hotspot voucher.';
            } else if (voucher.status === 'unused') {
              const expiresAt = voucher.expires_at ? new Date(voucher.expires_at).getTime() : null;
              if (expiresAt !== null && expiresAt <= redeemedAt * 1000) {
                await client.query(`UPDATE vouchers SET status = 'expired' WHERE id = $1`, [voucher.id]);
                rejectionReason = 'Voucher expired before it was redeemed.';
              } else {
                const activation = await client.query(
                  `UPDATE vouchers
                   SET status = 'active', activated_at = to_timestamp($1),
                       expires_at = to_timestamp($1) + make_interval(mins => $2),
                       router_id = $3, bound_mac = $4
                   WHERE id = $5 AND organization_id = $6 AND status = 'unused'
                   RETURNING id`,
                  [redeemedAt, voucher.duration_minutes, router.id, mac, voucher.id, router.organization_id]
                );
                if (activation.rowCount) {
                  await client.query(
                    `INSERT INTO sessions (
                       organization_id, router_id, voucher_id, mac_address, ip_address, status, started_at
                     ) VALUES ($1, $2, $3, $4, $5, 'active', to_timestamp($6))`,
                    [router.organization_id, router.id, voucher.id, mac, ip, redeemedAt]
                  );
                } else {
                  rejectionReason = 'Voucher was redeemed concurrently.';
                }
              }
            } else if (voucher.status === 'active' && voucher.bound_mac === mac) {
              const activeSession = await client.query(
                `SELECT id FROM sessions
                 WHERE voucher_id = $1 AND router_id = $2 AND status = 'active'
                 LIMIT 1`,
                [voucher.id, router.id]
              );
              if (!activeSession.rowCount) rejectionReason = 'Voucher has already been consumed.';
            } else {
              rejectionReason = 'Voucher is already used or unavailable.';
            }
          }
        }

        const outcome = rejectionReason
          ? { accepted: false, reason: rejectionReason }
          : { accepted: true };
        await client.query(
          `UPDATE router_events SET payload = payload || jsonb_build_object('_sync', $1::jsonb)
           WHERE event_id = $2 AND router_id = $3`,
          [JSON.stringify(outcome), ev.event_id, router.id]
        );
        if (rejectionReason) rejected++;
      }
    }

    await client.query(
      `INSERT INTO sync_records (router_id, sync_type, status, items_processed)
     VALUES ($1, 'heartbeat', 'ok', $2)`,
      [router.id, processed]
    );

    const vouchersRes = await client.query(
      `SELECT v.code, v.status, v.bound_mac,
              EXTRACT(EPOCH FROM v.activated_at)::bigint AS activated_at,
              EXTRACT(EPOCH FROM v.expires_at)::bigint AS expires_at,
              p.download_kbps, p.upload_kbps, p.duration_minutes, p.data_limit_mb, p.service_type
     FROM vouchers v
     JOIN packages p ON p.id = v.package_id AND p.organization_id = v.organization_id
     WHERE v.organization_id = $1 AND v.sold_at IS NOT NULL
       AND v.status IN ('unused', 'active')
     ORDER BY v.created_at DESC
     LIMIT 250`,
      [router.organization_id]
    );
    await client.query('COMMIT');

    return NextResponse.json({
      ok: true,
      server_time: new Date().toISOString(),
      config_version: router.config_version,
      desired_config: router.desired_config,
      events_accepted: processed,
      events_rejected: rejected,
      voucher_cache: vouchersRes.rows,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Router synchronization failed.', err);
    return NextResponse.json({ error: 'Router synchronization failed.' }, { status: 500 });
  } finally {
    client.release();
  }
}
