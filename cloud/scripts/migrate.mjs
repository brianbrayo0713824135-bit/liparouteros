import { readFileSync } from 'fs';
import { resolve } from 'path';
import pg from 'pg';

const { Pool } = pg;

const MIGRATIONS = [
  'db/schema.sql',
  'db/migrations/002_universal_hardware.sql',
  'db/migrations/003_mpesa_daraja.sql',
  'db/migrations/004_dashboard_management.sql',
  'db/migrations/005_mpesa_payment_verification.sql',
  'db/migrations/006_secure_router_pairing.sql',
  'db/migrations/007_router_installation_wizard.sql',
];

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('Missing DATABASE_URL');
    process.exit(1);
  }
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  try {
    for (const rel of MIGRATIONS) {
      const sql = readFileSync(resolve(process.cwd(), rel), 'utf8');
      await pool.query(sql);
      console.log(`APPLIED: ${rel}`);
    }
    const res = await pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
    );
    console.log(`TABLES (${res.rows.length}): ${res.rows.map((r) => r.table_name).join(', ')}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
