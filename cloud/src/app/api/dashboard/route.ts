import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const [incomeRes, custRes, routerRes, txRes, chartRes] = await Promise.all([
      query<{
        today: string;
        yesterday: string;
        weekly: string;
        monthly: string;
        total: string;
      }>(`
        SELECT
          COALESCE(SUM(CASE WHEN created_at >= date_trunc('day', now()) THEN amount_ksh ELSE 0 END), 0)::text AS today,
          COALESCE(SUM(CASE WHEN created_at >= date_trunc('day', now()) - interval '1 day' AND created_at < date_trunc('day', now()) THEN amount_ksh ELSE 0 END), 0)::text AS yesterday,
          COALESCE(SUM(CASE WHEN created_at >= now() - interval '7 days' THEN amount_ksh ELSE 0 END), 0)::text AS weekly,
          COALESCE(SUM(CASE WHEN created_at >= date_trunc('month', now()) THEN amount_ksh ELSE 0 END), 0)::text AS monthly,
          COALESCE(SUM(amount_ksh), 0)::text AS total
        FROM transactions
        WHERE tx_type = 'sale'
      `),
      query<{ active: string; expired: string; online: string }>(`
        SELECT
          COUNT(*) FILTER (WHERE status = 'active')::text AS active,
          COUNT(*) FILTER (WHERE status = 'expired')::text AS expired,
          (SELECT COUNT(DISTINCT mac_address) FROM sessions WHERE status = 'active')::text AS online
        FROM customers
      `),
      query<{ active_routers: string; total_routers: string }>(`
        SELECT
          COUNT(*) FILTER (WHERE status = 'online')::text AS active_routers,
          COUNT(*)::text AS total_routers
        FROM routers
      `),
      query(`
        SELECT id, reference, tx_type, amount_ksh, description, created_at
        FROM transactions
        ORDER BY created_at DESC
        LIMIT 10
      `),
      query<{ day: string; revenue: string }>(`
        SELECT
          to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
          COALESCE(SUM(amount_ksh), 0)::text AS revenue
        FROM transactions
        WHERE tx_type = 'sale' AND created_at >= now() - interval '14 days'
        GROUP BY 1
        ORDER BY 1 ASC
      `),
    ]);

    return NextResponse.json({
      income: {
        today: Number(incomeRes.rows[0]?.today ?? 0),
        yesterday: Number(incomeRes.rows[0]?.yesterday ?? 0),
        weekly: Number(incomeRes.rows[0]?.weekly ?? 0),
        monthly: Number(incomeRes.rows[0]?.monthly ?? 0),
        total: Number(incomeRes.rows[0]?.total ?? 0),
      },
      customers: {
        active: Number(custRes.rows[0]?.active ?? 0),
        expired: Number(custRes.rows[0]?.expired ?? 0),
        online: Number(custRes.rows[0]?.online ?? 0),
      },
      routers: {
        active: Number(routerRes.rows[0]?.active_routers ?? 0),
        total: Number(routerRes.rows[0]?.total_routers ?? 0),
      },
      recentTransactions: txRes.rows,
      revenueChart: chartRes.rows.map((r) => ({ day: r.day, revenue: Number(r.revenue) })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to load dashboard metrics', details: (err as Error).message },
      { status: 500 }
    );
  }
}
