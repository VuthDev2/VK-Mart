-- Coupons and promotional discounts.

DO $$ BEGIN
  CREATE TYPE coupons_type_enum AS ENUM ('PERCENT', 'AMOUNT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS coupons (
  id SERIAL PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  description VARCHAR(200),
  type coupons_type_enum NOT NULL DEFAULT 'PERCENT',
  value INTEGER NOT NULL,
  min_subtotal INTEGER NOT NULL DEFAULT 0,
  max_discount INTEGER,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  usage_limit INTEGER,
  used_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code);
CREATE INDEX IF NOT EXISTS idx_coupons_active ON coupons(active);

-- Remember which coupon a sale used.
ALTER TABLE sales ADD COLUMN IF NOT EXISTS coupon_id INTEGER REFERENCES coupons(id) ON DELETE SET NULL;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(40);
ALTER TABLE sales ADD COLUMN IF NOT EXISTS coupon_discount INTEGER NOT NULL DEFAULT 0;
COMMENT ON COLUMN sales.coupon_discount IS 'coupon discount in USD cents, included in sales.discount';
