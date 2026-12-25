-- Store ISP-provided installation details and evidence-backed lifecycle state.
ALTER TABLE routers
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS site_contact TEXT,
  ADD COLUMN IF NOT EXISTS registration_status TEXT NOT NULL DEFAULT 'registered'
    CHECK (registration_status IN ('registered', 'cancelled')),
  ADD COLUMN IF NOT EXISTS deployment_type TEXT NOT NULL DEFAULT 'unspecified'
    CHECK (deployment_type IN ('hotspot', 'pppoe', 'mixed', 'unspecified')),
  ADD COLUMN IF NOT EXISTS installation_status TEXT NOT NULL DEFAULT 'REGISTERED'
    CHECK (installation_status IN (
      'REGISTERED',
      'PAIRING_CODE_ISSUED',
      'INSTALLER_DOWNLOADED',
      'INSTALLER_CONNECTED',
      'DEVICE_DISCOVERED',
      'HARDWARE_VERIFIED',
      'BACKUP_COMPLETED',
      'INSTALLATION_APPROVED',
      'FIRMWARE_INSTALLING',
      'DEVICE_REBOOTING',
      'FIRMWARE_VERIFIED',
      'PAIRING_COMPLETED',
      'FIRST_HEARTBEAT_RECEIVED',
      'ACTIVE',
      'EXPIRED',
      'CANCELLED',
      'FAILED',
      'UNSUPPORTED_HARDWARE',
      'MANUAL_INTERVENTION_REQUIRED'
    ));

ALTER TABLE router_pairing_codes
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS router_pairing_rate_limits (
  ip_hash           TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL,
  attempt_count     INTEGER NOT NULL CHECK (attempt_count > 0)
);
