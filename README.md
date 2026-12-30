# Restaurant Billing

Full-stack restaurant POS and billing platform for **dine-in**, **takeaway**, and **delivery** (Zomato, Swiggy, Direct/Own, Other) orders — with live kitchen tickets, GST billing, coupons, invoice PDF downloads, per-table & full order history, customer CRM, staff role access, and live sales reports.

| Part | Folder | Stack |
|---|---|---|
| **Web App** | [`frontend/`](frontend) | React 19, Vite 6, TypeScript, Tailwind CSS v4, React Router 7, TanStack Query, Axios, Recharts, Socket.IO client, jsPDF |
| **API Server** | [`backend/`](backend) | Node.js, Express 4, TypeScript, Mongoose 8, Zod, JWT, bcryptjs, Socket.IO, Vitest |
| **Database** | MongoDB | MongoDB 6+ (replica set recommended for transactions) |
| **Hosting** | Vercel CLI | Separate Vercel projects for backend (serverless Express) and frontend (SPA) |

## Features

- **Tables & Dine-in:** Live floor plan (`Free` / `Occupied` / `Billed`), start/open orders, transfer tables, and view any table's complete order history.
- **Orders (Takeaway & Delivery):** Dedicated counter/delivery order screen with **Takeaway** (requires customer name or 10-digit phone) and **Delivery** (**Zomato**, **Swiggy**, **Direct / Own**, **Other**), active order quick-switch strip, live customer name display in the cart sidebar, cancel order support, and **minimum 1 menu item** validation.
- **Kitchen Screen:** Real-time ticket queue (`pending` → `preparing` → `ready` → `served`) with notes, wait timers, platform tags, and admin item cancellation with reason.
- **Billing, Payments & PDF Invoices:** Customer selection required before payment, coupon codes & manual discounts, server-calculated GST (CGST/SGST + round-off), cash/UPI/card/split payments, 80mm thermal receipt print view, and **A4 GST Invoice / Draft PDF download** (`jsPDF`).
- **Order History:** Dedicated `/orders/history` page (also redirects `/order/history` and `/orders`) with date presets, custom date range, search (order #, table, platform ID, customer, phone, invoice #, item), type/table/platform/status filters, sorting, order detail modal, PDF download, and CSV export.
- **Menu & Coupons:** Pure-veg Gujarati seed catalog (**29 items across 6 categories**), full CRUD for categories, menu items, and promo coupons.
- **Reports & Analytics:** 100% live sales dashboard (date presets, paid sales, closed bills, average bill, active orders, daily bar chart, top performers, payment mix, and CSV export).
- **Staff, Roles & UX:** Role-based access (`admin`, `cashier`, `waiter`, `kitchen`), global API progress bar & contextual mutation loaders, button/modal spinners, and soft-delete support on orders & invoices.

## Prerequisites

- **Node.js 20+** and **npm**
- **MongoDB 6+** (replica set recommended for transactions)

## Local Setup

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd restaurant-billing
```

### 2. Configure & start the Backend (`http://localhost:8000`)

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` with your MongoDB URI and a strong random `JWT_SECRET` (at least 16 characters). You can generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Install dependencies, seed demo data, and start the dev server:

```bash
npm install
npm run seed    # safe to re-run; seeds users, 29 pure-veg Gujarati items, tables, customers, coupons & sample bills
npm run dev     # starts API + Socket.IO on http://localhost:8000
```

#### Backend Environment Variables (`backend/.env`)

| Variable | Default | Description |
|---|---|---|
| `MONGODB_URI` | `mongodb://localhost:27017/restaurant_billing?replicaSet=rs0` | MongoDB connection string |
| `USE_TRANSACTIONS` | `true` | Enable MongoDB transactions (`false` only for standalone local dev) |
| `JWT_SECRET` | dev fallback | Token signing key (≥ 16 chars — **always change in production**) |
| `JWT_EXPIRE_MINUTES` | `720` | JWT token expiry in minutes |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:5174` | Comma-separated allowed frontend origins |
| `PORT` | `8000` | HTTP server port (local dev) |

### 3. Start the Frontend (`http://localhost:5173`)

Open a **second terminal**:

```bash
cd frontend
npm install
npm run dev     # http://localhost:5173
```

No frontend `.env` is needed for local development — Vite automatically proxies `/api` and `/socket.io` to `http://localhost:8000` (`frontend/vite.config.ts`).

If Vite picks another port (e.g. `5174`), ensure that origin is listed in `CORS_ORIGINS` inside `backend/.env`.

#### Frontend Environment Variables (optional / production)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | *(empty → uses `/api` proxy)* | Full backend API origin in production (e.g. `https://your-api.vercel.app`) |
| `VITE_DISABLE_SOCKET` | `false` | Set to `true` on serverless hosts (e.g. Vercel) to fall back to 15s polling |

## Sidebar Navigation Order

Ordered around a restaurant manager's workflow:

1. **Setup** *(admin)* — **Menu**, **Coupons**
2. **Operations** — **Tables**, **Orders** *(Takeaway & Delivery)*, **Kitchen**
3. **Billing & Guests** — **Billing & Invoices**, **Order History**, **Customers**
4. **Management** *(admin)* — **Reports**, **Settings**

## Scripts

### Backend (`backend/`)

| Command | Description |
|---|---|
| `npm run dev` | Start API with hot reload (`tsx watch src/server.ts`) |
| `npm run build` | Type-check and compile TypeScript to `dist/` |
| `npm start` | Run compiled build (`node dist/server.js`) |
| `npm run seed` | Seed users, pure-veg Gujarati menu, tables, customers, coupons & sample bills |
| `npm test` | Run unit tests with Vitest (billing maths, coupon rules, IST dates) |

### Frontend (`frontend/`)

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview the built `dist/` locally |

## Deploying to Vercel (CLI)

Both apps are pre-configured for Vercel:
- **Backend:** `backend/vercel.json` + serverless handler export `export default handler` in `backend/src/app.ts` (caches MongoDB connection across invocations; skips DB connect on `OPTIONS` CORS preflight).
- **Frontend:** `frontend/vercel.json` SPA rewrite so deep links like `/orders/history`, `/tables`, and `/receipt/:id` work on hard refresh.

### 1. Install & sign in to Vercel CLI

```bash
npm install -g vercel
vercel login
```

### 2. Deploy Backend

```bash
cd backend
vercel link --project restaurant-billing-api
```

Add production environment variables in Vercel (CLI or Dashboard):
- `MONGODB_URI` (your MongoDB Atlas connection string with `/restaurant_billing`)
- `USE_TRANSACTIONS=true`
- `JWT_SECRET` (strong random secret)
- `JWT_EXPIRE_MINUTES=720`
- `NODE_ENV=production`
- `CORS_ORIGINS=https://<your-frontend-domain>.vercel.app,http://localhost:5173`

Deploy:
```bash
vercel deploy --prod
```

*(Optionally seed your Atlas database once with your Atlas `MONGODB_URI` exported in your shell before running `npm run seed`.)*

### 3. Deploy Frontend

```bash
cd ../frontend
vercel link --project restaurant-billing-web
```

Add production environment variables in Vercel:
- `VITE_API_BASE_URL=https://<your-backend-domain>.vercel.app`
- `VITE_DISABLE_SOCKET=true` *(Vercel Serverless Functions don't persist WebSockets; enables silent 15s polling refresh)*

Deploy:
```bash
vercel deploy --prod
```

> **Note:** On Vercel Hobby teams, if `vercel deploy --prod` reports `TEAM_ACCESS_REQUIRED` because your Git commit author email isn't linked to your Vercel account, connect your GitHub account under **Vercel Account Settings → Authentication** (or deploy from a clean directory copy without `.git`).

## Project Structure

```text
restaurant-billing/
├── backend/
│   ├── src/
│   │   ├── app.ts            # Express app + Vercel serverless default handler
│   │   ├── server.ts         # Local HTTP + Socket.IO entry point
│   │   ├── config/           # Env validation (Zod) & cached MongoDB connection
│   │   ├── middleware/       # Auth, role checks, error handler
│   │   ├── lib/              # Schema helper, transactions, IST dates, realtime
│   │   ├── modules/          # auth, users, menu, tables, orders, kitchen,
│   │   │                     # customers, coupons, invoices, reports, settings
│   │   ├── sockets/          # Socket.IO auth & rooms
│   │   └── utils/            # AppError & helpers
│   ├── scripts/seed.ts       # Idempotent demo seed (29 pure-veg Gujarati items)
│   ├── tests/                # Vitest unit tests
│   └── vercel.json
└── frontend/
    ├── src/
    │   ├── api/              # Axios client, global request loader tracker, mappers
    │   ├── data/             # AppData context, state, async actions & types
    │   ├── context/          # AuthContext (JWT session)
    │   ├── components/       # ui/, layout/, pos/, tables/, orders/, billing/
    │   ├── pages/            # One component per route
    │   ├── lib/              # Formatting, bill preview, A4 invoice PDF generator
    │   ├── navigation.ts     # Grouped sidebar config, route titles & role access
    │   └── theme.ts          # Runtime theme helper
    └── vercel.json
```

## Key Notes & Troubleshooting

- **Money format:** All amounts are stored and transferred as integer **paise** (₹305.00 = `30500`). The server is the single source of truth for bill totals.
- **Order creation rules:**
  - Every order requires **at least 1 menu item** (`POST /api/orders` rejects empty arrays with `422`).
  - Takeaway orders require **customer name or a 10-digit phone number**.
  - Delivery orders require **Platform Order ID** (Zomato/Swiggy/Other) or **name + 10-digit phone + address** (Direct/Own).
  - Billing requires selecting or adding a **customer** before proceeding to payment.
- **Soft deletes:** `orders` and `invoices` support `is_deleted`, `deleted_at`, and `prev_status`; active queries exclude `is_deleted: true` while preserving database records.
- **More details:** See [`frontend/README.md`](frontend/README.md) and [`backend/README.md`](backend/README.md) for deeper screen-by-screen and API endpoint references.
