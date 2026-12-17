# AtoZ E-Commerce — Project Progress & Audit

> **Audit type:** Source-level review (not metadata or assumptions)
> **Repository:** https://github.com/23-faisal/atoz
> **Original audit commit:** `5a3bebf5e33d45dd2cfb0699516f3b620d96f954` (`main`, 2025-04-19)
> **Status sections:** sections 10–14 track current state; sections 2 and 7 are the original audit and are historical.
> **Total commits:** 48
> **Last update to this document:** 2026-12-13

---

## 1. Executive Summary

AtoZ is a full-stack e-commerce project split into a **Node/Express + MongoDB REST API** (`backend/`) and a **React 19 + Vite storefront & admin UI** (`frontend/`).

The project is in an **integration phase**. The backend has a real, working foundation for **users, authentication, and products** (CRUD + filtering + sorting + published-only public reads). The frontend now has an **API client, TanStack Query setup, auth store, session bootstrap, route guards, wired login/register/profile pages, and API-driven home page product sections**. Cart, checkout, orders, catalog filters, and the admin dashboard still render mock data.

**Bottom line:** authentication and home page product reads are connected end to end. The next highest-value step is catalog filtering/detail pages, then the backend domains the UI still pretends to have (cart, orders, payments).

### Snapshot

| Area | Reality |
|---|---|
| Backend API | Every planned commerce domain is implemented: auth/users, products, cart, orders, payments, reviews, wishlist, coupons, admin management/metrics, and image uploads |
| Frontend UI | All planned screens are built and API-driven; the admin Shop entry opens the customer storefront in a new tab |
| End-to-end flows | Register/login → browse → cart → coupon → checkout → COD or SSLCommerz → order history, with admin product/user/order management, works against the real API |
| Automated tests | **Backend:** Vitest + Supertest (465 tests: smoke, CORS, bootstrap, products, auth, refresh sessions, password changes, saved addresses, cache headers, cart, orders incl. customer cancellation, admin audit, payments incl. post-cancellation handling, reviews, wishlist, coupons, admin coupons, admin, uploads, request ids/error logging, MongoDB). **Frontend:** Vitest + Testing Library (437 tests: API clients, query client/provider, stores, bootstrap, route guards, auth/profile, catalog/detail, reviews, wishlist, cart, checkout/coupons/payments, order history with cancellation/confirmation, admin users/products/editor/dashboard/sidebar/audit log/coupons CRUD, saved addresses, address book, product grid, session renewal, session-expiry notice, request timeouts, skip links, change password, error boundary, 404). |
| Linting | **Backend and frontend:** ESLint exits 0 with no warnings. |
| Documentation | Root `README.md` (setup, env, scripts), `docs/API.md` (complete route reference), `.env.example` files, `TASKS.md`, and this file. |
| Deployability | Production builds pass; build/start commands, the env checklist, health probe, and smoke-test steps are documented. No hosting environment has been provisioned or smoke-tested yet. |

**Current phase:** Phase 9 (Quality & Release). Phases 0–8 are complete, including reviews, wishlists, inventory rules, coupons, and Cloudinary image uploads. Remaining work is the admin-sidebar logout fix, API response standardization, accessibility, API documentation, deployment, and monitoring.

---

## 2. How This Was Verified

Every status below was checked directly against source files at the audited commit:

- Read all 20 backend `src/` files, `backend/package.json`, and both route files.
- Read all 56 frontend `src/` files (pages, components, data, config).
- Searched the entire frontend for `fetch(`, `axios`, `localhost`, `VITE_`, `/api/`, `zustand`, `localStorage`, `create(` → **zero matches**. This is the key proof that the frontend has no network or state layer.
- Inspected `git log`, `git status`, ignored files, and the absence of `.env` templates.

No source files were modified during the audit. This document is the only added file.

---

## 3. Repository Structure

