# AtoZ E-Commerce — Project Progress

> **Repository:** https://github.com/23-faisal/atoz
> **Original audit commit:** `5a3bebf5e33d45dd2cfb0699516f3b620d96f954` (`main`, 2025-04-19)
> **Document scope:** current implementation state unless a section is explicitly marked as the original audit record (section 2).
> **Last update to this document:** 2026-12-23

---

## 1. Executive Summary

AtoZ is a full-stack e-commerce application split into a **Node/Express + MongoDB REST API** (`backend/`) and a **React 19 + Vite storefront and admin UI** (`frontend/`).

All core commerce flows are implemented and connected: registration and login with `httpOnly` cookie or Bearer tokens plus rotating refresh sessions, logout-all, password changes, email verification/resend, password reset, saved addresses, a published-only catalogue with search, filters, sorting, pagination, and disjunctive filter facet counts, a server-priced cart with atomic line mutations, single-flight guest merge, and an atomic checkout claim, coupons, cash-on-delivery orders with atomic stock reservation/cancellation and confirmation/status emails, reviews, a wishlist, Cloudinary image uploads, persisted light/dark/system theming with an accessible toggle, and an admin area for users, products, orders, coupons, dashboard metrics, and audit logs.

**Bottom line:** the application is feature-complete and CI-verified. Resend transactional email configuration, delivery, templates, email verification/resend, password reset request/confirmation, order confirmation/status emails, the frontend auth-email screens, the safe `npm run db:indexes` release script, the manual WCAG AA colour-contrast review with regression coverage, catalogue filter facet counts, persisted dark mode, a provider-neutral log aggregation/alerting baseline, and single-service Render monolith deployment (Express serving the built React SPA from a free Node Web Service, with no paid cron) are now in place. The live Render deployment at `https://atoz-2.onrender.com` is healthy: `npm run smoke` passes, the published catalogue and facets are populated, and the built SPA serves the storefront and admin routes. Remaining work is provisioning a log drain and alert rules in the hosting environment and completing the full staging/manual smoke flows (`DEPLOY-09`, still blocked for staging credentials and write-side checks).

### Snapshot

| Area | Reality |
|---|---|
| Backend API | Every planned commerce domain is implemented: auth/users, products, cart, orders (cash on delivery), reviews, wishlist, coupons, admin management/metrics, audit logs, and image uploads |
| Frontend UI | All planned storefront and admin screens are built and API-driven; route-level code splitting and error boundaries are in place |
| End-to-end flows | Register/login → browse → cart → coupon → checkout (cash on delivery) → order history, with admin user/product/order/coupon/audit-log management, against the real API |
| Automated tests | **Backend:** Vitest + Supertest (588 tests across 50 files: smoke, CORS, bootstrap, monolith SPA/static serving and frontend asset config, products incl. facet counts, material facets, SEO metadata, featured filtering, and sales-based best sellers with a 9-product cap, new-arrivals 9-product cap, admin product publish-state updates, auth, refresh sessions incl. concurrent rotation, logout-all, password changes, email verification/resend, password reset, saved addresses, cache headers, cart incl. concurrent atomic mutations and guarded login merge, orders incl. atomic cart checkout claims, atomic cancellation transitions, and notification emails, admin audit, reviews, wishlist, coupons, admin coupons, admin, uploads, request ids/error logging, rate limiting, cookie SameSite config, email config/service/templates, MongoDB, safe index creation, and smoke-check host resolution). **Frontend:** Vitest + Testing Library (546 tests across 77 files: API clients, keep-alive health heartbeat, query client/provider, stores, bootstrap, route guards, auth and auth-email screens, profile verification status/resend, catalog/detail with filter facet counts, catalog pagination with URL page state, collapsible filter drawers with stable option order, empty-facet filter fallbacks, material filter and top-rated sort, reviews, wishlist, cart, checkout/coupons, order history with cancellation/confirmation, admin users/products/product create+editor/dashboard/sidebar/audit log/coupons CRUD/publish toggles, saved addresses, address book, shared product card with formatted regular/discounted prices, quick add-to-cart, responsive wishlist heart, stronger light-mode shadow and 3-column grid cap, product grid, newest-arrivals grid, home sections capped at 9 products with subheadings, collapsible product-detail variant sections, featured home section, theme toggling/persistence, session renewal, session-expiry notice, request timeouts, skip links, change password, error boundary, 404, axe scans, and light/dark colour-contrast regression guards). |
| Linting | **Backend and frontend:** ESLint exits 0 with no warnings. |
| Dependency audits | **Frontend:** 0 known vulnerabilities after upgrading to React Router 7, Zod 4, React Hook Form 7.94, and `@hookform/resolvers` 7.0.22, refreshing the lockfile, and overriding Tailwind/sucrase's transitive `glob` to a patched release. **Backend:** 0 vulnerabilities across production and dev dependencies; a scoped `overrides` entry pins `nodemon`'s transitive `minimatch` to the patched 11.x line so clean installs stay clean (`SEC-02`). |
| Documentation | Root `README.md` (setup, env, scripts, Render New Web Service monolith deployment, Docker alternative, index-creation script, log aggregation/alerting baseline, current stack/limitations), `docs/API.md` (complete route reference), `.env.example` files, `render.yaml`, `TASKS.md`, and this file. |
| Deployability | Production builds pass; CI runs lint, tests, coverage thresholds, and build; the root `package.json` builds the frontend and installs backend production dependencies, and in production Express serves the built SPA and API from one origin (`DEPLOY-12`). `render.yaml` defines a single free Node web service (no paid cron), and manual **Render → New Web Service** instructions, the env checklist, fail-fast auth/cookie/proxy config validation, graceful SIGTERM/SIGINT shutdown, health probe, `npm run smoke` check, and manual smoke-test steps are documented. Production Dockerfiles for a separate frontend/API topology remain available as an alternative. The single-service deployment is live at `https://atoz-2.onrender.com`: `/api/health` returns 200 with the database connected, `npm run smoke` passes, published products/facets are served, and `/collections/all`, `/product/:id`, and `/admin/products` serve the built SPA. A 14-minute keep-alive heartbeat runs in open SPA tabs and via the scheduled `.github/workflows/keep-alive.yml` ping so the free service stays warm (`DEPLOY-14`). Live verification confirmed the deployed bundle contains the heartbeat with its 60-second `/health` timeout, `/api/health` returns 200 with `database: connected`, and the `Keep alive` workflow is active on GitHub. |

