# Restaurant Billing — Frontend

React 19 + Vite + TypeScript + Tailwind CSS v4. It talks to the API in [`../backend`](../backend).

## Setup

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

The backend must be running on `http://localhost:8000` (see [`../backend/README.md`](../backend/README.md)). Vite proxies `/api` and `/socket.io` to it (`vite.config.ts`), so there is no `.env` to create.

If port 5173 is busy, Vite picks the next free port. Add that URL to `CORS_ORIGINS` in `backend/.env` if it isn't already listed (5173 and 5174 are by default).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npm run preview` | Serve the built `dist/` locally |

## Sign in

Run `npm run seed` in the backend first, then use `admin@demo.com`, `cashier@demo.com`, `waiter@demo.com` or `kitchen@demo.com` with password `demo123`.

## Screens

| Route | Screen | Roles |
|---|---|---|
| `/login` | Sign in | all |
| `/tables` | Floor plan, start order, transfer table | admin, cashier, waiter |
| `/pos` | Order screen (menu, cart, send to kitchen) | admin, cashier, waiter |
| `/billing/:orderId` | Customer, coupon, discount, bill summary | admin, cashier |
| `/payment/:invoiceId` | Cash, UPI, card, split | admin, cashier |
| `/receipt/:invoiceId` | 80mm receipt and print | admin, cashier |
| `/kitchen` | Live kitchen tickets | admin, kitchen |
| `/invoices` | Bills, reprint, void | admin, cashier |
| `/customers`, `/customers/:id` | Customers and visit history | admin, cashier |
| `/coupons` | Coupon management | admin |
| `/menu` | Menu items and categories | admin |
| `/settings`, `/settings/users` | Restaurant settings and staff users | admin |
| `/dashboard` | Sales summary | admin |

## Structure

```text
src/
├── api/            # Axios client, API ↔ screen field mapping
├── data/           # AppData: loads from the API, exposes state + async actions
├── context/        # Auth (login, token, current user)
├── components/     # ui/ (buttons, modals, tables), layout/ (sidebar, top bar), pos/, tables/, billing/
├── pages/          # one file per screen
├── lib/            # money/date formatting, bill calculation preview
├── theme.ts        # runtime theme (primary colour, light/dark)
└── index.css       # design tokens (Tailwind @theme)
```

## Good to know

- Money is integer paise; `lib/format.ts` formats it for display. Bill totals shown while editing are a preview — the server calculates the saved bill.
- Items added in the order screen stay in the browser until **Send to kitchen**.
- The kitchen and tables screens refresh live through Socket.IO.
- Theme colours and light/dark mode are CSS variables (`src/index.css`), changeable at runtime through `src/theme.ts`.
