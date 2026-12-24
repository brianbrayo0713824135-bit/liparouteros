import http from 'node:http';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PORT = Number(process.env.PORT || 4173);
const MATRIX_PATH = resolve(process.cwd(), 'router/build/compatibility-matrix.json');
const COMPAT_MATRIX = JSON.parse(readFileSync(MATRIX_PATH, 'utf8'));

function generatePairCode() {
  return 'LPR' + crypto.randomBytes(4).toString('hex').toUpperCase();
}

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>LipaRouter OS — Unified Control Center</title>
  <style>
    :root{--bg:#070c17;--panel:#0f172a;--border:#1e293b;--text:#e2e8f0;--muted:#94a3b8;--accent:#10b981;--accent2:#38bdf8;--warn:#f59e0b}
    *{box-sizing:border-box;margin:0;padding:0}
    body{background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;display:flex;min-height:100vh}
    aside{width:252px;shrink:0;background:#0a1222;border-right:1px solid var(--border);padding:20px 14px;display:flex;flex-direction:column;gap:4px}
    .brand{display:flex;align-items:center;gap:10px;padding:0 8px 18px;border-bottom:1px solid var(--border);margin-bottom:10px}
    .logo{width:34px;height:34px;border-radius:9px;background:rgba(16,185,129,.16);color:var(--accent);display:grid;place-items:center;font-weight:800}
    .brand h1{font-size:15px;font-weight:700}
    .brand p{font-size:11px;color:var(--muted)}
    .nav-btn{width:100%;text-align:left;background:transparent;border:0;color:var(--muted);padding:9px 12px;border-radius:8px;font-size:13px;font-weight:500;cursor:pointer;display:flex;align-items:center;gap:9px}
    .nav-btn:hover{background:rgba(255,255,255,.04);color:var(--text)}
    .nav-btn.active{background:rgba(16,185,129,.15);color:#6ee7b7}
    main{flex:1;padding:24px 28px;overflow:auto}
    header{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:22px}
    header h2{font-size:22px;font-weight:700}
    header p{font-size:13px;color:var(--muted);margin-top:2px}
    .pill{font-size:12px;padding:6px 12px;border-radius:999px;border:1px solid var(--border);background:var(--panel);color:#cbd5e1}
    .pill b{color:var(--accent)}
    .grid{display:grid;gap:14px;margin-bottom:18px}
    .g4{grid-template-columns:repeat(auto-fit,minmax(190px,1fr))}
    .g2{grid-template-columns:repeat(auto-fit,minmax(320px,1fr))}
    .card{background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:18px}
    .kpi-label{font-size:12px;color:var(--muted)}
    .kpi-val{font-size:24px;font-weight:700;margin-top:6px}
    .kpi-sub{font-size:11px;color:var(--accent);margin-top:4px}
    .badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600}
    .b-ok{background:rgba(16,185,129,.15);color:#6ee7b7}
    .b-warn{background:rgba(245,158,11,.15);color:#fcd34d}
    .b-info{background:rgba(56,189,248,.15);color:#7dd3fc}
    table{width:100%;border-collapse:collapse;font-size:13px}
    th,td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--border)}
    th{color:var(--muted);font-weight:600;font-size:12px}
    .btn{background:var(--accent);color:#042f2e;border:0;border-radius:8px;padding:9px 14px;font-weight:700;font-size:13px;cursor:pointer}
    .btn-ghost{background:transparent;border:1px solid var(--border);color:var(--text);border-radius:8px;padding:8px 14px;font-size:13px;cursor:pointer}
    input,select{width:100%;background:#091020;border:1px solid var(--border);color:var(--text);border-radius:8px;padding:9px 11px;font-size:13px;margin-top:5px}
    label{font-size:12px;color:var(--muted);display:block;margin-bottom:12px}
    .steps{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px}
    .step{font-size:11px;padding:5px 10px;border-radius:999px;border:1px solid var(--border);color:var(--muted)}
    .step.on{border-color:var(--accent);color:#6ee7b7;background:rgba(16,185,129,.12)}
    pre{background:#060a14;border:1px solid var(--border);border-radius:8px;padding:12px;font-size:12px;overflow:auto;color:#a7f3d0;margin-top:8px}
    .qr{width:96px;height:96px;border-radius:8px;background:#fff;color:#000;display:grid;place-items:center;font-size:10px;font-weight:700;text-align:center;padding:6px;flex-shrink:0}
    @media(max-width:860px){body{flex-direction:column}aside{width:100%;flex-direction:row;overflow-x:auto}.brand{display:none}}
  </style>
</head>
<body>
  <aside>
    <div class="brand">
      <div class="logo">LR</div>
      <div><h1>LipaRouter OS</h1><p>Unified Operating System</p></div>
    </div>
    <button class="nav-btn active" data-tab="overview">Overview</button>
    <button class="nav-btn" data-tab="deploy">Deploy Router</button>
    <button class="nav-btn" data-tab="routers">My Routers</button>
    <button class="nav-btn" data-tab="clients">Connected Clients</button>
    <button class="nav-btn" data-tab="customers">Customers</button>
    <button class="nav-btn" data-tab="packages">Packages</button>
    <button class="nav-btn" data-tab="vouchers">Vouchers</button>
    <button class="nav-btn" data-tab="payments">Payments (M-Pesa)</button>
    <button class="nav-btn" data-tab="portal">Captive Portal</button>
    <button class="nav-btn" data-tab="network">Network Config</button>
    <button class="nav-btn" data-tab="reports">Reports & Analytics</button>
    <button class="nav-btn" data-tab="updates">System Updates</button>
    <button class="nav-btn" data-tab="docs">Documentation</button>
    <button class="nav-btn" data-tab="account">Account & Security</button>
  </aside>

  <main>
    <header>
      <div>
        <h2 id="pageTitle">Overview</h2>
        <p id="pageSub">Central control panel — primary production URL: <code>https://liparouteros.ispflow.co.ke</code></p>
      </div>
      <div class="pill">Local Preview: <b>localhost:4173</b> · Mode: <b>Demo / Pre-DB</b></div>
    </header>
    <div id="view"></div>
  </main>

  <script>
    const TARGETS = ${JSON.stringify(COMPAT_MATRIX.targets)};
    let currentTab = 'overview';
    let wizardStep = 1;
    let selectedTarget = TARGETS[0].target;
    let pairCode = '';

    const views = {
      overview: () => \`
        <div class="grid g4">
          <div class="card"><div class="kpi-label">Today's Income</div><div class="kpi-val">KSh 0</div><div class="kpi-sub">Connect PostgreSQL for live figures</div></div>
          <div class="card"><div class="kpi-label">Weekly Income</div><div class="kpi-val">KSh 0</div><div class="kpi-sub">No fabricated production stats</div></div>
          <div class="card"><div class="kpi-label">Active Customers</div><div class="kpi-val">0</div><div class="kpi-sub">0 online · 0 expired</div></div>
          <div class="card"><div class="kpi-label">Active Routers</div><div class="kpi-val">0 / 0</div><div class="kpi-sub">Use Deploy Router to pair</div></div>
        </div>
        <div class="grid g2">
          <div class="card">
            <h3 style="margin-bottom:8px">Quick Actions</h3>
            <p style="font-size:13px;color:var(--muted);margin-bottom:14px">LipaRouter OS unifies your billing engine, captive portal, router fleet, and M-Pesa callbacks under one control center.</p>
            <button class="btn" onclick="switchTab('deploy')">Open Router Deployment Wizard</button>
          </div>
          <div class="card">
            <h3 style="margin-bottom:8px">Local Router Access</h3>
            <div style="display:flex;gap:14px;align-items:center">
              <div class="qr">QR<br>liparouter<br>.local</div>
              <div style="font-size:13px;color:var(--muted)">
                <div>Hostname: <code style="color:#6ee7b7">http://liparouter.local</code></div>
                <div style="margin-top:4px">Detected Fallback IP: <code style="color:#7dd3fc">http://&lt;router-lan-ip&gt;</code></div>
                <div style="margin-top:6px;font-size:12px">Works on the router's LAN even when WAN/internet is unavailable.</div>
              </div>
            </div>
          </div>
        </div>\`,

      deploy: () => {
        const t = TARGETS.find(x => x.target === selectedTarget) || TARGETS[0];
        return \`
          <div class="card">
            <div class="steps">
              \${['1. Hardware','2. Detect/Confirm','3. Compatibility','4. Package','5. Backup & Safety','6. Pair Code','7. Connect','8. Confirmed'].map((s,i) => \`<span class="step \${wizardStep===i+1?'on':''}">\${s}</span>\`).join('')}
            </div>
            \${wizardStep === 1 ? \`
              <h3>Step 1: Select Hardware Detection Method</h3>
              <p style="font-size:13px;color:var(--muted);margin:8px 0 14px">Choose automatic detection on an existing OpenWrt router or select a target manually to inspect compatibility.</p>
              <label>Target Platform
                <select onchange="selectedTarget=this.value">
                  \${TARGETS.map(x => \`<option value="\${x.target}" \${x.target===selectedTarget?'selected':''}>\${x.target} (\${x.architecture}) — \${x.recommended_profile}</option>\`).join('')}
                </select>
              </label>
              <button class="btn" onclick="wizardStep=3;render()">Check Compatibility</button>\` : ''}
            \${wizardStep === 3 ? \`
              <h3>Step 3: Compatibility Check</h3>
              <p style="font-size:13px;color:var(--muted);margin:8px 0">Target: <code>\${t.target}</code> · Arch: <code>\${t.architecture}</code> · Status: <span class="badge b-warn">\${t.status} (unverified on hardware)</span></p>
              <p style="font-size:13px;color:var(--muted);margin:6px 0 14px">\${t.notes}</p>
              <div style="display:flex;gap:8px">
                <button class="btn-ghost" onclick="wizardStep=1;render()">Back</button>
                <button class="btn" onclick="wizardStep=5;render()">Next: Backup & Safety</button>
              </div>\` : ''}
            \${wizardStep === 5 ? \`
              <h3>Step 5: Installation, Backup & Recovery</h3>
              <p style="font-size:13px;color:var(--muted);margin:8px 0">Always run in dry-run mode first. Existing ISP/network UCI configs are backed up before any change. Never flash unverified firmware.</p>
              <pre>DRY_RUN=1 sh router/agent/install.sh
sh router/agent/detect.sh</pre>
              <div style="display:flex;gap:8px;margin-top:14px">
                <button class="btn-ghost" onclick="wizardStep=3;render()">Back</button>
                <button class="btn" onclick="generatePair()">Generate Pairing Identity</button>
              </div>\` : ''}
            \${wizardStep === 6 ? \`
              <h3>Step 6: Unique Router Pairing Identity</h3>
              <p style="font-size:13px;color:var(--muted);margin:8px 0">Configure outbound HTTPS sync on the router using this identity:</p>
              <pre>LIPAROUTER_CLOUD_URL="https://liparouteros.ispflow.co.ke"
LIPAROUTER_ROUTER_UID="\${pairCode}"
LIPAROUTER_ROUTER_TOKEN="&lt;issued-on-registration&gt;"
sh /usr/libexec/liparouter/sync.sh</pre>
              <div style="display:flex;gap:8px;margin-top:14px">
                <button class="btn-ghost" onclick="wizardStep=1;render()">Start Over</button>
                <button class="btn" onclick="wizardStep=8;render()">Confirm Pairing</button>
              </div>\` : ''}
            \${wizardStep === 8 ? \`
              <h3>Step 8: Router Registration Ready</h3>
              <p style="font-size:13px;color:var(--muted);margin:8px 0">Router <code>\${pairCode}</code> (\${t.target}) is queued for live heartbeat verification from <code>https://liparouteros.ispflow.co.ke/api/router/sync</code>.</p>
              <button class="btn" onclick="wizardStep=1;render()">Deploy Another Router</button>\` : ''}
          </div>\`;
      },

      routers: () => \`
        <div class="card">
          <h3 style="margin-bottom:12px">Universal OpenWrt Target Matrix</h3>
          <table>
            <thead><tr><th>Target</th><th>Architecture</th><th>Profile</th><th>Status</th><th>Notes</th></tr></thead>
            <tbody>
              \${TARGETS.map(t => \`<tr><td><code>\${t.target}</code></td><td><code>\${t.architecture}</code></td><td><span class="badge b-info">\${t.recommended_profile}</span></td><td><span class="badge b-warn">\${t.status}</span></td><td style="color:var(--muted)">\${t.notes}</td></tr>\`).join('')}
            </tbody>
          </table>
        </div>\`,

      default: (name) => \`
        <div class="card">
          <h3 style="margin-bottom:8px">\${name}</h3>
          <p style="font-size:13px;color:var(--muted)">Part of the unified LipaRouter OS control center hosted at <code>https://liparouteros.ispflow.co.ke</code>. Connect your managed PostgreSQL instance (<code>DATABASE_URL</code>) and apply <code>cloud/db/schema.sql</code> + <code>002_universal_hardware.sql</code> to populate live records.</p>
        </div>\`
    };

    const titles = {
      overview:'Overview', deploy:'Deploy Router', routers:'My Routers', clients:'Connected Clients',
      customers:'Customers', packages:'Packages', vouchers:'Vouchers', payments:'Payments (M-Pesa)',
      portal:'Captive Portal', network:'Network Configuration', reports:'Reports & Analytics',
      updates:'System Updates', docs:'Documentation', account:'Account & Security'
    };

    function render() {
      document.getElementById('pageTitle').textContent = titles[currentTab] || 'LipaRouter OS';
      document.getElementById('view').innerHTML = views[currentTab] ? views[currentTab]() : views.default(titles[currentTab]);
    }
    function switchTab(tab) {
      currentTab = tab;
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
      render();
    }
    async function generatePair() {
      const res = await fetch('/api/pair-code');
      const data = await res.json();
      pairCode = data.router_uid;
      wizardStep = 6;
      render();
    }
    document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
    render();
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  if (req.url === '/api/pair-code') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ router_uid: generatePairCode() }));
    return;
  }
  if (req.url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', product: 'LipaRouter OS', url: 'https://liparouteros.ispflow.co.ke' }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(HTML);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`LipaRouter OS preview running at http://localhost:${PORT}`);
});
