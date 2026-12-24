'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  CreditCard,
  LayoutDashboard,
  Package,
  Router as RouterIcon,
  Settings,
  Ticket,
  Users,
  Wifi,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface DashboardData {
  income: { today: number; yesterday: number; weekly: number; monthly: number; total: number };
  customers: { active: number; expired: number; online: number };
  routers: { active: number; total: number };
  recentTransactions: Array<{ id: string; reference: string; tx_type: string; amount_ksh: string; description: string | null }>;
  revenueChart: Array<{ day: string; revenue: number }>;
}

const fmtKsh = (v: number) => `KSh ${v.toLocaleString('en-KE', { minimumFractionDigits: 0 })}`;

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/dashboard', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
        return res.json();
      })
      .then((json: DashboardData) => setData(json))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 bg-slate-900/70 p-6 md:block">
        <Link href="/" className="mb-8 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <Wifi className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight">LipaRouter OS</h1>
            <p className="text-xs text-slate-400">Unified ISP Platform</p>
          </div>
        </Link>
        <nav className="space-y-1 text-sm">
          <Link href="/dashboard" className="flex items-center gap-3 rounded-lg bg-emerald-500/15 px-3 py-2 font-medium text-emerald-300">
            <LayoutDashboard className="h-4 w-4" /> Overview
          </Link>
          <Link href="/settings/mpesa" className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800/60 hover:text-white">
            <CreditCard className="h-4 w-4" /> M-Pesa Daraja
          </Link>
          <div className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-500"><RouterIcon className="h-4 w-4" /> My Routers</div>
          <div className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-500"><Users className="h-4 w-4" /> Customers</div>
          <div className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-500"><Package className="h-4 w-4" /> Packages</div>
          <div className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-500"><Ticket className="h-4 w-4" /> Vouchers</div>
          <div className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-500"><Settings className="h-4 w-4" /> Subscription</div>
        </nav>
      </aside>

      <main className="flex-1 p-6 md:p-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">ISP Overview</h2>
            <p className="text-sm text-slate-400">Live figures queried from PostgreSQL. Never fabricated.</p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-300">
            <Activity className="h-3.5 w-3.5 text-emerald-400" />
            {loading ? 'Loading…' : error ? 'Action required' : 'Live'}
          </div>
        </header>

        {error && (
          <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
            Unable to load live metrics: <span className="font-mono">{error}</span>. Apply the 3 SQL migrations in Neon
            Console to populate dashboard tables.
          </div>
        )}

        <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[
            { label: "Today's Income", value: fmtKsh(data?.income.today ?? 0) },
            { label: "Yesterday's Income", value: fmtKsh(data?.income.yesterday ?? 0) },
            { label: 'Weekly Income', value: fmtKsh(data?.income.weekly ?? 0) },
            { label: 'Monthly Income', value: fmtKsh(data?.income.monthly ?? 0) },
            { label: 'Total Sales', value: fmtKsh(data?.income.total ?? 0) },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs font-medium text-slate-400">{kpi.label}</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-white">{loading ? '—' : kpi.value}</p>
            </div>
          ))}
        </section>

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 xl:col-span-2">
            <h3 className="mb-4 text-sm font-semibold text-slate-200">14-Day Revenue (KSh)</h3>
            <div className="h-64 w-full">
              {data && data.revenueChart.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.revenueChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 8 }} />
                    <Area type="monotone" dataKey="revenue" stroke="#10b981" fill="#10b981" fillOpacity={0.18} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-800 text-sm text-slate-500">
                  No recorded sales yet.
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h3 className="mb-4 text-sm font-semibold text-slate-200">Recent Transactions</h3>
            {data && data.recentTransactions.length > 0 ? (
              <div className="space-y-3">
                {data.recentTransactions.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between border-b border-slate-800/80 pb-2 text-sm">
                    <div>
                      <p className="font-mono text-xs text-slate-300">{tx.reference}</p>
                      <p className="text-xs text-slate-500">{tx.description ?? tx.tx_type}</p>
                    </div>
                    <span className="font-medium text-emerald-400">{fmtKsh(Number(tx.amount_ksh))}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-800 text-sm text-slate-500">
                No transactions recorded yet.
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
