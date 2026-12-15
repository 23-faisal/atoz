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
| Backend API | ~60% of the *product & auth* slice; 0% of cart/order/payment domains |
| Frontend UI | ~85% of visual screens exist; ~0% wired to the API |
| End-to-end flows | **None** work against real data |
| Automated tests | **Backend:** Vitest + Supertest (364 tests: smoke, CORS, bootstrap, product reads/filters/published visibility/pagination, error mapping, auth transports, logout, auth validation, authorization codes, auth flow, in-memory MongoDB). **Frontend:** Vitest + Testing Library (285 tests: smoke, API client, query client/provider, auth store, session bootstrap, route guards, auth pages, profile, product API/queries, home/catalog/detail pages, filter/sort controls, search, shared data states, navigation links, admin sidebar, 404 route). |
| Linting | **Backend:** ESLint flat config (exits 0). **Frontend:** ESLint passes (0 errors, 1 warning). |
| Documentation | Root `README.md` (setup, env, scripts, API overview) and `backend/.env.example` / `frontend/.env.example` exist. No API reference docs yet. |
| Deployability | Not deployable end-to-end today |

**Current phase:** Phase 8 (Catalog Depth). Admin APIs/UI and the order confirmation flow are complete. CI, security, dependency upgrades, and coverage enforcement are done; reviews (`REV-01`..`03`), wishlists (`WISH-01`/`WISH-02`), inventory rules (`INV-01`), coupons (`COUP-01`/`COUP-02`), and the image upload API (`IMG-01`) are complete; the admin upload UI remains.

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
`backend/src/index.js`
- Mounts `/api/users` and `/api/products`.
- Root `GET /` health-ish message.
- 404 catch-all + global error handler (hides stack in production).
- `app.use(cors())` — **wide open**, no origin allowlist, no `credentials: true`.
- `app.listen(...)` runs **before** `connectMongoDB()`; the server can accept traffic while the DB is still connecting.
- No security middleware (helmet, rate limiting), no request logging, no compression.

### 6.2 API inventory (implemented)

| Method | Path | Auth | Controller | Notes |
|---|---|---|---|---|
| POST | `/api/users/register` | Public | `registerUser` | bcrypt hash, JWT, sets cookie + returns token |
| POST | `/api/users/login` | Public | `loginUser` | bcrypt compare, JWT, sets cookie + returns token |
| GET | `/api/users/profile` | Bearer | `getUserProfile` | Returns `req.user` |
| POST | `/api/products/create-product` | Bearer + admin | `createNewProduct` | Zod validated |
| PUT | `/api/products/edit-product/:id` | Bearer + admin | `editProduct` | Full replace + Zod |
| DELETE | `/api/products/delete-product/:id` | Bearer + admin | `deleteProduct` | Hard delete |
| GET | `/api/products/all-products` | Public | `getAllProducts` | Filters + sort + `page`/`pageSize` |
| GET | `/api/products/best-seller` | Public | `getBestSellerProduct` | Top 4 by rating |
| GET | `/api/products/new-arrivals` | Public | `getNewArrivalsProduct` | Latest 8 by `createdAt` |
| GET | `/api/products/similar-product/:id` | Public | `getSimilarProduct` | Same gender + category, limit 4 |
| GET | `/api/products/:id` | Public | `getSingleProductById` | Single product |

**Missing backend domains:** cart routes/controllers, orders, payments, reviews, wishlist, coupons, addresses, admin user management, admin order management, logout, refresh tokens, image upload.

### 6.3 Data models

**User** (`user.model.js`)
- `name` (required, min 3), `email` (required, unique, regex), `password` (required, min 6), `role` enum `["customer","admin"]` default `customer`, timestamps.
- Password is hashed in the **controller**, not via a pre-save hook or a model method.

**Product** (`product.model.js`)
- `name`, `description`, `price`, `discountPrice`, `countInStock`, `sku` (unique), `category`, `brand`, `sizes[]`, `colors[]`, `collections` (string), `material`, `gender` enum, `images[{url,altText}]`, `isFeatured`, `isPublished`, `rating`, `numReviews`, `tags[]`, `user` (ref User), SEO fields (`metaTitle/Description/Keywords`), `dimensions`, `weight`, timestamps.

**Cart** (`cart.model.js`)
- `user` / `guestId`, `products[]` (embedded items with productId, name, image, price, size, color, quantity), `totalPrice`.
- **No route, no controller, no service imports this model.** It is dead code today.

### 6.4 Validation
- Product create/edit: Zod schema (`productSchema.validator.js`) requiring most fields, `images` min 1 with valid URLs.
- User register/login: manual presence checks only — **no Zod, no email normalization, no password strength policy**.
- Zod failures are caught and converted to `errorHandler(error.statusCode || 500, ...)` → **validation errors surface as HTTP 500**, not 400.

