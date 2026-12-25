const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { EventEmitter } = require('node:events');
const os = require('os');
const path = require('path');
const { PassThrough, Writable } = require('node:stream');
const { AGENT_FILES, pairRouterAgent } = require('../electron/pairing.cjs');

const agentDir = path.resolve(__dirname, '..', '..', 'router', 'agent');

function createExecFileMock({
  syncError,
  openwrtTarget = 'test/target',
  enrollmentStatus = 'UNPAIRED',
  sshMissing = false,
} = {}) {
  const calls = [];
  const uploads = [];
  const execFileImpl = (command, args, _options, callback) => {
    calls.push({ command, args });
    if (sshMissing) {
      const error = new Error('spawn ssh.exe ENOENT');
      error.code = 'ENOENT';
      callback(error, '', '');
      return;
    }
    const remote = args[args.length - 1];
    if (remote.includes('/etc/liparouter/config')) {
      callback(null, enrollmentStatus, '');
    } else if (remote.includes('detect.sh')) {
      callback(null, JSON.stringify({
        compatible: true,
        manufacturer: 'Example',
        model: 'Simulated OpenWrt Test Device',
        hardware_revision: 'test-only',
        openwrt_target: openwrtTarget,
      }), '');
    } else if (remote.includes('/usr/libexec/liparouter/sync.sh') && syncError) {
      callback(new Error('simulated connection failure'), '', 'simulated connection failure');
    } else {
      callback(null, '', '');
    }
  };
  const spawnImpl = (command, args) => {
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.stdin = new Writable({
      write(chunk, _encoding, callback) {
        uploads.push({ command, args, contents: Buffer.from(chunk) });
        callback();
      },
    });
    child.kill = () => {};
    child.stdin.on('finish', () => setImmediate(() => child.emit('close', 0, null)));
    return child;
  };
  return { calls, uploads, execFileImpl, spawnImpl };
}

test('router agent pairing transfers the bundled agent and requires a successful first sync', async () => {
  const keyPath = path.join(os.tmpdir(), `liparouter-test-key-${process.pid}`);
  fs.writeFileSync(keyPath, 'test-only-key');
  try {
    const { calls, uploads, execFileImpl, spawnImpl } = createExecFileMock();
    const result = await pairRouterAgent({
      pairingCode: 'A'.repeat(26),
      ip: '192.168.1.10',
      username: 'root',
      port: 22,
      privateKeyPath: keyPath,
    }, { agentDir, execFileImpl, spawnImpl });

    assert.equal(result.ok, true);
    assert.equal(result.stage, 'first-sync');
    assert.equal(result.agentInstalled, true);
    assert.equal(result.credentialsStored, true);
    assert.equal(result.device.model, 'Simulated OpenWrt Test Device');
    assert.equal(uploads.length, AGENT_FILES.length + 1);
    assert.ok(calls.some((call) => call.args.some((arg) => arg.includes('LIPAROUTER_PAIRING_CODE_FILE='))));
    assert.ok(calls.every((call) => call.args.every((arg) => !arg.includes('A'.repeat(26)))));
    assert.equal(uploads.at(-1).contents.toString(), 'A'.repeat(26));
    assert.ok(calls.some((call) => call.args.some((arg) => arg.includes('/usr/libexec/liparouter/sync.sh'))));
  } finally {
    fs.unlinkSync(keyPath);
  }
});

test('router agent pairing reports a failed first sync instead of claiming success', async () => {
  const keyPath = path.join(os.tmpdir(), `liparouter-test-key-${process.pid}`);
  fs.writeFileSync(keyPath, 'test-only-key');
  try {
    const { execFileImpl, spawnImpl } = createExecFileMock({ syncError: true });
    const result = await pairRouterAgent({
      pairingCode: 'B'.repeat(26),
      ip: '192.168.1.11',
      username: 'root',
      port: 22,
      privateKeyPath: keyPath,
    }, { agentDir, execFileImpl, spawnImpl });

    assert.equal(result.ok, false);
    assert.equal(result.stage, 'first-sync');
    assert.equal(result.agentInstalled, true);
    assert.equal(result.credentialsStored, false);
    assert.match(result.error, /simulated connection failure/);
  } finally {
    fs.unlinkSync(keyPath);
  }
});

