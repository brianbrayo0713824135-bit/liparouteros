import React, { useCallback, useEffect, useRef, useState } from 'react';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error?: Error }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: undefined };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="app">
          <div style={{ padding: 40, color: '#ef5b5b', fontFamily: 'system-ui' }}>
            <h2>Installer Error</h2>
            <p>The installer interface failed to render.</p>
            <pre style={{ background: '#060b14', border: '1px solid #1d2b42', padding: 12, overflow: 'auto', maxHeight: 300 }}>{this.state.error?.message || String(this.state.error)}</pre>
            <p className="tiny">Check the logs in %APPDATA%\\LipaRouter OS Installer\\logs\\ for details.</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

type Device = {
  ip: string;
  openPorts: number[];
  detectedVia: string;
  model: string | null;
  manufacturer: string | null;
  hardware_revision: string | null;
  cpu_arch: string | null;
  ram_mb: number | null;
  flash_free_kb: number | null;
  openwrt_version: string | null;
  openwrt_target: string | null;
  agent_api_reachable: boolean;
  ssh_banner?: string;
  classification: { matched: boolean; reason?: string; device?: any };
};

type Catalogue = { devices: any[]; error?: string };

type LogEntry = { pct: number; msg: string; level: string; log?: string };

const NAV = [
  { id: 'discover', label: 'Router Discovery', ico: '◎' },
  { id: 'device', label: 'Device Information', ico: '◍' },
  { id: 'firmware', label: 'Firmware Catalogue', ico: '▤' },
  { id: 'backup', label: 'Backup & Recovery', ico: '⇪' },
  { id: 'install', label: 'Installation', ico: '▶' },
  { id: 'logs', label: 'Logs & Diagnostics', ico: '≡' },
];

