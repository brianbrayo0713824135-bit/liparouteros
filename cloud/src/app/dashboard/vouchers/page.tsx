'use client';

import { useCallback, useEffect, useState } from 'react';
import { Search, Ticket } from 'lucide-react';
import DashboardSidebar from '../_components/sidebar';

interface PackageOption { id: string; name: string; is_active: boolean; service_type: 'hotspot' | 'pppoe' }
interface Voucher {
  id: string;
  code: string;
  status: string;
  package_name: string;
  price_ksh: string;
  activated_at: string | null;
  expires_at: string | null;
  batch_label: string | null;
  created_at: string;
}

export default function VouchersPage() {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [packages, setPackages] = useState<PackageOption[]>([]);
  const [organizationId, setOrganizationId] = useState('');
  const [packageId, setPackageId] = useState('');
  const [quantity, setQuantity] = useState(10);
  const [codeLength, setCodeLength] = useState(10);
  const [batchLabel, setBatchLabel] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (status) params.set('status', status);
      const [sessionResponse, packagesResponse, vouchersResponse] = await Promise.all([
        fetch('/api/session'),
        fetch('/api/packages'),
        fetch(`/api/vouchers?${params.toString()}`),
      ]);
      const [sessionData, packageData, voucherData] = await Promise.all([
        sessionResponse.json(), packagesResponse.json(), vouchersResponse.json(),
      ]);
      if (!sessionResponse.ok) throw new Error(sessionData.error || 'Session expired.');
      if (!packagesResponse.ok) throw new Error(packageData.error || 'Could not load packages.');
      if (!vouchersResponse.ok) throw new Error(voucherData.error || 'Could not load vouchers.');
      setOrganizationId(sessionData.user.organization_id);
      setPackages(packageData.packages.filter((item: PackageOption) => item.is_active && item.service_type === 'hotspot'));
      setVouchers(voucherData.vouchers);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => { void load(); }, [load]);

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const response = await fetch('/api/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization_id: organizationId,
          package_id: packageId,
          count: quantity,
          code_length: codeLength,
          batch_label: batchLabel || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Voucher generation failed.');
      if (data.created !== quantity) {
        setError(`Created ${data.created} of ${quantity} requested vouchers. Check this list before generating more.`);
      }
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <DashboardSidebar />
      <main className="flex-1 space-y-6 p-6 pb-24 md:p-8">
        <header>
          <h1 className="flex items-center gap-2 text-2xl font-semibold"><Ticket className="h-6 w-6 text-emerald-400" /> Vouchers</h1>
          <p className="text-sm text-slate-400">Generated codes and redemption state from your organisation database.</p>
        </header>

        <form onSubmit={generate} className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-xs text-slate-400">Package<select required value={packageId} onChange={(event) => setPackageId(event.target.value)} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"><option value="">Select package</option>{packages.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="text-xs text-slate-400">Quantity<input required type="number" min="1" max="500" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
          <label className="text-xs text-slate-400">Code length<input required type="number" min="8" max="16" value={codeLength} onChange={(event) => setCodeLength(Number(event.target.value))} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
          <label className="text-xs text-slate-400">Batch label<input maxLength={64} value={batchLabel} onChange={(event) => setBatchLabel(event.target.value)} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
          <button disabled={generating || !packageId} className="self-end rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">{generating ? 'Generating…' : 'Generate vouchers'}</button>
        </form>

        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm">
            <Search className="h-4 w-4 text-slate-400" />
            <input aria-label="Search vouchers" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Code, batch, or package" className="bg-transparent outline-none" />
          </label>
          <select aria-label="Filter vouchers by status" value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm">
            <option value="">All statuses</option><option value="unused">Unused</option><option value="active">Redeemed</option><option value="expired">Expired</option><option value="disabled">Disabled</option>
          </select>
        </div>

        {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {loading ? <p className="text-slate-400">Loading vouchers…</p> : vouchers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">No vouchers match this filter.</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 text-slate-400"><tr><th className="px-4 py-3">Code</th><th>Package</th><th>Price</th><th>Status</th><th>Redeemed</th><th>Expires</th><th>Batch</th></tr></thead>
              <tbody>{vouchers.map((item) => (
                <tr key={item.id} className="border-t border-slate-800">
                  <td className="px-4 py-3 font-mono tracking-wider">{item.code}</td>
                  <td>{item.package_name}</td><td>KSh {Number(item.price_ksh).toLocaleString('en-KE')}</td>
                  <td>{item.status}</td><td>{item.activated_at ? new Date(item.activated_at).toLocaleString() : '—'}</td>
                  <td>{item.expires_at ? new Date(item.expires_at).toLocaleString() : '—'}</td><td>{item.batch_label || '—'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
