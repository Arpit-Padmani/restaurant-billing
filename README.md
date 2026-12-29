# Restaurant Billing

Restaurant POS and billing: tables, orders, kitchen screen, bills with coupons and GST, payments, receipts, customers, menu, staff and reports.

| Part | Folder | Stack |
|---|---|---|
| Web app | [`frontend/`](frontend) | React 19, Vite, TypeScript, Tailwind CSS v4, React Router, Axios, Socket.IO client |
| API | [`backend/`](backend) | Node.js, Express, TypeScript, Mongoose, Zod, JWT, Socket.IO |
| Database | `docker-compose.yml` | MongoDB 8 as a single-node replica set (needed for transactions) |

## Quick start

You need **Node.js 20+**, **npm** and **Docker** (or any MongoDB 6+ replica set).

```bash
# 1. Database
docker compose up -d
docker compose exec db mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'   # once

# 2. Backend  (http://localhost:8000)
cd backend
cp .env.example .env        # then set JWT_SECRET
npm install
npm run seed                # demo users, menu, tables and a week of sales
npm run dev

# 3. Frontend  (http://localhost:5173) — in a second terminal
cd frontend
npm install
npm run dev
```

Open the frontend and sign in. Demo logins (password `demo123`):

| Role | Email | Can do |
|---|---|---|
| Admin | `admin@demo.com` | Everything |
| Cashier | `cashier@demo.com` | Orders, billing, payments, customers |
| Waiter | `waiter@demo.com` | Tables and orders |
| Kitchen | `kitchen@demo.com` | Kitchen screen |

The frontend dev server forwards `/api` and `/socket.io` to the backend on port 8000, so no frontend config is needed.

## Where to read more

- Frontend setup, scripts and structure: [`frontend/README.md`](frontend/README.md)
- Backend setup, environment, API and tests: [`backend/README.md`](backend/README.md)

## Notes

- Money is stored and sent as integer **paise** (₹945 = `94500`). The server calculates every bill amount.
- Coupons are general (not tied to a customer) and are entered by code on the last billing step.
- Invoices are never deleted, only voided with a reason.