**Current phase:** Phase 9 (Quality & Release). Phases 0–8 are complete, including catalogue filter facet counts, persisted light/dark/system theming, the admin coupon UI, Cloudinary uploads, audit trail, refresh rotation, order cancellation, and hardening. The SSLCommerz online-payment integration was removed (`PAY-09`); checkout is cash-on-delivery only and startup no longer requires payment-provider environment variables. Resend email delivery, templates, email verification/resend, password reset request/confirmation, order confirmation/status emails, the frontend auth-email screens, the safe `db:indexes` release script, the manual colour-contrast review, the README log aggregation/alerting baseline, the single-service Render monolith (`DEPLOY-12`: root `package.json` build/start, Express static + SPA fallback, same-origin `/api` production build, one free Node web service in `render.yaml`), and the alternative Docker/nginx setup (`DEPLOY-10`, `DEPLOY-11`) are implemented. The live deployment at `https://atoz-2.onrender.com` is verified healthy with published products; remaining work is provisioning log aggregation/alerts in the hosting environment and completing the full staging/manual smoke flows (`DEPLOY-09`, blocked pending staging credentials/write-side checks).

---

## 2. Original Audit Record (Historical)

> **Historical:** preserved from the original source-level audit at commit `5a3bebf`. These notes describe that commit only and no longer reflect the current application.

Every status below was checked directly against source files at the audited commit:

- Read all 20 backend `src/` files, `backend/package.json`, and both route files.
- Read all 56 frontend `src/` files (pages, components, data, config).
- Searched the entire frontend for `fetch(`, `axios`, `localhost`, `VITE_`, `/api/`, `zustand`, `localStorage`, `create(` → **zero matches**. This is the key proof that the frontend has no network or state layer.
- Inspected `git log`, `git status`, ignored files, and the absence of `.env` templates.

No source files were modified during the audit. This document is the only added file.

---

## 3. Repository Structure (Current)

```
atoz/
├── .github/workflows/ci.yml     # lint, coverage, tests, build
├── package.json                 # Monolith build/postinstall/start scripts
├── backend/
│   ├── Dockerfile               # Production Docker image (Node 22 Alpine)
│   ├── package.json
│   ├── .env.example
│   ├── src/
│   │   ├── app.js, index.js, server.js
│   │   ├── config/              # MongoDB connection, trust proxy, email config, frontend assets
│   │   ├── controllers/         # users, products, cart, orders, reviews, wishlist, coupons, addresses, admin
│   │   ├── middlewares/         # auth, optionalAuth, isAdmin, rate limits, no-store, audit, request id/logger, error, upload
│   │   ├── models/              # User, Product, Cart, Order, Coupon, Review, Wishlist, AuditLog
│   │   ├── routes/              # user, admin, product, cart, order, wishlist, coupon
│   │   ├── services/            # cart, order, coupon, review, wishlist, address, audit, Cloudinary, email/verification/reset
│   │   ├── utils/               # auth session/token, error handling, logging, response helpers
│   │   └── validator/           # Zod schemas for each domain
│   ├── scripts/                 # Smoke check and safe index creation
│   └── tests/                   # Vitest + Supertest (50 test files + setup.js)
├── frontend/
│   ├── Dockerfile               # Vite build + nginx unprivileged runtime
│   ├── nginx.conf.template      # Port 10000, /api proxy, SPA fallback, asset caching
│   ├── public/theme.js          # Pre-paint theme script (CSP-safe external file)
│   ├── package.json
│   ├── .env.example
│   ├── .env.production          # Same-origin /api default for production builds
│   ├── src/
│   │   ├── main.jsx, App.jsx    # lazy routes + error boundary
│   │   ├── api/                 # auth, products, cart, orders, wishlist, admin, addresses, coupons
│   │   ├── components/          # Common, Layout, Cart, Products, Reviews, Wishlist, Profile, Admin, ui
│   │   ├── hooks/               # TanStack Query hooks
│   │   ├── lib/                 # API client, query client, utilities
│   │   ├── pages/               # storefront + admin pages
│   │   ├── store/               # Zustand auth/cart stores and session bootstrap
│   │   └── test/                # test setup + axe helper
│   └── ...                      # tests colocated with source (72 test files)
├── docs/API.md
├── render.yaml                  # Render Blueprint: one free Node web service
├── README.md
├── TASKS.md
└── progress.md
```

There is no `docker-compose`; the root `package.json` and one-service `render.yaml` deploy the monolith on Render, production Dockerfiles remain for a separate-service topology, CI is configured in `.github/workflows/ci.yml`, and both apps have environment templates and test harnesses.

---

## 4. Tech Stack (Verified)

### Backend (`backend/package.json`)

| Concern | Technology |
|---|---|
| Runtime | Node.js, ES Modules (`"type": "module"`) |
| Framework | Express `^4.21.2` |
| Database | MongoDB via Mongoose `^9.13.5` |
| Auth | `jsonwebtoken ^9.0.2`, `bcryptjs ^3.0.2`, `cookie-parser ^1.4.7` |
| Validation | Zod `^4.6.7` across domains |
| Security | `helmet ^9.0.0`, `cors ^2.8.5`, `express-rate-limit ^8.7.6` |
| Uploads / media | `multer ^2.5.0`, `cloudinary ^2.11.0` |
| Transactional email | Resend REST API via native `fetch` (config, templates, verification and password-reset flows) |
| Config | `dotenv ^16.4.7` |
| Testing / dev | `vitest ^5.1.2`, `@vitest/coverage-v8`, `supertest ^7.3.2`, `mongodb-memory-server ^12.0.0`, `eslint ^10.17.0`, `nodemon ^3.1.9` |

