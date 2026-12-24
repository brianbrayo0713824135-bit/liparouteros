-- Additive migration: Universal OpenWrt hardware & capability fields on routers.
-- Preserves all existing tables and data.

ALTER TABLE routers
  ADD COLUMN IF NOT EXISTS manufacturer     TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS cpu_arch         TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS ram_mb           INTEGER,
  ADD COLUMN IF NOT EXISTS flash_free_kb    INTEGER,
  ADD COLUMN IF NOT EXISTS openwrt_version  TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS openwrt_target   TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS kernel_version   TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS firewall_type    TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS resource_profile TEXT NOT NULL DEFAULT 'LITE' CHECK (resource_profile IN ('LITE', 'STANDARD', 'ADVANCED')),
  ADD COLUMN IF NOT EXISTS capabilities     JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_routers_profile ON routers(resource_profile);
CREATE INDEX IF NOT EXISTS idx_routers_arch ON routers(cpu_arch);
