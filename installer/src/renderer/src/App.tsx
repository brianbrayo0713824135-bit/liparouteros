import React, { useCallback, useEffect, useState } from 'react';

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
            <p className="tiny">Check %APPDATA%\\liparouter-os-installer\\logs\\ and %TEMP%\\liparouter-os-installer-startup.log for details.</p>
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

type PairingVerification = {
  router: {
    id: string;
    router_uid: string;
    name: string;
    location: string | null;
    deployment_type: string;
  };
  expires_at: string;
};

const NAV = [
  { id: 'pair', label: 'Pair Router', ico: '⌁' },
  { id: 'discover', label: 'Router Discovery', ico: '◎' },
  { id: 'device', label: 'Device Information', ico: '◍' },
  { id: 'firmware', label: 'Firmware Catalogue', ico: '▤' },
  { id: 'backup', label: 'Backup & Recovery', ico: '⇪' },
  { id: 'install', label: 'Installation', ico: '▶' },
  { id: 'logs', label: 'Logs & Diagnostics', ico: '≡' },
];

function App() {
  const [tab, setTab] = useState('pair');
  const [devices, setDevices] = useState<Device[]>([]);
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [selected, setSelected] = useState<Device | null>(null);
  const [scanning, setScanning] = useState(false);
  const [pairing, setPairing] = useState(false);
  const [verifyingPairingCode, setVerifyingPairingCode] = useState(false);
  const [pairingCode, setPairingCode] = useState('');
  const [pairingVerification, setPairingVerification] = useState<PairingVerification | null>(null);
  const [pairingVerificationError, setPairingVerificationError] = useState<string | null>(null);
  const [pairingIp, setPairingIp] = useState('');
  const [pairingUsername, setPairingUsername] = useState('root');
  const [pairingPort, setPairingPort] = useState(22);
  const [privateKeyPath, setPrivateKeyPath] = useState('');
  const [pairResult, setPairResult] = useState<any>(null);
  const [logs, setLogs] = useState<string[]>([]);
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
      window.lipa.systemInfo().then(setSysInfo).catch((e) => appendLog(`System information error: ${e?.message || e}`, 'error'));
      window.lipa.catalogue().then(setCatalogue).catch((e) => appendLog(`Catalogue error: ${e?.message || e}`, 'error'));
    }
  }, [lipaMissing, appendLog]);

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

  const verifyPairingCode = useCallback(async () => {
    if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{26}$/i.test(pairingCode)) {
      setPairingVerificationError('Enter the complete 26-character pairing code.');
      return;
    }
    setVerifyingPairingCode(true);
    setPairingVerificationError(null);
    setPairingVerification(null);
    try {
      const result = await window.lipa.verifyPairingCode(pairingCode);
      if (!result.ok || !result.router || !result.expires_at) {
        throw new Error(result.error || 'Pairing-code verification failed.');
      }
      setPairingVerification({ router: result.router, expires_at: result.expires_at });
      appendLog(`Pairing code verified for router ${result.router.name} (${result.router.router_uid}).`);
      await scan();
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      setPairingVerificationError(message);
      appendLog(`Pairing-code verification failed: ${message}`, 'error');
    } finally {
      setVerifyingPairingCode(false);
    }
  }, [appendLog, pairingCode, scan]);

  const pastePairingCode = useCallback(async () => {
    try {
      const value = await navigator.clipboard.readText();
      setPairingCode(value.trim().toUpperCase().replace(/[^ABCDEFGHJKLMNPQRSTUVWXYZ23456789]/g, ''));
      setPairingVerification(null);
      setPairingVerificationError(null);
    } catch (e: unknown) {
      const detail = e instanceof Error ? e.message : String(e);
      setPairingVerificationError(`Could not read the clipboard: ${detail}`);
    }
  }, []);

  const pairRouter = useCallback(async () => {
    if (!pairingVerification || new Date(pairingVerification.expires_at).getTime() <= Date.now()) {
      appendLog('Verify a current pairing code before continuing.', 'error');
      return;
    }
    if (!pairingIp || !privateKeyPath) {
      appendLog('Enter the router IPv4 address and an SSH private-key path.', 'error');
      return;
    }
    const accepted = window.confirm(
      'Install the LipaRouter management agent on this router and send the pairing code? This does not install firmware or change network configuration.'
    );
    if (!accepted) return;

    setPairing(true);
    setPairResult(null);
    appendLog('Starting router agent pairing.');
    try {
      const result = await window.lipa.pairRouter({
        pairingCode,
        ip: pairingIp.trim(),
        username: pairingUsername.trim(),
        port: pairingPort,
        privateKeyPath: privateKeyPath.trim(),
      });
      setPairResult(result);
      if (result.ok) {
        appendLog(`Router agent paired and first authenticated sync completed for ${result.device.model || 'unknown model'}.`);
        setPairingCode('');
      } else {
        appendLog(`Pairing stopped at ${result.stage}: ${result.error}`, 'error');
      }
    } catch (e: any) {
      appendLog(`Pairing failed: ${e?.message || e}`, 'error');
    } finally {
      setPairing(false);
    }
  }, [appendLog, pairingCode, pairingIp, pairingPort, pairingUsername, pairingVerification, privateKeyPath]);

  const openRouterDashboard = useCallback(async () => {
    try {
      await window.lipa.openRouterDashboard();
    } catch (e: any) {
      appendLog(`Could not open the router dashboard: ${e?.message || e}`, 'error');
    }
  }, [appendLog]);

  const choosePrivateKey = useCallback(async () => {
    try {
      const keyPath = await window.lipa.selectPrivateKey();
      if (keyPath) setPrivateKeyPath(keyPath);
    } catch (e: any) {
      appendLog(`Could not select the SSH private key: ${e?.message || e}`, 'error');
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

  const runBackup = useCallback(async () => {
    if (!selected) return;
    appendLog(`Requesting backup of ${selected.ip}...`);
    try {
      const r = await window.lipa.backup({ ip: selected.ip, opts: { username: ssh.username, port: ssh.port, privateKeyPath: ssh.privateKeyPath || undefined } });
      if (r.ok) appendLog(`Backup created. ${r.sizeBytes ? `Size: ${r.sizeBytes} bytes` : ''} ${r.note || ''}`);
      else appendLog(`Backup failed: ${r.error}`, 'error');
    } catch (e: any) { appendLog(`Backup error: ${e?.message}`, 'error'); }
  }, [selected, ssh, appendLog]);

  const loadLogs = useCallback(async () => {
    try {
      const files = await window.lipa.logs();
      if (files.length > 0) {
        const tail = await window.lipa.logTail(files[0]);
        setLogs(tail.split('\n').filter(Boolean));
      }
    } catch (e: any) {
      appendLog(`Could not load diagnostic logs: ${e?.message || e}`, 'error');
    }
  }, [appendLog]);

  const selectedClass = selected?.classification;
  const verifiedDevice = selectedClass?.matched ? selectedClass.device : null;

  if (lipaMissing) {
    return (
      <ErrorBoundary>
        <div className="app">
          <div style={{ padding: 40, color: '#ef5b5b', fontFamily: 'system-ui', height: '100vh', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2>Installer Initialization Error</h2>
            <p>The <code>window.lipa</code> bridge is not available. The Electron preload script may not have loaded correctly.</p>
            <p>Check %APPDATA%\\liparouter-os-installer\\logs\\ and %TEMP%\\liparouter-os-installer-startup.log.</p>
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
            <div className="sub">LipaRouter OS — router discovery and safety checks</div>
          </div>
          <div className="right">
            <span className="badge warn">NO APPROVED FIRMWARE RELEASE</span>
          </div>
        </header>

        <div className="content">
          {tab === 'pair' && (
            <div className="stack">
              <div className="card">
                <h2>Step 1 — Verify your router pairing code</h2>
                <p className="hint">
                  Enter the one-time code created for your organisation. The installer checks it with LipaRouter OS over HTTPS before showing the registered router identity.
                </p>
                <div className="field">
                  <label htmlFor="pairing-code">Single-use pairing code</label>
                  <div className="row">
                    <input
                      id="pairing-code"
                      className="mono"
                      type="password"
                      autoComplete="off"
                      maxLength={26}
                      value={pairingCode}
                      onChange={(event) => {
                        setPairingCode(event.target.value.toUpperCase().replace(/[^ABCDEFGHJKLMNPQRSTUVWXYZ23456789]/g, ''));
                        setPairingVerification(null);
                        setPairingVerificationError(null);
                      }}
                      placeholder="26 characters"
                    />
                    <button type="button" onClick={pastePairingCode}>Paste</button>
                    <button className="primary" onClick={verifyPairingCode} disabled={verifyingPairingCode || pairingCode.length !== 26}>
                      {verifyingPairingCode ? 'Verifying…' : 'Verify and continue'}
                    </button>
                  </div>
                  {pairingVerificationError && <p role="alert" className="danger-text small">{pairingVerificationError}</p>}
                </div>
                {pairingVerification && (
                  <div className="card" style={{ marginTop: 14 }}>
                    <h3>Pairing code verified</h3>
                    <p className="ok-text small">This code is valid and has not expired or been used. Verification does not consume the code.</p>
                    <table>
                      <tbody>
                        <tr><th>Router</th><td>{pairingVerification.router.name}</td></tr>
                        <tr><th>Router ID</th><td className="mono">{pairingVerification.router.id}</td></tr>
                        <tr><th>Router UID</th><td className="mono">{pairingVerification.router.router_uid}</td></tr>
                        <tr><th>Location</th><td>{pairingVerification.router.location || 'Not provided'}</td></tr>
                        <tr><th>Code expires</th><td>{new Date(pairingVerification.expires_at).toLocaleString()}</td></tr>
                      </tbody>
                    </table>
                    <p className="tiny muted">The code is bound to this router and its ISP. Continue only if the displayed details are correct.</p>
                  </div>
                )}
                {pairingVerification && (
                  <>
                    <h3 style={{ marginTop: 18 }}>Step 2 — Connect to the detected router</h3>
                    <p className="hint">The installer has started a read-only local network scan. Select a candidate below or enter its private IPv4 address. Identity is re-read over authenticated SSH before agent installation.</p>
                    <div className="row" style={{ marginBottom: 16 }}>
                      <button className="primary" onClick={openRouterDashboard}>Open router dashboard</button>
                      <button onClick={scan} disabled={scanning}>{scanning ? 'Scanning…' : 'Scan again'}</button>
                    </div>
                    <div className="grid cols-2">
                  <div className="field">
                    <label htmlFor="pairing-ip">Router IPv4 address</label>
                    <input
                      id="pairing-ip"
                      className="mono"
                      value={pairingIp}
                      onChange={(event) => setPairingIp(event.target.value)}
                      placeholder="192.168.1.1"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pairing-username">SSH username</label>
                    <input
                      id="pairing-username"
                      value={pairingUsername}
                      onChange={(event) => setPairingUsername(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pairing-port">SSH port</label>
                    <input
                      id="pairing-port"
                      type="number"
                      min={1}
                      max={65535}
                      value={pairingPort}
                      onChange={(event) => setPairingPort(Number(event.target.value))}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pairing-key">SSH private-key file</label>
                    <div className="row">
                      <input
                        id="pairing-key"
                        className="mono"
                        style={{ flex: 1, minWidth: 220 }}
                        value={privateKeyPath}
                        onChange={(event) => setPrivateKeyPath(event.target.value)}
                        placeholder="C:\\Users\\you\\.ssh\\id_ed25519"
                      />
                      <button type="button" onClick={choosePrivateKey}>Browse</button>
                    </div>
                  </div>
                </div>
                <p className="tiny muted" style={{ marginTop: 12 }}>
                  Windows OpenSSH Client and key-based router access are required. The key is used locally and is not uploaded. First SSH connections use trust-on-first-use; verify the local router address before continuing. Router credentials are created by the router agent and stored on the router with root-only permissions.
                </p>
                <p className="tiny muted">No approved firmware release is available. This workflow does not flash firmware or modify the router's network configuration.</p>
                <div className="row" style={{ marginTop: 14 }}>
                  <button
                    className="primary"
                    onClick={pairRouter}
                    disabled={pairing || !pairingVerification || !pairingIp || !privateKeyPath}
                  >
                    {pairing ? 'Pairing router…' : 'Install agent and pair'}
                  </button>
                </div>
                  </>
                )}
              </div>

              {devices.length > 0 && (
                <div className="card">
                  <h3>Discovered network candidates</h3>
                  <p className="hint">TCP discovery alone does not prove device identity. Select an address to continue with authenticated SSH hardware detection.</p>
                  <div className="stack">
                    {devices.map((device) => (
                      <div className="row between" key={device.ip}>
                        <span className="small">
                          <span className="mono">{device.ip}</span> · {device.manufacturer || 'Unknown'} {device.model || 'device'}
                        </span>
                        <button className="small" onClick={() => setPairingIp(device.ip)}>Use this address</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {pairResult && (
                <div className="card">
                  <h3>{pairResult.ok ? 'Router agent sync completed' : 'Pairing did not complete'}</h3>
                  {pairResult.ok ? (
                    <>
                      <p className="ok-text small">The router agent accepted the pairing code and its first authenticated sync completed.</p>
                      <table>
                        <tbody>
                          <tr><th>Manufacturer</th><td>{pairResult.device.manufacturer || 'Not reported'}</td></tr>
                          <tr><th>Model</th><td>{pairResult.device.model || 'Not reported'}</td></tr>
                          <tr><th>Hardware revision</th><td>{pairResult.device.hardware_revision || 'Not reported'}</td></tr>
                          <tr><th>OpenWrt target</th><td className="mono">{pairResult.device.openwrt_target}</td></tr>
                          <tr><th>CPU architecture</th><td>{pairResult.device.cpu_arch || 'Not reported'}</td></tr>
                        </tbody>
                      </table>
                      <p className="tiny muted">Confirm the router appears under the organisation that created the pairing code.</p>
                    </>
                  ) : (
                    <>
                      <p className="danger-text small">Stopped at {pairResult.stage}: {pairResult.error}</p>
                      {pairResult.agentInstalled && (
                        <p className="tiny muted">
                          {pairResult.credentialsStored === true
                            ? 'The agent is installed and router credentials were saved, but the first sync failed. The agent retries automatically; do not pair this router again.'
                            : pairResult.credentialsStored === false
                              ? 'The agent is installed but has no cloud credential yet. Check the code and internet connection; generate a fresh code if this one expired.'
                              : 'The agent may be installed, but its credential state could not be checked. Inspect router logs before retrying.'}
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}

              <div className="card">
                <h3>Safety and recovery</h3>
                <ul className="small muted" style={{ margin: 0, paddingLeft: 18 }}>
                  <li>The agent installer backs up existing UCI network settings before installing its service.</li>
                  <li>Existing router credentials block re-pairing; this wizard does not rotate or replace them.</li>
                  <li>Unknown OpenWrt targets are rejected. MikroTik RouterOS devices are not supported by this agent workflow.</li>
                  <li>Firmware installation remains disabled until an exact hardware profile and signed image pass physical validation.</li>
                </ul>
              </div>
            </div>
          )}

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
                <h2>Device compatibility catalogue</h2>
                <p className="hint">
                  Profiles under investigation are shown for transparency only. None is installable until its exact hardware revision and firmware image pass physical validation and release approval.
                </p>
                {!catalogue && <p className="muted small">Loading catalogue…</p>}
                {catalogue?.error && <p className="danger-text small">{catalogue.error}</p>}
              </div>

              {catalogue?.devices?.length ? (
                <div className="card">
                  <table>
                    <thead><tr><th>Manufacturer</th><th>Model</th><th>HW rev</th><th>Target</th><th>Flash</th><th>RAM</th><th>Candidate release</th><th>Profile</th><th>Status</th></tr></thead>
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
                  <li>No image is currently approved for installation.</li>
                  <li>This build never simulates flashing or reports an installation as successful.</li>
                </ul>
              </div>
            </div>
          )}

          {tab === 'backup' && (
            <div className="stack">
              <div className="card">
                <h2>Router-side configuration archive</h2>
                <p className="hint">Creates an OpenWrt configuration archive at <code>/tmp/liparouter-backup.tar.gz</code> using SSH. This build does not download the archive to this PC or back up firmware partitions.</p>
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
                  <button className="primary" onClick={runBackup} disabled={!selected}>Create router-side archive</button>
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
                <p className="hint">Firmware installation is disabled. No exact device profile has passed physical validation, no signed firmware release is approved, and real flashing plus reboot verification are not implemented.</p>
                <button className="primary" disabled title="No approved firmware release or real installation workflow is available.">
                  Installation unavailable
                </button>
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