Scripts: `npm start` → `node src/index.js`, `npm run dev` → `nodemon src/index.js`, `npm test` → `vitest run`, `npm run test:coverage` → `vitest run --coverage`, `npm run lint` → `eslint .`.

### Frontend (`frontend/package.json`)

| Concern | Technology |
|---|---|
| UI | React `^19`, React DOM `^19` |
| Build | Vite `^6.2`, `@vitejs/plugin-react ^4.3.4` |
| Routing | `react-router-dom ^7.18` |
| Styling | Tailwind CSS `^3.4`, `tailwindcss-animate`, `clsx`, `tailwind-merge` |
| Components | shadcn/ui on Radix (`dialog`, `label`, `select`, `slot`), `class-variance-authority` |
| Forms | `react-hook-form ^7.94` + `@hookform/resolvers ^7.0.22` + `zod ^4.6` |
| Server state | TanStack Query `^5.108` |
| Client state | Zustand `^5.0.3` (auth + cart stores) |
| Feedback | `sonner` toasts |
| UI extras | `lucide-react`, `react-icons`, `embla-carousel-react`, `next-themes` (light/dark/system with prepaint script and accessible toggle) |
| Testing / dev | `vitest ^5.1.2`, Testing Library, `jsdom`, `axe-core ^4.14.1`, `eslint ^9.21.0` |

Alias `@/* → src/*` via `jsconfig.json` + `vite.config.js`.

Scripts: `npm run dev`, `npm run build`, `npm run preview`, `npm run lint`, `npm test`, `npm run test:coverage`.

### Implementation notes
- The frontend talks to the backend through `frontend/src/lib/api.js` using `VITE_API_URL` (default `http://localhost:3000/api`), `credentials: "include"`, request timeouts, session renewal, and expiry handling.
- TanStack Query owns server state; Zustand holds only client auth/cart state. Server totals, discounts, stock, roles, and ownership are always authoritative on the backend.
- Checkout is cash-on-delivery only; Cloudinary uploads are disabled with `503` until credentials are configured.
- Resend transactional email is configured through `RESEND_API_KEY`/`EMAIL_FROM`; production startup rejects missing or placeholder settings, while development/test skip delivery with a secret-free warning.
- CI (`.github/workflows/ci.yml`) runs lint, coverage thresholds, tests, and production builds for both apps.

---

## 5. Architecture & Data Flow (Current)

```
React UI ──► src/api/* + TanStack Query hooks ──► Express REST API ──► MongoDB (Mongoose)
   │                     │                              │
   ├─ Zustand: auth + cart client state                ├─ JWT cookie/Bearer + rotating refresh sessions
   └─ Route guards / lazy routes / error boundary      ├─ Zod validation + centralized error handling
                                                       ├─ Cash-on-delivery order checkout
                                                       ├─ Cloudinary image uploads
                                                       └─ structured request/audit logs + AuditLog collection
```

The backend and frontend are fully connected. Public catalogue reads exclude unpublished products; private route groups send `Cache-Control: no-store`; every admin mutation emits a structured audit line and persists a durable `AuditLog` document.

---

## 6. Backend Status

### 6.1 Entry point & configuration
`backend/src/app.js` is the Express application; `backend/src/index.js` connects
MongoDB **before** listening and starts the HTTP server only after the database
is ready.

- Mounts `/api/users`, `/api/admin`, `/api/products`, `/api/cart`, `/api/orders`,
  `/api/wishlist`, `/api/coupons`, and `/api/health`.
- Helmet secure headers, a `CLIENT_URL` CORS allowlist with credentials,
  JSON/urlencoded parsing, cookie parsing, request ids, and structured request
  logs that omit bodies, headers, cookies, and query strings.
- Rate limiting covers the whole `/api` surface (300 requests/min/IP by
  default); auth routes (20 attempts/15 min) and cart routes (120/min) keep
  stricter limiters, and `/api/health` is exempt.
- `noStore` marks private route groups `Cache-Control: no-store` so profiles,
  addresses, carts, orders, wishlists, coupons, and admin data are
  never cached; public catalogue responses keep their normal caching.
- The global 404/error middleware returns the documented envelope, hides
  internal details for 5xx failures, and maps malformed JSON (`400`) and
  oversized bodies (`413`) to clean generic envelopes. `docs/API.md` is the
  canonical contract.

### 6.2 Route groups

| Group | Access | Notes |
|---|---|---|
| `POST /api/users/register`, `POST /api/users/login` | Public | bcrypt + JWT; sets access and rotating refresh cookies |
| `POST /api/users/verify-email` | Public (token) | Consumes a hashed single-use 24-hour email verification token |
| `POST /api/users/resend-verification` | Auth | Replaces the user's token and resends the verification email |
| `POST /api/users/forgot-password` | Public | Generic response; issues/replaces a hashed single-use 30-minute reset token |
| `POST /api/users/reset-password` | Public (token) | Updates the password, consumes the token, clears refresh sessions, increments `tokenVersion` |
| `POST /api/users/refresh` | Refresh cookie | Rotates the session and returns a new access token |
| `GET /api/users/profile`, `/api/users/addresses*` | Auth | Profile and saved-address CRUD, scoped to the caller |
| `POST /api/users/logout` | Public | Revokes the refresh session and clears both cookies |
| `GET /api/products/*` | Public | Published catalogue, filters, pagination, reviews |
| `POST/PUT/DELETE /api/products/*` | Admin | Product CRUD, image upload, review moderation |
| `/api/cart/*` | Guest or Auth | Server-priced cart; guest carts merge on login |
| `/api/orders/*` | Auth (admin list) | Server-authoritative totals, stock reservations, status flow, best-effort confirmation/status emails |
| `/api/wishlist/*`, `/api/coupons/validate` | Auth | Per-user wishlist and coupon preview |
| `/api/admin/*` | Admin | Users, roles, orders, products, uploads, dashboard metrics |
| `GET /api/health` | Public | Database-aware liveness/readiness probe |

### 6.3 Data models

**User** (`user.model.js`)
- `name` (required, min 3), `email` (required, unique, regex), `password`
  (required, min 6), `role` enum `["customer","admin"]` default `customer`,
  `emailVerified` default `false`, embedded `addresses[]`, timestamps.
