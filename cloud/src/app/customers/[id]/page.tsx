'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import DashboardSidebar from '../../dashboard/_components/sidebar';

interface CustomerDetails {
  id: string;
  full_name: string;
  phone: string;
  username: string;
  status: string;
  package_name: string | null;
  download_kbps: number | null;
  upload_kbps: number | null;
  expires_at: string | null;
}

interface Payment {
  id: string;
  provider: string;
  amount_ksh: string;
  status: string;
  mpesa_receipt: string | null;
  created_at: string;
  verified_at: string | null;
}

interface CustomerSession {
  id: string;
  router_name: string | null;
  mac_address: string;
  ip_address: string | null;
  status: string;
  started_at: string;
  ended_at: string | null;
  bytes_downloaded: string;
  bytes_uploaded: string;
}

export default function CustomerDetailsPage() {
  const params = useParams<{ id: string }>();
  const [customer, setCustomer] = useState<CustomerDetails | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [sessions, setSessions] = useState<CustomerSession[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(`/api/customers/${encodeURIComponent(params.id)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to load customer.');
        if (!cancelled) {
          setCustomer(data.customer);
          setPayments(data.payments);
          setSessions(data.sessions);
        }
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [params.id]);

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <DashboardSidebar />
      <main className="flex-1 space-y-6 p-6 pb-24 md:p-8">
        <header>
          <Link href="/dashboard/customers" className="text-sm text-emerald-300 hover:underline">← Customers</Link>
          <h1 className="mt-3 text-2xl font-semibold">{customer?.full_name || 'Customer details'}</h1>
        </header>
        {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {customer && (
          <>
            <section className="grid gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:grid-cols-2">
              <p>Phone: <span className="font-mono">{customer.phone}</span></p>
              <p>Username: <span className="font-mono">{customer.username}</span></p>
              <p>Status: {customer.status}</p>
              <p>Package: {customer.package_name || 'None assigned'}</p>
              <p>Speed: {customer.download_kbps ?? '—'} / {customer.upload_kbps ?? '—'} kbps</p>
              <p>Expires: {customer.expires_at ? new Date(customer.expires_at).toLocaleString() : 'Not set'}</p>
            </section>

            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 font-semibold">Connection history</h2>
              {sessions.length === 0 ? <p className="text-sm text-slate-400">No session records for this customer.</p> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-slate-400"><tr><th className="py-2">Status</th><th>Router</th><th>MAC / IP</th><th>Started</th><th>Ended</th><th>Data (down/up)</th></tr></thead>
                    <tbody>{sessions.map((item) => (
                      <tr key={item.id} className="border-t border-slate-800">
                        <td className="py-2">{item.status}</td>
                        <td>{item.router_name || '—'}</td>
                        <td className="font-mono text-xs">{item.mac_address}<br />{item.ip_address || '—'}</td>
                        <td>{new Date(item.started_at).toLocaleString()}</td>
                        <td>{item.ended_at ? new Date(item.ended_at).toLocaleString() : '—'}</td>
                        <td>{item.bytes_downloaded} / {item.bytes_uploaded} bytes</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 font-semibold">Payment history</h2>
              {payments.length === 0 ? <p className="text-sm text-slate-400">No payment records for this customer.</p> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-slate-400"><tr><th className="py-2">Date</th><th>Provider</th><th>Amount</th><th>Status</th><th>Receipt</th></tr></thead>
                    <tbody>{payments.map((payment) => (
                      <tr key={payment.id} className="border-t border-slate-800">
                        <td className="py-2">{new Date(payment.created_at).toLocaleString()}</td>
                        <td>{payment.provider}</td>
                        <td>KSh {Number(payment.amount_ksh).toLocaleString('en-KE')}</td>
                        <td>{payment.status}</td>
                        <td className="font-mono">{payment.mpesa_receipt || '—'}</td>
                      </tr>
                    ))}</tbody>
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
