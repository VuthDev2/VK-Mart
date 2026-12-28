# RetailPoint POS (v1.0)

A web-based Point of Sale system for small retail shops (Cambodia: USD/KHR, 10% VAT).

## Stack
- Backend: NestJS (TypeScript) + TypeORM + PostgreSQL (`apps/api`)
- Frontend: React + Vite + TypeScript + Tailwind (`apps/web`)
- Shared types: `packages/shared-types`

## Project structure
```
apps/api/src/
  common/    decorators, guards, filters, interceptors, pipes, helpers
  config/    configuration
  database/  migrations, seeds
  modules/   feature modules, each with controller, service, entity, module
apps/web/src/
  app/       router, providers, layouts
  components/ ui, layout, shared
  features/  one folder per feature (pages, ...)
  contexts/  auth context
  hooks/     shared hooks
  services/  API client
  i18n/      English and Khmer
  lib/       format helpers
  types/     shared types
  styles/    global styles
packages/shared-types/
```

Frontend imports use the `@/` alias for `apps/web/src`.

## Prerequisites
- Node.js 20+, PostgreSQL 15+
- Docker (optional, for the database only)

## Setup

### Database
Option A — Docker:
```bash
docker compose up -d db
```
Option B — local PostgreSQL:
```bash
psql -U macos -d postgres -c "CREATE DATABASE retailpoint;"
```

### Backend
```bash
cd apps/api
cp .env.example .env  # or edit .env
npm install
npm run start:dev
```
Backend runs on http://localhost:3000 (API prefix `/api`). On first start it creates tables and seeds demo data plus an owner account: username `admin`, password `admin123`.

### Frontend
```bash
cd apps/web
npm install
npm run dev
```
Frontend runs on http://localhost:5173 and proxies `/api` to the backend.

Or run both from the repo root:
```bash
npm run dev:api
npm run dev:web
```

## Default login
- Username: admin
- Password: admin123 (Owner role)

## Features implemented
Login, roles (Cashier/Manager/Owner) enforced on the backend, open/close shift with ownership checks, sales with barcode scan, cash/KHQR/card/split payment, change calculation (KHR rounded to the nearest 100), receipts (print/reprint), refunds & voids, products & categories (CSV import), inventory (adjust, stock count, movements, low-stock), customers, suppliers, purchase orders (receive), reports (X/Z, by product/cashier, CSV export), settings, users, audit log, English and Khmer UI (toggle in the sidebar and login page; choice saved in the browser).

## Not yet implemented
Held sales, coupons, customer loyalty, a retry queue for offline sales (the cart is kept in `localStorage`), KHQR/card terminal integration, real scanner/printer hardware testing.
# VK-Mart
