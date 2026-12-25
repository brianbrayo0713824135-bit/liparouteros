import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/lib/db';
import { getSessionFromCookies } from '@/lib/auth';

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.role === 'operator') {
    return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid router id.' }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const router = await client.query<{ pairing_status: string }>(
      `SELECT pairing_status FROM routers
       WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
      [id, session.organizationId]
    );
    if (!router.rowCount) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Router not found.' }, { status: 404 });
    }
    if (router.rows[0].pairing_status !== 'pending') {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Only an unpaired router code can be revoked.' }, { status: 409 });
    }

    const revoked = await client.query(
      `UPDATE router_pairing_codes
       SET revoked_at = now()
       WHERE router_id = $1 AND organization_id = $2
         AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at > now()
       RETURNING id`,
      [id, session.organizationId]
    );
    if (!revoked.rowCount) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'No active pairing code remains to revoke.' }, { status: 409 });
    }
    await client.query(
      `UPDATE routers
       SET registration_status = 'cancelled', installation_status = 'CANCELLED', updated_at = now()
       WHERE id = $1 AND organization_id = $2`,
      [id, session.organizationId]
    );
    await client.query(
      `INSERT INTO audit_logs (organization_id, actor_id, action, entity_type, entity_id, metadata)
       VALUES ($1, $2, 'router.pairing_code_revoked', 'router', $3, $4::jsonb)`,
      [session.organizationId, session.userId, id, JSON.stringify({ codes_revoked: revoked.rowCount })]
    );
    await client.query('COMMIT');
    return NextResponse.json({ ok: true, codes_revoked: revoked.rowCount });
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('Router pairing-code revocation rollback failed.', rollbackError);
    }
    console.error('Router pairing-code revocation failed.', err);
    return NextResponse.json({ error: 'Could not revoke the router pairing code.' }, { status: 500 });
  } finally {
    client.release();
  }
}
