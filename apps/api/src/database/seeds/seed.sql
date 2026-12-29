-- Optional SQL seed for shop settings. The API also seeds the owner account,
-- categories, demo products and default settings on startup when the tables are empty.
INSERT INTO settings (shop_name, address, phone, tax_rate, exchange_rate, receipt_footer)
SELECT 'VK Mart', 'Phnom Penh, Cambodia', '+855 000 000', 0.1000, 4100.00, 'Thank you for shopping at VK Mart!'
WHERE NOT EXISTS (SELECT 1 FROM settings);
