-- LipaRouter OS — Normalized PostgreSQL Schema
-- Supports multi-ISP tenant isolation via organization_id.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Organizations / ISPs
CREATE TABLE IF NOT EXISTS organizations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  slug            TEXT NOT NULL UNIQUE,
  currency        TEXT NOT NULL DEFAULT 'KSh',
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Administrators
CREATE TABLE IF NOT EXISTS administrators (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email           TEXT NOT NULL UNIQUE,
  full_name       TEXT NOT NULL,
  password_hash   TEXT NOT NULL,
  role            TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin', 'operator')),
  is_active       BOOLEAN NOT NULL DEFAULT true,
  last_login_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_admins_org ON administrators(organization_id);

-- 3. Packages
CREATE TABLE IF NOT EXISTS packages (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  price_ksh         NUMERIC(12, 2) NOT NULL CHECK (price_ksh >= 0),
  download_kbps     INTEGER NOT NULL CHECK (download_kbps > 0),
  upload_kbps       INTEGER NOT NULL CHECK (upload_kbps > 0),
  duration_minutes  INTEGER NOT NULL CHECK (duration_minutes > 0),
  data_limit_mb     INTEGER CHECK (data_limit_mb IS NULL OR data_limit_mb > 0),
  fup_threshold_mb  INTEGER CHECK (fup_threshold_mb IS NULL OR fup_threshold_mb > 0),
  fup_speed_kbps    INTEGER CHECK (fup_speed_kbps IS NULL OR fup_speed_kbps > 0),
  validity_days     INTEGER NOT NULL DEFAULT 30 CHECK (validity_days > 0),
  is_active         BOOLEAN NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, name)
);
CREATE INDEX IF NOT EXISTS idx_packages_org_active ON packages(organization_id, is_active);

-- 4. Customers
CREATE TABLE IF NOT EXISTS customers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  username        TEXT NOT NULL,
  password_hash   TEXT,
  full_name       TEXT NOT NULL,
  phone           TEXT NOT NULL,
  mac_address     TEXT,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'suspended')),
  package_id      UUID REFERENCES packages(id) ON DELETE SET NULL,
  expires_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, username)
);
CREATE INDEX IF NOT EXISTS idx_customers_org_status ON customers(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(organization_id, phone);
CREATE INDEX IF NOT EXISTS idx_customers_mac ON customers(organization_id, mac_address);

-- 5. Routers
CREATE TABLE IF NOT EXISTS routers (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  router_uid        TEXT NOT NULL UNIQUE,
  name              TEXT NOT NULL,
  location          TEXT,
  hardware_model    TEXT NOT NULL DEFAULT 'TP-Link TL-MR3420 V5',
  firmware_version  TEXT NOT NULL DEFAULT 'unknown',
  status            TEXT NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'maintenance')),
  wan_status        TEXT NOT NULL DEFAULT 'unknown' CHECK (wan_status IN ('up', 'down', 'unknown')),
  connected_users   INTEGER NOT NULL DEFAULT 0,
  last_seen_at      TIMESTAMPTZ,
  config_version    INTEGER NOT NULL DEFAULT 1,
  desired_config    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_routers_org_status ON routers(organization_id, status);