### 6.5 Known backend bugs & risks

| # | Severity | File | Issue |
|---|---|---|---|
| B1 | High | `auth.middleware.js:8-16` | Only reads `Authorization: Bearer`. Login/register set an `httpOnly` cookie, but protected routes **ignore the cookie** — cookie auth is effectively broken and the frontend must manually send a header. |
| B2 | High | `getAllProduct.controller.js:31` | Filters on `query.collection`, but the model field is `collections` → collection filter never matches. |
| B3 | High | `getAllProduct.controller.js:45,49` | Filters on `query.size` / `query.color`, but model fields are `sizes` / `colors` → size & color filters never match. |
| B4 | High | `singleProduct.controller.js:8-13` | Sends 404 but **does not `return`**, then continues and sends a 200 → "headers already sent" crash. |
| B5 | High | `getSimilarProduct.controller.js:9-14` | Same missing `return` after 404 → continues with `product.gender` on `null`. |
| B6 | Medium | `createNewProduct.controller.js:22-28`, `editProduct.controller.js:36-42` | Zod errors (and all errors) reported as 500 instead of 400. |
| B7 | Medium | `editProduct.controller.js:20,29` | Reassigns product `user` to the editing admin; redundant `save()` after `findByIdAndUpdate`. |
| B8 | Medium | `user.controller.js:74,142,170` | `errorHandler(error.statusCode, ...)` with undefined status → 500 for normal failures (e.g. bcrypt issues). |
| B9 | Medium | `connectDB.js` + `index.js:49-52` | Server listens before DB connects; requests can hit a disconnected DB. |
| B10 | Medium | `index.js:11` | `cors()` with no origin/credentials config; cookies won't be sent cross-origin. |
| B11 | Medium | `auth.middleware.js:37-42` | Returns **403** for a missing/invalid user, 403 for all auth errors (401 is more correct). |
| B12 | Low | `getAllProduct.controller.js:98-100` | No pagination (`page`/`skip`); only `limit`, so catalogs cannot scale. |
| B13 | Low | `deleteProduct.controller.js` / others | Generic catch blocks discard the real error; no logging discipline. |
| B14 | Low | Whole backend | No API docs and no input sanitization (NoSQL injection surface). A test harness and `.env.example` now exist. |

> **Resolved since this audit:** B1 (cookie or Bearer auth, `AUTH-01`), B2 and B3 (product filter field names, `PROD-FIX-01`), B4 (single-product 404 double-send, `PROD-FIX-02`), B5 (similar-products 404 double-send, `PROD-FIX-03`), B6 (validation errors now 400, `ERR-01`), B9 (connect-before-listen, `DB-01`), B10 (CORS allowlist with credentials, `SEC-01`), and the missing test/env documentation in B14 (`TOOL-01`..`TOOL-03`, `DOC-01`..`DOC-03`). Findings B7–B8 and B11–B13 remain open and are tracked in `TASKS.md`.

### 6.6 Security gaps
- No rate limiting / brute-force protection on login.
- No helmet / secure headers.
- CORS is now restricted to the `CLIENT_URL` allowlist (resolved).
- No password reset / email verification.
- JWT has no refresh/rotation strategy; 36h fixed lifetime.
- No role-based checks beyond `isAdmin`; no ownership checks needed yet.
- `product.user` can be overwritten by any admin on edit.
- `.env` is gitignored (good); committed `.env.example` templates now document required variables.

---

## 7. Frontend Status

### 7.1 Routing (`App.jsx`)

| Path | Page | Guard |
|---|---|---|
| `/` | `HomePage` | none |
| `/login` | `LoginPage` | none |
| `/register` | `RegisterPage` | none |
| `/profile` | `ProfilePage` | **none (should require auth)** |
| `/collections/:collection` | `CollectionPage` | none |
| `/checkout` | `CheckOutPage` | none |
| `/product/:productId` | `ProductDetails` | none |
| `/admin` | `AdminHomePage` | **none (should require admin)** |
| `/admin/users` | `AdminUserManagement` | none |
| `/admin/products` | `AdminProductsManagement` | none |
| `/admin/products/:productId/edit` | `AdminEditProductPage` | none |
| `/admin/orders` | `AdminOrderManagementPage` | none |
| `/admin/shop` | `<div>Shop</div>` placeholder | none |

No frontend 404/catch-all route.

### 7.2 Screens & wiring status