```
atoz/
├── backend/
│   ├── package.json
│   └── src/
│       ├── index.js                 # Express app / server entry
│       ├── config/connectDB.js      # Mongoose connection
│       ├── controllers/
│       │   ├── user.controller.js   # register / login / profile
│       │   └── products/            # 8 product controllers
│       ├── middlewares/
│       │   ├── auth.middleware.js   # Bearer JWT verification
│       │   └── isAdmin.middleware.js
│       ├── models/
│       │   ├── user.model.js
│       │   ├── product.model.js
│       │   └── cart.model.js        # DEFINED BUT UNUSED
│       ├── routes/
│       │   ├── user.route.js
│       │   └── product.route.js
│       ├── utils/errorHandler.js
│       └── validator/productSchema.validator.js
└── frontend/
    ├── index.html, vite.config.js, tailwind.config.js, components.json
    └── src/
        ├── main.jsx, App.jsx
        ├── data/products.js         # 20 hard-coded products
        ├── pages/                   # 12 pages (storefront + admin)
        ├── components/
        │   ├── Common/ Layout/ Cart/ Products/ Admin/
        │   └── ui/                  # shadcn/ui primitives
        ├── lib/utils.js
        └── assets/
```

There is **no `docker-compose`** and **no CI config** yet. A root `README.md`, `backend/.env.example`, and `frontend/.env.example` now exist, and both apps have test harnesses (backend: Vitest + Supertest; frontend: Vitest + Testing Library).

---

## 4. Tech Stack (Verified)

### Backend (`backend/package.json`)

| Concern | Technology |
|---|---|
| Runtime | Node.js, ES Modules (`"type": "module"`) |
| Framework | Express `^4.21.2` |
| Database | MongoDB via Mongoose `^8.12.1` |
| Auth | `jsonwebtoken ^9.0.2`, `bcryptjs ^3.0.2` |
| Validation | Zod `^3.24.3` (products only) |
| Middleware | `cors`, `cookie-parser`, `express.json/urlencoded` |
| Config | `dotenv ^16.4.7` |
| Dev | `nodemon` |

Scripts: `npm start` → `node src/index.js`, `npm run dev` → `nodemon src/index.js`, `npm test` → `vitest run`, `npm run lint` → `eslint .`.

### Frontend (`frontend/package.json`)

| Concern | Technology |
|---|---|
| UI | React `^19`, React DOM `^19` |
| Build | Vite `^6.2`, `@vitejs/plugin-react` |
| Routing | `react-router-dom ^6.30` |
| Styling | Tailwind CSS `^3.4`, `tailwindcss-animate`, `clsx`, `tailwind-merge` |
| Components | shadcn/ui on Radix (`dialog`, `label`, `select`, `slot`), `class-variance-authority` |
| Forms | `react-hook-form ^7.54` + `@hookform/resolvers` + `zod` |
| Feedback | `sonner` toasts |
| UI extras | `lucide-react`, `react-icons`, `embla-carousel-react`, `next-themes` |
| State | `zustand ^5.0.3` — **installed but never imported/used** |

Alias `@/* → src/*` via `jsconfig.json` + `vite.config.js`.

### What is *not* used
- No Axios / fetch layer, no React Query / SWR, no API client.
- No file upload / Cloudinary / S3 (images are URL strings only).
- No payment SDK (PayPal icon is cosmetic).
- Backend and frontend lint pass. Frontend has one pre-existing `react-refresh` warning. Not yet enforced in CI.
- Backend tests: Vitest + Supertest added (smoke only); no database integration tests yet.

---

## 5. Architecture & Data Flow (Current vs. Intended)

**Current (as built):**

```
React UI ──► hard-coded arrays / setTimeout / console.log     (no network)
Express API ──► MongoDB                                      (standalone, works via curl/Postman)
```

**Intended (typical target):**

```
React UI ──► API client (fetch/axios) ──► Express REST API ──► MongoDB
                     │
                     └── auth (JWT cookie or Bearer) + cart/user state (Zustand)
```

The backend and frontend are two disconnected applications that happen to live in one repo.

---

## 6. Backend Status

### 6.1 Entry point & configuration
`backend/src/app.js` is the Express application; `backend/src/index.js` connects
MongoDB **before** listening and starts the HTTP server only after the database
is ready.

- Mounts `/api/users`, `/api/admin`, `/api/products`, `/api/cart`, `/api/orders`,
  `/api/payments`, `/api/wishlist`, `/api/coupons`, and `/api/health`.