- `refreshTokens[]` stores SHA-256 token hashes with expiry (`select: false`),
  one per signed-in device; the newest 10 sessions are kept.
- `emailVerificationTokenHash` and `emailVerificationTokenExpiresAt`
  (`select: false`, sparse index on the hash) hold a single-use 24-hour
  verification token; the raw token is only emailed and never stored or logged.
- `passwordResetTokenHash` and `passwordResetTokenExpiresAt` (`select: false`,
  sparse index on the hash) hold a single-use 30-minute reset token; only the
  hash is stored and completing a reset revokes sessions and increments
  `tokenVersion`.
- Password hashing happens in the controller/service layer, not a pre-save hook.

**Product** (`product.model.js`)
- Catalogue fields, `images[{url,altText}]`, stock, publishing flags, rating,
  SEO fields, dimensions/weight, `user` (original owner), timestamps.

**Cart** (`cart.model.js`)
- `user` or `guestId`, embedded `products[]` (product, name, image, price,
  size, color, quantity), `totalPrice`. Unique sparse owner indexes enforce one
  cart per user or guest. Hidden `checkoutLockToken`/`checkoutLockExpiresAt`,
  `mergeLockToken`/`mergeLockExpiresAt`, and `cartRevision` coordinate atomic
  checkout claims, single-flight login merges, and revision-checked repricing
  without ever exposing bookkeeping fields. The cart service reprices every line
  from the current product document.

**Order** (`order.model.js`)
- Immutable item snapshots, shipping address, cash-on-delivery payment
  method/status, order status (`pending`, `processing`, `shipped`, `delivered`,
  `cancelled`), totals, stock-reservation flags, timestamps.

**Other models:** `Coupon`, `Review`, and `Wishlist` back the coupon, review,
and saved-products features; `AuditLog` stores durable admin mutation records.

### 6.4 Validation
- Zod validates register/login, email verification, password reset, saved addresses, product create/edit (trimmed required text, positive prices, discount ≤ price, non-blank size/color entries, and optional SEO metadata), orders,
  reviews, and coupons; unknown fields are handled by the route schemas.
- `normalizeError` maps Zod/Mongoose validation and `CastError` to `400`
  (cast errors stay generic without echoing values), duplicate-key conflicts to
  `409`, and unexpected failures to a generic `500`.
- Emails are trimmed/lowercased before lookup; totals, stock, discounts, roles,
  and ownership are always re-checked on the server.

### 6.5 Remaining backend risks
- Resend transactional email delivery, templates, email verification/resend,
  password reset, order confirmation/status emails, and the frontend auth-email
  screens are implemented.
- Admin mutations are written to a structured `audit` log line and persisted to the `AuditLog` collection; `GET /api/admin/audit-logs` and the admin Audit Log page list and filter them. The README documents a provider-neutral log aggregation/alerting baseline, but no production log drain or alert rules are configured.
- Coupon management is complete through the admin API and the Coupons list/create/edit/delete screens.
- A password change revokes every refresh session and issues a fresh one for
  the caller, so a compromised password also ends other devices' sessions.
- Online payment was removed (`PAY-09`); checkout and order management are
  cash-on-delivery only.
- Image uploads depend on Cloudinary; uploads return `503` until credentials
  are configured.

### 6.6 Security posture
- **Implemented:** Helmet, CORS allowlist, API-wide plus stricter auth/cart rate
  limits, opt-in trusted-proxy client-IP handling behind reverse proxies
  (validated at startup), cookie
  + Bearer authentication, atomically rotating hashed refresh sessions, ownership and role
  checks, server-authoritative pricing/stock, no-store headers, Zod validation,
  centralized safe error mapping (Zod, Mongoose, `CastError`, body-parser),
  durable admin audit trail, secret-free logging, a clean frontend
  dependency audit (React Router 7, Zod 4, refreshed lockfile with a patched
  transitive `glob`), and a clean backend audit (`npm audit` reports 0
  vulnerabilities; a scoped override moves `nodemon`'s `minimatch` to the
  patched 11.x line).
- **Open:** provisioning log aggregation/alerting in a hosting environment
  (baseline documented in the README) and completing the full staging/manual
  smoke flows (the live single-service Render deployment is verified healthy,
  but `DEPLOY-09` remains blocked for staging credentials and write-side checks).

---

## 7. Frontend Status

### 7.1 Routing (`App.jsx`)

| Path | Page | Guard |
|---|---|---|
| `/` | `HomePage` | none |
| `/login`, `/register` | `LoginPage`, `RegisterPage` | none |
| `/forgot-password` | `ForgotPasswordPage` | none |
| `/reset-password?token=...` | `ResetPasswordPage` | none |
| `/verify-email?token=...` | `VerifyEmailPage` | none |
| `/collections/:collection` | `CollectionPage` | none |
| `/product/:productId` | `ProductDetails` | none |
| `/profile` | `ProfilePage` | `ProtectedRoute` (auth) |
| `/checkout` | `CheckOutPage` | `ProtectedRoute` (auth) |
| `/wishlist` | `WishlistPage` | `ProtectedRoute` (auth) |
| `/orders/:orderId/confirmation` | `OrderConfirmationPage` | `ProtectedRoute` (auth) |
| `/admin` (+ `users`, `products`, `products/new`, `products/:productId/edit`, `orders`, `coupons`, `coupons/new`, `coupons/:couponId/edit`, `audit-logs`) | Admin pages | `ProtectedRoute requireAdmin` + `AdminLayout` |
| `*` | `NotFoundPage` | none |

### 7.2 Screens & wiring status

