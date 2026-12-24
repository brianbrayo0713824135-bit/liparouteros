'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, Plus, Trash2, Search } from 'lucide-react';

interface Customer {
  id: string;
  full_name: string;
  phone: string;
  username: string;
  status: string;
  package_name: string | null;
  expires_at: string | null;
  created_at: string;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [orgId, setOrgId] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ full_name: '', phone: '', username: '', status: 'active', package_id: '', expires_at: '' });
  const [packages, setPackages] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    // Get org_id from session cookie via a lightweight call
    fetch('/api/dashboard').then(async (r) => {
      if (!r.ok) throw new Error('Not authenticated');
      // org_id not in dashboard response; fetch packages to infer org
    }).catch(() => {});
  }, []);

  // We need org_id; prompt user to set it from URL or fetch from a me endpoint.
  // For now, read from localStorage set during registration? Instead, fetch packages with no filter returns tenant-scoped via session.
  async function load() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      const res = await fetch(`/api/customers?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setCustomers(data.customers || []);
      // load packages for form
      const pres = await fetch('/api/packages');
      const pdata = await pres.json();
      setPackages(pdata.packages || []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [search]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!orgId) {
      // Try to get org_id from session by checking packages endpoint owner
      setError('Organization ID required. Please set it.');
      return;
    }
    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization_id: orgId,
          full_name: form.full_name,
          phone: form.phone,
          username: form.username || form.phone,
          status: form.status,
          package_id: form.package_id || null,
          expires_at: form.expires_at || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Create failed');
      setShowForm(false);
      setForm({ full_name: '', phone: '', username: '', status: 'active', package_id: '', expires_at: '' });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this customer?')) return;
    await fetch(`/api/customers?id=${id}`, { method: 'DELETE' });
    load();
  }

  async function handleSuspend(id: string, status: string) {
    await fetch('/api/customers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: status === 'active' ? 'suspended' : 'active' }),
    });
    load();
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 bg-slate-900/70 p-6 md:block">
        <Link href="/" className="mb-8 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400"><WifiIcon /></div>
          <div><h1 className="text-base font-semibold tracking-tight">LipaRouter OS</h1><p className="text-xs text-slate-400">Unified ISP Platform</p></div>
        </Link>
        <nav className="space-y-1 text-sm">
          <Link href="/dashboard" className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800/60 hover:text-white">Overview</Link>
          <Link href="/customers" className="flex items-center gap-3 rounded-lg bg-emerald-500/15 px-3 py-2 font-medium text-emerald-300">Customers</Link>
          <Link href="/settings/mpesa" className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800/60 hover:text-white">M-Pesa Daraja</Link>
        </nav>
      </aside>

      <main className="flex-1 p-6 md:p-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Customers</h2>
            <p className="text-sm text-slate-400">Manage ISP subscribers. Data is isolated per organization.</p>
          </div>
          <button onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
            <Plus className="h-4 w-4" /> Add Customer
          </button>
        </header>

        <div className="mb-4 flex items-center gap-2">
          <Search className="h-4 w-4 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, phone, username..." className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
        </div>

        <div className="mb-4">
          <label className="text-xs text-slate-400">Organization ID (from registration)</label>
          <input value={orgId} onChange={(e) => setOrgId(e.target.value)} placeholder="paste your org id" className="mt-1 w-full max-w-md rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono" />
        </div>

        {showForm && (
          <form onSubmit={handleCreate} className="mb-6 rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input required placeholder="Full name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
              <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
              <input placeholder="Username (defaults to phone)" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm">
                <option value="active">Active</option>
                <option value="expired">Expired</option>
                <option value="suspended">Suspended</option>
              </select>
              <select value={form.package_id} onChange={(e) => setForm({ ...form, package_id: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm">
                <option value="">No package</option>
                {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input type="datetime-local" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Create Customer</button>
          </form>
        )}

        {error && <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-sm text-red-300">{error}</p>}

        {loading ? (
          <p className="text-slate-400">Loading…</p>
        ) : customers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-500">No customers yet. Add your first customer.</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-sm">
              <thead className="bg-slate-900/70 text-slate-400">
                <tr>
                  <th className="px-4 py-3 text-left">Name</th>
                  <th className="px-4 py-3 text-left">Phone</th>
                  <th className="px-4 py-3 text-left">Username</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Package</th>
                  <th className="px-4 py-3 text-left">Expires</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="border-t border-slate-800/60">
                    <td className="px-4 py-3">{c.full_name}</td>
                    <td className="px-4 py-3 font-mono text-xs">{c.phone}</td>
                    <td className="px-4 py-3 font-mono text-xs">{c.username}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${c.status === 'active' ? 'bg-emerald-500/15 text-emerald-300' : c.status === 'suspended' ? 'bg-red-500/15 text-red-300' : 'bg-slate-700 text-slate-300'}`}>{c.status}</span>
                    </td>
                    <td className="px-4 py-3">{c.package_name || '—'}</td>
                    <td className="px-4 py-3 text-xs">{c.expires_at ? new Date(c.expires_at).toLocaleDateString() : '—'}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button onClick={() => handleSuspend(c.id, c.status)} className="text-xs text-amber-300 hover:underline">{c.status === 'active' ? 'Suspend' : 'Reactivate'}</button>
                      <button onClick={() => handleDelete(c.id)} className="text-xs text-red-300 hover:underline"><Trash2 className="inline h-3 w-3" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

function WifiIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-wifi h-5 w-5 text-emerald-400"><path d="M12 20h.01"></path><path d="M2 8.82a15 15 0 0 1 20 0"></path><path d="M5 12.859a10 10 0 0 1 14 0"></path><path d="M8.5 16.429a5 5 0 0 1 7 0"></path></svg>;
}