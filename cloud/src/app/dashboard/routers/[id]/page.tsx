'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import DashboardSidebar from '../../_components/sidebar';

interface RouterDetails {
  id: string;
  router_uid: string;
  name: string;
  location: string | null;
  description: string | null;
  site_contact: string | null;
  deployment_type: string;
  registration_status: string;
  installation_status: string;
  hardware_model: string;
  manufacturer: string;
  firmware_version: string;
  firmware_build_id: string;
  agent_version: string;
  agent_build_id: string;
  status: string;
  wan_status: string;
  connected_users: number;
  hardware_revision: string;
  serial_number: string | null;
  management_mac: string | null;
  openwrt_subtarget: string;
  cpu_percent: string | number | null;
  memory_total_mb: number | null;
  memory_used_mb: number | null;
  storage_total_mb: number | null;
  storage_used_mb: number | null;
  uptime_seconds: string | number | null;
  wan_rx_bytes: string | number | null;
  wan_tx_bytes: string | number | null;
  hotspot_sessions: number | null;
  pppoe_sessions: number | null;
  last_seen_at: string | null;
  config_version: number;
  desired_config: Record<string, unknown>;
  cpu_arch: string;
  ram_mb: number | null;
  flash_free_kb: number | null;
  openwrt_version: string;
  openwrt_target: string;
  kernel_version: string;
  firewall_type: string;
  resource_profile: string;
}

interface RouterEvent {
  event_id: string;
  event_type: string;
  occurred_at: string;
}

interface SyncDiagnostic {
  status: string;
  sync_type: string;
  items_processed: number;
  error_message: string | null;
  created_at: string;
}

function formatBytes(value: string | number | null) {
  if (value === null) return 'Unknown';
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unknown';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KiB', 'MiB', 'GiB', 'TiB'];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)) - 1, units.length - 1);
  return `${(bytes / (1024 ** (unitIndex + 1))).toFixed(2)} ${units[unitIndex]}`;
}

function formatUptime(value: string | number | null) {
  if (value === null) return 'Unknown';
  const seconds = Number(value);
  if (!Number.isSafeInteger(seconds) || seconds < 0) return 'Unknown';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
}

