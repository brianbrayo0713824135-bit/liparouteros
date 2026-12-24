'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Router as RouterIcon } from 'lucide-react';
import DashboardSidebar from '../_components/sidebar';

interface RouterRecord {
  id: string;
  router_uid: string;
  name: string;
  location: string | null;
  hardware_model: string;
  manufacturer: string;
  firmware_version: string;
  status: string;
  pairing_status: string;
  wan_status: string;
  connected_users: number;
  last_seen_at: string | null;
  cpu_arch: string;
  ram_mb: number | null;
  flash_free_kb: number | null;
  openwrt_version: string;
  openwrt_target: string;
}

interface PairingInfo {
  router_uid: string;
  code: string;
  expires_at: string;
  cloud_url: string;
}

export default function RoutersPage() {
  const [routers, setRouters] = useState<RouterRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [hardwareModel, setHardwareModel] = useState('');
  const [pairing, setPairing] = useState<PairingInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/routers');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load routers.');
      setRouters(data.routers);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function addRouter(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const response = await fetch('/api/routers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, location: location || null, hardware_model: hardwareModel || 'unknown' }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not register router.');
      setPairing(data.pairing);
      setShowForm(false);
      setName('');
      setLocation('');
      setHardwareModel('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <DashboardSidebar />
      <main className="flex-1 space-y-6 p-6 pb-24 md:p-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-semibold"><RouterIcon className="h-6 w-6 text-emerald-400" /> My Routers</h1>
            <p className="text-sm text-slate-400">Tenant-scoped router records, observed hardware, health and diagnostics.</p>
          </div>
          <button type="button" onClick={() => setShowForm((value) => !value)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950"><Plus className="h-4 w-4" /> Add router</button>
        </header>

        {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {pairing && (
          <section className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5">
            <h2 className="font-semibold text-amber-200">Single-use pairing code</h2>
            <p className="text-sm text-amber-100">Enter this code into the router agent within 15 minutes. It can only be used once.</p>
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-amber-200/70">Router UID</dt><dd className="font-mono">{pairing.router_uid}</dd></div>
              <div><dt className="text-amber-200/70">Cloud URL</dt><dd className="font-mono">{pairing.cloud_url}</dd></div>
              <div><dt className="text-amber-200/70">Expires</dt><dd>{new Date(pairing.expires_at).toLocaleString()}</dd></div>
              <div className="sm:col-span-2"><dt className="text-amber-200/70">Pairing code</dt><dd className="break-all font-mono">{pairing.code}</dd></div>
            </dl>
            <p className="text-xs text-amber-100/80">Pairing binds the router to this organisation and provisions a revocable router-specific credential. Pairing does not flash firmware or claim the router is connected.</p>
            <button type="button" onClick={() => setPairing(null)} className="rounded border border-amber-300/40 px-3 py-1.5 text-xs">Dismiss code</button>
          </section>
        )}

        {showForm && (
          <form onSubmit={addRouter} className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:grid-cols-2">
            <h2 className="sm:col-span-2 font-semibold">Create a router pairing request</h2>
            <label className="text-xs text-slate-400">Router name<input required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400">Location<input maxLength={200} value={location} onChange={(event) => setLocation(event.target.value)} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400 sm:col-span-2">Known hardware model<input maxLength={128} value={hardwareModel} onChange={(event) => setHardwareModel(event.target.value)} placeholder="Leave unknown if not verified" className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <div className="flex gap-2 sm:col-span-2">
              <button className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950">Generate single-use code</button>
              <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm">Cancel</button>
            </div>
          </form>
        )}

        {loading ? <p className="text-slate-400">Loading routers…</p> : routers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">No router records are registered for this organisation.</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 text-slate-400"><tr><th className="px-4 py-3">Name</th><th>Hardware</th><th>Pairing</th><th>Connection</th><th>WAN</th><th>Users</th><th>Last seen</th><th></th></tr></thead>
              <tbody>{routers.map((router) => (
                <tr key={router.id} className="border-t border-slate-800">
                  <td className="px-4 py-3"><Link href={`/dashboard/routers/${router.id}`} className="text-emerald-300 hover:underline">{router.name}</Link><div className="font-mono text-xs text-slate-500">{router.router_uid}</div></td>
                  <td>{router.manufacturer === 'unknown' ? router.hardware_model : `${router.manufacturer} ${router.hardware_model}`}<div className="text-xs text-slate-500">{router.openwrt_version}</div></td>
                  <td>{router.pairing_status}</td>
                  <td><span className={router.status === 'online' ? 'text-emerald-300' : 'text-slate-400'}>{router.status}</span></td>
                  <td>{router.wan_status}</td><td>{router.connected_users}</td>
                  <td>{router.last_seen_at ? new Date(router.last_seen_at).toLocaleString() : 'Never'}</td>
                  <td className="px-4 py-3"><Link href={`/dashboard/routers/${router.id}`} className="text-xs text-emerald-300 hover:underline">Details / diagnostics</Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
