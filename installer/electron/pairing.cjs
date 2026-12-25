const fs = require('fs');
const net = require('net');
const path = require('path');
const { randomBytes } = require('crypto');

const AGENT_FILES = [
  'detect.sh',
  'install.sh',
  'sync.sh',
  'daemon.sh',
  'liparouter.uc',
  'init.d/liparouter-sync',
];

function isLocalIPv4(address) {
  const octets = address.split('.').map(Number);
  return (
    octets[0] === 10 ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
    (octets[0] === 192 && octets[1] === 168) ||
    (octets[0] === 169 && octets[1] === 254)
  );
}

function validateInput(input, agentDir) {
  if (!input || typeof input !== 'object') return 'Pairing details are required.';
  if (typeof input.pairingCode !== 'string' || !/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{26}$/i.test(input.pairingCode)) {
    return 'Enter the 26-character pairing code from the ISP dashboard.';
  }
  if (typeof input.ip !== 'string' || net.isIP(input.ip) !== 4) {
    return 'Enter a valid router IPv4 address.';
  }
  if (!isLocalIPv4(input.ip)) {
    return 'Router pairing is restricted to private or link-local IPv4 addresses.';
  }
  if (typeof input.username !== 'string' || !/^[a-zA-Z0-9._-]{1,32}$/.test(input.username)) {
    return 'Enter a valid SSH username.';
  }
  if (!Number.isInteger(input.port) || input.port < 1 || input.port > 65535) {
    return 'Enter an SSH port between 1 and 65535.';
  }
  if (typeof input.privateKeyPath !== 'string' || !fs.existsSync(input.privateKeyPath)) {
    return 'Select an existing SSH private key. Password-based SSH is not supported by this workflow.';
  }
  if (!fs.statSync(input.privateKeyPath).isFile()) {
    return 'The selected SSH private key path is not a file.';
  }
  for (const file of AGENT_FILES) {
    if (!fs.existsSync(path.join(agentDir, file))) {
      return `The packaged router agent is missing ${file}.`;
    }
  }
  return null;
}

function runCommand(execFileImpl, command, args) {
  return new Promise((resolve, reject) => {
    execFileImpl(command, args, {
      timeout: 120000,
      maxBuffer: 2 * 1024 * 1024,
      windowsHide: true,
    }, (error, stdout, stderr) => {
      if (error) {
        if (command === 'ssh.exe' && error.code === 'ENOENT') {
          reject(new Error('Windows OpenSSH Client is not installed or ssh.exe is not on PATH.'));
          return;
        }
        const detail = (stderr || error.message || 'Command failed').trim();
        reject(new Error(detail));
        return;
      }
      resolve({ stdout: stdout || '', stderr: stderr || '' });
    });
  });
}

function runInputCommand(spawnImpl, command, args, input) {
  return new Promise((resolve, reject) => {
    const child = spawnImpl(command, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(result);
    };
    const timer = setTimeout(() => {
      child.kill();
      finish(new Error('SSH upload timed out.'));
    }, 120000);

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
      if (stdout.length > 2 * 1024 * 1024) {
        child.kill();
        finish(new Error('SSH upload returned too much output.'));
      }
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
      if (stderr.length > 2 * 1024 * 1024) {
        child.kill();
        finish(new Error('SSH upload returned too much error output.'));
      }
    });
    child.on('error', (error) => {
      if (error.code === 'ENOENT') {
        finish(new Error('Windows OpenSSH Client is not installed or ssh.exe is not on PATH.'));
        return;
      }
      finish(error);
    });
    child.on('close', (code) => {
      if (code !== 0) finish(new Error((stderr || `SSH upload exited with code ${code}.`).trim()));
      else finish(null, { stdout, stderr });
    });
    child.stdin.on('error', (error) => finish(error));
    child.stdin.end(input);
  });
}

