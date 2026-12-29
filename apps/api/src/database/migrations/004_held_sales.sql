-- Parked carts. A cashier can hold the current cart and resume it later.

CREATE TABLE IF NOT EXISTS held_sales (
  id SERIAL PRIMARY KEY,
  shift_id INTEGER REFERENCES shifts(id) ON DELETE SET NULL,
  cashier_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  label VARCHAR(60),
  discount INTEGER NOT NULL DEFAULT 0,
  items JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_held_sales_cashier_id ON held_sales(cashier_id);
CREATE INDEX IF NOT EXISTS idx_held_sales_created_at ON held_sales(created_at);
