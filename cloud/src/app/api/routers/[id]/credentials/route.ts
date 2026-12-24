import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/lib/db';
import { generateRouterSecret } from '@/lib/security';
import { getSessionFromCookies } from '@/lib/auth';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, context: RouteContext) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.role === 'operator') return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid router id' }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const router = await client.query(
      `SELECT id, pairing_status FROM routers
       WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
      [id, session.organizationId]
    );
    if (!router.rowCount) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Router not found' }, { status: 404 });
    }
    if (router.rows[0].pairing_status !== 'paired') {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Only a paired router can rotate its credential.' }, { status: 409 });
    }

    const credential = generateRouterSecret();
    await client.query(
      `UPDATE router_credentials
       SET is_active = false, revoked_at = now()
       WHERE router_id = $1 AND is_active = true`,
      [id]
    );
    await client.query(
      `INSERT INTO router_credentials (router_id, key_prefix, secret_hash)
       VALUES ($1, $2, $3)`,
      [id, credential.prefix, credential.hash]
    );
    await client.query(
      `INSERT INTO audit_logs (organization_id, actor_id, action, entity_type, entity_id, metadata)
       VALUES ($1, $2, 'router.credential_rotated', 'router', $3, $4::jsonb)`,
      [session.organizationId, session.userId, id, JSON.stringify({ key_prefix: credential.prefix })]
    );
    await client.query('COMMIT');
    return NextResponse.json({ secret: credential.secret, key_prefix: credential.prefix });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Router credential rotation failed.', err);
    return NextResponse.json({ error: 'Could not rotate router credentials.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.role === 'operator') return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid router id' }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const router = await client.query(
      'SELECT id FROM routers WHERE id = $1 AND organization_id = $2 FOR UPDATE',
      [id, session.organizationId]
    );
    if (!router.rowCount) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Router not found' }, { status: 404 });
    }
    const revoked = await client.query(
      `UPDATE router_credentials SET is_active = false, revoked_at = now()
       WHERE router_id = $1 AND is_active = true
       RETURNING id`,
      [id]
    );
    await client.query(
      `UPDATE routers SET pairing_status = 'revoked', status = 'offline', updated_at = now()
       WHERE id = $1 AND organization_id = $2`,
      [id, session.organizationId]
    );
    await client.query(
      `INSERT INTO audit_logs (organization_id, actor_id, action, entity_type, entity_id, metadata)
       VALUES ($1, $2, 'router.revoked', 'router', $3, $4::jsonb)`,
      [session.organizationId, session.userId, id, JSON.stringify({ credentials_revoked: revoked.rowCount })]
    );
    await client.query('COMMIT');
    return NextResponse.json({ ok: true, credentials_revoked: revoked.rowCount });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Router credential revocation failed.', err);
    return NextResponse.json({ error: 'Could not revoke router credentials.' }, { status: 500 });
  } finally {
    client.release();
  }
}
