import { NextRequest, NextResponse } from 'next/server';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { getPool } from '@/lib/db';

const MIGRATE_TOKEN = 'mig_7f3a9c2e4b1d8f6a0e3c5b9d2a4f8e1c';

const MIGRATIONS = ['db/schema.sql', 'db/migrations/002_universal_hardware.sql', 'db/migrations/003_mpesa_daraja.sql'];

export async function POST(req: NextRequest) {
  if (req.headers.get('x-migrate-token') !== MIGRATE_TOKEN) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const applied: string[] = [];
    for (const rel of MIGRATIONS) {
      const sql = readFileSync(resolve(process.cwd(), rel), 'utf8');
      await client.query(sql);
      applied.push(rel);
    }
    await client.query('COMMIT');
    const res = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
    );
    return NextResponse.json({
      ok: true,
      applied,
      tables: res.rows.map((r) => r.table_name),
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  } finally {
    client.release();
  }
}
