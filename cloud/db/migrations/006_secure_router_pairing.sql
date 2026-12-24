-- Add persistent device identity and one-time, expiring router enrollment.
-- Existing router records and credentials are preserved.

ALTER TABLE routers
  ALTER COLUMN hardware_model SET DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS device_id UUID,
  ADD COLUMN IF NOT EXISTS serial_number TEXT,
  ADD COLUMN IF NOT EXISTS management_mac TEXT,
  ADD COLUMN IF NOT EXISTS hardware_revision TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS openwrt_subtarget TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS agent_version TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS agent_build_id TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS firmware_build_id TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS cpu_percent NUMERIC(5, 2),
  ADD COLUMN IF NOT EXISTS memory_total_mb INTEGER,
  ADD COLUMN IF NOT EXISTS memory_used_mb INTEGER,
  ADD COLUMN IF NOT EXISTS storage_total_mb INTEGER,
  ADD COLUMN IF NOT EXISTS storage_used_mb INTEGER,
  ADD COLUMN IF NOT EXISTS uptime_seconds BIGINT,
  ADD COLUMN IF NOT EXISTS wan_rx_bytes BIGINT,
  ADD COLUMN IF NOT EXISTS wan_tx_bytes BIGINT,
  ADD COLUMN IF NOT EXISTS hotspot_sessions INTEGER,
  ADD COLUMN IF NOT EXISTS pppoe_sessions INTEGER,
  ADD COLUMN IF NOT EXISTS pairing_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (pairing_status IN ('pending', 'paired', 'revoked'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_routers_device_id
  ON routers(device_id) WHERE device_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS router_pairing_codes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  router_id       UUID NOT NULL REFERENCES routers(id) ON DELETE CASCADE,
  code_hash       TEXT NOT NULL UNIQUE,
  expires_at      TIMESTAMPTZ NOT NULL,
  consumed_at     TIMESTAMPTZ,
  device_id       UUID,
  created_by      UUID REFERENCES administrators(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_router_pairing_codes_pending
  ON router_pairing_codes(router_id, expires_at)
  WHERE consumed_at IS NULL;

UPDATE routers r
SET pairing_status = 'paired'
WHERE EXISTS (
  SELECT 1 FROM router_credentials c
  WHERE c.router_id = r.id AND c.is_active = true
);