| Screen | Visual | Data | Actions |
|---|---|---|---|
| Home (hero, gender collections, new arrivals, best sellers, featured) | ✅ | ✅ API | collection links carry real filters |
| Collection listing | ✅ | ✅ API | filters/sort/pagination drive the query |
| Product details | ✅ | ✅ API (product + similar + reviews) | add to cart, wishlist toggle, review create/update/delete |
| Cart drawer | ✅ | ✅ API | quantity, remove, subtotal, guest cart merged on login |
| Checkout | ✅ | ✅ API | saved-address picker with default prefill, coupon preview, cash on delivery |
| Login / Register | ✅ | ✅ API | inline errors, redirect to the intended page, login links to forgot-password |
| Forgot / Reset password | ✅ | ✅ API | forgot-password matches login styling and shows the generic response; reset reads the token from the URL and shows success/error states |
| Verify email | ✅ | ✅ API | reads the token from the URL, shows loading/success/error states, and guards against duplicate StrictMode checks |
| Profile | ✅ | ✅ session user + address API | shows email verification status and resend action; logout calls the API and redirects; add/edit/delete saved addresses |
| My Orders | ✅ | ✅ API | links to order confirmation, cancels unpaid orders |
| Order confirmation | ✅ | ✅ API | persists across reloads, shows payment status and coupon discount |
| Wishlist | ✅ | ✅ API | list, open product, remove |
| Admin dashboard | ✅ | ✅ API metrics | recent orders, revenue/order/product/user counts |
| Admin products | ✅ | ✅ API | search/status filter, paginate, create, edit, delete, low-stock badge |
| Admin edit product | ✅ | ✅ API | create or update, upload/preview/remove images |
| Admin users | ✅ | ✅ API | search/role filter, paginate, create, change role, delete |
| Admin orders | ✅ | ✅ API | status transitions |
| Admin coupons | ✅ | ✅ API | search/status filter, paginate, create, edit, delete |
| Admin audit log | ✅ | ✅ API | admin/date filters, paginate |
| Admin shop | ✅ | — | opens the customer storefront in a new tab |

### 7.3 Verified frontend bugs & gaps

| # | Severity | File | Issue |
|---|---|---|---|
| F21 | Resolved | `AdminSidebar.jsx` | The Shop entry now opens the storefront; the placeholder route was removed. |
| F22 | Resolved | production build | Route-level code splitting now loads pages on demand; the largest chunk is ~348 kB. |
| F23 | Resolved | `ui/button.jsx` | `buttonVariants` moved to its own module; the frontend now lints with zero warnings. |

### 7.4 Styling / UX notes
- Tailwind theme keeps the #EA2E0E brand token (`hello-red`) for filled buttons/CTAs with white text (4.29:1, meeting the 3:1 large-text threshold; darkened to `hello-red-700` #C2260E on hover at 5.87:1) and adds `hello-red-700` (#C2260E, 5.87:1) for brand links/icons; white/outline/secondary buttons remain white. A manual WCAG AA colour-contrast review (A11Y-06) fixed low-contrast errors, links, stars, placeholders, hover states, admin table text, CSS foreground/muted tokens, and image overlays; regression tests cover palette ratios and ban known failing classes. Dark mode is wired through `next-themes` (system/light/dark, persisted under `theme`, prepaint script in `index.html`, accessible toggle in the storefront navbar and admin sidebar); dark tokens and a compatibility palette keep legacy light-surface utilities readable, with automated contrast checks for the dark surfaces, text, badges, and brand link. Storefront product grids and the wishlist cap at three columns on large screens; product cards use a stronger light-mode shadow with a subtler dark-mode shadow, place a quick add-to-cart button beside the name and price, and show a wishlist heart that is visible on small screens and revealed at the top-right of the image on hover/focus for larger screens. Home sections use matching container margins, subheadings, and at most nine products each, Newest Arrivals is a product grid, and product-detail Colors, Sizes, Brands, and Material sections expand/collapse from right-side toggle buttons. The catalogue adds URL-backed pagination controls, turns Colors, Sizes, Brand, and Material filters into independent collapsible drawers, preserves loaded option ordering while facet counts refresh, and keeps page and scroll position stable while filters or pages change.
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
| Logout | ✅ | ✅ | ✅ | ✅ |
| Product CRUD (admin) | ✅ | ✅ | ✅ | ✅ |
| Product listing/search/filter/sort/pagination | ✅ | ✅ | ✅ | ✅ |
| Product details + similar | ✅ | ✅ | ✅ | ✅ |
| Cart (guest + user, merge on login) | ✅ | ✅ | ✅ | ✅ |
| Checkout | ✅ | ✅ | ✅ | ✅ |
| Orders (customer + admin) | ✅ | ✅ | ✅ | ✅ |
| Payments (cash on delivery) | ✅ | ✅ | ✅ | ✅ |
| Reviews / ratings | ✅ | ✅ | ✅ | ✅ |
| Wishlist | ✅ | ✅ | ✅ | ✅ |
| Coupons / discounts | ✅ | ✅ | ✅ | ✅ |
| Inventory rules + low-stock signal | ✅ | ✅ | ✅ | ✅ |
| Admin dashboard | ✅ | ✅ | ✅ | ✅ |
| Admin user management | ✅ | ✅ | ✅ | ✅ |
| Admin order management | ✅ | ✅ | ✅ | ✅ |
| Image upload (Cloudinary) | ✅ | ✅ | ✅ | ✅ |
| Admin audit log | ✅ | ✅ | ✅ | ✅ |
| Email / notifications | ✅ | ✅ | ✅ | 🟡 |
| Tests | ✅ | ✅ | — | ✅ |
| CI | ✅ | ✅ | — | ✅ |
| API reference (`docs/API.md`) | ✅ | — | — | ✅ |
| Staging deployment / alerting | 🔴 | — | — | 🔴 |

---

## 9. Incomplete Work

