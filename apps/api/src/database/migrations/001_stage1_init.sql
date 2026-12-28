-- Stage 1 init schema (PostgreSQL). Money: USD in cents (int), KHR whole (int). Timestamps UTC.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  username VARCHAR(60) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  pin VARCHAR(10),
  role VARCHAR(20) NOT NULL CHECK (role IN ('CASHIER','MANAGER','OWNER')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  id SERIAL PRIMARY KEY,
  shop_name VARCHAR(120) NOT NULL DEFAULT 'VK Mart',
  address TEXT,
  phone VARCHAR(40),
  tax_rate NUMERIC(6,4) NOT NULL DEFAULT 0.1000,
  vat_rate_bps INT NOT NULL DEFAULT 1000,
  exchange_rate_khr_per_usd NUMERIC(10,2) NOT NULL DEFAULT 4100.00,
  currency VARCHAR(10) NOT NULL DEFAULT 'USD',
  receipt_footer TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  parent_id INT REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  barcode VARCHAR(60) UNIQUE,
  category_id INT REFERENCES categories(id),
  price_usd_cents INT NOT NULL,
  cost_usd_cents INT NOT NULL DEFAULT 0,
  stock_qty INT NOT NULL DEFAULT 0,
  min_stock INT NOT NULL DEFAULT 5,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shifts (
  id SERIAL PRIMARY KEY,
  cashier_id INT NOT NULL REFERENCES users(id),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  opening_cash_usd_cents INT NOT NULL DEFAULT 0,
  opening_cash_khr INT NOT NULL DEFAULT 0,
  closing_cash_usd_cents INT,
  closing_cash_khr INT,
  expected_cash_usd_cents INT,
  expected_cash_khr INT,
  variance_usd_cents INT,
  variance_khr INT,
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN'
);

CREATE TABLE IF NOT EXISTS sales (
  id SERIAL PRIMARY KEY,
  receipt_no VARCHAR(40) UNIQUE NOT NULL,
  shift_id INT NOT NULL REFERENCES shifts(id),
  cashier_id INT NOT NULL REFERENCES users(id),
  customer_id INT,
  subtotal_usd_cents INT NOT NULL,
  discount_usd_cents INT NOT NULL DEFAULT 0,
  taxable_usd_cents INT NOT NULL,
  tax_usd_cents INT NOT NULL,
  total_usd_cents INT NOT NULL,
  total_khr INT NOT NULL,
  exchange_rate_khr_per_usd NUMERIC(10,2) NOT NULL,
  idempotency_key VARCHAR(80) UNIQUE,
  status VARCHAR(20) NOT NULL DEFAULT 'PAID',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sale_items (
  id SERIAL PRIMARY KEY,
  sale_id INT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id INT REFERENCES products(id),
  name VARCHAR(160) NOT NULL,
  unit_price_usd_cents INT NOT NULL,
  qty INT NOT NULL,
  line_total_usd_cents INT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  sale_id INT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  method VARCHAR(20) NOT NULL,
  currency VARCHAR(10) NOT NULL,
  amount INT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sales_created_at ON sales(created_at);
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
