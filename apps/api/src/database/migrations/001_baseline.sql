-- Baseline schema for VK Mart POS (PostgreSQL).
-- Money: USD stored in cents (integer), KHR as whole integers (rounded to 100).
-- Safe to run on a fresh database. Existing databases created earlier are
-- marked as applied by the migration runner instead of re-running this file.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$ BEGIN
  CREATE TYPE users_role_enum AS ENUM ('CASHIER', 'MANAGER', 'OWNER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE shifts_status_enum AS ENUM ('OPEN', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sales_status_enum AS ENUM ('PAID', 'PARTIALLY_REFUNDED', 'REFUNDED', 'VOIDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE purchase_orders_status_enum AS ENUM ('OPEN', 'PARTIAL', 'RECEIVED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payments_method_enum AS ENUM ('CASH', 'KHQR', 'CARD');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payments_currency_enum AS ENUM ('USD', 'KHR');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  pin VARCHAR(10) UNIQUE,
  password_hash VARCHAR NOT NULL,
  role users_role_enum NOT NULL DEFAULT 'CASHIER',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  id SERIAL PRIMARY KEY,
  shop_name VARCHAR(200) NOT NULL DEFAULT 'VK Mart',
  address VARCHAR(300),
  phone VARCHAR(50),
  tax_rate NUMERIC(5,4) NOT NULL DEFAULT 0.1,
  exchange_rate NUMERIC(12,4) NOT NULL DEFAULT 4100,
  receipt_footer VARCHAR(300),
  logo_url VARCHAR(500),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  phone VARCHAR(50),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS suppliers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  phone VARCHAR(50),
  address VARCHAR(300),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  barcode VARCHAR(100) UNIQUE,
  category_id INTEGER REFERENCES categories(id),
  price INTEGER NOT NULL,
  cost INTEGER NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  min_stock INTEGER NOT NULL DEFAULT 0,
  photo_url VARCHAR(500),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  image_url VARCHAR(500)
);
COMMENT ON COLUMN products.price IS 'price in cents';
COMMENT ON COLUMN products.cost IS 'cost in cents';

CREATE TABLE IF NOT EXISTS shifts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  opening_cash_usd INTEGER NOT NULL DEFAULT 0,
  opening_cash_khr INTEGER NOT NULL DEFAULT 0,
  counted_cash_usd INTEGER,
  counted_cash_khr INTEGER,
  expected_cash_usd INTEGER,
  expected_cash_khr INTEGER,
  variance_usd INTEGER,
  variance_khr INTEGER,
  status shifts_status_enum NOT NULL DEFAULT 'OPEN'
);

CREATE TABLE IF NOT EXISTS sales (
  id SERIAL PRIMARY KEY,
  receipt_no VARCHAR(30) NOT NULL UNIQUE,
  shift_id INTEGER NOT NULL REFERENCES shifts(id),
  customer_id INTEGER REFERENCES customers(id),
  cashier_id INTEGER NOT NULL REFERENCES users(id),
  subtotal INTEGER NOT NULL DEFAULT 0,
  discount INTEGER NOT NULL DEFAULT 0,
  tax INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  exchange_rate NUMERIC(12,4) NOT NULL DEFAULT 4100,
  status sales_status_enum NOT NULL DEFAULT 'PAID',
  vat_rate_bps INTEGER NOT NULL DEFAULT 1000,
  total_khr INTEGER NOT NULL DEFAULT 0,
  change_usd INTEGER NOT NULL DEFAULT 0,
  change_khr INTEGER NOT NULL DEFAULT 0,
  idempotency_key VARCHAR(64) UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
COMMENT ON COLUMN sales.subtotal IS 'subtotal cents';
COMMENT ON COLUMN sales.discount IS 'discount cents';
COMMENT ON COLUMN sales.tax IS 'tax cents';
COMMENT ON COLUMN sales.total IS 'total cents';
COMMENT ON COLUMN sales.vat_rate_bps IS 'VAT rate in basis points at time of sale';
COMMENT ON COLUMN sales.total_khr IS 'total rounded to nearest 100 KHR';
COMMENT ON COLUMN sales.change_usd IS 'cash change in USD cents';
COMMENT ON COLUMN sales.change_khr IS 'cash change in KHR, rounded to nearest 100';

CREATE TABLE IF NOT EXISTS sale_items (
  id SERIAL PRIMARY KEY,
  sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id INTEGER,
  name VARCHAR(200) NOT NULL,
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  refunded_qty INTEGER NOT NULL DEFAULT 0
);
COMMENT ON COLUMN sale_items.price IS 'price at time of sale cents';

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  method payments_method_enum NOT NULL,
  currency payments_currency_enum NOT NULL,
  amount INTEGER NOT NULL
);
COMMENT ON COLUMN payments.amount IS 'amount in currency minor units: cents for USD, whole for KHR';

CREATE TABLE IF NOT EXISTS stock_movements (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id),
  qty_change INTEGER NOT NULL,
  reason VARCHAR(100) NOT NULL,
  user_id INTEGER REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id SERIAL PRIMARY KEY,
  supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
  status purchase_orders_status_enum NOT NULL DEFAULT 'OPEN',
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_items (
  id SERIAL PRIMARY KEY,
  po_id INTEGER NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL,
  qty_ordered INTEGER NOT NULL,
  qty_received INTEGER NOT NULL DEFAULT 0,
  cost INTEGER NOT NULL
);
COMMENT ON COLUMN purchase_items.cost IS 'cost in cents';

CREATE TABLE IF NOT EXISTS refunds (
  id SERIAL PRIMARY KEY,
  sale_id INTEGER NOT NULL REFERENCES sales(id),
  reason VARCHAR(300) NOT NULL,
  amount INTEGER NOT NULL,
  approved_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
COMMENT ON COLUMN refunds.amount IS 'refund amount cents';

CREATE TABLE IF NOT EXISTS refund_items (
  id SERIAL PRIMARY KEY,
  refund_id INTEGER NOT NULL REFERENCES refunds(id) ON DELETE CASCADE,
  sale_item_id INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  resellable BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  action VARCHAR(100) NOT NULL,
  record VARCHAR(100),
  old_value TEXT,
  new_value TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
