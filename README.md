# VK Mart POS (RetailPoint)

A full-stack web-based Point of Sale (POS) and inventory management system designed for small-to-medium retail shops in Cambodia, featuring dual-currency support (**USD / KHR**), **10% VAT** calculation, and a bilingual **English / Khmer** interface.

![TypeScript](https://img.shields.io/badge/TypeScript-Monorepo-3178C6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/Backend-NestJS-E0234E?logo=nestjs&logoColor=white)
![React](https://img.shields.io/badge/Frontend-React_19-61DAFB?logo=react&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql&logoColor=white)

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Available Scripts](#available-scripts)
- [Default Credentials](#default-credentials)
- [Roadmap](#roadmap)

---

## Features

### Point of Sale & Shifts
- **Checkout & Barcode Scanning**: Fast item lookup by USB scanner, embedded weight/price scale barcodes, camera barcode scanner (`BarcodeDetector`), or search; persistent cart state, held/parked sales, offline sale retry queue, and automatic tax/subtotal calculation.
- **Dual-Currency & Payments**: Supports **Cash**, **KHQR** (EMVCo Bakong QR generator), **Card**, **Store Credit**, and **Split** payments in USD and KHR, with automatic change calculation (KHR rounded to the nearest 100).
- **Promotions, Coupons & Loyalty**: Automatic promotions (`BUY_X_GET_Y`, `PERCENT_OFF`, `BUNDLE_PRICE`), coupon validation, and customer loyalty points & store credit.
- **Receipts, Refunds & Voids**: Printable/reprintable receipts (browser print + WebSerial ESC/POS thermal receipt output), full or partial refunds (with refund method and currency), and sale voids. Cash refunds update the shift drawer in the currency paid.
- **Shift Management**: Open and close cashier shifts with backend ownership checks, petty cash expense tracking, and cash reconciliation.

### Inventory & Purchasing
- **Catalog Management**: Products, multi-unit UOM pricing, and categories with image uploads and bulk CSV import.
- **Stock Control**: Stock adjustments, a physical stock count screen, batch/expiry tracking (FEFO), movement history tracking, and low-stock alerts.
- **Suppliers & Purchase Orders**: Manage suppliers, create purchase orders, record supplier AP payments, and receive stock directly into inventory.

### Reporting & Administration
- **Reports & Analytics**: Dashboard overview, X/Z shift reports, sales by product and cashier, and CSV export.
- **Customers**: Customer directory and purchase tracking.
- **Role-Based Access Control (RBAC)**: JWT authentication with `CASHIER`, `MANAGER`, and `OWNER` roles enforced on the API.
- **Sessions**: Short-lived access tokens with rotating refresh tokens, server-side logout, and PIN sign-in for shared terminals. Every user can change their own password.
- **Audit & Localization**: System settings, user management, audit logs, and an instant **English / Khmer** language toggle.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** (`apps/api`) | NestJS, TypeORM, PostgreSQL, Passport JWT, `class-validator`, Vitest |
| **Frontend** (`apps/web`) | React 19, Vite, TypeScript, Tailwind CSS v4, React Router, Axios, Recharts, Lucide Icons |
| **Shared** (`packages/shared-types`) | Shared TypeScript interfaces and role/money types (`@vk-mart/shared-types`) |
| **Tooling** | npm Workspaces, Oxlint, Prettier, Docker Compose |

---

## Project Structure

```text
VK-Mart/
├── apps/
│   ├── api/                        # NestJS backend API (/api)
│   │   ├── src/
│   │   │   ├── common/             # Decorators, filters, guards, helpers, upload config
│   │   │   ├── config/             # App configuration
│   │   │   ├── database/           # SQL migrations and seed scripts
│   │   │   ├── modules/            # Domain modules (auth, sales, products, stock, shifts, etc.)
│   │   │   ├── app.module.ts
│   │   │   └── main.ts
│   │   ├── test/                   # End-to-end tests
│   │   └── .env.example
│   └── web/                        # React + Vite frontend
│       ├── public/                 # Static public assets
│       └── src/
│           ├── app/                # Router, providers, layouts
│           ├── components/         # Reusable UI and shared components
│           ├── contexts/           # Auth context
│           ├── features/           # Feature-based pages and components
│           ├── hooks/              # Custom React hooks
│           ├── i18n/               # English and Khmer translations
│           ├── lib/                # Formatting and utility helpers
│           ├── services/           # API client
│           ├── styles/             # Global styles
│           └── types/              # Frontend TypeScript types
├── packages/
│   └── shared-types/               # Shared types across workspaces
├── docker-compose.yml              # PostgreSQL service for local development
├── .env.example                    # Root environment variable template
└── package.json                    # Monorepo workspace scripts
```

> **Note:** Frontend imports use the `@/` path alias mapped to `apps/web/src`.

---

## Prerequisites

- **Node.js** 20+
- **npm** 10+
- **PostgreSQL** 15+ (or **Docker** to run PostgreSQL via Compose)

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/VuthDev2/VK-Mart.git
cd VK-Mart
```

### 2. Install dependencies

Run `npm install` from the repository root to install all workspace dependencies:

```bash
npm install
```

### 3. Configure environment variables

Copy the example environment file for the API and adjust values as needed:

```bash
cp apps/api/.env.example apps/api/.env
```

Default configuration:

```env
PORT=3000
DATABASE_HOST=127.0.0.1
DATABASE_PORT=5432
DATABASE_USER=macos
DATABASE_PASSWORD=
DATABASE_NAME=retailpoint
# Keep false. Schema changes use SQL migrations (npm run db:migrate).
DATABASE_SYNCHRONIZE=false
JWT_SECRET=change-me-in-production-please
# Access token lifetime. The web app refreshes it automatically.
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_DAYS=30
FRONTEND_URL=http://localhost:5173
```

### 4. Start the database

**Option A — Docker Compose (recommended):**

```bash
docker compose up -d db
```

**Option B — Local PostgreSQL:**

```bash
psql -U macos -d postgres -c "CREATE DATABASE retailpoint;"
```

### 5. Create the database tables

Run the SQL migrations once, and again after any update that adds a migration:

```bash
npm run db:migrate
```

Migrations live in `apps/api/src/database/migrations/`. Applied files are recorded in the `schema_migrations` table, so running the command again is safe. The API no longer changes the schema on startup (`DATABASE_SYNCHRONIZE=false`).

On first startup, the API seeds the owner account, settings and demo products when the tables are empty.

### 6. Run the application

Start both servers with one command from the repository root:

```bash
npm run dev
```

API: http://localhost:3000/api · Web: http://localhost:5173

Or start them in separate terminals:

```bash
# Terminal 1: NestJS API
npm run dev:api

# Terminal 2: Vite dev server
npm run dev:web
```

---

## Available Scripts

All commands can be run from the repository root:

| Script | Description |
| --- | --- |
| `npm run dev` | Start the API and web dev servers together |
| `npm run dev:api` | Start the NestJS API in watch mode |
| `npm run dev:web` | Start the Vite frontend dev server |
| `npm run db:migrate` | Apply pending SQL migrations |
| `npm run db:backup` | Save a plain-SQL backup to `backups/` |
| `npm run db:restore -- backups/<file>.sql` | Restore a backup file |
| `npm run build` | Build both `apps/api` and `apps/web` |
| `npm run build:api` | Build the backend API |
| `npm run build:web` | Type-check and build the frontend |
| `npm run lint` | Run Oxlint across both apps |
| `npm test` | Run backend unit tests with Vitest |

---

## Database, Backups and Migrations

- **Migrations:** SQL files in `apps/api/src/database/migrations/`. Add a new numbered file for every schema change. The API starts with `synchronize: false`.
- **Backup:** `npm run db:backup` runs `pg_dump` and writes `backups/<database>-<timestamp>.sql` (the `backups/` folder is ignored by git). `pg_dump` must be installed (PostgreSQL client tools).
- **Restore:** `npm run db:restore -- backups/<file>.sql` runs `psql` on the configured database.
- **Schedule:** run backups from cron, a task scheduler, or your hosting provider. The scripts use the settings in `apps/api/.env`.

---

## Security Notes

- Request bodies are validated with DTO classes (`class-validator`); unknown fields are removed.
- Login is rate limited: 8 failed tries per IP and username in 15 minutes, then HTTP 429. This is in memory, so it applies per API instance.
- Security headers are set on every API response; `x-powered-by` is off.
- Access tokens expire after `JWT_EXPIRES_IN` (default `15m`). The web app renews them with a refresh token (default 30 days, `REFRESH_TOKEN_DAYS`). Refresh tokens are stored hashed and rotate on each use.
- `POST /auth/logout` revokes the refresh token. A password change revokes all refresh tokens for that user.
- PIN sign-in uses the same lockout as username login (8 failed tries per IP in 15 minutes).
- Change `admin123` and `JWT_SECRET` before production use.

---

## Production with Docker

`docker-compose.yml` runs PostgreSQL, the API and the web app (nginx, which also proxies `/api` to the API):

```bash
docker compose up -d --build
```

- Web: http://localhost:8080
- API: http://localhost:3000/api

The API container runs pending migrations before it starts. Set `JWT_SECRET` and `FRONTEND_URL` in the environment (or a `.env` file next to `docker-compose.yml`) before exposing it. Uploaded product images are kept in the `api_uploads` volume.

CI (`.github/workflows/ci.yml`) runs lint, unit tests and both builds on pushes and pull requests.

---

## Default Credentials

Use the seeded owner account to sign in for the first time:

- **Username:** `admin`
- **Password:** `admin123`
- **Role:** `OWNER`

> Change the default password and `JWT_SECRET` before deploying to production.

---

## Roadmap

Planned enhancements for future releases:

- Live Bakong / bank API payment webhook verification (KHQR QR generation is active; payment confirmation is manual today)
- Native desktop/mobile thermal printer spooler & Bluetooth barcode scanner bridge (browser print, WebSerial ESC/POS, USB scanners, and `BarcodeDetector` camera scanning are supported today)
