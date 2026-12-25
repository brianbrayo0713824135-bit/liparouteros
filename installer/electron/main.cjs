// LipaRouter OS Installer - Electron main process
// Firmware installation stays disabled until real device validation and an
// approved, signed release are available.

const path = require('path');
const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const { execFile, spawn } = require('child_process');
const STARTUP_LOG_PATH = path.join(os.tmpdir(), 'liparouter-os-installer-startup.log');

function writeStartupTrace(message) {
  try {
    fs.appendFileSync(STARTUP_LOG_PATH, `[${new Date().toISOString()}] ${message}\n`);
  } catch (error) {
    console.error('Could not write the installer startup trace.', error);
  }
}

writeStartupTrace('Electron main process entry.');
const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
writeStartupTrace('Electron module loaded.');
process.on('uncaughtException', (error) => {
  const message = `Uncaught main-process exception: ${error.stack || error.message}`;
  writeStartupTrace(message);
  dialog.showErrorBox('LipaRouter OS Installer startup failed', message);
  app.exit(1);
});
process.on('unhandledRejection', (reason) => {
  const message = reason instanceof Error ? reason.stack || reason.message : String(reason);
  writeStartupTrace(`Unhandled main-process rejection: ${message}`);
  dialog.showErrorBox('LipaRouter OS Installer error', message);
});

const { classify } = require('./compatibility.cjs');
const { pairRouterAgent } = require('./pairing.cjs');
const { verifyPairingCode } = require('./cloud-pairing.cjs');

let IS_DEV;
try { IS_DEV = !app.isPackaged; } catch { IS_DEV = process.resourcesPath.endsWith('Electron') || process.resourcesPath.includes('electron'); }
const MAIN_WINDOW_URL = IS_DEV ? 'http://localhost:5173' : null;
const RESOURCES_DIR = IS_DEV ? path.join(__dirname, '..', 'resources') : path.join(process.resourcesPath, 'resources');
const CATALOGUE_PATH = path.join(RESOURCES_DIR, 'device-catalogue.json');
const MATRIX_PATH = path.join(RESOURCES_DIR, 'compatibility-matrix.json');
const AGENT_DIR = IS_DEV
  ? path.join(__dirname, '..', '..', 'router', 'agent')
  : path.join(process.resourcesPath, 'router-agent');

let mainWindow = null;

function logDir() {
  const directory = path.join(app.getPath('userData'), 'logs');
  if (!fs.existsSync(directory)) fs.mkdirSync(directory, { recursive: true });
  return directory;
}
function writeLog(entry) {
  const line = `[${new Date().toISOString()}] ${entry.level.toUpperCase()}: ${entry.message}`;
  try {
    const file = path.join(logDir(), `installer-${new Date().toISOString().slice(0, 10)}.log`);
    fs.appendFileSync(file, line + '\n');
  } catch (error) {
    try {
      fs.appendFileSync(STARTUP_LOG_PATH, `${line}\nLog write failure: ${error.message}\n`);
    } catch (startupLogError) {
      console.error('Failed to write installer diagnostics.', startupLogError);
    }
  }
  return line;
}