1. **Log aggregation/alerting baseline is documented, not provisioned**; structured request/error/audit/warning lines are emitted and the audit trail is stored in MongoDB and filterable in the admin Audit Log page. The README covers forwarding stdout/stderr, `x-request-id` correlation, and 5xx/health/429 alert signals (`MON-02`), but no production log drain or alert rules have been configured.
2. **The API reference** lives in `docs/API.md` and matches the route files; it must be updated whenever a route changes. A few legacy endpoint response shapes remain as documented there.
3. **The single-service Render deployment is live** at `https://atoz-2.onrender.com` (`DEPLOY-13`): `/api/health` returns 200 with `database: connected`, `npm run smoke` passes, published products and filter facets are served, and the SPA routes `/collections/all`, `/product/:id`, and `/admin/products` return the built app. The root `package.json` builds the Vite SPA and installs backend production dependencies, Express serves the SPA with history fallback, and `frontend/.env.production` defaults API calls to same-origin `/api`. The alternative Docker images and frontend nginx proxy (`DEPLOY-10`, `DEPLOY-11`) remain available, alongside the deployment procedure, health probe, safe `db:indexes` script, and post-deploy smoke check (`DEPLOY-01`, `DEPLOY-04`, `DEPLOY-08`). Full staging/manual flow verification (`DEPLOY-09`, including write-side registration/checkout/admin/upload checks) remains **BLOCKED** because no staging target, write-safe credentials, or Docker daemon are available in this environment.
4. **Accessibility scans** cover the shell, auth and auth-email screens, catalog, product details, checkout, orders, wishlist, and admin (`A11Y-01`/`A11Y-02`); admin tables have captions and `scope="col"` headers (`A11Y-05`). The manual colour-contrast review is complete with automated ratio/class regression tests (`A11Y-06`), and both shells have a skip-to-content link and focusable `<main>` landmark (`A11Y-04`).

### Required environment variables

Backend (see `backend/.env.example`): `NODE_ENV`, `PORT` (Render-provided), `CLIENT_URL` (optional on Render; falls back to `RENDER_EXTERNAL_URL`), `TRUST_PROXY`, `COOKIE_SAME_SITE`, `MONGO_URI`, `JWT_SECRET`, `SALT_ROUNDS`, optional `REFRESH_TOKEN_TTL_DAYS`, `LOW_STOCK_THRESHOLD`, `LOG_REQUESTS`, `FRONTEND_DIST_DIR`, rate-limit overrides, `CLOUDINARY_*`, `RESEND_API_KEY`, `EMAIL_FROM`, and optional `EMAIL_REPLY_TO`.
Frontend: production builds default to same-origin `VITE_API_URL=/api` via `frontend/.env.production` (no Render env var needed); local development sets `VITE_API_URL=http://localhost:3000/api`; optional `VITE_API_TIMEOUT_MS`. The optional Docker frontend uses runtime `API_HOST`/`API_SCHEME` for its nginx proxy.
Smoke check: `SMOKE_API_URL` or `BACKEND_HOSTNAME` passed when running `npm run smoke`; it calls `GET /api/health`. The full variable table and Render Web Service/Docker instructions are in `README.md`.

---

## 10. Roadmap Status

All delivery phases through Phase 8 are complete; Phase 9 (Quality & Release) is in progress.

### Phase 0 — Foundations & hygiene — complete
- [x] Add root `README.md` with setup/run instructions for both apps.
- [x] Commit `backend/.env.example` and `frontend/.env.example`.
- [x] Fix CORS to a configurable origin with `credentials: true`.
- [x] Connect DB **before** `app.listen`.
- [x] Map Zod/Mongoose validation, `CastError`, and body-parser errors to safe client responses.
- [x] Add Helmet, API-wide plus auth/cart rate limiting, and structured request logging.
- [x] Add `npm run lint`, test, and coverage scripts for both apps.
- [x] Set up CI (`.github/workflows/ci.yml`).
- [ ] Optional cleanup: standardize the remaining legacy endpoint success shapes where documented.

### Phase 1 — Backend auth hardening — complete
- [x] Make `auth.middleware` accept a cookie or a Bearer header.
- [x] Add `POST /api/users/logout` and refresh-session revocation.
- [x] Add Zod schemas for register/login; normalize email.
- [x] Add auth/role guards for admin endpoints.
- [x] Return `401` vs `403` correctly.
- [x] Add rotating refresh sessions and password-change session revocation.

### Phase 2 — Connect the storefront — complete
- [x] API client (`src/lib/api.js`) with `VITE_API_URL`, credentials, timeout, and session renewal.
- [x] Zustand `authStore` with login/register/logout/session bootstrap.
- [x] Real login/register/profile flows and route guards.
- [x] API-driven home, collection, product details, search, filters, sorting, and pagination.
- [x] Fix product filter field names and missing `return`s.
- [x] Add protected-route wrappers for `/profile`, `/checkout`, `/wishlist`, and `/admin/*`.

### Phase 3 — Cart — complete
- [x] Backend cart routes/controllers using the cart model.
- [x] Guest cart (`guestId`) and merge on login.
- [x] Zustand `cartStore`; drawer, badge, quantity, and delete wired.
- [x] Product details "Add to Cart" performs a real request.

### Phase 4 — Checkout & orders — complete
- [x] Order model + routes (create, list mine, get, admin list, update status, cancel).
- [x] Server-side stock validation and totals.
- [x] Checkout wired with saved addresses and coupon preview.
- [x] Customer order history and admin order management wired to the API.
- [x] Order status transitions and customer cancellation.

### Phase 5 — Payments — removed (PAY-09)
- [x] Removed the SSLCommerz payment configuration, session/IPN routes, service, controllers, validators, order session/refund fields, and frontend payment client/UI.
- [x] Removed all `SSLCZ_*` environment variables from `.env.example`, `render.yaml`, and deployment docs; server startup no longer validates payment-provider configuration.
- [x] Checkout is cash-on-delivery only; order creation rejects non-COD payment methods.

### Phase 6 — Catalog depth — complete
- [x] Reviews (model, routes, aggregate rating, UI).
- [x] Wishlist.
- [x] Coupons/discount codes (customer validation + admin CRUD UI).
- [x] Pagination on product lists.
- [x] Image upload via Cloudinary replacing URL-only fields.
- [x] Inventory decrement + low-stock handling.
- [x] Facet counts on catalogue filters (`GET /api/products/facets` + sidebar counts).

