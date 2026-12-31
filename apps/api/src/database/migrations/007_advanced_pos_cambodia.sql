-- Advanced POS & Cambodia Retail Workflow Migration
-- Adds:
-- 1. COGS & UOM snapshot on sale_items, manager override & loyalty on sales
-- 2. Customer loyalty points & store credit (AR)
-- 3. Supplier Accounts Payable (AP) on purchase_orders + supplier_payments
-- 4. Petty cash / store expenses (linked to shifts & P&L)
-- 5. Multi-unit UOM (product_units), batch/expiry (stock_batches), promotions
-- 6. CREDIT payment method for customer tab / store credit

ALTER TYPE payments_method_enum ADD VALUE IF NOT EXISTS 'CREDIT';

-- 1. Sales & Sale Items
ALTER TABLE sales
  ADD COLUMN IF NOT EXISTS manager_override_by INTEGER REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS override_reason VARCHAR(200),
  ADD COLUMN IF NOT EXISTS loyalty_points_earned INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS loyalty_points_redeemed INTEGER NOT NULL DEFAULT 0;

ALTER TABLE sale_items
  ADD COLUMN IF NOT EXISTS cost_price INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS unit_name VARCHAR(40),
  ADD COLUMN IF NOT EXISTS unit_qty INTEGER NOT NULL DEFAULT 1;

-- 2. Customers (Loyalty & Store Credit / AR)
ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS loyalty_points INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS credit_balance INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS credit_limit INTEGER NOT NULL DEFAULT 0;

-- 3. Purchase Orders (Accounts Payable) & Purchase Items (Batch/Expiry)
ALTER TABLE purchase_orders
  ADD COLUMN IF NOT EXISTS payment_status VARCHAR(20) NOT NULL DEFAULT 'UNPAID',
  ADD COLUMN IF NOT EXISTS paid_amount INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS due_date DATE,
  ADD COLUMN IF NOT EXISTS invoice_no VARCHAR(80);

ALTER TABLE purchase_items
  ADD COLUMN IF NOT EXISTS batch_no VARCHAR(60),
  ADD COLUMN IF NOT EXISTS expiry_date DATE;

CREATE TABLE IF NOT EXISTS supplier_payments (
  id SERIAL PRIMARY KEY,
  po_id INTEGER NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  method VARCHAR(20) NOT NULL DEFAULT 'CASH',
  reference VARCHAR(100),
  paid_by INTEGER REFERENCES users(id),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Petty Cash / Store Expenses
CREATE TABLE IF NOT EXISTS petty_cash_expenses (
  id SERIAL PRIMARY KEY,
  shift_id INTEGER REFERENCES shifts(id) ON DELETE SET NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  category VARCHAR(60) NOT NULL,
  description VARCHAR(300) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'USD',
  amount INTEGER NOT NULL,
  amount_usd_cents INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Multi-Unit / Pack-to-Piece UOM
CREATE TABLE IF NOT EXISTS product_units (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  unit_name VARCHAR(40) NOT NULL,
  barcode VARCHAR(100) UNIQUE,
  qty_per_unit INTEGER NOT NULL DEFAULT 1,
  price INTEGER NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Batch / Expiry Tracking (FEFO)
CREATE TABLE IF NOT EXISTS stock_batches (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  po_id INTEGER REFERENCES purchase_orders(id) ON DELETE SET NULL,
  batch_no VARCHAR(60) NOT NULL,
  expiry_date DATE,
  qty_remaining INTEGER NOT NULL DEFAULT 0,
  cost INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Promotions Engine (Buy X Get Y, Percent Off, Bundle Price)
CREATE TABLE IF NOT EXISTS promotions (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  type VARCHAR(30) NOT NULL,
  product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
  buy_qty INTEGER NOT NULL DEFAULT 1,
  get_qty INTEGER NOT NULL DEFAULT 0,
  discount_pct INTEGER NOT NULL DEFAULT 0,
  bundle_price INTEGER NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_units_product ON product_units(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_batches_expiry ON stock_batches(expiry_date) WHERE qty_remaining > 0;
CREATE INDEX IF NOT EXISTS idx_petty_cash_shift ON petty_cash_expenses(shift_id);
CREATE INDEX IF NOT EXISTS idx_supplier_payments_po ON supplier_payments(po_id);