function showStartupFailure(message) {
  writeLog({ level: 'error', message });
  const escaped = message.replace(/[&<>"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
  })[character]);
  const html = `<!doctype html><meta charset="utf-8"><title>Installer startup failed</title><body style="font:16px system-ui;padding:32px;background:#0b1120;color:#e2e8f0"><h1>Installer startup failed</h1><p>The interface could not start.</p><pre style="white-space:pre-wrap">${escaped}</pre><p>Diagnostics: ${STARTUP_LOG_PATH}</p></body>`;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`).catch((error) => {
      writeLog({ level: 'error', message: `Could not display startup error: ${error.message}` });
    });
    mainWindow.show();
    return;
  }
  dialog.showErrorBox('LipaRouter OS Installer startup failed', message);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    title: 'LipaRouter OS Installer',
    icon: path.join(RESOURCES_DIR, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    const message = `Failed to load ${validatedURL}: ${errorDescription} (code ${errorCode})`;
    writeLog({ level: 'error', message });
    if (IS_DEV && MAIN_WINDOW_URL) {
      writeLog({ level: 'warn', message: 'Dev server unavailable, falling back to bundled index.html' });
      mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html')).catch((err) => {
        showStartupFailure(`Fallback load failed: ${err.message}`);
      });
    } else if (errorCode !== -3) {
      showStartupFailure(message);
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.once('did-finish-load', () => {
    if (!mainWindow.isDestroyed()) mainWindow.show();
  });
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    showStartupFailure(`Renderer process exited (${details.reason}, code ${details.exitCode}).`);
  });
  if (MAIN_WINDOW_URL) {
    mainWindow.loadURL(MAIN_WINDOW_URL).catch((err) => {
      writeLog({ level: 'warn', message: `Dev server load failed: ${err.message}, falling back to bundled index.html` });
      mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html')).catch((loadErr) => {
        writeLog({ level: 'error', message: `Fallback load failed: ${loadErr.message}` });
      });
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html')).catch((err) => {
      showStartupFailure(`Failed to load index.html: ${err.message}`);
    });
  }
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

// ---------- network discovery ----------
function pingHost(host, timeoutMs = 700) {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    let done = false;
    const finish = (v) => { if (!done) { done = true; sock.destroy(); resolve(v); } };
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('timeout', () => finish(false));
    sock.once('error', () => finish(false));
    sock.connect(80, host);
  });
}

function tcpPortOpen(host, port, timeoutMs = 900) {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    let done = false;
    const finish = (v) => { if (!done) { done = true; sock.destroy(); resolve(v); } };
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('timeout', () => finish(false));
    sock.once('error', () => finish(false));
    sock.connect(port, host);
  });
}

// Probe an OpenWrt device's agent on the documented SSH/HTTP endpoints. The
// agent exposes /api/detect over HTTP when run in agent mode, or we fall back
// to banner/port heuristics. This is real discovery, not IP guessing.
async function probeDevice(ip) {
  if (net.isIP(ip) !== 4) throw new Error('Enter a valid IPv4 address.');
  const ports = [22, 80, 443, 8080];
  const openPorts = [];
  for (const p of ports) {
    if (await tcpPortOpen(ip, p)) openPorts.push(p);
  }
  if (openPorts.length === 0) return null;

  const info = {
    ip,
    openPorts,
    detectedVia: 'tcp-probe',
    model: null,
    manufacturer: null,
    hardware_revision: null,
    cpu_arch: null,
    ram_mb: null,
    flash_free_kb: null,
    openwrt_version: null,
    openwrt_target: null,
    agent_api_reachable: false,
  };

  // Try the LipaRouter agent detection endpoint (HTTP) for real metadata.
  for (const port of [80, 8080, 443]) {
    try {
      const data = await httpGetJson(`http://${ip}:${port}/api/detect`, 1500);
      if (data && (data.model || data.board_name || data.cpu_arch)) {
        info.agent_api_reachable = true;
        info.detectedVia = 'agent-api';
        info.model = data.model || data.board_name || null;
        info.manufacturer = data.manufacturer || null;
        info.hardware_revision = data.hardware_revision || null;
        info.cpu_arch = data.cpu_arch || null;
        info.ram_mb = data.ram_mb || null;
        info.flash_free_kb = data.flash_free_kb || null;
        info.openwrt_version = data.openwrt_version || data.version || null;
        info.openwrt_target = data.target || data.openwrt_target || null;
        break;
      }
    } catch { /* ignore */ }
  }

  // If HTTP agent not present, use SSH banner on 22 as a weak signal (never
  // sufficient alone to pick firmware; classification still requires catalogue match).
  if (!info.agent_api_reachable && openPorts.includes(22)) {
    const banner = await sshBanner(ip);
    if (banner) {
      info.detectedVia = 'ssh-banner';
      info.ssh_banner = banner;
    }
  }
  return info;
}

