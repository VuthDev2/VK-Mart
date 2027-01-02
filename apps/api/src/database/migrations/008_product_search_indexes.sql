-- Scale product search and catalog management for large SKU counts.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_products_name_trgm ON products USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_products_barcode_trgm ON products USING gin (barcode gin_trgm_ops) WHERE barcode IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_active_stock ON products (active, stock);