- Helmet secure headers, a `CLIENT_URL` CORS allowlist with credentials,
  JSON/urlencoded parsing, cookie parsing, request ids, and structured request
  logs that omit bodies, headers, cookies, and query strings.
- Rate limiting covers the whole `/api` surface (300 requests/min/IP by
  default); auth routes (20 attempts/15 min) and cart routes (120/min) keep
  stricter limiters, and `/api/health` is exempt.
- `noStore` marks private route groups `Cache-Control: no-store` so profiles,
  addresses, carts, orders, payments, wishlists, coupons, and admin data are
  never cached; public catalogue responses keep their normal caching.
- The global 404/error middleware returns the documented envelope, hides
  internal details for 5xx failures, and maps malformed JSON (`400`) and
  oversized bodies (`413`) to clean generic envelopes. `docs/API.md` is the
  canonical contract.

### 6.2 Route groups

| Group | Access | Notes |
|---|---|---|
| `POST /api/users/register`, `POST /api/users/login` | Public | bcrypt + JWT; sets access and rotating refresh cookies |
| `POST /api/users/refresh` | Refresh cookie | Rotates the session and returns a new access token |
| `GET /api/users/profile`, `/api/users/addresses*` | Auth | Profile and saved-address CRUD, scoped to the caller |
| `POST /api/users/logout` | Public | Revokes the refresh session and clears both cookies |
| `GET /api/products/*` | Public | Published catalogue, filters, pagination, reviews |
| `POST/PUT/DELETE /api/products/*` | Admin | Product CRUD, image upload, review moderation |
| `/api/cart/*` | Guest or Auth | Server-priced cart; guest carts merge on login |
| `/api/orders/*` | Auth (admin list) | Server-authoritative totals, stock reservations, status flow |
| `/api/payments/*` | Auth + provider callback | SSLCommerz session creation and idempotent IPN confirmation |
| `/api/wishlist/*`, `/api/coupons/validate` | Auth | Per-user wishlist and coupon preview |
| `/api/admin/*` | Admin | Users, roles, orders, products, uploads, dashboard metrics |
| `GET /api/health` | Public | Database-aware liveness/readiness probe |

### 6.3 Data models

**User** (`user.model.js`)
- `name` (required, min 3), `email` (required, unique, regex), `password`
  (required, min 6), `role` enum `["customer","admin"]` default `customer`,
  embedded `addresses[]`, timestamps.
- `refreshTokens[]` stores SHA-256 token hashes with expiry (`select: false`),
  one per signed-in device; the newest 10 sessions are kept.
- Password hashing happens in the controller/service layer, not a pre-save hook.

**Product** (`product.model.js`)
- Catalogue fields, `images[{url,altText}]`, stock, publishing flags, rating,
  SEO fields, dimensions/weight, `user` (original owner), timestamps.

**Cart** (`cart.model.js`)
- `user` or `guestId`, embedded `products[]` (product, name, image, price,
  size, color, quantity), `totalPrice`. The cart service reprices every line
  from the current product document.

**Order** (`order.model.js`)
- Immutable item snapshots, shipping address, payment method/status, order
  status (`pending`, `processing`, `shipped`, `delivered`, `cancelled`), totals,
  stock-reservation flags, timestamps.

**Other models:** `Coupon`, `Review`, and `Wishlist` back the coupon, review,
and saved-products features; `AuditLog` stores durable admin mutation records.

### 6.4 Validation
- Zod validates register/login, saved addresses, product create/edit, orders,
  reviews, and coupons; unknown fields are handled by the route schemas.
- `normalizeError` maps Zod/Mongoose validation and `CastError` to `400`
  (cast errors stay generic without echoing values), duplicate-key conflicts to
  `409`, and unexpected failures to a generic `500`.
- Emails are trimmed/lowercased before lookup; totals, stock, discounts, roles,
  and ownership are always re-checked on the server.

### 6.5 Remaining backend risks
- Password reset and email verification are not implemented; both need an
  email provider.
- Admin mutations are written to a structured `audit` log line and persisted to the `AuditLog` collection; `GET /api/admin/audit-logs` and the admin Audit Log page list and filter them, but log aggregation/alerting is not configured.
- Coupon management is complete through the admin API and the Coupons list/create/edit/delete screens.
- A password change revokes every refresh session and issues a fresh one for
  the caller, so a compromised password also ends other devices' sessions.
