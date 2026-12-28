-- Seed: default owner and settings. Password hash placeholder; backend seeds real hash on startup.
INSERT INTO settings (shop_name, address, phone, tax_rate, vat_rate_bps, exchange_rate_khr_per_usd, receipt_footer)
VALUES ('VK Mart', 'Phnom Penh, Cambodia', '+855 000 000', 0.1000, 1000, 4100.00, 'Thank you for shopping at VK Mart!')
ON CONFLICT DO NOTHING;
