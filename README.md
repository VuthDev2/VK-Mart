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
- **Checkout & Barcode Scanning**: Fast item lookup by barcode or search, persistent cart state, and automatic tax/subtotal calculation.
- **Dual-Currency & Payments**: Supports **Cash**, **KHQR**, **Card**, and **Split** payments in USD and KHR, with automatic change calculation (KHR rounded to the nearest 100).
- **Receipts, Refunds & Voids**: Printable/reprintable receipts, full or partial refunds, and sale voids.
- **Shift Management**: Open and close cashier shifts with backend ownership checks and cash reconciliation.

### Inventory & Purchasing
- **Catalog Management**: Products and categories with image uploads and bulk CSV import.
- **Stock Control**: Stock adjustments, physical stock counts, movement history tracking, and low-stock alerts.
- **Suppliers & Purchase Orders**: Manage suppliers, create purchase orders, and receive stock directly into inventory.

### Reporting & Administration
- **Reports & Analytics**: Dashboard overview, X/Z shift reports, sales by product and cashier, and CSV export.
- **Customers**: Customer directory and purchase tracking.
- **Role-Based Access Control (RBAC)**: JWT authentication with `CASHIER`, `MANAGER`, and `OWNER` roles enforced on the API.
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
JWT_SECRET=change-me-in-production-please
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

### 5. Run the application

Start the backend API and frontend dev server in separate terminals from the repository root:

```bash
# Terminal 1: Start NestJS API (http://localhost:3000/api)
npm run dev:api

# Terminal 2: Start Vite dev server (http://localhost:5173)
npm run dev:web
```

On first startup, the backend automatically synchronizes the database schema and seeds demo data along with the default owner account.

---

## Available Scripts

All commands can be run from the repository root:

| Script | Description |
| --- | --- |
| `npm run dev:api` | Start the NestJS API in watch mode |
| `npm run dev:web` | Start the Vite frontend dev server |
| `npm run build` | Build both `apps/api` and `apps/web` |
| `npm run build:api` | Build the backend API |
| `npm run build:web` | Type-check and build the frontend |
| `npm run lint` | Run Oxlint across both apps |
| `npm test` | Run backend unit tests with Vitest |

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

- Held / parked sales
- Coupons and promotional discounts
- Customer loyalty points
- Offline sale retry queue (cart persistence is already in `localStorage`)
- Hardware integration for KHQR, card terminals, barcode scanners, and thermal receipt printers
