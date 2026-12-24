-- Additive dashboard management schema. No existing records are changed.

ALTER TABLE packages
  ADD COLUMN IF NOT EXISTS service_type TEXT NOT NULL DEFAULT 'hotspot'
  CHECK (service_type IN ('hotspot', 'pppoe'));

CREATE TABLE IF NOT EXISTS subscription_plans (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  price_ksh       NUMERIC(12, 2) NOT NULL CHECK (price_ksh >= 0),
  billing_interval TEXT NOT NULL CHECK (billing_interval IN ('monthly', 'annual')),
  features        JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organization_subscriptions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
  plan_id         UUID NOT NULL REFERENCES subscription_plans(id) ON DELETE RESTRICT,
  status          TEXT NOT NULL CHECK (status IN ('trialing', 'active', 'past_due', 'cancelled')),
  started_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  renewal_at      TIMESTAMPTZ,
  cancelled_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subscription_payments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  subscription_id     UUID REFERENCES organization_subscriptions(id) ON DELETE SET NULL,
  amount_ksh          NUMERIC(12, 2) NOT NULL CHECK (amount_ksh >= 0),
  currency            TEXT NOT NULL DEFAULT 'KES',
  provider            TEXT NOT NULL CHECK (provider IN ('mpesa', 'card', 'bank', 'manual')),
  status              TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'failed', 'cancelled')),
  payment_reference   TEXT UNIQUE,
  checkout_request_id TEXT UNIQUE,
  paid_at             TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscription_payments_org_created
  ON subscription_payments(organization_id, created_at DESC);
