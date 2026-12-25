import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/lib/db';
import { generateRouterSecret, hashRouterSecret } from '@/lib/security';
import { getPairingClientAddress, recordPairingAttempt } from '@/lib/router-pairing-rate-limit';

const pairingSchema = z.object({
  pairing_code: z.string().regex(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{26}$/i),
  device_id: z.string().uuid(),
  manufacturer: z.string().trim().min(1).max(64).default('unknown'),
  model: z.string().trim().min(1).max(128).default('unknown'),
  hardware_revision: z.string().trim().min(1).max(64).default('unknown'),
  serial_number: z.string().trim().max(128).nullable().optional(),
  management_mac: z.string().regex(/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i).nullable().optional(),
  cpu_arch: z.string().trim().min(1).max(64).default('unknown'),
  openwrt_target: z.string().trim().min(1).max(64).default('unknown'),
  openwrt_subtarget: z.string().trim().min(1).max(64).default('unknown'),
  ram_mb: z.number().int().nonnegative().nullable().optional(),
  flash_free_kb: z.number().int().nonnegative().nullable().optional(),
  openwrt_version: z.string().trim().min(1).max(64).default('unknown'),
  kernel_version: z.string().trim().min(1).max(64).default('unknown'),
  firmware_version: z.string().trim().min(1).max(64).default('unknown'),
  firmware_build_id: z.string().trim().min(1).max(128).default('unknown'),
  agent_version: z.string().trim().min(1).max(64).default('unknown'),
  agent_build_id: z.string().trim().min(1).max(128).default('unknown'),
});

export async function POST(req: NextRequest) {
  let data: z.infer<typeof pairingSchema>;
  try {
    const parsed = pairingSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid router pairing request', issues: parsed.error.issues }, { status: 400 });
    }
    data = parsed.data;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON pairing request' }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    const address = getPairingClientAddress(req);
    if (!address) {
      return NextResponse.json({ error: 'Could not determine the client address for rate limiting.' }, { status: 503 });
    }
    const attemptCount = await recordPairingAttempt(client, address);
    if (attemptCount > 10) {
      return NextResponse.json(
        { error: 'Too many pairing attempts. Wait one minute before trying again.' },
        { status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } }
      );
    }
    await client.query('BEGIN');
    const codeResult = await client.query<{
      id: string;
      router_id: string;
      organization_id: string;
      existing_device_id: string | null;
      pairing_status: string;
    }>(
      `SELECT pc.id, pc.router_id, pc.organization_id,
              r.device_id AS existing_device_id, r.pairing_status
       FROM router_pairing_codes pc
       JOIN routers r ON r.id = pc.router_id AND r.organization_id = pc.organization_id
       WHERE pc.code_hash = $1 AND pc.consumed_at IS NULL
         AND pc.revoked_at IS NULL AND pc.expires_at > now()
       FOR UPDATE OF pc, r`,
      [hashRouterSecret(data.pairing_code.toUpperCase())]
    );
    if (!codeResult.rowCount) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Pairing code is invalid, expired, or already used.' }, { status: 410 });
    }

    const pairing = codeResult.rows[0];
    if (pairing.pairing_status !== 'pending') {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Router is not awaiting pairing.' }, { status: 409 });
    }
    if (pairing.existing_device_id && pairing.existing_device_id !== data.device_id) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'This router is already bound to a different device identity.' }, { status: 409 });
    }

    const existingDevice = await client.query(
      'SELECT id FROM routers WHERE device_id = $1 AND id <> $2 LIMIT 1',
      [data.device_id, pairing.router_id]
    );
    if (existingDevice.rowCount) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Device identity is already assigned to another router.' }, { status: 409 });
    }

    const credential = generateRouterSecret();
    const routerResult = await client.query<{ router_uid: string }>(
      `UPDATE routers
       SET device_id = $1, manufacturer = $2, hardware_model = $3,
           hardware_revision = $4, serial_number = $5, management_mac = $6,
           cpu_arch = $7, openwrt_target = $8, openwrt_subtarget = $9,
           ram_mb = $10, flash_free_kb = $11, openwrt_version = $12,
           kernel_version = $13, firmware_version = $14, firmware_build_id = $15,
           agent_version = $16, agent_build_id = $17,
           pairing_status = 'paired', installation_status = 'PAIRING_COMPLETED',
           status = 'offline', wan_status = 'unknown',
           updated_at = now()
       WHERE id = $18 AND organization_id = $19
       RETURNING router_uid`,
      [
        data.device_id,
        data.manufacturer,
        data.model,
        data.hardware_revision,
        data.serial_number ?? null,
        data.management_mac?.toLowerCase() ?? null,
        data.cpu_arch,
        data.openwrt_target,
        data.openwrt_subtarget,
        data.ram_mb ?? null,
        data.flash_free_kb ?? null,
        data.openwrt_version,
        data.kernel_version,
        data.firmware_version,
        data.firmware_build_id,
        data.agent_version,
        data.agent_build_id,
        pairing.router_id,
        pairing.organization_id,
      ]
    );
    if (!routerResult.rowCount) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Pending router record was not found.' }, { status: 404 });
    }

    await client.query(
      `INSERT INTO router_credentials (router_id, key_prefix, secret_hash)
       VALUES ($1, $2, $3)`,
      [pairing.router_id, credential.prefix, credential.hash]
    );
    await client.query(
      `UPDATE router_pairing_codes SET consumed_at = now(), device_id = $1
       WHERE id = $2 AND consumed_at IS NULL`,
      [data.device_id, pairing.id]
    );
    await client.query(
      `INSERT INTO audit_logs (organization_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'router.paired', 'router', $2, $3::jsonb)`,
      [
        pairing.organization_id,
        pairing.router_id,
        JSON.stringify({ device_id: data.device_id, credential_prefix: credential.prefix }),
      ]
    );
    await client.query('COMMIT');

    return NextResponse.json({
      router_uid: routerResult.rows[0].router_uid,
      router_id: pairing.router_id,
      router_secret: credential.secret,
      cloud_url: process.env.NEXT_PUBLIC_APP_URL || 'https://liparouteros.ispflow.co.ke',
      heartbeat_interval_seconds: 30,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if ((err as { code?: string }).code === '23505') {
      return NextResponse.json({ error: 'Device identity or pairing credential already exists.' }, { status: 409 });
    }
    console.error('Router pairing failed.', err);
    return NextResponse.json({ error: 'Router pairing failed.' }, { status: 500 });
  } finally {
    client.release();
  }
}
