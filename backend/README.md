# Restaurant Billing — Backend

Node.js + Express + TypeScript API with MongoDB (Mongoose), Zod validation, JWT auth and Socket.IO.

## Setup

Requires **Node.js 20+** and a **MongoDB replica set** (bills and payments run in transactions).

```bash
# MongoDB (from the repo root) — once
docker compose up -d
docker compose exec db mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'

cd backend
cp .env.example .env     # set JWT_SECRET to a long random string
npm install
npm run seed             # demo data (safe to run again)
npm run dev              # http://localhost:8000
```

No replica set? For development only, set `USE_TRANSACTIONS=false` in `.env`. Bill and payment steps then run without transactions.

## Environment (`.env`)

| Variable | Default | Meaning |
|---|---|---|
| `MONGODB_URI` | `mongodb://localhost:27017/restaurant_billing?replicaSet=rs0` | Database connection |
| `USE_TRANSACTIONS` | `true` | Use MongoDB transactions (needs a replica set) |
| `JWT_SECRET` | dev value | Token signing key (≥ 16 chars). **Change it.** |
| `JWT_EXPIRE_MINUTES` | `720` | Login lifetime |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:5174` | Allowed frontend URLs, comma-separated |
| `PORT` | `8000` | API port |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start with auto-reload (`tsx watch`) |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run the compiled build |
| `npm run seed` | Create demo users, menu, tables, customers, coupons and a week of paid bills |
| `npm test` | Run unit tests (billing maths, coupon rules, dates) |

Demo logins (password `demo123`): `admin@demo.com`, `cashier@demo.com`, `waiter@demo.com`, `kitchen@demo.com`.

## API

Base path `/api`. Send `Authorization: Bearer <token>` on every route except login. IDs are strings, money is integer paise, fields are `snake_case`. Errors are `{ "error": "message" }` with status 400 / 401 / 403 / 404 / 409 / 422.

| Area | Endpoints | Roles |
|---|---|---|
| Auth | `POST /auth/login`, `GET /auth/me` | all |
| Users | `GET/POST /users`, `PATCH/DELETE /users/:id` | admin |
| Categories | `GET /categories`; `POST`, `PATCH/DELETE /:id` | read: all · write: admin |
| Menu | `GET /menu-items`; `POST`, `PATCH/DELETE /:id` | read: all · write: admin |
| Tables | `GET /tables` (with live status); `POST`, `PATCH/DELETE /:id` | read: all · write: admin |
| Orders | `GET /orders`, `GET /orders/:id`, `POST /orders`, `PATCH /orders/:id`, `POST /orders/:id/items`, `POST /orders/:id/transfer`, `POST /orders/:id/cancel` | admin, cashier, waiter |
| Order items | `PATCH /order-items/:id` (qty, note, kitchen status, cancel) | by rule, see below |
| Kitchen | `GET /kitchen/tickets` | all |
| Customers | `GET/POST /customers`, `GET/PATCH /customers/:id`, `GET /customers/:id/history`, `DELETE` | admin, cashier, waiter (delete: admin) |
| Coupons | `GET /coupons`, `GET /coupons/eligible?order_id=`; `POST`, `PATCH/DELETE /:id` | read: admin, cashier · write: admin |
| Invoices | `POST /invoices/preview`, `POST /invoices`, `GET /invoices`, `GET /invoices/:id`, `POST /invoices/:id/payments`, `POST /invoices/:id/void` | admin, cashier (void: admin) |
| Reports | `GET /reports/summary?from=&to=`, `GET /reports/export?from=&to=` (CSV) | admin |
| Settings | `GET /settings`, `PUT /settings` | read: all · write: admin |

**Item rules:** a pending item can be edited or removed by staff; once the kitchen starts it, only an admin can cancel it, with a reason. The kitchen moves items forward one step: pending → preparing → ready → served.

**Billing rules:** the server calculates every amount. One coupon per bill, chosen by code on the last billing step, and its use is counted in the same transaction as the bill. Payments can't exceed the balance. Invoices are never deleted; voiding needs a reason, gives the coupon use back and reopens the order.

**Live updates (Socket.IO):** connect with `auth: { token }`. The server emits `kitchen:updated` and `tables:updated`.

## Structure

```text
src/
├── server.ts, app.ts       # HTTP + Socket.IO start-up, route wiring
├── config/                 # env and MongoDB connection
├── middleware/             # auth, roles, validation, error handler
├── lib/                    # schema helper, transactions, IST dates, ids, realtime
├── modules/                # one folder per feature: model, routes, service
│   ├── auth/ users/ menu/ tables/ orders/ kitchen/
│   ├── customers/ coupons/ invoices/ reports/ settings/ common/
├── sockets/                # Socket.IO auth and rooms
└── utils/                  # AppError, money helpers
scripts/seed.ts             # demo data
tests/                      # vitest unit tests
```

Bill arithmetic lives in `src/modules/invoices/billing.calculator.ts` and coupon validity in `src/modules/coupons/coupon.rules.ts`, both pure functions covered by tests.