function httpGetJson(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try { resolve(JSON.parse(body)); } catch { reject(new Error('bad json')); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

function sshBanner(ip) {
  return new Promise((resolve) => {
    const sock = net.connect(22, ip, () => {});
    let data = '';
    const t = setTimeout(() => { sock.destroy(); resolve(null); }, 2500);
    sock.on('data', (d) => { data += d.toString(); if (data.includes('\n')) { clearTimeout(t); sock.destroy(); resolve(data.trim().split('\n')[0]); } });
    sock.on('error', () => { clearTimeout(t); resolve(null); });
  });
}

// ARP-table based discovery is more reliable than ping sweeps on Windows.
// We read the local ARP cache and also do a focused sweep of /24s from interfaces.
async function discoverNetworkDevices() {
  const devices = [];
  const seen = new Set();
  const interfaces = os.networkInterfaces();

  for (const [name, addrs] of Object.entries(interfaces)) {
    const isWin = name.toLowerCase().includes('ethernet') || name.toLowerCase().includes('wi-fi') || name.toLowerCase().includes('wireless') || name.toLowerCase().includes('vbox') || name.toLowerCase().includes('bridge');
    if (!addrs) continue;
    for (const a of addrs) {
      if (a.family !== 'IPv4' || a.internal) continue;
      if (isWin || name.toLowerCase().includes('virtual') || name.toLowerCase().includes('vEthernet')) {
        // scan the host subnet
        const base = a.address.split('.').slice(0, 3).join('.');
        const candidates = [];
        const start = 1;
        const end = 254;
        for (let i = start; i <= end; i++) candidates.push(`${base}.${i}`);
        // Limit concurrency
        for (let i = 0; i < candidates.length; i += 24) {
          const batch = candidates.slice(i, i + 24);
          const results = await Promise.all(batch.map(async (ip) => {
            const openPorts = [];
            for (const p of [22, 80, 443]) if (await tcpPortOpen(ip, p, 400)) openPorts.push(p);
            return openPorts.length ? { ip, openPorts } : null;
          }));
          for (const r of results) {
            if (r && !seen.has(r.ip)) {
              seen.add(r.ip);
              const dev = await enrichDevice(r.ip, r.openPorts);
              if (dev) devices.push(dev);
            }
          }
        }
      }
    }
  }
  // Merge ARP cache if available (Windows via arp.exe)
  try {
    const arp = await execPromise('arp', ['-a']);
    const re = /(\d{1,3}(?:\.\d{1,3}){3})\s+([0-9a-f]{2}(?:-[0-9a-f]{2}){5})/gi;
    let m;
    while ((m = re.exec(arp)) !== null) {
      const ip = m[1];
      if (seen.has(ip)) continue;
      seen.add(ip);
      const dev = await enrichDevice(ip, [22, 80, 443]);
      if (dev) devices.push(dev);
    }
  } catch { /* arp unavailable */ }

  return dedupe(devices);
}

async function enrichDevice(ip, openPorts) {
  const probed = await probeDevice(ip);
  if (!probed) return null;
  return { ...probed, openPorts };
}

function dedupe(arr) {
  const m = new Map();
  for (const d of arr) if (!m.has(d.ip)) m.set(d.ip, d);
  return [...m.values()];
}

function execPromise(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: opts.timeout || 15000, ...opts }, (err, stdout, stderr) => {
      if (err && !stdout) reject(err);
      else resolve({ stdout: stdout || '', stderr: stderr || '' });
    });
  });
}

// ---------- firmware catalogue ----------
function loadCatalogue() {
  try {
    const raw = fs.readFileSync(CATALOGUE_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return { devices: [], error: 'Catalogue unavailable' };
  }
}

// ---------- backup / install ----------

function execSshCommand(ip, remoteCmd, opts = {}) {
  return new Promise((resolve, reject) => {
    const args = ['-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=8'];
    if (opts.privateKeyPath) args.push('-i', opts.privateKeyPath);
    if (opts.port) args.push('-p', String(opts.port));
    args.push(`${opts.username || 'root'}@${ip}`, remoteCmd);
    execFile('ssh', args, { timeout: opts.timeout || 120000 }, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr || err.message));
      else resolve({ stdout, stderr });
    });
  });
}