-- 6. Router Credentials (hashed API keys for outbound HTTPS auth)
CREATE TABLE IF NOT EXISTS router_credentials (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  router_id   UUID NOT NULL REFERENCES routers(id) ON DELETE CASCADE,
  key_prefix  TEXT NOT NULL,
  secret_hash TEXT NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_router_creds_router ON router_credentials(router_id, is_active);

-- 7. Vouchers (no hyphens or underscores enforced by CHECK)
CREATE TABLE IF NOT EXISTS vouchers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code            TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9]+$'),
  package_id      UUID NOT NULL REFERENCES packages(id) ON DELETE RESTRICT,
  status          TEXT NOT NULL DEFAULT 'unused' CHECK (status IN ('unused', 'active', 'expired', 'disabled')),
  price_ksh       NUMERIC(12, 2) NOT NULL CHECK (price_ksh >= 0),
  customer_id     UUID REFERENCES customers(id) ON DELETE SET NULL,
  router_id       UUID REFERENCES routers(id) ON DELETE SET NULL,
  bound_mac       TEXT,
  activated_at    TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ,
  sold_at         TIMESTAMPTZ,
  batch_label     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_vouchers_org_status ON vouchers(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_vouchers_batch ON vouchers(organization_id, batch_label);

-- 8. Payments (M-Pesa / Cash / Voucher Sale)
CREATE TABLE IF NOT EXISTS payments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  customer_id         UUID REFERENCES customers(id) ON DELETE SET NULL,
  package_id          UUID REFERENCES packages(id) ON DELETE SET NULL,
  voucher_id          UUID REFERENCES vouchers(id) ON DELETE SET NULL,
  provider            TEXT NOT NULL DEFAULT 'mpesa' CHECK (provider IN ('mpesa', 'cash', 'voucher')),
  phone               TEXT,
  amount_ksh          NUMERIC(12, 2) NOT NULL CHECK (amount_ksh >= 0),
  status              TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'failed', 'cancelled')),
  checkout_request_id TEXT UNIQUE,
  mpesa_receipt       TEXT UNIQUE,
  verified_at         TIMESTAMPTZ,
  raw_callback        JSONB,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payments_org_created ON payments(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_org_status ON payments(organization_id, status);

-- 9. Financial Transactions Ledger
CREATE TABLE IF NOT EXISTS transactions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  payment_id      UUID REFERENCES payments(id) ON DELETE SET NULL,
  tx_type         TEXT NOT NULL CHECK (tx_type IN ('sale', 'refund', 'adjustment')),
  amount_ksh      NUMERIC(12, 2) NOT NULL,
  reference       TEXT NOT NULL UNIQUE,
  description     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_transactions_org_created ON transactions(organization_id, created_at DESC);

-- 10. Sessions
CREATE TABLE IF NOT EXISTS sessions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  router_id         UUID REFERENCES routers(id) ON DELETE SET NULL,
  customer_id       UUID REFERENCES customers(id) ON DELETE SET NULL,
  voucher_id        UUID REFERENCES vouchers(id) ON DELETE SET NULL,
  mac_address       TEXT NOT NULL,
  ip_address        TEXT,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended', 'expired')),
  started_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at          TIMESTAMPTZ,
  bytes_downloaded  BIGINT NOT NULL DEFAULT 0,
  bytes_uploaded    BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_sessions_org_status ON sessions(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_sessions_router ON sessions(router_id, status);

-- 11. Usage Records
CREATE TABLE IF NOT EXISTS usage_records (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id        UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  router_id         UUID REFERENCES routers(id) ON DELETE SET NULL,
  recorded_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  bytes_downloaded  BIGINT NOT NULL DEFAULT 0,
  bytes_uploaded    BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_usage_session ON usage_records(session_id, recorded_at DESC);

-- 12. Router Events (idempotent via event_id)
CREATE TABLE IF NOT EXISTS router_events (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  router_id       UUID NOT NULL REFERENCES routers(id) ON DELETE CASCADE,
  event_id        TEXT NOT NULL UNIQUE,
  event_type      TEXT NOT NULL,
  payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  received_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_router_events_router ON router_events(router_id, occurred_at DESC);

-- 13. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_id        UUID REFERENCES administrators(id) ON DELETE SET NULL,
  action          TEXT NOT NULL,
  entity_type     TEXT NOT NULL,
  entity_id       TEXT,
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_org_created ON audit_logs(organization_id, created_at DESC);

-- 14. Synchronization Records
CREATE TABLE IF NOT EXISTS sync_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  router_id       UUID NOT NULL REFERENCES routers(id) ON DELETE CASCADE,
  sync_type       TEXT NOT NULL CHECK (sync_type IN ('heartbeat', 'config_pull', 'voucher_cache', 'event_batch')),
  status          TEXT NOT NULL CHECK (status IN ('ok', 'error')),
  items_processed INTEGER NOT NULL DEFAULT 0,
  error_message   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sync_router_created ON sync_records(router_id, created_at DESC);