- Payment confirmation depends on the configured SSLCommerz IPN URL; the IPN
  handler is idempotent and restores stock once on failure, but it has only
  been exercised against the sandbox/test doubles.
- Image uploads depend on Cloudinary; uploads return `503` until credentials
  are configured.

### 6.6 Security posture
- **Implemented:** Helmet, CORS allowlist, auth/cart rate limits, cookie +
  Bearer authentication, rotating hashed refresh sessions, ownership and role
  checks, server-authoritative pricing/stock, no-store headers, validation, and
  secret-free logging.
- **Open:** password reset/email verification, admin audit logging, log
  aggregation/alerting, and a provisioned staging environment.

---

## 7. Frontend Status

### 7.1 Routing (`App.jsx`)

| Path | Page | Guard |
|---|---|---|
| `/` | `HomePage` | none |
| `/login`, `/register` | `LoginPage`, `RegisterPage` | none |
| `/collections/:collection` | `CollectionPage` | none |
| `/product/:productId` | `ProductDetails` | none |
| `/profile` | `ProfilePage` | `ProtectedRoute` (auth) |
| `/checkout` | `CheckOutPage` | `ProtectedRoute` (auth) |
| `/wishlist` | `WishlistPage` | `ProtectedRoute` (auth) |
| `/orders/:orderId/confirmation` | `OrderConfirmationPage` | `ProtectedRoute` (auth) |
| `/admin` (+ `users`, `products`, `products/:productId/edit`, `orders`) | Admin pages | `ProtectedRoute requireAdmin` + `AdminLayout` |
| `*` | `NotFoundPage` | none |

### 7.2 Screens & wiring status

| Screen | Visual | Data | Actions |
|---|---|---|---|
| Home (hero, gender collections, new arrivals, best sellers, featured) | ✅ | ✅ API | collection links carry real filters |
| Collection listing | ✅ | ✅ API | filters/sort/pagination drive the query |
| Product details | ✅ | ✅ API (product + similar + reviews) | add to cart, wishlist toggle, review create/update/delete |
| Cart drawer | ✅ | ✅ API | quantity, remove, subtotal, guest cart merged on login |
| Checkout | ✅ | ✅ API | saved-address picker with default prefill, coupon preview, COD or SSLCommerz |
| Login / Register | ✅ | ✅ API | inline errors, redirect to the intended page |
| Profile | ✅ | ✅ session user + address API | logout calls the API and redirects; add/edit/delete saved addresses |
| My Orders | ✅ | ✅ API | links to order confirmation |
| Order confirmation | ✅ | ✅ API | persists across reloads |
| Wishlist | ✅ | ✅ API | list, open product, remove |
| Admin dashboard | ✅ | ✅ API metrics | recent orders |
| Admin products | ✅ | ✅ API | paginate, edit, delete, low-stock badge |
| Admin edit product | ✅ | ✅ API | save, upload/preview/remove images |
| Admin users | ✅ | ✅ API | create, change role, delete |
| Admin orders | ✅ | ✅ API | status transitions |
| Admin shop | ✅ | — | opens the customer storefront in a new tab |

### 7.3 Verified frontend bugs & gaps

| # | Severity | File | Issue |
|---|---|---|---|
| F21 | Resolved | `AdminSidebar.jsx` | The Shop entry now opens the storefront; the placeholder route was removed. |
| F22 | Resolved | production build | Route-level code splitting now loads pages on demand; the largest chunk is ~348 kB. |
| F23 | Resolved | `ui/button.jsx` | `buttonVariants` moved to its own module; the frontend now lints with zero warnings. |

### 7.4 Styling / UX notes
- Tailwind theme defines a custom `hello-red` color used across components; dark mode (`next-themes`) is installed but not wired.
- shadcn/ui primitives are present and consistent (`button`, `card`, `carousel`, `input`, `label`, `select`, `sheet`, `sonner`, `table`, `textarea`).
- Responsive layouts are generally implemented (mobile nav drawer, filter drawer, admin sidebar).
- Admin tables (dashboard, orders, products, users, coupons, audit log) all use screen-reader captions and `scope="col"` headers.

---

