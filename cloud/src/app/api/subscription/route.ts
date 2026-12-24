import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getSessionFromCookies } from '@/lib/auth';

export async function GET() {
  try {
    const session = await getSessionFromCookies();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const [subscription, plans, payments] = await Promise.all([
      query(
        `SELECT s.id, s.status, s.started_at, s.renewal_at, s.cancelled_at,
                p.id AS plan_id, p.code AS plan_code, p.name AS plan_name,
                p.price_ksh, p.billing_interval, p.features
         FROM organization_subscriptions s
         JOIN subscription_plans p ON p.id = s.plan_id
         WHERE s.organization_id = $1
         LIMIT 1`,
        [session.organizationId]
      ),
      query(
        `SELECT id, code, name, price_ksh, billing_interval, features
         FROM subscription_plans WHERE is_active = true ORDER BY price_ksh ASC`,
        []
      ),
      query(
        `SELECT id, amount_ksh, currency, provider, status, payment_reference, paid_at, created_at
         FROM subscription_payments
         WHERE organization_id = $1
         ORDER BY created_at DESC LIMIT 100`,
        [session.organizationId]
      ),
    ]);

    return NextResponse.json({
      subscription: subscription.rows[0] ?? null,
      plans: plans.rows,
      payments: payments.rows,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
