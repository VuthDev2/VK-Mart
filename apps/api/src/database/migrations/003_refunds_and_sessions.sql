-- Refund payout details and refresh-token sessions.

DO $$ BEGIN
  CREATE TYPE refunds_method_enum AS ENUM ('CASH', 'KHQR', 'CARD');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE refunds_currency_enum AS ENUM ('USD', 'KHR');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE refunds ADD COLUMN IF NOT EXISTS method refunds_method_enum NOT NULL DEFAULT 'CASH';
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS currency refunds_currency_enum NOT NULL DEFAULT 'USD';
COMMENT ON COLUMN refunds.method IS 'how the money went back to the customer';
COMMENT ON COLUMN refunds.currency IS 'currency paid back; amount stays in USD cents';

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens(expires_at);
