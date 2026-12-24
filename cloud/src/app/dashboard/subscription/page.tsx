'use client';

import { useEffect, useState } from 'react';
import { CreditCard, Settings } from 'lucide-react';
import DashboardSidebar from '../_components/sidebar';

interface Plan {
  id: string;
  code: string;
  name: string;
  price_ksh: string;
  billing_interval: 'monthly' | 'annual';
  features: unknown;
}

interface Subscription {
  status: string;
  started_at: string;
  renewal_at: string | null;
  plan_name: string;
  price_ksh: string;
  billing_interval: string;
}

interface SubscriptionPayment {
  id: string;
  amount_ksh: string;
  currency: string;
  provider: string;
  status: string;
  payment_reference: string | null;
  paid_at: string | null;
  created_at: string;
}

export default function SubscriptionPage() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch('/api/subscription');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load subscription records.');
        if (!cancelled) {
          setSubscription(data.subscription);
          setPlans(data.plans);
          setPayments(data.payments);
        }
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <DashboardSidebar />
      <main className="flex-1 space-y-6 p-6 pb-24 md:p-8">
        <header>
          <h1 className="flex items-center gap-2 text-2xl font-semibold"><Settings className="h-6 w-6 text-emerald-400" /> Subscription</h1>
          <p className="text-sm text-slate-400">Platform subscription records are separate from ISP customer payments.</p>
        </header>
        {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {loading ? <p className="text-slate-400">Loading subscription…</p> : (
          <>
            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 font-semibold">Current subscription</h2>
              {subscription ? (
                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div><dt className="text-xs text-slate-400">Plan</dt><dd>{subscription.plan_name}</dd></div>
                  <div><dt className="text-xs text-slate-400">Price</dt><dd>KSh {Number(subscription.price_ksh).toLocaleString('en-KE')} / {subscription.billing_interval}</dd></div>
                  <div><dt className="text-xs text-slate-400">Payment status</dt><dd>{subscription.status}</dd></div>
                  <div><dt className="text-xs text-slate-400">Started</dt><dd>{new Date(subscription.started_at).toLocaleDateString()}</dd></div>
                  <div><dt className="text-xs text-slate-400">Renewal date</dt><dd>{subscription.renewal_at ? new Date(subscription.renewal_at).toLocaleDateString() : 'Not set'}</dd></div>
                </dl>
              ) : (
                <p className="text-sm text-slate-400">No subscription is recorded for this organisation.</p>
              )}
            </section>

            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 font-semibold">Available plan records</h2>
              {plans.length === 0 ? (
                <p className="text-sm text-slate-400">The plan catalogue has not been configured. No price or plan has been assumed.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-slate-400"><tr><th className="py-2">Plan</th><th>Price</th><th>Interval</th></tr></thead>
                    <tbody>{plans.map((plan) => <tr key={plan.id} className="border-t border-slate-800"><td className="py-2">{plan.name}</td><td>KSh {Number(plan.price_ksh).toLocaleString('en-KE')}</td><td>{plan.billing_interval}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
              <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                Upgrade and downgrade are unavailable until SaaS billing and plan-change handling are configured. No plan change or charge can be initiated here.
              </div>
            </section>

            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 flex items-center gap-2 font-semibold"><CreditCard className="h-4 w-4" /> Subscription payment history</h2>
              {payments.length === 0 ? <p className="text-sm text-slate-400">No subscription payment records.</p> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-slate-400"><tr><th className="py-2">Date</th><th>Amount</th><th>Provider</th><th>Status</th><th>Reference</th></tr></thead>
                    <tbody>{payments.map((payment) => <tr key={payment.id} className="border-t border-slate-800"><td className="py-2">{new Date(payment.paid_at || payment.created_at).toLocaleString()}</td><td>{payment.currency} {Number(payment.amount_ksh).toLocaleString('en-KE')}</td><td>{payment.provider}</td><td>{payment.status}</td><td className="font-mono text-xs">{payment.payment_reference || '—'}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