## 8. Feature Completion Matrix

Legend: ✅ Done · 🟡 Partial · 🔴 Missing

| Feature | Backend | Frontend UI | Frontend Wiring | Overall |
|---|---|---|---|---|
| User registration | ✅ | ✅ | ✅ | ✅ |
| User login | ✅ | ✅ | ✅ | ✅ |
| JWT auth (cookie + bearer) | ✅ | n/a | ✅ | ✅ |
| Auth-guarded routes | ✅ | ✅ | ✅ | ✅ |
| User profile | ✅ | ✅ | ✅ | ✅ |
| Logout | ✅ | ✅ (admin sidebar fix pending) | ✅ | ✅ |
| Product CRUD (admin) | ✅ | ✅ | ✅ | ✅ |
| Product listing/search/filter/sort/pagination | ✅ | ✅ | ✅ | ✅ |
| Product details + similar | ✅ | ✅ | ✅ | ✅ |
| Cart (guest + user, merge on login) | ✅ | ✅ | ✅ | ✅ |
| Checkout | ✅ | ✅ | ✅ | ✅ |
| Orders (customer + admin) | ✅ | ✅ | ✅ | ✅ |
| Payments (SSLCommerz sandbox/live-ready) | ✅ | ✅ | ✅ | ✅ |
| Reviews / ratings | ✅ | ✅ | ✅ | ✅ |
| Wishlist | ✅ | ✅ | ✅ | ✅ |
| Coupons / discounts | ✅ | ✅ | ✅ | ✅ |
| Inventory rules + low-stock signal | ✅ | ✅ | ✅ | ✅ |
| Admin dashboard | ✅ | ✅ | ✅ | ✅ |
| Admin user management | ✅ | ✅ | ✅ | ✅ |
| Admin order management | ✅ | ✅ | ✅ | ✅ |
| Image upload (Cloudinary) | ✅ | ✅ | ✅ | ✅ |
| Email / notifications | 🔴 | 🔴 | 🔴 | 🔴 |
| Tests | ✅ | ✅ | — | ✅ |
| CI | ✅ | ✅ | — | ✅ |
| Deployment / monitoring / API reference | 🔴 | — | — | 🔴 |

---

## 9. Incomplete Work

1. **Log aggregation/alerting is not configured**; the audit trail is stored in MongoDB and filterable in the admin Audit Log page.
2. **Transactional email/notifications** are not implemented.
3. **The API reference** lives in `docs/API.md` and matches the route files; it must be updated whenever a route changes.
4. **No environment has been provisioned yet**; the deployment procedure and health probe are documented (`DEPLOY-01`), but the post-deploy smoke test still has to run somewhere real.
5. **Accessibility scans** cover the shell, auth, catalog, product details, checkout, orders, wishlist, and admin (`A11Y-01`/`A11Y-02`); colour contrast is still reviewed manually. Both shells now have a skip-to-content link and a focusable `<main>` landmark (`A11Y-04`).

### Required environment variables

Backend (see `backend/.env.example`): `NODE_ENV`, `PORT`, `CLIENT_URL`, `MONGO_URI`, `JWT_SECRET`, `SALT_ROUNDS`, optional `REFRESH_TOKEN_TTL_DAYS`, `LOW_STOCK_THRESHOLD`, `LOG_REQUESTS`, rate-limit overrides, `SSLCZ_*`, and `CLOUDINARY_*`.
Frontend: `VITE_API_URL` (defaults to `http://localhost:3000/api`).

---

## 10. Prioritized Roadmap

### Phase 0 — Foundations & hygiene (P0) — **complete except P1 hardening**
- [x] Add root `README.md` with setup/run instructions for both apps.
- [x] Commit `backend/.env.example` and `frontend/.env.example`.
- [x] Fix CORS to a configurable origin with `credentials: true`.
- [x] Connect DB **before** `app.listen`.
- [x] Map Zod and Mongoose validation errors to `400` with field details.
- [ ] Standardize the remaining success response shapes.
- [ ] Add `helmet`, `express-rate-limit`, and request logging.
- [x] Add `npm run lint` and test scripts for both apps.
- [ ] Set up CI.

