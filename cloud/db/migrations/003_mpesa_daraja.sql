-- Additive migration: Self-service per-organization M-Pesa Daraja configurations.
-- Credentials are stored encrypted at rest (AES-256-GCM) with key rotation version.
-- One ISP can NEVER use another ISP's credentials.

CREATE TABLE IF NOT EXISTS mpesa_configurations (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  label                    TEXT NOT NULL DEFAULT 'Default M-Pesa',
  environment              TEXT NOT NULL DEFAULT 'sandbox' CHECK (environment IN ('sandbox', 'production')),
  transaction_type         TEXT NOT NULL DEFAULT 'CustomerPayBillOnline'
                             CHECK (transaction_type IN ('CustomerPayBillOnline', 'CustomerBuyGoodsOnline')),
  shortcode                TEXT NOT NULL,
  account_reference        TEXT,
  transaction_description  TEXT,
  consumer_key_enc         TEXT NOT NULL,
  consumer_secret_enc      TEXT NOT NULL,
  passkey_enc              TEXT NOT NULL,
  key_version              TEXT NOT NULL DEFAULT 'v1',
  is_default               BOOLEAN NOT NULL DEFAULT false,
  is_active                BOOLEAN NOT NULL DEFAULT true,
  last_oauth_test_at       TIMESTAMPTZ,
  last_oauth_status        TEXT,
  last_oauth_message       TEXT,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mpesa_configs_org ON mpesa_configurations(organization_id, is_active);