export default function RouterDetailsPage() {
  const params = useParams<{ id: string }>();
  const [router, setRouter] = useState<RouterDetails | null>(null);
  const [events, setEvents] = useState<RouterEvent[]>([]);
  const [syncs, setSyncs] = useState<SyncDiagnostic[]>([]);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [configText, setConfigText] = useState('{}');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch(`/api/routers/${encodeURIComponent(params.id)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not load router.');
    setRouter(data.router);
    setEvents(data.events);
    setSyncs(data.syncs);
    setName(data.router.name);
    setLocation(data.router.location || '');
    setConfigText(JSON.stringify(data.router.desired_config || {}, null, 2));
  }, [params.id]);

  useEffect(() => {
    let cancelled = false;
    void load().catch((err) => { if (!cancelled) setError((err as Error).message); });
    return () => { cancelled = true; };
  }, [load]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const desired_config = JSON.parse(configText) as Record<string, unknown>;
      if (!desired_config || Array.isArray(desired_config) || typeof desired_config !== 'object') {
        throw new Error('Configuration must be a JSON object.');
      }
      const response = await fetch(`/api/routers/${encodeURIComponent(params.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, location: location || null, desired_config }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update router.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <DashboardSidebar />
      <main className="flex-1 space-y-6 p-6 pb-24 md:p-8">
        <header>
          <Link href="/dashboard/routers" className="text-sm text-emerald-300 hover:underline">← My Routers</Link>
          <h1 className="mt-3 text-2xl font-semibold">{router?.name || 'Router details'}</h1>
          {router && <p className="font-mono text-sm text-slate-400">{router.router_uid}</p>}
        </header>
        {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {router && (
          <>
            <section className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:grid-cols-2 lg:grid-cols-3">
              <p>Status: {router.status}</p><p>Registration: {router.registration_status}</p><p>Installation: {router.installation_status}</p>
              <p>Deployment: {router.deployment_type}</p><p>WAN: {router.wan_status}</p><p>Connected users: {router.connected_users}</p>
              <p>Location: {router.location || 'Not provided'}</p><p>Site contact: {router.site_contact || 'Not provided'}</p>
              <p>Manufacturer: {router.manufacturer}</p><p>Model: {router.hardware_model}</p><p>Firmware: {router.firmware_version}</p>
              <p>OpenWrt: {router.openwrt_version}</p><p>Target: {router.openwrt_target}</p><p>CPU: {router.cpu_arch}</p>
              <p>Hardware revision: {router.hardware_revision}</p><p>Subtarget: {router.openwrt_subtarget}</p><p>Serial: {router.serial_number || 'Unknown'}</p>
              <p>Management MAC: {router.management_mac || 'Unknown'}</p><p>Agent: {router.agent_version} ({router.agent_build_id})</p><p>Firmware build: {router.firmware_build_id}</p>
              <p>RAM: {router.ram_mb ?? 'Unknown'} MB</p><p>Free flash: {router.flash_free_kb ?? 'Unknown'} KB</p>
              <p>Kernel / firewall: {router.kernel_version} / {router.firewall_type}</p>
              <p>Resource profile: {router.resource_profile}</p><p>Config version: {router.config_version}</p>
              <p>Last seen: {router.last_seen_at ? new Date(router.last_seen_at).toLocaleString() : 'Never'}</p>
            </section>

            <section className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <p>CPU: {router.cpu_percent === null ? 'Unknown' : `${Number(router.cpu_percent).toFixed(1)}%`}</p>
              <p>Memory: {router.memory_used_mb ?? 'Unknown'} / {router.memory_total_mb ?? 'Unknown'} MB</p>
              <p>Storage: {router.storage_used_mb ?? 'Unknown'} / {router.storage_total_mb ?? 'Unknown'} MB</p>
              <p>Uptime: {formatUptime(router.uptime_seconds)}</p>
              <p>WAN received: {formatBytes(router.wan_rx_bytes)}</p>
              <p>WAN sent: {formatBytes(router.wan_tx_bytes)}</p>
              <p>Hotspot sessions: {router.hotspot_sessions ?? 'Unknown'}</p>
              <p>PPPoE sessions: {router.pppoe_sessions ?? 'Unknown'}</p>
            </section>

            <form onSubmit={save} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="font-semibold">Router configuration</h2>
              <label className="block text-xs text-slate-400">Display name<input required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
              <label className="block text-xs text-slate-400">Location<input maxLength={200} value={location} onChange={(event) => setLocation(event.target.value)} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
              <label className="block text-xs text-slate-400">Desired config (JSON object)<textarea rows={8} value={configText} onChange={(event) => setConfigText(event.target.value)} className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white" /></label>
              <button disabled={saving} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">{saving ? 'Saving…' : 'Save configuration'}</button>
              <p className="text-xs text-slate-500">The agent applies desired configuration only when it polls. Save does not claim that router-side changes have completed.</p>
            </form>

            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 font-semibold">Recent sync diagnostics</h2>
              {syncs.length === 0 ? <p className="text-sm text-slate-400">No sync records received.</p> : (
                <ul className="space-y-2 text-sm">{syncs.map((item, index) => <li key={`${item.created_at}-${index}`} className="border-t border-slate-800 pt-2">{item.status} · {item.sync_type} · {new Date(item.created_at).toLocaleString()} · {item.items_processed} event(s){item.error_message ? ` · ${item.error_message}` : ''}</li>)}</ul>
              )}
            </section>
            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 font-semibold">Recent router events</h2>
              {events.length === 0 ? <p className="text-sm text-slate-400">No router events received.</p> : (
                <ul className="space-y-2 text-sm">{events.map((item, index) => <li key={`${item.event_id}-${index}`} className="border-t border-slate-800 pt-2">{item.event_type} · {new Date(item.occurred_at).toLocaleString()}</li>)}</ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