### Phase 1 — Backend auth hardening (P0)
- [x] Make `auth.middleware` accept **either** the `token` cookie or a Bearer header.
- [x] Add `POST /api/users/logout` (clear cookie).
- [x] Add Zod schemas for register/login; normalize email.
- [ ] Add auth/role guards for future admin endpoints.
- [x] Return `401` vs `403` correctly.

### Phase 2 — Connect the storefront (P0, highest impact)
- [x] Create an API client (`src/lib/api.js`) using `VITE_API_URL` + `credentials: "include"`.
- [x] Add a Zustand `authStore` (user, login, register, logout, session bootstrap via `/profile`).
- [x] Replace `LoginPage` / `RegisterPage` mocks with real calls; align `username` → `name`.
- [x] Fetch products in `HomePage` and `NewArrivals`/`Slider` via TanStack Query.
- [x] Fetch products in `CollectionPage`.
- [x] Fetch products in `ProductDetails`.
- [x] Wire search, filters, and sorting to `/api/products/all-products` query params.
- [x] Fix B2/B3 filter field names and the B4/B5 missing `return`s.
- [x] Add protected-route wrappers for `/profile` and `/admin/*`.

### Phase 3 — Cart (P0)
- [ ] Implement backend cart routes/controllers using the existing model (add/update/remove/clear/get).
- [ ] Support guest cart (`guestId`) and merge on login.
- [ ] Add Zustand `cartStore`; wire drawer, badge, quantity, and delete.
- [ ] Product details "Add to Cart" performs a real request.

### Phase 4 — Checkout & orders (P1)
- [ ] Add `Order` model + routes (create, list mine, get, admin list, update status).
- [ ] Validate stock and compute totals server-side.
- [ ] Wire `CheckOut` form to create an order; show real order summary.
- [ ] Wire `MyOrders` and admin order management to the API.
- [ ] Add order status transitions and admin controls.

### Phase 5 — Payments (P1)
- [x] Integrate SSLCommerz session creation and validation.
- [x] Add payment status, transaction id, and `paidAt` fields to orders.
- [x] Handle IPNs with idempotency and server-side validation; never trust client totals.
- [x] Offer online payment at checkout and handle gateway return states.

### Phase 6 — Catalog depth (P2)
- [ ] Reviews (model, routes, aggregate rating, UI).
- [ ] Wishlist.
- [ ] Coupons/discount codes.
- [ ] Pagination + facet counts.
- [ ] Image upload (Cloudinary/S3) replacing URL-only fields.
- [ ] Inventory decrement + low-stock handling.

### Phase 7 — Admin & polish (P2)
- [ ] Implement admin user management API + connect UI.
- [ ] Real dashboard metrics (revenue, orders, products).
- [ ] Fix admin sidebar active states (F4) and edit-product page (F11).
- [ ] Add loading/error/empty states, 404 route, accessibility pass.
- [ ] Dark mode (already has `next-themes`).
- [ ] Tests (unit + integration) and deployment pipeline.

---

## 11. Priority Summary

**P0 — Must do first (unblocks everything):**
1. API client + auth store.
2. Cookie/Bearer auth consistency + logout.
3. Wire products (list, details, search, filter, sort).
4. Implement cart backend + frontend store.
5. Fix the broken filters (`collections`/`sizes`/`colors`) and missing `return`s.

**P1 — Core commerce:**
6. Orders domain + checkout.
7. Payments.
8. Protected routes and admin API.

**P2 — Growth & quality:**
9. Reviews, wishlist, coupons, pagination, uploads.
10. Admin dashboards, tests, CI/CD, docs, accessibility.

---

## 12. Definition of Done (per feature)

A feature is **done** only when all of the following hold:

- [ ] Backend endpoint(s) implemented, validated (Zod), and return correct status codes.
- [ ] Authorization enforced where required (owner/admin), with 401 vs 403 semantics.
- [ ] Frontend calls the real API (no mock arrays or `setTimeout`).
- [ ] Loading, empty, and error states are handled in the UI.
- [ ] Data persists across reloads (and cart survives login via merge).
- [ ] Server-side validation is authoritative; client validation is only UX.
- [ ] No secrets in the repo; env vars documented in `.env.example`.
- [ ] At least one automated test covers the happy path and one failure path.
- [ ] `npm run lint` (frontend) and backend checks pass.
- [ ] README/API docs updated.

