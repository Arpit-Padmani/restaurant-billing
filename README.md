# Restaurant Billing

Restaurant POS and billing software built from the supplied setup brief.

## Stack

- Frontend: React, Vite, TypeScript, Tailwind CSS, TanStack Query, Axios, Recharts
- Backend: Node.js, Express.js, TypeScript, Mongoose, Zod, JWT, bcryptjs, Socket.IO
- Database: MongoDB running as a single-node replica set for transactions

## Local development

1. Copy `backend/.env.example` to `backend/.env` and update the JWT secret.
2. Start MongoDB with `docker compose up -d`.
3. Initialise the replica set once:

   ```bash
   docker compose exec db mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
   ```

4. Install and run the Node.js backend:

   ```bash
   cd backend
   npm install
   npm run seed
   npm run dev
   ```

5. Install and run the frontend:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

The frontend runs at `http://localhost:5173` and the Express API at `http://localhost:8000`.

The backend follows a feature-based TypeScript layout. Each feature owns its routes, controller, service, validation, and model where needed; invoice arithmetic is isolated in `src/modules/invoices/billing.calculator.ts` for unit testing.

```text
backend/src/
├── server.ts, app.ts
├── config/                 # env and MongoDB connection
├── modules/                # auth, users, menu, tables, orders, customers,
│   ├── invoices/           # model, Zod schema, routes, controller, service, calculator
│   ├── coupons/, reports/, settings/
├── middleware/             # auth, roles, validation, errors
├── sockets/                # kitchen Socket.IO events
└── utils/                  # money helpers and AppError
```

Demo logins: `admin@demo.com`, `cashier@demo.com`, `waiter@demo.com`, and `kitchen@demo.com`; all use password `demo123`.

## Backend tests

```bash
cd backend
npm test
```
