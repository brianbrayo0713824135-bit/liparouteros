import crypto from 'crypto';

export interface DeviceRecord {
  manufacturer: string;
  model: string;
  hardware_revision: string;
  openwrt_target: string;
  cpu_arch: string;
  flash_mb: number;
  ram_mb: number;
  supported_openwrt_releases: string[];
  recommended_release: string;
  recommended_profile: 'LITE' | 'STANDARD' | 'ADVANCED';
  install_method: string;
  upgrade_method: string;
  recovery_procedure: string;
  warnings: string[];
  verification_status: 'verified' | 'community_tested' | 'experimental' | 'unsupported' | 'under_investigation';
}

export interface DeploymentPlan {
  compatible: boolean;
  allow_firmware_download: boolean;
  router_uid: string;
  pairing_token: string;
  pairing_expires_at: string;
  selected_openwrt_release: string;
  recommended_profile: string;
  warnings: string[];
  recovery_procedure: string;
  instructions: string[];
}

export function createDeploymentPlan(device: DeviceRecord, requestedRelease?: string): DeploymentPlan {
  const release = requestedRelease || device.recommended_release;
  const compatible =
    device.verification_status !== 'unsupported' && device.supported_openwrt_releases.includes(release);

  const routerUid = 'LPR' + crypto.randomBytes(4).toString('hex').toUpperCase();
  const pairingToken = 'pair_' + crypto.randomBytes(16).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  // Never offer firmware image downloads for unverified devices
  const allowFirmwareDownload = device.verification_status === 'verified';

  return {
    compatible,
    allow_firmware_download: allowFirmwareDownload,
    router_uid: routerUid,
    pairing_token: pairingToken,
    pairing_expires_at: expiresAt,
    selected_openwrt_release: release,
    recommended_profile: device.recommended_profile,
    warnings: [
      ...device.warnings,
      ...(allowFirmwareDownload
        ? []
        : ['This device is not yet marked verified; install the portable agent only after DRY_RUN=1 check.']),
    ],
    recovery_procedure: device.recovery_procedure,
    instructions: [
      `1. Confirm OpenWrt ${release} is installed on ${device.manufacturer} ${device.model} (${device.hardware_revision}).`,
      '2. Run `DRY_RUN=1 sh router/agent/install.sh` to verify RAM/flash and back up existing UCI configs.',
      '3. Run `sh router/agent/install.sh` to install the portable LipaRouter OS agent.',
      `4. Set LIPAROUTER_CLOUD_URL="https://liparouteros.ispflow.co.ke" and LIPAROUTER_ROUTER_UID="${routerUid}".`,
      '5. Run `sh /usr/libexec/liparouter/sync.sh` to complete pairing and confirm heartbeat in the dashboard.',
    ],
  };
}
