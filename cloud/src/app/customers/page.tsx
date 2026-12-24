'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import DashboardSidebar from '../dashboard/_components/sidebar';

interface Customer {
  id: string;
  full_name: string;
  phone: string;
  username: string;
  status: 'active' | 'expired' | 'suspended';
  package_id: string | null;
  package_name: string | null;
  expires_at: string | null;
  created_at: string;
}

interface PackageOption {
  id: string;
  name: string;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [packages, setPackages] = useState<PackageOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    username: '',
    status: 'active' as Customer['status'],
    package_id: '',
    expires_at: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      const [sessionResponse, customersResponse, packagesResponse] = await Promise.all([
        fetch('/api/session'),
        fetch(`/api/customers?${params.toString()}`),
        fetch('/api/packages'),
      ]);
      const [sessionData, customerData, packageData] = await Promise.all([
        sessionResponse.json(),
        customersResponse.json(),
        packagesResponse.json(),
      ]);
      if (!sessionResponse.ok) throw new Error(sessionData.error || 'Session expired. Sign in again.');
      if (!customersResponse.ok) throw new Error(customerData.error || 'Failed to load customers.');
      if (!packagesResponse.ok) throw new Error(packageData.error || 'Failed to load packages.');
      setOrganizationId(sessionData.user.organization_id);
      setCustomers(customerData.customers);
      setPackages(packageData.packages);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit(customer: Customer) {
    setEditingId(customer.id);
    setForm({
      full_name: customer.full_name,
      phone: customer.phone,
      username: customer.username,
      status: customer.status,
      package_id: customer.package_id || '',
      expires_at: customer.expires_at ? new Date(customer.expires_at).toISOString().slice(0, 16) : '',
    });
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ full_name: '', phone: '', username: '', status: 'active', package_id: '', expires_at: '' });
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const payload = {
        organization_id: organizationId,
        full_name: form.full_name,
        phone: form.phone,
        username: form.username || form.phone,
        status: form.status,
        package_id: form.package_id || null,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
      };
      const response = await fetch('/api/customers', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save customer.');
      closeForm();
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this customer?')) return;
    try {
      const response = await fetch(`/api/customers?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete customer.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleSuspend(customer: Customer) {
    try {
      const response = await fetch('/api/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: customer.id,
          status: customer.status === 'active' ? 'suspended' : 'active',
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update customer.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <DashboardSidebar />
      <main className="flex-1 p-6 pb-24 md:p-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
              <Users className="h-6 w-6 text-emerald-400" /> Customers
            </h1>
            <p className="text-sm text-slate-400">Organisation-scoped subscriber records.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (showForm) closeForm();
              else setShowForm(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" /> Add customer
          </button>
        </header>

        <div className="mb-4 flex items-center gap-2">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, phone, username..."
            aria-label="Search customers"
            className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
        </div>

        {showForm && (
          <form onSubmit={handleSave} className="mb-6 space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="font-semibold">{editingId ? 'Edit customer' : 'Add customer'}</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input required minLength={2} maxLength={120} placeholder="Full name" value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
              <input required minLength={9} maxLength={20} placeholder="Phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
              <input maxLength={60} placeholder="Username (defaults to phone)" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
              <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as Customer['status'] })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm">
                <option value="active">Active</option>
                <option value="expired">Expired</option>
                <option value="suspended">Suspended</option>
              </select>
              <select value={form.package_id} onChange={(event) => setForm({ ...form, package_id: event.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm">
                <option value="">No package</option>
                {packages.map((pkg) => <option key={pkg.id} value={pkg.id}>{pkg.name}</option>)}
              </select>
              <input type="datetime-local" value={form.expires_at} onChange={(event) => setForm({ ...form, expires_at: event.target.value })} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
                {editingId ? 'Save changes' : 'Create customer'}
              </button>
              <button type="button" onClick={closeForm} className="rounded-lg border border-slate-700 px-4 py-2 text-sm">Cancel</button>
            </div>
          </form>
        )}

        {error && <p role="alert" className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-sm text-red-300">{error}</p>}

        {loading ? (
          <p className="text-slate-400">Loading customers…</p>
        ) : customers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-500">
            No matching customers. Add a customer to this organisation to get started.
          </div>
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
                {customers.map((customer) => (
                  <tr key={customer.id} className="border-t border-slate-800/60">
                    <td className="px-4 py-3"><Link href={`/customers/${customer.id}`} className="hover:text-emerald-300 hover:underline">{customer.full_name}</Link></td>
                    <td className="px-4 py-3 font-mono text-xs">{customer.phone}</td>
                    <td className="px-4 py-3 font-mono text-xs">{customer.username}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${customer.status === 'active' ? 'bg-emerald-500/15 text-emerald-300' : customer.status === 'suspended' ? 'bg-red-500/15 text-red-300' : 'bg-slate-700 text-slate-300'}`}>
                        {customer.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">{customer.package_name || '—'}</td>
                    <td className="px-4 py-3 text-xs">{customer.expires_at ? new Date(customer.expires_at).toLocaleString() : '—'}</td>
                    <td className="space-x-3 px-4 py-3 text-right">
                      <button type="button" onClick={() => startEdit(customer)} className="text-xs text-emerald-300 hover:underline" aria-label={`Edit ${customer.full_name}`}>
                        <Pencil className="inline h-3 w-3" />
                      </button>
                      <button type="button" onClick={() => void handleSuspend(customer)} className="text-xs text-amber-300 hover:underline">
                        {customer.status === 'active' ? 'Suspend' : 'Reactivate'}
                      </button>
                      <button type="button" onClick={() => void handleDelete(customer.id)} className="text-xs text-red-300 hover:underline" aria-label={`Delete ${customer.full_name}`}>
                        <Trash2 className="inline h-3 w-3" />
                      </button>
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