function App() {
  const [tab, setTab] = useState('discover');
  const [devices, setDevices] = useState<Device[]>([]);
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [selected, setSelected] = useState<Device | null>(null);
  const [scanning, setScanning] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [progress, setProgress] = useState<LogEntry | null>(null);
  const [installing, setInstalling] = useState(false);
  const [simMode, setSimMode] = useState(true);
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [imageSha, setImageSha] = useState<string | null>(null);
  const [ssh, setSsh] = useState({ username: 'root', port: 22, privateKeyPath: '' });
  const [recovery, setRecovery] = useState<any>(null);
  const [sysInfo, setSysInfo] = useState<any>(null);

  const appendLog = useCallback((s: string, level?: string) => {
    const prefix = level === 'error' ? '[ERROR] ' : level === 'warn' ? '[WARN] ' : '';
    setLogs((prev) => [...prev, prefix + s].slice(-400));
  }, []);

  const lipaMissing = typeof window === 'undefined' || !window.lipa;

  useEffect(() => {
    if (lipaMissing) {
      appendLog('FATAL: window.lipa bridge is not available. Preload script may not have loaded.', 'error');
    }
  }, [lipaMissing, appendLog]);

  useEffect(() => {
    if (!lipaMissing) {
      window.lipa?.systemInfo?.().then(setSysInfo).catch(() => {});
      window.lipa?.catalogue?.().then(setCatalogue).catch(() => {});
      const off = window.lipa?.onInstallProgress?.((p: LogEntry) => {
        setProgress(p);
        if (p.log) setLogs((prev) => [...prev, p.log as string].slice(-400));
      });
      return () => { if (typeof off === 'function') off(); };
    }
  }, [lipaMissing]);

  const scan = useCallback(async () => {
    setScanning(true);
    appendLog('Scanning local network for routers...');
    try {
      const found = await window.lipa.discover();
      setDevices(found);
      if (found.length === 0) appendLog('No responsive devices found on scanned subnets.');
      else appendLog(`Discovered ${found.length} candidate device(s).`);
    } catch (e: any) {
      appendLog(`Scan error: ${e?.message || e}`);
    } finally {
      setScanning(false);
    }
  }, [appendLog]);

  const selectDevice = useCallback((d: Device) => {
    setSelected(d);
    if (d.classification?.matched && d.classification.device) {
      setRecovery({ title: 'Recovery options', steps: [
        'Do not power-cycle repeatedly. Wait for the device to finish booting.',
        'If unreachable: use the documented TFTP/recovery for the exact model.',
        'Restore the pre-flash backup via the device recovery mode.',
        'Contact support with logs if recovery fails.',
      ], procedure: d.classification.device.recovery_procedure });
    } else {
      setRecovery({ title: 'Recovery options', steps: ['Device not verified. There is no automatic recovery path. Contact support.'], procedure: null });
    }
  }, []);

  const pickImage = useCallback(async () => {
    const p = await window.lipa.pickFile();
    if (!p) return;
    setImagePath(p);
    setImageSha(null);
    appendLog(`Selected image: ${p}`);
    try {
      const sha = await window.lipa.sha256File(p);
      setImageSha(sha);
      appendLog(`SHA256: ${sha}`);
    } catch (e: any) { appendLog(`SHA256 error: ${e?.message}`); }
  }, [appendLog]);

  const runBackup = useCallback(async () => {
    if (!selected) return;
    appendLog(`Requesting backup of ${selected.ip}...`);
    try {
      const r = await window.lipa.backup({ ip: selected.ip, opts: { username: ssh.username, port: ssh.port, privateKeyPath: ssh.privateKeyPath || undefined } });
      if (r.ok) appendLog(`Backup created. ${r.sizeBytes ? `Size: ${r.sizeBytes} bytes` : ''} ${r.note || ''}`);
      else appendLog(`Backup failed: ${r.error}`, 'error');
    } catch (e: any) { appendLog(`Backup error: ${e?.message}`, 'error'); }
  }, [selected, ssh, appendLog]);

  const runInstall = useCallback(async () => {
    if (!selected) return;
    setInstalling(true);
    setProgress({ pct: 0, msg: simMode ? 'Starting SIMULATED install (no device will be modified).' : 'Starting real install...', level: 'info' });
    try {
      const r = await window.lipa.install({
        device: selected,
        firmware: imagePath ? { name: imagePath, sha256: imageSha } : null,
        opts: { username: ssh.username, port: ssh.port, privateKeyPath: ssh.privateKeyPath || undefined },
        simulate: simMode,
      });
      appendLog(`Install result: ${r.ok ? 'OK' : 'FAILED'} ${r.simulated ? '(simulated)' : ''} ${r.reason || ''}`, r.ok ? 'ok' : 'error');
      if (!r.ok && r.reason) appendLog(r.reason, 'error');
    } catch (e: any) { appendLog(`Install error: ${e?.message}`, 'error'); }
    finally { setInstalling(false); }
  }, [selected, simMode, imagePath, imageSha, ssh, appendLog]);

  const loadLogs = useCallback(async () => {
    try {
      const files = await window.lipa.logs();
      if (files.length > 0) {
        const tail = await window.lipa.logTail(files[0]);
        setLogs(tail.split('\n').filter(Boolean));
      }
    } catch { /* ignore */ }
  }, []);

  const selectedClass = selected?.classification;
  const verifiedDevice = selectedClass?.matched ? selectedClass.device : null;

  if (lipaMissing) {
    return (
      <ErrorBoundary>
        <div className="app">
          <div style={{ padding: 40, color: '#ef5b5b', fontFamily: 'system-ui', height: '100vh', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2>Installer Initialization Error</h2>
            <p>The <code>window.lipa</code> bridge is not available. The Electron preload script may not have loaded correctly.</p>
            <p>Check the diagnostic log at: <strong>%APPDATA%\\LipaRouter OS Installer\\logs\\</strong></p>
            <button onClick={() => window.location.reload()} style={{ padding: '8px 16px', cursor: 'pointer' }}>Reload</button>
          </div>
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="app">
        <aside className="sidebar">
          <nav className="nav">
            {NAV.map((n) => (
              <div
                key={n.id}
                className={`nav-item ${tab === n.id ? 'active' : ''}`}
                onClick={() => setTab(n.id)}
              >
                <span className="ico">{n.ico}</span> {n.label}
              </div>
            ))}
          </nav>
          <div className="sidebar-footer">
            <div>Version {sysInfo?.version ?? '2.0.0'}</div>
            <div className="tiny">Electron {sysInfo?.electron ?? '—'} · {sysInfo?.platform ?? '—'}</div>
            <div className="tiny" style={{ marginTop: 6 }}>Safety: no flashing without verification.</div>
          </div>
        </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <h1>{NAV.find((n) => n.id === tab)?.label}</h1>
            <div className="sub">LipaRouter OS — verified-device installer</div>
          </div>
          <div className="right">
            <span className={`badge ${simMode ? 'warn' : 'ok'}`}>{simMode ? 'SIMULATED MODE' : 'REAL DEVICE MODE'}</span>
            <button className="small" onClick={() => setSimMode((v) => !v)}>
              {simMode ? 'Switch to Real Mode' : 'Switch to Simulated Mode'}
            </button>
          </div>
        </header>

        <div className="content">
          {tab === 'discover' && (
            <div className="stack">
              <div className="card">
                <h2>Local network discovery</h2>
                <p className="hint">Discovers routers via TCP probing, the LipaRouter agent API, ARP cache, and SSH banners. Firmware is never chosen from an IP alone.</p>
                <div className="row">
                  <button className="primary" onClick={scan} disabled={scanning}>
                    {scanning ? 'Scanning…' : 'Scan for routers'}
                  </button>
                  <span className="muted small">{devices.length} device(s) found</span>
                </div>
              </div>

              <div className="card">
                <h3>Discovered devices</h3>
                {devices.length === 0 ? (
                  <p className="muted small">No devices yet. Start a scan or enter an IP manually on the Device Information tab.</p>
                ) : (
                  <table>
                    <thead><tr><th>IP</th><th>Model</th><th>Manufacturer</th><th>Ports</th><th>Detected via</th><th>Status</th></tr></thead>
                    <tbody>
                      {devices.map((d) => (
                        <tr key={d.ip} style={{ cursor: 'pointer' }} onClick={() => selectDevice(d)}>
                          <td className="mono">{d.ip}</td>
                          <td>{d.model || '—'}</td>
                          <td>{d.manufacturer || '—'}</td>
                          <td>{d.openPorts.join(', ') || '—'}</td>
                          <td>{d.detectedVia}</td>
                          <td>
                            <span className={`badge ${d.classification?.matched ? 'ok' : 'warn'}`}>
                              {d.classification?.matched ? 'Verified match' : 'Needs verification'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {tab === 'device' && (
            <div className="stack">
              <div className="card">
                <h2>Device information</h2>
                <p className="hint">Inspect a specific address. Identity is matched exactly (manufacturer + model + hardware revision) before any firmware is considered.</p>
                <div className="row">
                  <input className="mono" placeholder="192.168.1.1" style={{ width: 200 }} id="manual-ip" />
                  <button className="primary" onClick={async () => {
                    const ip = (document.getElementById('manual-ip') as HTMLInputElement)?.value.trim();
                    if (!ip) return;
                    appendLog(`Inspecting ${ip}...`);
                    try {
                      const d = await window.lipa.inspect(ip);
                      if (d.error) { appendLog(d.error, 'error'); return; }
                      selectDevice(d as Device);
                      appendLog(`Inspected ${ip}: ${d.model || 'unknown model'} via ${d.detectedVia}.`);
                    } catch (e: any) { appendLog(`Inspect error: ${e?.message}`, 'error'); }
                  }}>Inspect</button>
                </div>
              </div>

              {selected && (
                <>
                  <div className="grid cols-2">
                    <div className="card">
                      <h3>Hardware / firmware facts</h3>
                      <table>
                        <tbody>
                          <tr><th>IP</th><td className="mono">{selected.ip}</td></tr>
                          <tr><th>Manufacturer</th><td>{selected.manufacturer || '—'}</td></tr>
                          <tr><th>Model</th><td>{selected.model || '—'}</td></tr>
                          <tr><th>Hardware revision</th><td>{selected.hardware_revision || '—'}</td></tr>
                          <tr><th>CPU architecture</th><td>{selected.cpu_arch || '—'}</td></tr>
                          <tr><th>RAM</th><td>{selected.ram_mb ? `${selected.ram_mb} MB` : '—'}</td></tr>
                          <tr><th>Free flash</th><td>{selected.flash_free_kb ? `${Math.round(selected.flash_free_kb / 1024)} MB` : '—'}</td></tr>
                          <tr><th>OpenWrt version</th><td>{selected.openwrt_version || '—'}</td></tr>
                          <tr><th>OpenWrt target</th><td>{selected.openwrt_target || '—'}</td></tr>
                          <tr><th>Detection method</th><td>{selected.detectedVia}</td></tr>
                        </tbody>
                      </table>
                    </div>
                    <div className="card">
                      <h3>Compatibility verdict</h3>
                      {selectedClass?.matched ? (
                        <>
                          <p className="ok-text small">✓ Exact verified catalogue match.</p>
                          <table>
                            <tbody>
                              <tr><th>Recommended release</th><td>{verifiedDevice.recommended_release}</td></tr>
                              <tr><th>Profile</th><td>{verifiedDevice.recommended_profile}</td></tr>
                              <tr><th>Install method</th><td>{verifiedDevice.install_method}</td></tr>
                              <tr><th>Upgrade method</th><td>{verifiedDevice.upgrade_method}</td></tr>
                            </tbody>
                          </table>
                          <div className="divider" />
                          <p className="tiny warn-text">Warnings: {(verifiedDevice.warnings || []).join(' ') || 'None on file.'}</p>
                        </>
                      ) : (
                        <p className="warn-text small">⚠ {selectedClass?.reason || 'No verified firmware can be selected.'}</p>
                      )}
                      {selected.ssh_banner && <p className="tiny muted">SSH banner: <span className="mono">{selected.ssh_banner}</span></p>}
                    </div>
                  </div>

                  <div className="card">
                    <h3>Recovery guidance</h3>
                    {recovery ? (
                      <div className="small">
                        <p className="muted">{recovery.procedure || 'No procedure on file. Do not attempt flashing.'}</p>
                        <ol className="muted">{recovery.steps.map((s: string, i: number) => <li key={i}>{s}</li>)}</ol>
                      </div>
                    ) : <p className="muted small">Select a device to see recovery guidance.</p>}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'firmware' && (
            <div className="stack">
              <div className="card">
                <h2>Device-specific firmware catalogue</h2>
                <p className="hint">
                  Backed by verified release metadata. A firmware is only selectable when the detected device matches manufacturer + model + hardware revision exactly and is marked <strong>verified</strong>.
                  Approvals are never based on IP address or approximate model.
                </p>
                {!catalogue && <p className="muted small">Loading catalogue…</p>}
                {catalogue?.error && <p className="danger-text small">{catalogue.error}</p>}
              </div>

              {catalogue?.devices?.length ? (
                <div className="card">
                  <table>
                    <thead><tr><th>Manufacturer</th><th>Model</th><th>HW rev</th><th>Target</th><th>Flash</th><th>RAM</th><th>Release</th><th>Profile</th><th>Status</th></tr></thead>
                    <tbody>
                      {catalogue.devices.map((d: any, i: number) => (
                        <tr key={i}>
                          <td>{d.manufacturer}</td>
                          <td>{d.model}</td>
                          <td>{d.hardware_revision || '—'}</td>
                          <td className="mono">{d.openwrt_target || '—'}</td>
                          <td>{d.flash_mb ? `${d.flash_mb} MB` : '—'}</td>
                          <td>{d.ram_mb ? `${d.ram_mb} MB` : '—'}</td>
                          <td>{d.recommended_release}</td>
                          <td>{d.recommended_profile || '—'}</td>
                          <td>
                            <span className={`badge ${d.verification_status === 'verified' ? 'ok' : 'warn'}`}>{d.verification_status}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="card"><p className="muted small">Catalogue empty. Ensure resources/device-catalogue.json is bundled.</p></div>
              )}

              <div className="card">
                <h3>Safety rules</h3>
                <ul className="small muted" style={{ margin: 0, paddingLeft: 18 }}>
                  <li>Unverified devices are rejected for flashing.</li>
                  <li>Firmware is matched on exact identity, not IP or partial model.</li>
                  <li>No image is flashed without a backup/recovery path and explicit confirmation.</li>
                  <li>Simulated runs never modify hardware.</li>
                </ul>
              </div>
            </div>
          )}

          {tab === 'backup' && (
            <div className="stack">
              <div className="card">
                <h2>Backup original firmware & configuration</h2>
                <p className="hint">Creates a full configuration backup with the router's <code>sysupgrade -b</code> when SSH access is available. Never flash without a backup or documented recovery.</p>
                <div className="grid cols-2">
                  <div className="field">
                    <label>Router IP</label>
                    <input className="mono" value={selected?.ip || ''} placeholder="192.168.1.1" onChange={(e) => { if (selected) setSelected({ ...selected, ip: e.target.value }); }} />
                  </div>
                  <div className="field">
                    <label>SSH username</label>
                    <input value={ssh.username} onChange={(e) => setSsh({ ...ssh, username: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>SSH port</label>
                    <input type="number" value={ssh.port} onChange={(e) => setSsh({ ...ssh, port: Number(e.target.value) })} />
                  </div>
                  <div className="field">
                    <label>Private key path (optional)</label>
                    <div className="row">
                      <input className="mono" value={ssh.privateKeyPath} placeholder="C:\Users\you\.ssh\id_rsa" onChange={(e) => setSsh({ ...ssh, privateKeyPath: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="row" style={{ marginTop: 12 }}>
                  <button className="primary" onClick={runBackup} disabled={!selected}>Create backup</button>
                </div>
                {recovery && <div className="divider" />}
                {recovery && (
                  <div>
                    <p className="small"><strong>Recovery:</strong> {recovery.procedure || 'No procedure on file.'}</p>
                    <ol className="small muted">{recovery.steps.map((s: string, i: number) => <li key={i}>{s}</li>)}</ol>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'install' && (
            <div className="stack">
              <div className="card">
                <h2>Installation</h2>
                <p className="hint">Real installs require a verified device, a firmware image, and SSH access. Otherwise the run is clearly marked SIMULATED and changes nothing.</p>

                <div className="grid cols-2">
                  <div className="field">
                    <label>Target device</label>
                    <input className="mono" value={selected ? `${selected.ip} (${selected.model || 'unknown'})` : ''} placeholder="Select a device first" readOnly />
                  </div>
                  <div className="field">
                    <label>Firmware image</label>
                    <div className="row">
                      <input className="mono" value={imagePath || ''} placeholder="No image selected" readOnly />
                      <button className="small" onClick={pickImage}>Browse…</button>
                    </div>
                  </div>
                </div>

                <div className="row" style={{ marginTop: 12 }}>
                  <button className="primary" onClick={runInstall} disabled={installing || !selected}>
                    {installing ? 'Working…' : simMode ? 'Run Simulated Install' : 'Run Real Installation'}
                  </button>
                  {imageSha && <span className="tiny muted mono">SHA256 {imageSha.slice(0, 16)}…</span>}
                </div>

                {progress && (
                  <div style={{ marginTop: 16 }}>
                    <div className="row between">
                      <span className="small">{progress.msg}</span>
                      <span className="tiny muted">{progress.pct}%</span>
                    </div>
                    <div className="progress" style={{ marginTop: 8 }}>
                      <div style={{ width: `${progress.pct}%` }} />
                    </div>
                  </div>
                )}
              </div>

              <div className="card">
                <h3>Installation log</h3>
                <div className="log">
                  {logs.length === 0 && <span className="muted">No output yet.</span>}
                  {logs.map((l, i) => <div key={i}>{l}</div>)}
                </div>
              </div>
            </div>
          )}

          {tab === 'logs' && (
            <div className="stack">
              <div className="card">
                <div className="row between">
                  <h2>Logs & diagnostics</h2>
                  <div className="row">
                    <button className="small" onClick={scan}>Rescan network</button>
                    <button className="small" onClick={loadLogs}>Load log files</button>
                  </div>
                </div>
                <p className="hint">Application log files are stored in the user data logs folder. This view tails the most recent log.</p>
                <div className="log">
                  {logs.length === 0 && <span className="muted">No log loaded.</span>}
                  {logs.map((l, i) => {
                    const cls = l.toLowerCase().includes('error') ? 'err' : l.toLowerCase().includes('warn') ? 'warn' : l.toLowerCase().includes('success') ? 'ok' : '';
                    return <div key={i} className={cls}>{l}</div>;
                  })}
                </div>
              </div>
              <div className="card">
                <h3>Diagnostics</h3>
                <table>
                  <tbody>
                    <tr><th>Platform</th><td>{sysInfo?.platform}</td></tr>
                    <tr><th>Architecture</th><td>{sysInfo?.arch}</td></tr>
                    <tr><th>App version</th><td>{sysInfo?.version}</td></tr>
                    <tr><th>Electron</th><td>{sysInfo?.electron}</td></tr>
                    <tr><th>Node</th><td>{sysInfo?.node}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  </ErrorBoundary>
  );
}

export default App;