### Phase 7 — Admin & polish — complete
- [x] Admin user management API + UI.
- [x] Admin product management API + UI, including image upload and draft visibility.
- [x] Admin order management API + UI.
- [x] Admin coupon management API + UI.
- [x] Real dashboard metrics (revenue, orders, products, users).
- [x] Sidebar active states, edit-product page, loading/error/empty states, 404 route, accessibility pass with axe scans.
- [x] Tests, coverage, CI, and API reference.
- [x] Dark mode (`next-themes` system/light/dark toggle, persisted preference, prepaint script, dark token/compatibility palette).
- [ ] Deployment pipeline/staging provisioning.

### Phase 8 — Release hardening — complete
- [x] Refresh-token rotation, silent session renewal, and expired-session notice.
- [x] Saved addresses and address book UX.
- [x] Order cancellation with atomic stock restoration and customer order history.
- [x] Admin audit trail (structured lines + durable `AuditLog` documents + admin UI).
- [x] Request timeouts, no-store cache headers, skip-to-content links, and admin table semantics.
- [x] Global API rate limiter, opt-in trusted-proxy client-IP handling, and safe malformed-input/body-parser errors.

### Phase 9 — Quality & Release — in progress
- [x] Automated tests, coverage thresholds, CI, API docs, and environment examples.
- [x] Graceful SIGTERM/SIGINT shutdown for the HTTP server and MongoDB connection.
- [ ] Provision a staging environment and run the documented smoke test (`DEPLOY-09`; **BLOCKED** pending a staging target/credentials).
- [x] Transactional email delivery foundation (Resend config, service, templates).
- [x] Email verification and resend endpoints with hashed single-use tokens and best-effort delivery (AUTH-12).
- [x] Password reset request/confirmation with generic responses, hashed single-use tokens, session revocation, and resend-on-repeat (AUTH-13).
- [x] Order confirmation/status emails with best-effort delivery and no-op/retry suppression (NOTIFY-02).
- [x] Safe index-creation script for declared MongoDB indexes (DEPLOY-08).
- [x] Frontend verification, forgot-password, and reset-password screens (forgot-password matches login styling).
- [x] Document the log aggregation and alerting baseline in the README (`MON-02`).
- [ ] Provision a log drain and alert rules in the hosting environment.
- [x] Manual colour-contrast review (A11Y-06) with automated regression tests.
- [x] Remediate frontend dependency vulnerabilities and refresh the lockfile (`SEC-01`; 0 frontend audit advisories).
- [x] Remediate backend dev-only `nodemon`/`minimatch` advisories (`SEC-02`; 0 backend audit advisories via a scoped `overrides` entry).
- [x] Add production Dockerfiles and a Render Blueprint with a 14-minute health-ping cron (`DEPLOY-10`).
- [x] Proxy `/api` through the frontend nginx container for same-origin cookies and Safari compatibility (`DEPLOY-11`).
- [x] Serve the built SPA from Express with a root `package.json` build/start flow for a single free Render Web Service, removing the paid cron requirement (`DEPLOY-12`).
- [x] Add the admin **Add Product** screen and rank Best Sellers by units sold in non-cancelled orders with rating/newest tie-breakers (`CAT-02`).
- [x] Make the admin **Featured** flag filter the public catalogue and show a Featured Products section on the home page (`CAT-03`).
- [x] Expose the existing **Material** catalogue filter with facet counts and the **Top Rated** sort option in the storefront controls (`CAT-04`).
- [x] Restore the default catalogue filter options when the facets response contains empty arrays (`CAT-05`).
- [x] Add an **All** navbar link (desktop and mobile) to the full catalogue while keeping the existing filter controls unchanged (`CAT-06`).
- [x] Add a per-product **Draft/Published** switch to the admin products table, backed by `PATCH /api/admin/products/:id/status`, while keeping the existing status filter unchanged (`CAT-07`).
- [x] Unify all storefront product cards (product grids, Newest Arrivals slider, wishlist) around a shared `ProductCard` and show formatted regular and discounted prices on the same line (`CAT-08`).
- [x] Cap storefront product grids at three columns on large screens, strengthen light-mode card shadows, add a hover/focus product CTA, and switch filled `#EA2E0E` controls to white text (`CAT-09`).
- [x] Refine product cards with quick add-to-cart and responsive wishlist hearts, replace the Newest Arrivals slider with a 9-product grid, align home section margins/subheadings, and make product-detail variant sections collapsible (`CAT-10`).
- [x] Add URL-backed catalogue pagination, collapsible Colors/Sizes/Brand/Material filter drawers, stable filter options/scroll position while filtering, and reset pagination on filter/sort changes (`CAT-11`).
- [x] Add a 14-minute health-call keep-alive in the SPA and a scheduled GitHub Actions health ping so the free Render service stays awake (`DEPLOY-14`).

---

## 11. Residual Priorities

**Release blockers / operational:**
1. The live single-service Render deployment at `https://atoz-2.onrender.com` is verified healthy (`DEPLOY-13`): health/smoke pass and the published catalogue, facets, and SPA routes work. For full `DEPLOY-09` staging verification, supply a staging target/write-safe credentials, run `npm run db:indexes` during release, and complete the manual registration/checkout/admin/upload flow checks (**BLOCKED** pending those credentials).
2. Apply the documented log aggregation and alerting baseline in the chosen hosting environment (log drain, retention, and 5xx/health/rate-limit alerts).

**Optional polish:**
- None remaining (catalogue facet counts and dark mode are complete).

