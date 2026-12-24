'use client';

import { useCallback, useEffect, useState } from 'react';
import { Package, Pencil, Plus, Trash2 } from 'lucide-react';
import DashboardSidebar from '../_components/sidebar';

interface ServicePackage {
  id: string;
  name: string;
  price_ksh: string;
  download_kbps: number;
  upload_kbps: number;
  duration_minutes: number;
  validity_days: number;
  service_type: 'hotspot' | 'pppoe';
  data_limit_mb: number | null;
  is_active: boolean;
}

type PackageForm = Omit<ServicePackage, 'id' | 'price_ksh'> & { id?: string; price_ksh: string };
const initialForm: PackageForm = {
  name: '',
  price_ksh: '',
  download_kbps: 1024,
  upload_kbps: 512,
  duration_minutes: 1440,
  validity_days: 30,
  service_type: 'hotspot',
  data_limit_mb: null,
  is_active: true,
};

export default function PackagesPage() {
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [form, setForm] = useState<PackageForm>(initialForm);
  const [editing, setEditing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/packages');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load packages.');
      setPackages(data.packages);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function startEdit(item: ServicePackage) {
    setEditing(true);
    setShowForm(true);
    setForm({
      id: item.id,
      name: item.name,
      price_ksh: String(item.price_ksh),
      download_kbps: item.download_kbps,
      upload_kbps: item.upload_kbps,
      duration_minutes: item.duration_minutes,
      validity_days: item.validity_days,
      service_type: item.service_type,
      data_limit_mb: item.data_limit_mb,
      is_active: item.is_active,
    });
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { id, ...values } = form;
      const payload = {
        ...values,
        price_ksh: Number(values.price_ksh),
        data_limit_mb: values.data_limit_mb || null,
      };
      const response = await fetch('/api/packages', {
        method: editing && id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing && id ? { id, ...payload } : payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save package.');
      setForm(initialForm);
      setEditing(false);
      setShowForm(false);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: ServicePackage) {
    if (!window.confirm(`Delete package "${item.name}"? Packages used by vouchers cannot be deleted.`)) return;
    try {
      const response = await fetch(`/api/packages?id=${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete package.');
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
            <h1 className="flex items-center gap-2 text-2xl font-semibold"><Package className="h-6 w-6 text-emerald-400" /> Packages</h1>
            <p className="text-sm text-slate-400">Prices, speed limits, service types and validity stored for your organisation.</p>
          </div>
          <button type="button" onClick={() => { setForm(initialForm); setEditing(false); setShowForm((value) => !value); }} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950">
            <Plus className="h-4 w-4" /> Create package
          </button>
        </header>

        {error && <p role="alert" className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {showForm && (
          <form onSubmit={save} className="mb-6 grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:grid-cols-2 lg:grid-cols-3">
            <h2 className="sm:col-span-2 lg:col-span-3 font-semibold">{editing ? 'Edit package' : 'New package'}</h2>
            <label className="text-xs text-slate-400">Name<input required minLength={2} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400">Price (KSh)<input required type="number" min="0" step="0.01" value={form.price_ksh} onChange={(e) => setForm({ ...form, price_ksh: e.target.value })} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400">Service type<select value={form.service_type} onChange={(e) => setForm({ ...form, service_type: e.target.value as PackageForm['service_type'] })} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"><option value="hotspot">Hotspot</option><option value="pppoe">PPPoE</option></select></label>
            <label className="text-xs text-slate-400">Download (kbps)<input required type="number" min="1" value={form.download_kbps} onChange={(e) => setForm({ ...form, download_kbps: Number(e.target.value) })} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400">Upload (kbps)<input required type="number" min="1" value={form.upload_kbps} onChange={(e) => setForm({ ...form, upload_kbps: Number(e.target.value) })} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400">Session duration (minutes)<input required type="number" min="1" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400">Voucher validity (days)<input required type="number" min="1" value={form.validity_days} onChange={(e) => setForm({ ...form, validity_days: Number(e.target.value) })} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400">Data limit (MB, optional)<input type="number" min="1" value={form.data_limit_mb ?? ''} onChange={(e) => setForm({ ...form, data_limit_mb: e.target.value ? Number(e.target.value) : null })} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Active</label>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
              <button disabled={saving} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">{saving ? 'Saving…' : editing ? 'Save changes' : 'Create package'}</button>
              <button type="button" onClick={() => { setShowForm(false); setEditing(false); setForm(initialForm); }} className="rounded-lg border border-slate-700 px-4 py-2 text-sm">Cancel</button>
            </div>
          </form>
        )}

        {loading ? <p className="text-slate-400">Loading packages…</p> : packages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">No packages have been created for this organisation.</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 text-slate-400"><tr><th className="px-4 py-3">Name</th><th>Service</th><th>Price</th><th>Download / Upload</th><th>Duration</th><th>Validity</th><th>Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
              <tbody>{packages.map((item) => (
                <tr key={item.id} className="border-t border-slate-800">
                  <td className="px-4 py-3">{item.name}</td><td className="uppercase">{item.service_type}</td>
                  <td>KSh {Number(item.price_ksh).toLocaleString('en-KE')}</td>
                  <td>{item.download_kbps} / {item.upload_kbps} kbps</td>
                  <td>{item.duration_minutes} min</td><td>{item.validity_days} days</td><td>{item.is_active ? 'Active' : 'Inactive'}</td>
                  <td className="space-x-3 px-4 py-3 text-right">
                    <button type="button" onClick={() => startEdit(item)} aria-label={`Edit ${item.name}`} className="text-emerald-300"><Pencil className="inline h-4 w-4" /></button>
                    <button type="button" onClick={() => void remove(item)} aria-label={`Delete ${item.name}`} className="text-red-300"><Trash2 className="inline h-4 w-4" /></button>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