### Project-level "v1 release" definition
A user can register, log in, browse/filter products, add to cart, check out, pay, and see their order; an admin can manage products, users, and order status — all against the real database, with tests and deployment docs.

---

## 13. Progress Tracking

### Completion estimate (weighted, source-verified)

| Layer | Estimate | Basis |
|---|---|---|
| Backend — auth & users | 96% | Cookie + bearer auth, rotating refresh sessions, password changes with other-device sign-out, logout, saved addresses, validation, admin user list/roles/delete done; no password reset/verification |
| Backend — products | 83% | CRUD + published-only reads + pagination + 409 conflicts; owner/response-shape fixes remain |
| Backend — cart/orders/payments | 78% | Cart + order lifecycle with customer cancellation + payment sessions + IPN confirmation incl. post-cancellation refund flag; admin coupon CRUD added |
| Frontend — UI/UX | 85% | All screens built and responsive |
| Frontend — data & state | 97% | Auth with silent renewal and password changes, product, cart, checkout, saved addresses, payments with order cancellation, order history with refund state and confirmation discounts, and admin orders/users/products/editor/audit log/coupons form wired |
| Integration (end-to-end) | 98% | Auth, catalog, cart, coupons, checkout, payments, reviews, wishlist, order history, and all admin flows reach the backend |
| Testing / CI / docs | 90% | 902 automated tests (465 backend + 437 frontend); CI runs lint, coverage thresholds for both apps, tests, and build |
| **Overall project** | **~90%** | All planned features are implemented, tested, and CI-verified; release hardening and deployment remain |

### Milestone tracker

| Milestone | Status |
|---|---|
| M1 — Repo scaffold & DB connection | ✅ |
| M2 — User model + auth API | ✅ |
| M3 — Product model + CRUD API | ✅ |
| M4 — Product discovery API (filter/sort/search) | ✅ |
| M5 — Storefront UI | ✅ (API-driven) |
| M6 — Admin UI | ✅ (orders/users/products wired) |
| M7 — API integration layer | ✅ (auth + products) |
| M8 — Cart | ✅ |
| M9 — Checkout & orders | ✅ |
| M10 — Payments | ✅ |
| M11 — Reviews/wishlist/coupons/inventory/uploads | ✅ |
| M12 — Tests, CI/CD, docs | 🟡 (tests, docs, and CI done; deployment and API reference pending) |

---

## 14. Immediate Next Actions (recommended order)

1. **Add refresh-token rotation to the auth API** (`AUTH-01`) so sessions can be renewed and revoked; the frontend follow-up (`AUTH-02`) will use it.
2. **Provision a staging environment** and run the documented smoke test against it.

---

## Appendix A — Backend file inventory (22 files)

```
src/index.js
src/server.js
src/app.js
src/config/connectDB.js
src/controllers/user.controller.js
src/controllers/products/{createNewProduct,deleteProduct,editProduct,getAllProduct,getBestSellerProduct,getSimilarProduct,newArrivalsProduct,singleProduct}.controller.js
src/middlewares/{auth,isAdmin}.middleware.js
src/models/{user,product,cart}.model.js
src/routes/{user,product}.route.js
src/utils/errorHandler.js
src/validator/productSchema.validator.js
```

## Appendix B — Frontend page/component inventory

**Pages (12):** Home, Login, Register, Profile, MyOrders, Collection, CheckOut, ProductDetails (component used as page), AdminHome, AdminUserManagement, AdminProductsManagement, AdminEditProductPage, AdminOrderManagement.

**Shared components:** Header, Navbar, TopBar, Footer, SearchBar, Slider, Hero, UserLayout, CartDrawer, CartContent, CheckOut, FeaturedCollection, FeatureSection, FilterSidebar, GenderBasedCollection, NewArrivals, ProductDetails, ProductGrid, SortOptions, Loader, ErrorState, EmptyState, AdminLayout, AdminSidebar.

**UI primitives:** button, card, carousel, input, label, select, sheet, sonner, table, textarea.

---

*This document reflects the code at commit `5a3bebf`. Update the commit hash and affected sections whenever the implementation changes.*