**Dependency security follow-up:**
- None remaining; frontend and backend audits are both clean (0 vulnerabilities).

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
| Backend — auth & users | 99% | Cookie + bearer auth, atomic rotating refresh sessions, logout-all, password changes with other-device sign-out, email verification/resend, password reset with session revocation, logout, saved addresses, email-validation parity, concurrency-safe rotation, admin user list/roles/delete done |
| Backend — products | 97% | CRUD + published-only reads + trimmed/typed payload validation + SEO metadata persistence + escaped search/price-filter validation + pagination + 409 conflicts; optional legacy response-shape cleanup remains |
| Backend — cart/orders | 99% | Cart with atomic line mutations, guarded single-flight login merge and atomic checkout claim, COD order lifecycle with atomic customer/admin cancellation, race-safe single stock restoration, order confirmation/status emails, and admin coupon CRUD and audit logging |
| Frontend — UI/UX | 95% | All screens built and responsive, including the login-styled auth-email flows, catalogue filter facet counts, persisted system/light/dark theming with accessible toggle and dark contrast coverage, and a shared product card with regular/discounted prices on one line, quick add-to-cart, responsive wishlist hearts, a 3-column large-screen grid cap, stronger light-mode shadow, white text on filled brand controls, catalogue pagination, and collapsible filter drawers; admin tables/captions scoped; manual colour-contrast review complete |
| Frontend — data & state | 98% | Auth with silent renewal, password changes, verification/resend, password reset, product/facet queries, cart, checkout, saved addresses, order cancellation, order history with confirmation discounts, and admin orders/users/products/editor/audit log/coupons CRUD wired |
| Integration (end-to-end) | 98% | Auth, catalog, cart, coupons, checkout, reviews, wishlist, order history, and all admin flows reach the backend |
| Testing / CI / docs | 96% | 1134 automated tests (588 backend + 546 frontend); CI runs lint, coverage thresholds for both apps, tests, and build; safe `db:indexes` release script; single-service Render monolith (root build/start, Express SPA serving, one free Node web service) plus alternative Dockerfiles/nginx proxy; README log aggregation/alerting baseline; frontend/backend dependency audits clean |
| **Overall project** | **~94%** | All planned features are implemented, tested, and CI-verified; release hardening and deployment remain |

### Milestone tracker

| Milestone | Status |
|---|---|
| M1 — Repo scaffold & DB connection | ✅ |
| M2 — User model + auth API | ✅ |
| M3 — Product model + CRUD API | ✅ |
| M4 — Product discovery API (filter/sort/search) | ✅ |
| M5 — Storefront UI | ✅ (API-driven) |
| M6 — Admin UI | ✅ (users/products/orders/coupons/audit log wired) |
| M7 — API integration layer | ✅ (all domains) |
| M8 — Cart | ✅ |
| M9 — Checkout & orders | ✅ |
| M10 — Payments (COD only) | ✅ (SSLCommerz removed) |
| M11 — Reviews/wishlist/coupons/inventory/uploads | ✅ |
| M12 — Tests, CI/CD, docs | 🟡 (tests, docs, CI, single-service Render monolith, live Render deployment, and alternative Dockerfiles/nginx proxy are done; full staging/manual smoke flows remain blocked for staging credentials, and log aggregation/alerting is documented but not provisioned) |

---

## 14. Immediate Next Actions (recommended order)

1. **Complete full `DEPLOY-09` staging/manual checks** against a write-safe environment: supply staging/write-safe credentials outside the repo, run `npm run db:indexes` during release, verify registration/verification/password reset, catalogue/cart/checkout, COD order confirmation/status emails (if the provider is configured), admin dashboard, and image upload. The live single-service Render deployment at `https://atoz-2.onrender.com` is already verified healthy for health, smoke, published catalogue/facets, and SPA routes (`DEPLOY-13`).
2. **Apply the README log aggregation and alerting baseline** in the chosen hosting environment (log drain, retention, and 5xx/health/rate-limit alerts).

All optional UI polish (catalogue facet counts and dark mode) is complete.

---

## Appendix A — Backend file inventory (current)

```
src/app.js, src/index.js, src/server.js
src/config/{connectDB,email,trustProxy}.js
src/controllers/
  user.controller.js, health.controller.js
  addresses/{create,edit,delete,get}Address.controller.js
  admin/{create,delete,get,list,update}*.controller.js (users, coupons, products,
        dashboard metrics, audit logs, uploads)
  cart/{add,clear,delete,get,update}*.controller.js
  coupons/validateCoupon.controller.js
  orders/{create,cancel,getAll,getMy,getById,updateStatus}*.controller.js
  products/{createNew,delete,edit,getAll,getBestSeller,getProductFacets,getSimilar,newArrivals,single}*.controller.js
  reviews/{delete,getProduct,upsert}*.controller.js
  wishlist/{add,get,remove}*.controller.js
src/middlewares/{adminAudit,auth,error,isAdmin,noStore,optionalAuth,rateLimit,requestId,requestLogger,upload}.middleware.js
src/models/{auditLog,cart,coupon,order,product,review,user,wishlist}.model.js
src/routes/{admin,cart,coupon,order,product,user,wishlist}.route.js
src/services/{address,auditLog,cart,cloudinary,coupon,email,emailTemplates,emailVerification,passwordReset,order,orderNotification,productQuery,review,wishlist}.js
src/utils/{auditLog,authSession,authToken,errorHandler,logger,response}.js
src/validator/*.validator.js
scripts/smoke-check.js  # Post-deploy health check (`npm run smoke`)
scripts/create-indexes.js  # Safe declared-index creation (`npm run db:indexes`)
tests/  # Vitest + Supertest (50 test files + setup.js)
```

## Appendix B — Frontend page/component inventory (current)

**Route pages (21):** HomePage, LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage, ProfilePage, MyOrders, CollectionPage, CheckOutPage, OrderConfirmationPage, WishlistPage, NotFoundPage, AdminHomePage, AdminUserManagement, AdminProductsManagement, AdminEditProductPage, AdminOrderManagementPage, AdminCouponManagementPage, AdminCouponFormPage, AdminAuditLogPage. (`ProductDetails` is a component used as the product page.)

**Shared components:** Header, Navbar, TopBar, Footer, SearchBar, ThemeToggle, Hero, UserLayout, CartDrawer, CartContent, CheckOut, CouponForm, FeaturedCollection, FeatureSection, FilterSidebar, GenderBasedCollection, NewArrivals, Pagination, ProductDetails, ProductGrid, SortOptions, ProductReviews, WishlistButton, AddressBook, ChangePassword, Loader, ErrorState, EmptyState, ErrorBoundary, ProtectedRoute, SkipLink, AdminLayout, AdminSidebar, ProductImageUploader.

**UI primitives:** button, card, carousel, input, label, select, sheet, sonner, table, textarea.

---

*This document reflects the current implementation and is updated alongside code changes; the original audit text in section 2 is retained only as historical context.*