async function createBackup(ip, opts) {
  if (net.isIP(ip) !== 4) return { ok: false, error: 'Enter a valid IPv4 address for the router.' };
  if (!/^[a-zA-Z0-9._-]{1,32}$/.test(opts?.username || 'root')) {
    return { ok: false, error: 'SSH username contains unsupported characters.' };
  }
  try {
    const r = await execSshCommand(ip, 'sysupgrade -b /tmp/liparouter-backup.tar.gz', opts);
    const chk = await execSshCommand(ip, 'stat -c %s /tmp/liparouter-backup.tar.gz', opts);
    return {
      ok: true,
      sizeBytes: Number(chk.stdout.trim()) || null,
      note: 'Router-side archive created at /tmp/liparouter-backup.tar.gz; this build does not download it to this PC.',
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function recoveryGuidance(device) {
  return {
    title: 'Recovery options',
    steps: [
      'Do not power-cycle repeatedly. Wait for the device to finish booting.',
      'If the router is unreachable: use the documented TFTP/recovery for the exact model (see catalogue recovery_procedure).',
      'Restore the backup created before flashing using the device\'s recovery mode.',
      'If recovery fails, contact LipaRouter support with the logs from the Logs tab.',
    ],
    procedure: device?.recovery_procedure || 'No procedure on file for this device. Do not attempt flashing.',
  };
}

// ---------- IPC ----------
ipcMain.handle('discover', async () => {
  const devices = await discoverNetworkDevices();
  return devices.map((d) => ({ ...d, classification: classify(d, loadCatalogue()) }));
});

ipcMain.handle('catalogue', () => loadCatalogue());

ipcMain.handle('pair-router', async (_e, input) => {
  return pairRouterAgent(input, {
    agentDir: AGENT_DIR,
    execFileImpl: execFile,
    spawnImpl: spawn,
    log: logMsg,
  });
});

ipcMain.handle('verify-pairing-code', async (_e, code) => {
  return verifyPairingCode(code);
});

ipcMain.handle('open-router-dashboard', async () => {
  await shell.openExternal('https://liparouteros.ispflow.co.ke/dashboard/routers');
});

ipcMain.handle('select-private-key', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select SSH private key',
    properties: ['openFile'],
    buttonLabel: 'Use private key',
  });
  return result.canceled ? null : result.filePaths[0] || null;
});

ipcMain.handle('inspect', async (_e, ip) => {
  const d = await probeDevice(ip);
  if (!d) return { error: 'No responsive device at that address.' };
  const full = { ...d, classification: classify(d, loadCatalogue()) };
  return full;
});

ipcMain.handle('backup', async (_e, { ip, opts }) => {
  logMsg(`Backup requested for ${ip}`, 'warn');
  return createBackup(ip, opts);
});

ipcMain.handle('install', async (_e, { device }) => {
  const cat = loadCatalogue();
  const cls = classify(device, cat);
  const error = cls.matched
    ? 'Real firmware installation is not implemented. No device was modified.'
    : `Refusing installation: ${cls.reason}`;
  logMsg(error, 'error');
  return { ok: false, error };
});

ipcMain.handle('logs', async () => {
  const dir = logDir();
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.log')).sort().reverse();
  return files;
});

ipcMain.handle('log-tail', async (_e, file) => {
  const dir = logDir();
  const p = path.join(dir, path.basename(file));
  if (!fs.existsSync(p)) return '';
  return fs.readFileSync(p, 'utf8');
});

ipcMain.handle('system-info', () => ({
  platform: process.platform,
  arch: process.arch,
  version: app.getVersion(),
  electron: process.versions.electron,
  node: process.versions.node,
}));

function logMsg(message, level = 'info') {
  const line = writeLog({ level, message });
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('log', line);
}

app.whenReady().then(() => {
  writeStartupTrace('Electron app ready.');
  try {
    writeLog({ level: 'info', message: 'Application startup' });
    writeLog({ level: 'info', message: `Packaged: ${app.isPackaged}, Version: ${app.getVersion()}, Electron: ${process.versions.electron}` });
    createWindow();
    writeLog({ level: 'info', message: 'UI initialization complete' });
  } catch (err) {
    showStartupFailure(`Startup failed: ${err.message}`);
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}).catch((err) => {
  showStartupFailure(`App ready failed: ${err.message}`);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// NOTE: autoUpdater intentionally omitted; this build is self-hosted and does
// not fetch remote updates. Signing readiness is handled at build time.