test('invalid pairing input is rejected before invoking SSH', async () => {
  const { calls, execFileImpl } = createExecFileMock();
  const result = await pairRouterAgent({
    pairingCode: 'not-a-code',
    ip: '192.168.1.12',
    username: 'root',
    port: 22,
    privateKeyPath: 'missing-key',
  }, { agentDir, execFileImpl });

  assert.equal(result.ok, false);
  assert.equal(result.stage, 'validation');
  assert.equal(calls.length, 0);
});

test('an unknown OpenWrt target is rejected before permanent installation', async () => {
  const keyPath = path.join(os.tmpdir(), `liparouter-test-key-${process.pid}`);
  fs.writeFileSync(keyPath, 'test-only-key');
  try {
    const { calls, execFileImpl, spawnImpl } = createExecFileMock({ openwrtTarget: 'unknown' });
    const result = await pairRouterAgent({
      pairingCode: 'C'.repeat(26),
      ip: '192.168.1.13',
      username: 'root',
      port: 22,
      privateKeyPath: keyPath,
    }, { agentDir, execFileImpl, spawnImpl });

    assert.equal(result.ok, false);
    assert.equal(result.stage, 'hardware-detection');
    assert.match(result.error, /target could not be verified/);
    assert.ok(!calls.some((call) => call.args.some((arg) => arg.includes('install.sh'))));
  } finally {
    fs.unlinkSync(keyPath);
  }
});

test('an already enrolled router is not overwritten', async () => {
  const keyPath = path.join(os.tmpdir(), `liparouter-test-key-${process.pid}`);
  fs.writeFileSync(keyPath, 'test-only-key');
  try {
    const { calls, uploads, execFileImpl, spawnImpl } = createExecFileMock({ enrollmentStatus: 'PAIRED' });
    const result = await pairRouterAgent({
      pairingCode: 'D'.repeat(26),
      ip: '192.168.1.14',
      username: 'root',
      port: 22,
      privateKeyPath: keyPath,
    }, { agentDir, execFileImpl, spawnImpl });

    assert.equal(result.ok, false);
    assert.equal(result.stage, 'preflight');
    assert.match(result.error, /already has LipaRouter credentials/);
    assert.equal(uploads.length, 0);
    assert.equal(calls.length, 1);
  } finally {
    fs.unlinkSync(keyPath);
  }
});

test('public router addresses are rejected before SSH', async () => {
  const { calls, execFileImpl } = createExecFileMock();
  const result = await pairRouterAgent({
    pairingCode: 'E'.repeat(26),
    ip: '8.8.8.8',
    username: 'root',
    port: 22,
    privateKeyPath: 'unused',
  }, { agentDir, execFileImpl });

  assert.equal(result.ok, false);
  assert.equal(result.stage, 'validation');
  assert.match(result.error, /private or link-local/);
  assert.equal(calls.length, 0);
});

test('missing Windows OpenSSH is reported explicitly', async () => {
  const keyPath = path.join(os.tmpdir(), `liparouter-test-key-${process.pid}`);
  fs.writeFileSync(keyPath, 'test-only-key');
  try {
    const { execFileImpl, spawnImpl } = createExecFileMock({ sshMissing: true });
    const result = await pairRouterAgent({
      pairingCode: 'F'.repeat(26),
      ip: '192.168.1.15',
      username: 'root',
      port: 22,
      privateKeyPath: keyPath,
    }, { agentDir, execFileImpl, spawnImpl });

    assert.equal(result.ok, false);
    assert.equal(result.stage, 'preflight');
    assert.match(result.error, /OpenSSH Client is not installed/);
  } finally {
    fs.unlinkSync(keyPath);
  }
});
