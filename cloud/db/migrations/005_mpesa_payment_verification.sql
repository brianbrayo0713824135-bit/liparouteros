-- Bind each Daraja STK payment to the organization-owned credentials used to create it.
-- Existing payment rows remain intact and cannot be confirmed by the callback without
-- a configuration reference that can be queried with Safaricom.

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS mpesa_configuration_id UUID
  REFERENCES mpesa_configurations(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_payments_mpesa_configuration
  ON payments(mpesa_configuration_id)
  WHERE mpesa_configuration_id IS NOT NULL;