async function pairRouterAgent(input, {
  agentDir,
  execFileImpl,
  spawnImpl,
  log = () => {},
}) {
  const validationError = validateInput(input, agentDir);
  if (validationError) return { ok: false, stage: 'validation', error: validationError };

  const target = `${input.username}@${input.ip}`;
  const remoteAgentDir = `/tmp/liparouter-agent-${randomBytes(12).toString('hex')}`;
  const keyArgs = ['-i', input.privateKeyPath, '-o', 'IdentitiesOnly=yes'];
  const sshOptions = [
    '-o', 'BatchMode=yes',
    '-o', 'StrictHostKeyChecking=accept-new',
    '-o', 'ConnectTimeout=8',
    ...keyArgs,
    '-p', String(input.port),
  ];
  const ssh = (remoteCommand) => runCommand(execFileImpl, 'ssh.exe', [
    ...sshOptions,
    target,
    remoteCommand,
  ]);
  const upload = (remoteFile, contents) => runInputCommand(
    spawnImpl,
    'ssh.exe',
    [
      ...sshOptions,
      target,
      `umask 077; cat > ${remoteFile}`,
    ],
    contents
  );
  let stage = 'preflight';
  let remoteAgentDirectoryCreated = false;
  let agentInstalled = false;
  let outcome = null;

  try {
    log('Checking SSH access and existing router enrollment.');
    const enrollment = await ssh(
      'if [ -s /etc/liparouter/config ]; then printf PAIRED; else printf UNPAIRED; fi'
    );
    const enrollmentStatus = enrollment.stdout.trim();
    if (enrollmentStatus === 'PAIRED') {
      return {
        ok: false,
        stage,
        error: 'This router already has LipaRouter credentials. Re-pairing is blocked to avoid replacing its identity.',
      };
    }
    if (enrollmentStatus !== 'UNPAIRED') {
      throw new Error('The router did not return a valid enrollment status.');
    }

    stage = 'transfer';
    log('Preparing a temporary router-agent directory.');
    remoteAgentDirectoryCreated = true;
    await ssh(`mkdir -p ${remoteAgentDir}/init.d && chmod 700 ${remoteAgentDir}`);
    for (const file of AGENT_FILES) {
      await upload(
        `${remoteAgentDir}/${file}`,
        fs.readFileSync(path.join(agentDir, file))
      );
    }

    stage = 'hardware-detection';
    log('Reading hardware details from the router over SSH.');
    const detection = await ssh(`sh ${remoteAgentDir}/detect.sh`);
    let device;
    try {
      device = JSON.parse(detection.stdout.trim());
    } catch {
      throw new Error('The router returned invalid hardware-detection data.');
    }
    if (!device || typeof device !== 'object' || Array.isArray(device)) {
      throw new Error('The router returned invalid hardware-detection data.');
    }
    if (
      typeof device.openwrt_target !== 'string' ||
      !device.openwrt_target.trim() ||
      device.openwrt_target.toLowerCase() === 'unknown'
    ) {
      throw new Error('OpenWrt target could not be verified. No agent was installed.');
    }
    if (device.compatible !== true) {
      throw new Error('The router does not meet the agent installer minimum hardware requirements.');
    }

    stage = 'agent-installation';
    log('Installing the management agent; no firmware or network configuration is changed.');
    await upload(`${remoteAgentDir}/pairing-code`, input.pairingCode.toUpperCase());
    await ssh(`chmod 600 ${remoteAgentDir}/pairing-code`);
    await ssh(`LIPAROUTER_PAIRING_CODE_FILE=${remoteAgentDir}/pairing-code sh ${remoteAgentDir}/install.sh`);
    agentInstalled = true;

    stage = 'first-sync';
    log('Requesting the router agent to pair and send its first authenticated sync.');
    await ssh('sh /usr/libexec/liparouter/sync.sh');
    log('The router agent completed its first authenticated sync.');
    outcome = { ok: true, stage, device, agentInstalled, credentialsStored: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log(`${stage} failed: ${message}`, 'error');
    let credentialsStored = null;
    if (agentInstalled && stage === 'first-sync') {
      try {
        const status = await ssh(
          'if [ -s /etc/liparouter/config ]; then printf PAIRED; else printf UNPAIRED; fi'
        );
        if (status.stdout.trim() === 'PAIRED') credentialsStored = true;
        if (status.stdout.trim() === 'UNPAIRED') credentialsStored = false;
      } catch (statusError) {
        const detail = statusError instanceof Error ? statusError.message : String(statusError);
        log(`Could not determine whether router credentials were stored: ${detail}`, 'error');
      }
    }
    outcome = { ok: false, stage, error: message, agentInstalled, credentialsStored };
  } finally {
    if (remoteAgentDirectoryCreated) {
      try {
        await ssh(`rm -rf ${remoteAgentDir}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        log(`Could not remove the temporary router-agent directory: ${message}`, 'error');
        if (outcome?.ok) {
          outcome = {
            ...outcome,
            ok: false,
            stage: 'cleanup',
            error: `The first sync completed, but the temporary agent files could not be removed: ${message}`,
          };
        } else if (outcome) {
          outcome.error += ` Temporary agent-file cleanup also failed: ${message}`;
        }
      }
    }
  }
  return outcome || { ok: false, stage, error: 'Pairing ended without a result.' };
}

module.exports = { AGENT_FILES, pairRouterAgent, validateInput };