| Screen | Visual | Data | Actions |
|---|---|---|---|
| Home (hero, gender collections, new arrivals, best sellers, featured) | ✅ | ✅ API (new arrivals, best sellers, women's picks) | collection links fixed |
| Collection listing | ✅ | ✅ API (filters/sort/pagination query) | sidebar/sort drive the URL and the query |
| Product details | ✅ | ✅ API (product + similar) | add-to-cart = toast only (cart API pending) |
| Cart drawer | ✅ | 🔴 hard-coded 4 items | +/−/delete = no handlers |
| Checkout | ✅ | 🔴 mock orders | submit = toast; PayPal = decorative |
| Login | ✅ | ✅ `authStore.login` → API | redirects to the intended page; inline errors |
| Register | ✅ | ✅ `authStore.register` → API | sends `name`; inline errors; redirects home |
| Profile | ✅ | ✅ session user | logout calls the API and redirects to login |
| My Orders | ✅ | 🔴 mock array | none |
| Admin dashboard | ✅ | 🔴 mock orders/metrics | none |
| Admin products | ✅ | 🔴 mock 3 products | delete = toast |
| Admin edit product | ✅ | 🔴 hard-coded default product | ignores route `:productId`; submit = toast |
| Admin users | ✅ | 🔴 mock 1 user | add/role/delete = toast |
| Admin orders | ✅ | 🔴 mock 1 order | status change = local state only |

### 7.3 Verified frontend bugs & gaps

| # | Severity | File | Issue |
|---|---|---|---|
| F1 | High | entire `src/` | **No API integration at all** — no fetch/axios, no `VITE_` env, no `/api` calls. |
| F2 | High | `LoginPage.jsx:40-43`, `RegisterPage.jsx:45-49` | Auth is simulated; never contacts `/api/users/login|register`. |
| F3 | High | `RegisterPage.jsx` | Field is `username`, backend expects `name`; schema/controller mismatch. |
| F4 | High | `AdminSidebar.jsx:28-34` (and all NavLinks) | `className` uses `${({ isActive }) => ...}` inside a template literal, so a **function source string is rendered**; active states never work. |
| F5 | ~~High~~ | `GenderBasedCollection.jsx:21,42`; `Navbar.jsx` | **Fixed** (INT-09, INT-15) — links target `/collections/all` with filters. |
| F6 | High | `CollectionPage.jsx:7-14` | Ignores the `:collection` param and URL filters/sort; always shows all 20 local products. |
| F7 | High | `CartContent.jsx` | Hard-coded cart; quantity and delete buttons have no handlers; badge hard-coded to `4`. |
| F8 | High | `ProfilePage.jsx` | No auth check; hard-coded user; logout does nothing. |
| F9 | High | `App.jsx` | No protected routes for `/profile` or `/admin/*`. |
| F10 | Medium | `CheckOut.jsx` | Form is cosmetic; order summary is mock; no order creation or payment. |
| F11 | Medium | `AdminEditProductPage.jsx` | Uses hard-coded product, ignores `useParams`; `sizes`/`colors` registered as text but Zod expects arrays → form would fail validation; file input not processed. |
| F12 | Medium | `AdminUserManagement.jsx:23` | Role enum includes `editor`/`moderator`, but backend only allows `customer`/`admin`. |
| F13 | Medium | `SortOptions.jsx:33-34` | Labels are swapped: `priceAsc` says "High To Low" but means ascending. |
| F14 | Medium | `Navbar.jsx` | **Partly fixed** (INT-15) — nav links carry real filters; Admin is still visible to everyone (INT-18). |
| F15 | Medium | `Header.jsx:1,15` | Imports `CartDrawer` but never renders it (Navbar does); dead import. |
| F16 | ~~Low~~ | `SearchBar.jsx` | **Fixed** — search navigates to the catalog (INT-12). |
| F17 | Low | `HomePage.jsx` | Imports unused `ProductDetails`/`FeaturedCollection` ordering is fine but `ProductDetails` is reused as a "best sellers" block without an id. |
| F18 | Low | `package.json` | `zustand` installed but unused; no state management despite cart/auth needs. |
| F19 | Low | Frontend | No loading/error/empty states tied to real requests; only artificial timeouts. |

### 7.4 Styling / UX notes
- Tailwind theme defines a custom `hello-red` color used across components; dark mode (`next-themes`) is installed but not wired.
- shadcn/ui primitives are present and consistent (`button`, `card`, `carousel`, `input`, `label`, `select`, `sheet`, `sonner`, `table`, `textarea`).
- Responsive layouts are generally implemented (mobile nav drawer, filter drawer, admin sidebar).

---

## 8. Feature Completion Matrix

Legend: ✅ Done · 🟡 Partial/Stubbed · 🔴 Missing

| Feature | Backend | Frontend UI | Frontend Wiring | Overall |
|---|---|---|---|---|
| User registration | ✅ | ✅ | ✅ | ✅ |
| User login | ✅ | ✅ | ✅ | ✅ |
| JWT auth (cookie + bearer) | ✅ | n/a | ✅ | ✅ |
| Auth-guarded routes | ✅ | ✅ | ✅ | ✅ |
| User profile | ✅ | ✅ | ✅ | ✅ |
| Logout | ✅ | ✅ | ✅ | ✅ |
| Product CRUD (admin) | ✅ | ✅ | 🔴 | 🟡 |
| Product listing | ✅ | ✅ | ✅ | ✅ |
| Product details | ✅ | ✅ | ✅ | ✅ |
| Search | ✅ | ✅ | ✅ | ✅ |
| Filtering | ✅ | ✅ | ✅ | ✅ |
| Sorting | ✅ | ✅ | ✅ | ✅ |
| New arrivals | ✅ | ✅ | ✅ | ✅ |
| Best sellers | ✅ | ✅ | ✅ | ✅ |
| Similar products | ✅ | ✅ | ✅ | ✅ |
| Cart | 🔴 (model only) | ✅ | 🔴 | 🔴 |
| Checkout | 🔴 | ✅ | 🔴 | 🔴 |
| Orders | 🔴 | ✅ | 🔴 | 🔴 |
| Payments | 🔴 | 🟡 (button) | 🔴 | 🔴 |
| Reviews / ratings | 🔴 (fields only) | 🔴 | 🔴 | 🔴 |
| Wishlist | 🔴 | 🔴 | 🔴 | 🔴 |
| Coupons / discounts | 🔴 (price field only) | 🔴 | 🔴 | 🔴 |
| Inventory management | 🟡 (`countInStock` field) | 🟡 (display) | 🔴 | 🟡 |
| Admin dashboard | 🔴 | ✅ | 🔴 | 🔴 |
| Admin user management | 🔴 | ✅ | 🔴 | 🔴 |
| Admin order management | 🔴 | ✅ | 🔴 | 🔴 |
| Image upload | 🔴 | 🟡 (file input) | 🔴 | 🔴 |
| Email / notifications | 🔴 | 🔴 | 🔴 | 🔴 |
| Tests | 🔴 | 🔴 | — | 🔴 |
| CI/CD | 🔴 | 🔴 | — | 🔴 |

---

## 9. Incomplete Work (Stubs & Dead Code)

1. **Cart model is orphaned** — defined, never imported by any route/controller.
2. **No Order model** despite frontend admin/order/profile screens.
3. **No Review model** despite `rating`/`numReviews` on products.
4. **Frontend mock data** lives in `src/data/products.js` and inline arrays in every page/component.
5. **Auth is cosmetic** in the UI; `zustand` (the intended store) is unused.
6. **`/admin/shop`** is a literal `<div>Shop</div>`.
7. **Image handling** is URL-only; the admin file input does nothing.
8. **No environment templates** — onboarding requires guessing `MONGO_URI`, `JWT_SECRET`, `SALT_ROUNDS`, `PORT`, `NODE_ENV`.
9. **No error/loading/empty states** based on real network conditions.
10. **No pagination** on the product API.

### Required env vars (inferred from source; not documented)
Backend: `MONGO_URI`, `JWT_SECRET`, `SALT_ROUNDS`, `PORT` (default 3000), `NODE_ENV`.
Frontend: none referenced yet — but an API base URL (e.g. `VITE_API_URL`) will be needed.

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
| Backend — auth & users | 92% | Cookie + bearer auth, logout, validation, admin user list/roles/delete done; no password reset/verification |
| Backend — products | 83% | CRUD + published-only reads + pagination + 409 conflicts; owner/response-shape fixes remain |
| Backend — cart/orders/payments | 72% | Cart + order lifecycle + payment sessions + IPN confirmation done |
| Frontend — UI/UX | 85% | All screens built and responsive |
| Frontend — data & state | 94% | Auth, product, cart, checkout, payments, order history, and admin orders/users/products/editor wired |
| Integration (end-to-end) | 78% | Auth, product, cart, checkout, payments, order history, and admin order/user flows reach the backend |
| Testing / CI / docs | 83% | 649 automated tests (364 backend + 285 frontend); CI runs lint, coverage thresholds, tests, and build |
| **Overall project** | **~50%** | Storefront discovery + auth connected end to end; commerce domains pending |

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
| M11 — Reviews/wishlist/coupons | 🔴 |
| M12 — Tests, CI/CD, docs | 🟡 (tests, docs, and CI done; deployment pending) |

---

## 14. Immediate Next Actions (recommended order)

1. **Wire up the upload UI**: `IMG-02` (upload, preview, and remove images in the admin product editor).
2. **Implement cart backend routes** against the existing `cart.model.js`, then a `cartStore`.
3. Only then build **orders → checkout → payments**.
4. Standardize the API response shape (`PROD-FIX-08`) before adding the review and wishlist endpoints.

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
