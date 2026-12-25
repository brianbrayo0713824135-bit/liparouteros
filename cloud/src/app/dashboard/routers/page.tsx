'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, Plus, Router as RouterIcon } from 'lucide-react';
import DashboardSidebar from '../_components/sidebar';

interface RouterRecord {
  id: string;
  router_uid: string;
  name: string;
  location: string | null;
  description: string | null;
  site_contact: string | null;
  deployment_type: string;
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
  installation_status: string;
}

interface PairingInfo {
  router_id: string;
  router_uid: string;
  name: string;
  location: string | null;
  description: string | null;
  site_contact: string | null;
  deployment_type: string;
  installation_status: string;
  registration_status: string;
  pairing_status: string;
  revoked: boolean;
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
  const [description, setDescription] = useState('');
  const [siteContact, setSiteContact] = useState('');
  const [deploymentType, setDeploymentType] = useState<'hotspot' | 'pppoe' | 'mixed' | 'unspecified'>('unspecified');
  const [hardwareModel, setHardwareModel] = useState('');
  const [pairing, setPairing] = useState<PairingInfo | null>(null);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);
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

  useEffect(() => {
    if (!pairing || pairing.revoked || pairing.installation_status === 'ACTIVE') return;
    const expiresAt = new Date(pairing.expires_at).getTime();
    if (pairing.pairing_status !== 'paired' && expiresAt <= Date.now()) return;
    const timer = window.setInterval(() => {
      void fetch('/api/routers')
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'Could not refresh router status.');
          setRouters(data.routers);
          const current = data.routers.find((router: RouterRecord) => router.id === pairing.router_id);
          if (current) {
            setPairing((previous) => previous
              ? {
                ...previous,
                code: current.pairing_status === 'paired' ? '' : previous.code,
                pairing_status: current.pairing_status,
                installation_status: current.installation_status,
              }
              : previous);
          }
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
    }, 15000);
    return () => window.clearInterval(timer);
  }, [pairing]);

  async function addRouter(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const response = await fetch('/api/routers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          location: location || null,
          description: description || null,
          site_contact: siteContact || null,
          deployment_type: deploymentType,
          hardware_model: hardwareModel || 'unknown',
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not register router.');
      setPairing({
        ...data.pairing,
        router_id: data.router.id,
        name: data.router.name,
        location: data.router.location,
        description: data.router.description,
        site_contact: data.router.site_contact,
        deployment_type: data.router.deployment_type,
        registration_status: data.router.registration_status,
        pairing_status: data.router.pairing_status,
        revoked: false,
        installation_status: data.router.installation_status,
      });
      setCopied(false);
      setShowForm(false);
      setName('');
      setLocation('');
      setDescription('');
      setSiteContact('');
      setDeploymentType('unspecified');
      setHardwareModel('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  }

  async function copyPairingCode() {
    if (!pairing || pairing.revoked) return;
    try {
      await navigator.clipboard.writeText(pairing.code);
      setCopied(true);
      setError(null);
    } catch {
      setError('Clipboard access was blocked. Select and copy the pairing code manually.');
    }
  }

  async function revokePairingCode() {
    if (!pairing || pairing.revoked) return;
    if (!window.confirm('Revoke this code and cancel this router registration? The code cannot be used after revocation.')) return;
    setError(null);
    try {
      const response = await fetch(`/api/routers/${encodeURIComponent(pairing.router_id)}/pairing-code`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not revoke the pairing code.');
      setPairing((previous) => previous
        ? { ...previous, code: '', revoked: true, registration_status: 'cancelled', installation_status: 'CANCELLED' }
        : previous);
      setCopied(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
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
            <h2 className="font-semibold text-amber-200">Router installation details</h2>
            <p className="text-sm text-amber-100">The pairing code is shown once and expires after 15 minutes. Treat it like a temporary credential.</p>
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-amber-200/70">Router name</dt><dd>{pairing.name}</dd></div>
              <div><dt className="text-amber-200/70">Router ID</dt><dd className="break-all font-mono">{pairing.router_id}</dd></div>
              <div><dt className="text-amber-200/70">Installation location</dt><dd>{pairing.location || 'Not provided'}</dd></div>
              <div><dt className="text-amber-200/70">Site contact</dt><dd>{pairing.site_contact || 'Not provided'}</dd></div>
              <div><dt className="text-amber-200/70">Deployment type</dt><dd>{pairing.deployment_type}</dd></div>
              <div><dt className="text-amber-200/70">Router UID</dt><dd className="font-mono">{pairing.router_uid}</dd></div>
              <div><dt className="text-amber-200/70">Code expires</dt><dd>{new Date(pairing.expires_at).toLocaleString()}</dd></div>
              <div className="sm:col-span-2">
                <dt className="text-amber-200/70">Single-use pairing code</dt>
                <dd className="mt-1 flex flex-wrap items-center gap-3">
                  {pairing.revoked
                    ? <span className="text-red-200">Revoked; code is no longer available.</span>
                    : pairing.pairing_status === 'paired'
                      ? <span className="text-emerald-200">Used; code is no longer available.</span>
                      : <code className="break-all font-mono text-base tracking-wider">{pairing.code}</code>}
                  {!pairing.revoked && pairing.pairing_status !== 'paired' && <button type="button" onClick={copyPairingCode} className="inline-flex items-center gap-1 rounded border border-amber-300/40 px-3 py-1.5 text-xs">
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy code'}
                  </button>}
                </dd>
              </div>
            </dl>
            <div className="rounded-lg border border-amber-300/20 p-3 text-sm">
              <h3 className="font-medium text-amber-100">Next steps</h3>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-amber-100/80">
                <li>Install the LipaRouter OS Windows application on a Windows x64 PC on the router's local network.</li>
                <li>Enter this code in the installer, verify the router details, then select the router's private network address and SSH key.</li>
                <li>The installer can provision the management agent only. Firmware flashing is disabled because there is no approved hardware-tested image.</li>
              </ol>
            </div>
            <p className="text-xs text-amber-100/80">Registration: {pairing.registration_status} · Pairing: {pairing.pairing_status} · Installation: {pairing.installation_status}. State changes are refreshed from the tenant-scoped router API.</p>
            <button type="button" disabled className="cursor-not-allowed rounded border border-slate-600 px-3 py-1.5 text-xs text-slate-400" title="No approved, signed, hardware-verified Windows release is currently available.">
              Installer download unavailable
            </button>
            <p className="text-xs text-slate-400">No approved signed installer release is available. Downloads remain disabled; do not use the existing unsigned v2.0.0 release.</p>
            {!pairing.revoked && pairing.pairing_status === 'pending' && (
              <button type="button" onClick={revokePairingCode} className="rounded border border-red-400/40 px-3 py-1.5 text-xs text-red-200">Revoke pairing code</button>
            )}
            <button type="button" onClick={() => setPairing(null)} className="rounded border border-amber-300/40 px-3 py-1.5 text-xs">Dismiss code</button>
          </section>
        )}

        {showForm && (
          <form onSubmit={addRouter} className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:grid-cols-2">
            <h2 className="sm:col-span-2 font-semibold">Step 1 — Router details</h2>
            <label className="text-xs text-slate-400">Router name<input required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400">Location<input maxLength={200} value={location} onChange={(event) => setLocation(event.target.value)} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400">Site contact<input maxLength={200} value={siteContact} onChange={(event) => setSiteContact(event.target.value)} placeholder="Optional contact name or method" className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400">Intended deployment
              <select value={deploymentType} onChange={(event) => setDeploymentType(event.target.value as typeof deploymentType)} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white">
                <option value="unspecified">Not decided</option>
                <option value="hotspot">Hotspot</option>
                <option value="pppoe">PPPoE</option>
                <option value="mixed">Mixed</option>
              </select>
            </label>
            <label className="text-xs text-slate-400 sm:col-span-2">Known hardware model<input maxLength={128} value={hardwareModel} onChange={(event) => setHardwareModel(event.target.value)} placeholder="Leave unknown if not verified" className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <label className="text-xs text-slate-400 sm:col-span-2">Description<textarea maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} rows={3} placeholder="Optional deployment notes" className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
            <div className="flex gap-2 sm:col-span-2">
              <button disabled={creating} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60">{creating ? 'Registering router…' : 'Register router and generate code'}</button>
              <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm">Cancel</button>
            </div>
          </form>
        )}

        {loading ? <p className="text-slate-400">Loading routers…</p> : routers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">No router records are registered for this organisation.</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 text-slate-400"><tr><th className="px-4 py-3">Name</th><th>Hardware</th><th>Pairing</th><th>Installation</th><th>Connection</th><th>WAN</th><th>Users</th><th>Last seen</th><th></th></tr></thead>
              <tbody>{routers.map((router) => (
                <tr key={router.id} className="border-t border-slate-800">
                  <td className="px-4 py-3"><Link href={`/dashboard/routers/${router.id}`} className="text-emerald-300 hover:underline">{router.name}</Link><div className="font-mono text-xs text-slate-500">{router.router_uid}</div></td>
                  <td>{router.manufacturer === 'unknown' ? router.hardware_model : `${router.manufacturer} ${router.hardware_model}`}<div className="text-xs text-slate-500">{router.openwrt_version}</div></td>
                  <td>{router.pairing_status}</td>
                  <td>{router.installation_status}</td>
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
