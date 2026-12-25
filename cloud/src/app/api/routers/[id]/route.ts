import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/db';
import { getSessionFromCookies } from '@/lib/auth';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Invalid router id' }, { status: 400 });

    const routerResult = await query(
      `SELECT id, router_uid, name, location, description, site_contact, deployment_type,
              registration_status,
              installation_status, hardware_model, manufacturer, firmware_version,
              CASE WHEN status = 'maintenance' THEN status
                   WHEN pairing_status = 'paired' AND last_seen_at > now() - interval '90 seconds' THEN 'online'
                   ELSE 'offline' END AS status,
              pairing_status, hardware_revision, serial_number, management_mac,
              firmware_build_id, agent_version, agent_build_id, cpu_percent,
              memory_total_mb, memory_used_mb, storage_total_mb, storage_used_mb,
              uptime_seconds, wan_rx_bytes, wan_tx_bytes, hotspot_sessions, pppoe_sessions,
              wan_status, connected_users, last_seen_at, config_version, desired_config,
              cpu_arch, ram_mb, flash_free_kb, openwrt_version, openwrt_target,
              openwrt_subtarget, kernel_version, firewall_type, resource_profile, capabilities, created_at
       FROM routers WHERE id = $1 AND organization_id = $2`,
      [id, session.organizationId]
    );
    if (!routerResult.rowCount) return NextResponse.json({ error: 'Router not found' }, { status: 404 });

    const [events, syncs] = await Promise.all([
      query(
        `SELECT event_id, event_type, payload, occurred_at, received_at
         FROM router_events WHERE router_id = $1
         ORDER BY occurred_at DESC LIMIT 50`,
        [id]
      ),
      query(
        `SELECT sync_type, status, items_processed, error_message, created_at
         FROM sync_records WHERE router_id = $1
         ORDER BY created_at DESC LIMIT 20`,
        [id]
      ),
    ]);
    return NextResponse.json({ router: routerResult.rows[0], events: events.rows, syncs: syncs.rows });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

const updateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  location: z.string().trim().max(200).nullable().optional(),
  desired_config: z.record(z.string(), z.unknown()).optional(),
});

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Invalid router id' }, { status: 400 });
    const parsed = updateSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid router update', issues: parsed.error.issues }, { status: 400 });

    const entries = Object.entries(parsed.data).filter(([, value]) => value !== undefined);
    if (!entries.length) return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    const values: unknown[] = [];
    const setters = entries.map(([key, value]) => {
      values.push(key === 'desired_config' ? JSON.stringify(value) : value);
      return key === 'desired_config'
        ? `${key} = $${values.length}::jsonb, config_version = config_version + 1`
        : `${key} = $${values.length}`;
    });
    values.push(id, session.organizationId);
    const result = await query(
      `UPDATE routers SET ${setters.join(', ')}, updated_at = now()
       WHERE id = $${values.length - 1} AND organization_id = $${values.length}
       RETURNING id, router_uid, name, location, status, desired_config, config_version`,
      values
    );
    if (!result.rowCount) return NextResponse.json({ error: 'Router not found' }, { status: 404 });
    await query(
      `INSERT INTO audit_logs (organization_id, actor_id, action, entity_type, entity_id)
       VALUES ($1, $2, 'router.updated', 'router', $3)`,
      [session.organizationId, session.userId, id]
    );
    return NextResponse.json({ router: result.rows[0] });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
