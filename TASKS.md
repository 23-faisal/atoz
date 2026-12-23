# TASKS.md — AtoZ Incremental Development Roadmap

> **Repository:** `23-faisal/atoz` · branch `main`
> **Last refreshed:** 2026-12-23
> **Source of truth:** verified against `backend/src`, `frontend/src`, and both test suites.
> **Session status:** Phases 0–8 are **complete** (tooling, backend correctness, auth, frontend integration, cart, orders, admin, catalog depth including catalogue filter facet counts, and persisted light/dark/system theming). Phase 9 (Quality & Release) is in progress: automated tests, coverage gates, CI, API docs, rate limiting, error handling, accessibility passes, deployment configuration, email verification/resend, password reset request/confirmation, order confirmation/status notifications, the frontend auth-email screens, the safe index-creation script, the manual colour-contrast review, the log aggregation/alerting baseline, frontend dependency remediation (`SEC-01`), backend dependency remediation (`SEC-02`), production Dockerfiles plus a Render Blueprint (`DEPLOY-10`), the same-origin nginx API proxy (`DEPLOY-11`), the single-service Render monolith with Express serving the built SPA (`DEPLOY-12`), and removal of the SSLCommerz payment integration (`PAY-09`) are complete. Staging provisioning and its full post-deploy smoke test (`DEPLOY-09`) are **BLOCKED** pending staging credentials and write-side checks; the live single-service Render deployment at `https://atoz-2.onrender.com` is verified healthy for health, smoke, published catalogue/facets, and SPA routes (`DEPLOY-13`), while provisioning a production log drain and alert rules remains.

## Status legend

- `TODO` — not started
- `WIP` — in progress
- `DONE` — implemented and verified
- `BLOCKED` — waiting on a dependency or decision

## How to run/verify today (verified)

| Check | Command | Status |
|---|---|---|
| Backend dev | `cd backend && npm run dev` | works once deps + `.env` exist |
| Backend start | `cd backend && npm start` | works once deps + `.env` exist |
| Frontend dev | `cd frontend && npm run dev` | works once deps exist |
| Frontend build | `cd frontend && npm run build` | **available** — production build succeeds |
| Frontend lint | `cd frontend && npm run lint` | **available** — exits 0 (0 warnings) |
| Backend tests | `cd backend && npm test` | **available** — Vitest + Supertest, 588 tests passing (50 files, incl. in-memory MongoDB, monolith SPA/static serving, the index-creation script, smoke-check host resolution, and cookie SameSite configuration); coverage thresholds enforced via `npm run test:coverage` |
| Backend lint | `cd backend && npm run lint` | **available** — ESLint flat config, exits 0 |
| Frontend tests | `cd frontend && npm test` | **available** — Vitest + Testing Library, 546 tests passing across 77 files (smoke, API clients, keep-alive health heartbeat, query client, auth/cart stores, bootstrap, route guards, auth and auth-email pages, profile + address book, product queries/facet counts/empty-facet filter fallbacks/material facets/featured filter/top-rated sort, catalog pagination and collapsible filter drawers with stable option order, shared product card with formatted prices, quick add-to-cart and responsive wishlist heart, 3-column grid cap, stronger light-mode shadow, white-text brand buttons, home/catalog/detail pages with 9-product home sections and collapsible variant drawers, product grid, newest-arrivals grid, reviews, wishlist, cart drawer, add-to-cart, checkout + saved addresses, order history/confirmation, admin orders/users/products/product creation/editor/dashboard/sidebar/audit log/coupons CRUD/publish toggles, theme toggling/persistence, error boundary, axe scans, and light/dark colour-contrast regression guards) |
| Frontend dependency audit | `cd frontend && npm audit` | **available** — 0 vulnerabilities (clean lockfile with React Router 7, Zod 4, React Hook Form 7.94, and a patched transitive `glob` override) |
| Backend dependency audit | `cd backend && npm audit` | **available** — 0 vulnerabilities across production and dev dependencies (scoped `overrides` pins `nodemon`'s transitive `minimatch` to the patched 11.x line) |
| Env templates | `backend/.env.example`, `frontend/.env.example` | **available** — all backend vars documented |
| TypeScript | — | not configured (JS only) |
| `node_modules` | — | installed locally in both apps (gitignored) |

> Phases 0–8 are complete. Phase 9 is in progress; see `progress.md` for the current completion estimate and remaining release work.

## Verified status snapshot

| Area | Status | Evidence |
|---|---|---|
| Backend auth API | `DONE` | Cookie + Bearer auth, atomic rotating refresh sessions, password change, email verification/resend, password reset with session revocation, logout, logout-all with token-version revocation, and saved addresses |
| Backend product API | `DONE` | CRUD, published-only reads, trimmed/typed payload validation, SEO metadata storage, escaped search, validated price filters, featured filtering, pagination, disjunctive filter facet counts, malformed-id 404s, and targeted schema indexes |
| Cart API | `DONE` | Guest carts, authenticated carts with atomic line mutations, guarded single-flight merge on login, and an atomic per-cart checkout claim |
| Order/review/wishlist/coupon domains | `DONE` | Models, routes, services, validation, and tests; single-order concurrent checkout, atomically claimed order status transitions with race-safe single stock restoration, cash-on-delivery checkout only; SSLCommerz integration removed (`PAY-09`) |
| Admin API | `DONE` | Users, products, orders, coupons, dashboard metrics, audit logs, and Cloudinary uploads |
| Frontend screens | `DONE` | All planned storefront and admin screens built, responsive, and API-driven |
| Frontend data & state | `DONE` | API client with timeout/renewal, TanStack Query hooks, Zustand auth/cart stores, route guards, lazy routes, and error boundaries |
| Admin UI | `DONE` | Dashboard, orders, products/editor, users, coupons, and audit log wired to the API |
| Tests / CI / docs / deployment config | `DONE` | 1134 automated tests (588 backend + 546 frontend), coverage thresholds, CI workflow, `docs/API.md`, env templates, deployment/health-check/index-creation docs, log aggregation/alerting baseline, light/dark colour-contrast regression guards, single free Render Node web service monolith with Express SPA serving (`DEPLOY-12`), alternative Dockerfiles/nginx proxy (`DEPLOY-10`, `DEPLOY-11`), 14-minute keep-alive heartbeat (`DEPLOY-14`), and clean frontend/backend dependency audits (`SEC-01`, `SEC-02`) |
| Dependency security | `DONE` | Frontend audit is clean (0 vulnerabilities) and backend production and dev dependencies have 0 advisories; backend `overrides` pins `nodemon`'s transitive `minimatch` to the patched 11.x line (`SEC-02`) |
| Email / deployment / alerting | `WIP` | Resend client/config/templates, email verification/resend, password reset request/confirmation, order confirmation/status emails, frontend auth-email screens (including forgot-password matching login styling), the safe `db:indexes` release script, the manual colour-contrast review (A11Y-06), the README log aggregation/alerting baseline (MON-02), the single-service Render monolith with Express SPA serving (`DEPLOY-12`), the live Render deployment verification at `https://atoz-2.onrender.com` (`DEPLOY-13`), and the alternative Docker/nginx config (`DEPLOY-10`, `DEPLOY-11`) are done; full `DEPLOY-09` staging/manual smoke flows are `BLOCKED` pending staging credentials/write-side checks, and no production log drain or alert rules have been provisioned yet |

**Overall completion: ~94%** — all planned product features are implemented, tested, and CI-verified; remaining work is release/operations focused.

---

# Roadmap — ordered by dependency

```
Phase 0  Tooling & safety         (TOOL, DOC, SEC, DB)
   ↓
Phase 1  Backend correctness      (PROD-FIX, ERR)
   ↓
Phase 2  Auth consistency         (AUTH)
   ↓
Phase 3  Frontend integration     (INT)
   ↓
Phase 4  Cart                     (CART)
   ↓
Phase 5  Orders                   (ORDER)
   ↓
Phase 6  Payments — removed       (PAY)
   ↓
Phase 7  Admin APIs               (ADMIN)
   ↓
Phase 8  Catalog depth            (REV, WISH, COUP, IMG, INV)
   ↓
Phase 9  Quality & release        (TEST, A11Y, DOC, DEPLOY)
```

**Rule:** do not start a phase until the previous phase's P0 tasks are `DONE`.

---

# Phase 0 — Tooling, Documentation & Safety

### TOOL-01 — Add backend test harness
- **Priority:** P0
- **Module:** Tooling
- **Objective:** Install and configure Vitest + Supertest + `mongodb-memory-server`, add `test`/`test:watch` scripts, extract the Express app from the server bootstrap so it can be tested without opening a port, and add passing smoke tests.
- **Likely files:** `backend/package.json`, `backend/vitest.config.js` (new), `backend/tests/setup.js` (new), `backend/tests/smoke.test.js` (new), `backend/src/app.js` (new), `backend/src/index.js`.
- **Dependencies:** none.
- **Acceptance criteria:** `npm test` runs headless; `GET /` returns 200; unknown routes return 404; importing the app does not start a listener or connect to MongoDB.
- **Testing:** the task itself is the harness; demonstrate passing smoke tests.
- **Status:** `DONE` — `npm test` passes 2/2 (`tests/smoke.test.js`); app extracted to `src/app.js`; commits `fd706a3`, `a69e515`.

### TOOL-02 — Add backend linting
- **Priority:** P0
- **Module:** Tooling
- **Objective:** Add ESLint config for ES modules and a `lint` script.
- **Likely files:** `backend/eslint.config.js` (new), `backend/package.json`.
- **Dependencies:** TOOL-01.
- **Acceptance criteria:** `npm run lint` exits 0 on current source; README documentation deferred to `DOC-03`.
- **Testing:** run lint; fix only config-level issues.
- **Status:** `DONE` — `npm run lint` exits 0; `npm test` still passes 2/2; commit `75a2ed8`.

### TOOL-03 — Add frontend test harness
- **Priority:** P0
- **Module:** Tooling
- **Objective:** Add Vitest + React Testing Library + jsdom and one component smoke test.
- **Likely files:** `frontend/package.json`, `frontend/vitest.config.js` (new), `frontend/src/test/setup.js` (new), one `*.test.jsx`.
- **Dependencies:** none.
- **Acceptance criteria:** `npm test` runs and passes; `npm run build` still passes.
- **Testing:** run test + build.
- **Status:** `DONE` — `npm test` passes 2/2, `npm run build` passes, `npm run lint` exits 0; commit `2376018`.

### TOOL-04 — Add CI pipeline
- **Priority:** P1
- **Module:** Tooling
- **Objective:** GitHub Actions job that installs both apps, lints, tests, and builds.
- **Likely files:** `.github/workflows/ci.yml` (new).
- **Dependencies:** TOOL-01, TOOL-02, TOOL-03.
- **Acceptance criteria:** workflow defined for push/PR to `main`; runs all checks.
- **Testing:** validate YAML; run equivalent commands locally.
- **Status:** `DONE` — `.github/workflows/ci.yml` defines backend (install, lint, test) and frontend (install, lint, test, build) jobs on push/PR to `main`; YAML validated and the equivalent local commands pass; commit `05a7ddb`.

### TOOL-05 — Resolve pre-existing frontend lint errors
- **Priority:** P1
- **Module:** Tooling
- **Objective:** Add Node globals for root config files and remove unused checkout state so `npm run lint` exits 0.
- **Likely files:** `frontend/eslint.config.js`, `frontend/src/components/Cart/CheckOut.jsx`.
- **Dependencies:** TOOL-03.
- **Acceptance criteria:** `npm run lint` exits 0; tests and build still pass.
- **Testing:** lint + test + build.
- **Status:** `DONE` — fixed during TOOL-03 verification; lint exits 0 (1 pre-existing warning), tests 2/2, build passes; commit `9766f7d`.

### DOC-01 — Add backend `.env.example`
- **Priority:** P0
- **Module:** Documentation
- **Objective:** Document `MONGO_URI`, `JWT_SECRET`, `SALT_ROUNDS`, `PORT`, `NODE_ENV`, `CLIENT_URL`.
- **Likely files:** `backend/.env.example` (new).
- **Dependencies:** DB-01, SEC-01.
- **Acceptance criteria:** every env var referenced in code is listed with a safe placeholder; no real secret.
- **Testing:** grep source for `process.env` and confirm coverage.
- **Status:** `DONE` — `backend/.env.example` covers `NODE_ENV`, `PORT`, `CLIENT_URL`, `MONGO_URI`, `JWT_SECRET`, `SALT_ROUNDS`; no real secrets; commit `54b2f66`.

### DOC-02 — Add frontend env template
- **Priority:** P0
- **Module:** Documentation
- **Objective:** Add `VITE_API_URL` template and document usage.
- **Likely files:** `frontend/.env.example` (new), root README.
- **Dependencies:** INT-01.
- **Acceptance criteria:** API base URL is configurable; no hard-coded localhost in source.
- **Testing:** build with and without the var.
- **Status:** `DONE` — `frontend/.env.example` added and documented in the root README. The variable is not consumed yet; that lands with `INT-01` (API client). Commit `54b2f66`.

### DOC-03 — Add root README
- **Priority:** P1
- **Module:** Documentation
- **Objective:** Setup, env, run, test, and architecture overview for both apps.
- **Likely files:** `README.md` (new).
- **Dependencies:** DOC-01, DOC-02.
- **Acceptance criteria:** a new contributor can run both apps from the README alone.
- **Testing:** follow the README on a clean install.
- **Status:** `DONE` — root `README.md` documents setup, env vars, scripts, API routes, testing, and current limitations; commit `54b2f66`.

### SEC-01 — Configure CORS safely
- **Priority:** P0
- **Module:** Security
- **Objective:** Replace open `cors()` with an allowlist from `CLIENT_URL` and enable `credentials`.
- **Likely files:** `backend/src/app.js`, `backend/.env.example`.
- **Dependencies:** DOC-01.
- **Acceptance criteria:** allowed origin succeeds; unknown origin is rejected; cookies enabled.
- **Testing:** Supertest assertions for allowed/disallowed origins.
- **Status:** `DONE` — `CLIENT_URL` allowlist with `credentials: true`; disallowed origins get 403; 3 CORS tests pass; commit `c5369b6`.

### SEC-02 — Add security middleware
- **Priority:** P1
- **Module:** Security
- **Objective:** Add `helmet`, login/cart rate limiting, and request logging without sensitive fields.
- **Likely files:** `backend/src/index.js`, `backend/src/middlewares/` (new files), `backend/package.json`.
- **Dependencies:** TOOL-01.
- **Acceptance criteria:** headers present; repeated login attempts are limited; logs omit passwords/tokens.
- **Testing:** integration test for 429 after threshold; header assertions.
- **Status:** `DONE` — Helmet sets security headers and hides `x-powered-by`, auth endpoints share a configurable rate limiter, cart routes have their own limiter, and structured request logs include only method/path/status/duration (no bodies, query strings, headers, or cookies); 4 integration tests cover headers, redaction, and both 429 paths; commit `3184292`.

### SEC-03 — Upgrade vulnerable production dependencies
- **Priority:** P1
- **Module:** Security
- **Objective:** Address `npm audit` findings in `mongoose`/`mongodb` and `zod`. The fix requires breaking upgrades (mongoose 9, zod 4), so plan and test them deliberately.
- **Likely files:** `backend/package.json`, affected model/validation code, tests.
- **Dependencies:** TOOL-01, TOOL-02.
- **Acceptance criteria:** `npm audit --omit=dev` reports no high/critical issues; all backend tests pass after the upgrade; breaking changes documented.
- **Testing:** full backend suite + manual API smoke test.
- **Status:** `DONE` — upgraded to Mongoose 9.13 and Zod 4.6, migrated validators from `required_error`/`invalid_type_error` to Zod 4's `error` option, replaced deprecated `new: true` options with `returnDocument: "after"`, and updated the validation error test; all 268 backend tests and lint pass and `npm audit --omit=dev` reports 0 vulnerabilities; commit `85360bd`.

### DB-01 — Connect DB before listening
- **Priority:** P0
- **Module:** Backend bootstrap
- **Objective:** Await `connectMongoDB()` before `app.listen`, and fail fast on error.
- **Likely files:** `backend/src/index.js`, `backend/src/server.js` (new), `backend/src/config/connectDB.js`.
- **Dependencies:** TOOL-01.
- **Acceptance criteria:** server only listens after a successful connection; startup error exits non-zero.
- **Testing:** unit test with mocked connector (success + failure).
- **Status:** `DONE` — `startServer` awaits the connector before listening; errors exit non-zero; 2 bootstrap tests pass; commit `c96f132`.

---

# Phase 1 — Backend Correctness

### PROD-FIX-01 — Correct product filter field names
- **Priority:** P0
- **Module:** Products
- **Objective:** Change `query.collection`→`query.collections`, `query.size`→`query.sizes`, `query.color`→`query.colors`.
- **Likely files:** `backend/src/controllers/products/getAllProduct.controller.js`.
- **Dependencies:** TOOL-01.
- **Acceptance criteria:** collection/size/color filters return only matching products.
- **Testing:** integration tests per filter, including `all` bypass.
- **Status:** `DONE` — filters now query `collections`, `sizes`, and `colors`; 6 in-memory MongoDB integration tests pass; commit `1cb403d`.

### PROD-FIX-02 — Return after 404 in single-product
- **Priority:** P0
- **Module:** Products
- **Objective:** Add `return` before the 404 response and prevent the double-send.
- **Likely files:** `backend/src/controllers/products/singleProduct.controller.js`.
- **Dependencies:** TOOL-01.
- **Acceptance criteria:** unknown id yields exactly one 404; no "headers already sent".
- **Testing:** integration test with a nonexistent ObjectId.
- **Status:** `DONE` — 404 and success responses now return immediately; valid-id and unknown-id integration tests pass; commit `c424d9d`.

### PROD-FIX-03 — Return after 404 in similar-products
- **Priority:** P0
- **Module:** Products
- **Objective:** Add `return` and guard `product` before accessing `gender`/`category`.
- **Likely files:** `backend/src/controllers/products/getSimilarProduct.controller.js`.
- **Dependencies:** TOOL-01.
- **Acceptance criteria:** unknown id yields one 404; valid id yields up to 4 related products.
- **Testing:** integration tests for both cases.
- **Status:** `DONE` — 404 and success responses return immediately, so `product` is never dereferenced when missing; 3 integration tests cover related products, the 4-item cap, and the 404; commit `d4e9c59`.

### ERR-01 — Map validation errors to 400
- **Priority:** P0
- **Module:** Error handling
- **Objective:** Translate Zod errors to `400` with field details; keep unknown errors as `500`.
- **Likely files:** `backend/src/utils/errorHandler.js`, product/user controllers, new middleware.
- **Dependencies:** TOOL-01.
- **Acceptance criteria:** invalid product/register payloads return 400 with a clear message; server errors remain 500.
- **Testing:** table-driven integration tests for 400 vs 500.
- **Status:** `DONE` — `normalizeError` maps Zod and Mongoose validation errors to `400` with `details[]`, unknown errors to a generic `500`; integration tests cover invalid product/user payloads and a simulated server failure; commit `c18fd53`.

### PROD-FIX-04 — Stop overwriting product owner on edit
- **Priority:** P1
- **Module:** Products
- **Objective:** Preserve original `user`; remove the redundant `save()` after `findByIdAndUpdate`.
- **Likely files:** `backend/src/controllers/products/editProduct.controller.js`.
- **Dependencies:** TOOL-01.
- **Acceptance criteria:** editing does not change `product.user`; one DB write path.
- **Testing:** integration test asserting owner is unchanged.
- **Status:** `DONE` — the edit controller no longer writes `user` or calls a redundant `save()` after `findByIdAndUpdate`; integration tests assert the owner is preserved and unknown ids return 404; commit `f6c5f93`.

### PROD-FIX-05 — Handle duplicate SKU as 409
- **Priority:** P1
- **Module:** Products
- **Objective:** Detect Mongo duplicate-key errors and return `409 Conflict`.
- **Likely files:** `backend/src/controllers/products/createNewProduct.controller.js`, `editProduct.controller.js`.
- **Dependencies:** ERR-01.
- **Acceptance criteria:** duplicate SKU returns 409, not 500.
- **Testing:** create the same SKU twice.
- **Status:** `DONE` — `normalizeError` maps MongoDB duplicate-key (`11000`) errors to 409 with the conflicting field in `details`, so product create and edit no longer surface a 500; 2 tests cover both paths; commit `6ac4454`.

### PROD-FIX-06 — Hide unpublished products from public reads
- **Priority:** P1
- **Module:** Products
- **Objective:** Public list/details/new-arrivals/best-seller/similar must only return `isPublished: true`.
- **Likely files:** all read controllers under `backend/src/controllers/products/`.
- **Dependencies:** TOOL-01.
- **Acceptance criteria:** unpublished products never appear in public responses; admin can still see them later.
- **Testing:** integration test with one published and one unpublished product.
- **Status:** `DONE` — all public reads now require `isPublished: true` (list, detail, new arrivals, best sellers, similar); an unpublished detail returns `404`; 5 integration tests prove drafts are hidden; commit `76c4a10`.

### PROD-FIX-07 — Add pagination and cap `limit`
- **Priority:** P1
- **Module:** Products
- **Objective:** Support `page`/`pageSize`, cap page size, and return pagination metadata.
- **Likely files:** `getAllProduct.controller.js`.
- **Dependencies:** PROD-FIX-01.
- **Acceptance criteria:** defaults are safe; `pageSize` cannot exceed a cap; metadata is correct.
- **Testing:** tests for default, custom page, and oversized limit.
- **Status:** `DONE` — `page`/`pageSize` supported with defaults `1`/`20`, `pageSize` capped at `100`, legacy `limit` accepted, responses include `total`/`page`/`pageSize`/`totalPages`, sorting has an `_id` tiebreaker for stable pages; 7 integration tests cover defaults, slicing, out-of-range pages, caps, legacy `limit`, invalid values, and published-only totals; commit `68dfb4d`.

### PROD-FIX-08 — Standardize API response shape
- **Priority:** P2
- **Module:** Backend API
- **Objective:** Consistent `{ success, message, data }` (or documented equivalent) across endpoints.
- **Likely files:** all controllers + `errorHandler.js`.
- **Dependencies:** ERR-01.
- **Acceptance criteria:** every endpoint follows the documented shape; frontend contract documented.
- **Testing:** contract tests per endpoint.
- **Status:** `DONE` — added `backend/src/utils/response.js` with `sendSuccess` (envelope fields always win over resource fields) and `paginationMeta`, moved the health route and all paginated lists onto them, dropped the deviating `length` (public products) and `count` (both order lists) duplicates, and documented the envelope in `README.md`. New `response.test.js` covers the helpers and the health route, and the existing route suites assert the envelope for products, admin lists, orders, cart, reviews, wishlist, coupons, and uploads; backend now at 376 tests; commit `b6d4d54`.

---

# Phase 2 — Authentication & Authorization

### AUTH-01 — Accept cookie or Bearer token
- **Priority:** P0
- **Module:** Auth
- **Objective:** Support **both** transports: read `req.cookies.token` first, then `Authorization: Bearer`.
- **Likely files:** `backend/src/middlewares/auth.middleware.js`, `backend/src/app.js` (mount `cookie-parser`).
- **Dependencies:** SEC-01.
- **Acceptance criteria:** a valid cookie authenticates; a valid Bearer token still works; neither → 401.
- **Testing:** integration tests for cookie, Bearer, missing, and tampered tokens.
- **Status:** `DONE` — `cookie-parser` mounted; cookie read first, Bearer fallback; missing/tampered/invalid tokens return `401`; 7 auth integration tests pass; commit `a316bad`.

### AUTH-02 — Add logout endpoint
- **Priority:** P0
- **Module:** Auth
- **Objective:** `POST /api/users/logout` clears the auth cookie and returns success.
- **Likely files:** `backend/src/routes/user.route.js`, `backend/src/controllers/user.controller.js`.
- **Dependencies:** AUTH-01.
- **Acceptance criteria:** cookie is cleared; protected route then rejects.
- **Testing:** integration test of logout → profile 401.
- **Status:** `DONE` — `POST /api/users/logout` clears the `token` cookie; agent-based test confirms login → profile 200 → logout → profile 401; commit `cf10c96`.

### AUTH-03 — Validate register/login input
- **Priority:** P0
- **Module:** Auth
- **Objective:** Add Zod schemas; normalize email; enforce password minimum; return 400.
- **Likely files:** new `backend/src/validator/userSchema.validator.js`, `user.controller.js`.
- **Dependencies:** ERR-01.
- **Acceptance criteria:** malformed input returns 400; email is lowercased/trimmed before lookup.
- **Testing:** tests for missing fields, bad email, short password, duplicate email.
- **Status:** `DONE` — Zod register/login schemas added; email trimmed/lowercased; passwords require 6+ characters; duplicate-email check uses the normalized address; 8 validation/flow tests added; commit `982a409`.

### AUTH-04 — Correct auth status codes
- **Priority:** P1
- **Module:** Auth
- **Objective:** Missing/invalid credentials → 401; valid user lacking role → 403.
- **Likely files:** `auth.middleware.js`, `isAdmin.middleware.js`.
- **Dependencies:** AUTH-01.
- **Acceptance criteria:** 401 vs 403 matches the documented contract.
- **Testing:** tests for each branch.
- **Status:** `DONE` — `auth.middleware` returns `401` for missing/invalid credentials, `isAdmin.middleware` returns `403` for authenticated non-admins; four authorization tests cover missing token, invalid token, customer, and admin; commit `f7715a4`.

### AUTH-05 — Add auth flow tests
- **Priority:** P1
- **Module:** Auth
- **Objective:** Cover register → login → profile → logout end to end.
- **Likely files:** `backend/tests/auth.test.js` (new).
- **Dependencies:** AUTH-02, AUTH-03.
- **Acceptance criteria:** full happy path plus duplicate-email and bad-password paths pass.
- **Testing:** the task is tests.
- **Status:** `DONE` — end-to-end test covers register → profile → logout → login → profile → logout, plus duplicate-email, wrong-password, and unknown-email branches; 4 flow tests added; commit `fe8ec11`.

---

# Phase 3 — Frontend Integration Foundation

### INT-01 — Create the API client
- **Priority:** P0
- **Module:** Frontend infrastructure
- **Objective:** Add a small fetch wrapper (`VITE_API_URL`, `credentials: "include"`, JSON handling, error normalization).
- **Likely files:** `frontend/src/lib/api.js` (new), `frontend/.env.example`.
- **Dependencies:** AUTH-01.
- **Acceptance criteria:** one place configures base URL; errors are typed; no component calls `fetch` directly.
- **Testing:** unit tests for success, non-2xx, and network failure.
- **Status:** `DONE` — `frontend/src/lib/api.js` centralizes `VITE_API_URL`, `credentials: "include"`, JSON/FormData bodies, query serialization, 204 handling, and an `ApiError` type; 12 unit tests cover success, query building, non-2xx, network failure, and abort; commit `3594b51`.

### INT-01A — Set up TanStack Query
- **Priority:** P0
- **Module:** Frontend infrastructure
- **Objective:** Install `@tanstack/react-query`, create a `QueryClient`, mount `QueryClientProvider`, and document query-key conventions.
- **Likely files:** `frontend/package.json`, new `frontend/src/lib/queryClient.js`, `frontend/src/main.jsx`.
- **Dependencies:** INT-01.
- **Acceptance criteria:** provider is mounted once; default retry/stale settings documented; no page fetches outside Query or the API client.
- **Testing:** a smoke test rendering the provider; build passes.
- **Status:** `DONE` — `@tanstack/react-query` installed; `frontend/src/lib/queryClient.js` centralizes retry policy (no retry on 4xx, 2 retries otherwise), `staleTime`/`gcTime` defaults, and `queryKeys` conventions; `QueryClientProvider` mounted once in `main.jsx`; 7 unit tests + provider smoke test; commit `9926a75`.

### INT-02 — Create the auth store
- **Priority:** P0
- **Module:** Frontend state
- **Objective:** Zustand store with `user`, `loading`, `login`, `register`, `logout`, `fetchProfile`; server data goes through TanStack Query.
- **Likely files:** `frontend/src/store/authStore.js` (new).
- **Dependencies:** INT-01A.
- **Acceptance criteria:** Zustand holds client/session state; API calls use the shared client; no duplicate fetch logic.
- **Testing:** unit tests with mocked API client.
- **Status:** `DONE` — `frontend/src/store/authStore.js` exposes `user`, `loading`, `initialized`, `error`, `login`, `register`, `logout`, `fetchProfile`, `clearError`; all calls go through the shared API client; 11 tests with a mocked client cover success, loading, failure, and 401 handling; commit `0bd3ebf`.

### INT-03 — Bootstrap session on load
- **Priority:** P0
- **Module:** Frontend state
- **Objective:** Call `/api/users/profile` once at startup and hydrate the auth store.
- **Likely files:** `frontend/src/main.jsx` or `App.jsx`, `authStore.js`.
- **Dependencies:** INT-02.
- **Acceptance criteria:** refresh preserves login; logged-out users resolve to `null` without errors.
- **Testing:** tests for logged-in and logged-out bootstrap.
- **Status:** `DONE` — `bootstrapSession` calls `fetchProfile` once at startup (guarded by `initialized`/`loading`), swallows non-401 failures after recording them, and `main.jsx` invokes it; 5 tests cover logged-in, logged-out, server failure, and duplicate-call guards; commit `149379b`.

### INT-04 — Add protected routes
- **Priority:** P0
- **Module:** Routing
- **Objective:** Guard `/profile` (auth) and `/admin/*` (admin role), with redirects.
- **Likely files:** `frontend/src/App.jsx`, new `ProtectedRoute.jsx`.
- **Dependencies:** INT-03.
- **Acceptance criteria:** unauthenticated users are redirected from `/profile`; non-admins from `/admin/*`.
- **Testing:** route tests for each role.
- **Status:** `DONE` — new `ProtectedRoute` waits for session bootstrap, redirects logged-out users to `/login`, and sends non-admins from `/admin/*` to `/`; App routes wrapped for `/profile` and `/admin`; 6 route tests cover loading, logged-out, customer, and admin; commit `707388f`.

### INT-05 — Connect the login page
- **Priority:** P0
- **Module:** Auth UI
- **Objective:** Submit to the auth store; show loading and server errors.
- **Likely files:** `frontend/src/pages/LoginPage.jsx`.
- **Dependencies:** INT-04.
- **Acceptance criteria:** valid credentials log in and redirect; invalid credentials show a message.
- **Testing:** component test with mocked store.
- **Status:** `DONE` — login submits through `authStore.login`, shows the store error inline, redirects to `state.from` or `/`, and blocks client-invalid input; 4 component tests cover success, intended redirect, rejection, and short password; commit `8c1ee61`.

### INT-06 — Connect the register page
- **Priority:** P0
- **Module:** Auth UI
- **Objective:** Align the form field `username`→`name`; submit to the store; handle duplicate email.
- **Likely files:** `frontend/src/pages/RegisterPage.jsx`.
- **Dependencies:** INT-04.
- **Acceptance criteria:** successful registration logs in; duplicate email shows an error.
- **Testing:** component test for success and failure.
- **Status:** `DONE` — register form now posts `name`/`email`/`password` through `authStore.register`, shows the server error inline, redirects home on success, and fixes the login-link copy; 3 component tests cover success, duplicate email, and short password; commit `99314d2`.

### INT-07 — Connect the profile page
- **Priority:** P0
- **Module:** Profile UI
- **Objective:** Render real user data; wire logout.
- **Likely files:** `frontend/src/pages/ProfilePage.jsx`.
- **Dependencies:** INT-05, AUTH-02.
- **Acceptance criteria:** shows the logged-in user; logout clears session and redirects.
- **Testing:** component test for render + logout.
- **Status:** `DONE` — profile renders `user.name`/`user.email`, logout calls `authStore.logout` then redirects to `/login` (with an inline error if it fails); 3 component tests cover render, logout redirect, and failure; commit `3609842`.

### INT-08 — Connect home page product reads
- **Priority:** P0
- **Module:** Storefront
- **Objective:** Replace local `products.js` on the home page with API calls.
- **Likely files:** `frontend/src/pages/HomePage.jsx`, `NewArrivals.jsx`, `Slider.jsx`, `FeaturedCollection.jsx`.
- **Dependencies:** INT-01, PROD-FIX-06.
- **Acceptance criteria:** home shows real products; loading/empty/error states handled.
- **Testing:** component tests with mocked API.
- **Status:** `DONE` — added `src/api/products.js`, `src/hooks/useProducts.js` (TanStack Query with response normalisation), and rewired `HomePage`/`NewArrivals` to real endpoints with loading/error/empty states; `Slider`/`ProductGrid` tolerate missing images and real discounts; 18 new tests (API calls, hooks, section states, home page); commit `51f41d0`.

### INT-09 — Connect collection, filters, and sorting
- **Priority:** P0
- **Module:** Catalog UI
- **Objective:** Read `:collection` + URL params, call the product API, and render results.
- **Likely files:** `CollectionPage.jsx`, `FilterSidebar.jsx`, `SortOptions.jsx`, `ProductGrid.jsx`.
- **Dependencies:** INT-08, PROD-FIX-01, PROD-FIX-07.
- **Acceptance criteria:** filters/sort change results; URL is shareable; labels match behavior.
- **Testing:** tests for param → query mapping and empty results.
- **Status:** `DONE` — added `src/lib/productQuery.js` (URL → API query mapping with gender normalisation and sanitised prices), rewired `CollectionPage` to `useProducts` with loading/error/empty states, made the sidebar preserve `sort` and clear `page`, fixed the swapped sort labels and the 0–100 price range, corrected the collection links, and guarded the sidebar's click-outside handler against a null backdrop; 22 tests (mapping, page, filters, sort labels); commit `614618e`.

### INT-10 — Connect product details
- **Priority:** P0
- **Module:** Product UI
- **Objective:** Fetch a product by route id; render loading/not-found; keep similar products from API.
- **Likely files:** `frontend/src/components/Products/ProductDetails.jsx`.
- **Dependencies:** INT-08, PROD-FIX-02, PROD-FIX-03.
- **Acceptance criteria:** valid id renders; invalid id shows a not-found state without crashing.
- **Testing:** component tests for both.
- **Status:** `DONE` — added `useProduct`/`useSimilarProducts` hooks, rewired `ProductDetails` to the route id with loading, `404` not-found, retryable error, and API-driven related products; fixed the discount-price rendering and image fallbacks; 9 component tests; commit `3dccf30`.

### INT-11 — Connect new arrivals, best sellers, similar
- **Priority:** P1
- **Module:** Catalog UI
- **Objective:** Replace remaining local-data usages with their API endpoints.
- **Likely files:** `NewArrivals.jsx`, `HomePage.jsx`, `ProductDetails.jsx`, `Slider.jsx`.
- **Dependencies:** INT-08.
- **Acceptance criteria:** each section is API-driven and independently handles empty/error states.
- **Testing:** component tests per section.
- **Status:** `DONE` — satisfied by `INT-08` (new arrivals + best sellers on the home page) and `INT-10` (similar products); no production page imports `src/data/products.js` any more. New arrivals and best sellers each render loading/error/empty states; the similar strip falls back to "No similar products available".

### INT-12 — Connect the search bar
- **Priority:** P1
- **Module:** Search
- **Objective:** Submit the query to the product API and show results.
- **Likely files:** `frontend/src/components/Common/SearchBar.jsx`, `CollectionPage.jsx`.
- **Dependencies:** INT-09.
- **Acceptance criteria:** searching updates results; empty query is handled.
- **Testing:** test query → API call and result render.
- **Status:** `DONE` — the search form navigates to `/collections/all?search=<term>`, trims whitespace, drops empty queries, and its close button no longer submits; added labelled controls; 4 component tests; commit `9e9e1b2`.

### INT-13 — Add shared loading/error/empty states
- **Priority:** P1
- **Module:** UI infrastructure
- **Objective:** Reusable components used by all data-driven pages.
- **Likely files:** new `frontend/src/components/Common/{Loader,ErrorState,EmptyState}.jsx`.
- **Dependencies:** INT-08.
- **Acceptance criteria:** no page renders blank on failure; states are consistent.
- **Testing:** snapshot/behavior tests.
- **Status:** `DONE` — added `Loader`, `ErrorState` (optional retry), and `EmptyState`; home, collection, new arrivals, and product details now use them, and best sellers/women's picks gained retry buttons; 7 behaviour tests; commit `316e12b`.

### INT-14 — Remove mock data from production paths
- **Priority:** P1
- **Module:** Cleanup
- **Objective:** Delete/limit `frontend/src/data/products.js` and inline mock arrays once pages are API-driven.
- **Likely files:** `frontend/src/data/products.js`, pages using inline arrays.
- **Dependencies:** INT-08 through INT-12.
- **Acceptance criteria:** no production route imports mock products/orders/users.
- **Testing:** grep + build; component tests still pass.
- **Status:** `DONE` (products) — `src/data/products.js` was unreferenced and is deleted; no production route imports mock product data. Order/admin/MyOrders mocks remain until their backends exist (tracked under `ORDER-FE-*`, `ADMIN-FE-*`); the cart mock is being replaced by `CART-FE-02`. Commit `7a1d60b`.

### INT-15 — Fix broken route links
- **Priority:** P1
- **Module:** Routing
- **Objective:** Correct `/collection/all`→`/collections/all` and replace placeholder `/` nav links.
- **Likely files:** `GenderBasedCollection.jsx`, `Navbar.jsx`, `Footer.jsx`, `Hero.jsx`.
- **Dependencies:** INT-09.
- **Acceptance criteria:** every primary nav link resolves to a real route.
- **Testing:** route/link tests.
- **Status:** `DONE` — navbar Men/Women/top wear/bottom wear now carry the right gender/category params, the profile icon and a new mobile entry link to `/profile`, and the Hero + footer shop links target filtered collections (support links still have no pages); 7 link tests; commit `65b7a35`.

### INT-16 — Fix admin sidebar active states
- **Priority:** P2
- **Module:** Admin UI
- **Objective:** Use `NavLink`'s function form correctly instead of stringifying it.
- **Likely files:** `frontend/src/components/Admin/AdminSidebar.jsx`.
- **Dependencies:** none.
- **Acceptance criteria:** active item is visually highlighted.
- **Testing:** component test with router.
- **Status:** `DONE` — replaced the stringified `className` with a shared `navLinkClass` function, so the current section is highlighted; 3 router tests; commit `db72e1c`. Note: the sidebar's Logout still only navigates (session is not cleared) — tracked for `ADMIN-FE-*`.

### INT-17 — Add a frontend 404 route
- **Priority:** P2
- **Module:** Routing
- **Objective:** Add a catch-all NotFound page.
- **Likely files:** `frontend/src/App.jsx`, new `NotFoundPage.jsx`.
- **Dependencies:** none.
- **Acceptance criteria:** unknown URLs render a friendly 404.
- **Testing:** route test.
- **Status:** `DONE` — added `NotFoundPage` and catch-all routes inside both the storefront and admin layouts, with links home and to the catalog; 2 tests (page + app-level route); commit `e737e7d`.

### INT-18 — Reflect auth state in the navbar
- **Priority:** P2
- **Module:** Navigation
- **Objective:** Show Profile/Orders/Logout when logged in; Login/Register otherwise; hide Admin for non-admins.
- **Likely files:** `frontend/src/components/Common/Navbar.jsx`.
- **Dependencies:** INT-03.
- **Acceptance criteria:** nav matches the session and role.
- **Testing:** component tests for guest, customer, admin.
- **Status:** `DONE` — navbar now shows Login/Register to guests, the profile link plus a logout action to signed-in users, and the Admin entry only to admins (desktop + mobile); logout goes through `authStore.logout`; 9 component tests; commit `7f19254`.

---

# Phase 4 — Cart

### CART-BE-01 — Add cart service layer
- **Priority:** P0
- **Module:** Cart
- **Objective:** Centralize cart lookup/create and total recalculation in a service.
- **Likely files:** new `backend/src/services/cart.service.js`; reuse `models/cart.model.js`.
- **Dependencies:** AUTH-01.
- **Acceptance criteria:** service creates a cart for user/guest and recomputes `totalPrice` from products.
- **Testing:** unit tests for create + total.
- **Status:** `DONE` — added `services/cart.service.js` with `resolveCartOwner`, `getOrCreateCart`, and `recalculateCartTotals` (refreshes line snapshots, uses discount prices, drops deleted products, rounds currency); 11 tests against in-memory MongoDB; commit `08813ff`.

### CART-BE-02 — GET current cart
- **Priority:** P0
- **Module:** Cart
- **Objective:** `GET /api/cart` returns the user/guest cart.
- **Likely files:** new `backend/src/routes/cart.route.js`, `controllers/cart/*`.
- **Dependencies:** CART-BE-01.
- **Acceptance criteria:** empty cart returns a valid empty structure.
- **Testing:** integration test.
- **Status:** `DONE` — mounted `GET /api/cart` with optional auth (`cookie` or `Bearer`) and an `x-guest-id` header for visitors; reads recalculate totals and persist them; shared `getAuthToken` helper keeps the existing auth middleware behaviour; 6 integration tests; commit `c266f20`.

### CART-BE-03 — Add item to cart
- **Priority:** P0
- **Module:** Cart
- **Objective:** `POST /api/cart/items` validates product, size, color, quantity; deduplicates lines.
- **Likely files:** cart controller + service.
- **Dependencies:** CART-BE-02.
- **Acceptance criteria:** same product+size+color increments quantity; different variant adds a line; invalid product → 400/404.
- **Testing:** tests for add, dedupe, invalid product, quantity bounds.
- **Status:** `DONE` — `POST /api/cart/items` validates a published product, offered size/color, and quantity against stock; matching product+size+color lines are incremented (case-insensitive), invalid variants and over-stock quantities are rejected before a cart is created, and the recalculated cart is returned; 14 integration tests; commit `4b7ed2a`.

### CART-BE-04 — Update item quantity
- **Priority:** P0
- **Module:** Cart
- **Objective:** `PATCH /api/cart/items/:lineId` updates quantity with stock bounds.
- **Likely files:** cart controller + service.
- **Dependencies:** CART-BE-03.
- **Acceptance criteria:** quantity respects stock; 0 removes the line or is rejected (documented).
- **Testing:** tests for valid, over-stock, and missing line.
- **Status:** `DONE` — `PATCH /api/cart/items/:lineId` validates the new quantity, enforces stock and cart ownership, rejects zero (removal is a separate endpoint), and returns the recalculated cart; cart lines now receive a stable `_id` for mutation; 8 integration tests; commit `1c86b31`.

### CART-BE-05 — Remove item and clear cart
- **Priority:** P0
- **Module:** Cart
- **Objective:** `DELETE /api/cart/items/:lineId` and `DELETE /api/cart`.
- **Likely files:** cart controller + route.
- **Dependencies:** CART-BE-04.
- **Acceptance criteria:** item removal and clear update totals correctly.
- **Testing:** integration tests.
- **Status:** `DONE` — `DELETE /api/cart/items/:lineId` removes one line and `DELETE /api/cart` clears everything, both enforce ownership and return recalculated totals (clearing is idempotent); 12 integration tests; commit `f8d26b6`.

### CART-BE-06 — Guest cart + merge on login
- **Priority:** P1
- **Module:** Cart
- **Objective:** Support `guestId` and merge the guest cart into the user cart at login.
- **Likely files:** `cart.service.js`, `user.controller.js`, cookie/header handling.
- **Dependencies:** CART-BE-05, AUTH-01.
- **Acceptance criteria:** guest lines survive login and merge without duplicates.
- **Testing:** integration test for merge.
- **Status:** `DONE` — login merges the `x-guest-id` cart into the user cart (adopting it when the user has none), combines matching variants without duplicates, caps quantities at stock, removes the guest cart, and the auth store forwards the stored guest id; 6 integration tests plus a store test; commit `6621c2e`.

### CART-FE-01 — Add cart store
- **Priority:** P0
- **Module:** Frontend state
- **Objective:** Zustand store for cart items, totals, and actions.
- **Likely files:** new `frontend/src/store/cartStore.js`.
- **Dependencies:** INT-01, CART-BE-05.
- **Acceptance criteria:** store is the single cart source; optimistic updates roll back on error.
- **Testing:** unit tests with mocked API.
- **Status:** `DONE` — added `src/api/cart.js` and a Zustand `cartStore` with a persisted guest id, `fetchCart`, and optimistic add/update/remove/clear actions that roll back on failure; 18 unit tests; commit `eeef95d`.

### CART-FE-02 — Wire the cart drawer
- **Priority:** P0
- **Module:** Cart UI
- **Objective:** Render real items; wire +, −, delete, totals, and checkout.
- **Likely files:** `CartDrawer.jsx`, `CartContent.jsx`, `Navbar.jsx`.
- **Dependencies:** CART-FE-01.
- **Acceptance criteria:** all cart actions call the API and refresh UI; badge shows real count.
- **Testing:** component tests for each action.
- **Status:** `DONE` — the drawer renders real lines with quantity/remove actions and subtotal, the navbar badge shows the total quantity and refreshes on login/logout, and loading/empty/error states are handled; 9 component tests plus navbar coverage; commit `98ade01`.

### CART-FE-03 — Wire add-to-cart on product details
- **Priority:** P0
- **Module:** Cart UI
- **Objective:** Add selected variant/quantity via the cart store; handle errors.
- **Likely files:** `frontend/src/components/Products/ProductDetails.jsx`.
- **Dependencies:** CART-FE-01.
- **Acceptance criteria:** selecting size/color is required; success feedback; cart updates.
- **Testing:** test missing variant and successful add.
- **Status:** `DONE` — product details now requires size/colour, calls `cartStore.addItem` with the selected variant and effective price, resets quantity on success, and surfaces stock/API errors while keeping the selection; 4 component tests; commit `ba6bbd0`.

---

# Phase 5 — Orders

### ORDER-BE-01 — Add Order model
- **Priority:** P0
- **Module:** Orders
- **Objective:** Define schema: user, items, shipping address, payment fields, status, timestamps.
- **Likely files:** new `backend/src/models/order.model.js`.
- **Dependencies:** CART-BE-01.
- **Acceptance criteria:** schema validates required fields and enum statuses.
- **Testing:** model validation tests.
- **Status:** `DONE` — added an `Order` model with snapshot items, required shipping address, payment method/status fields, money totals (default 0), order status enum, user/status indexes, and timestamps; 9 model validation tests; commit `23c0aeb`.

### ORDER-BE-02 — Create order
- **Priority:** P0
- **Module:** Orders
- **Objective:** `POST /api/orders` builds the order from the server-side cart, recomputes totals, validates stock.
- **Likely files:** new order controller/service/route.
- **Dependencies:** ORDER-BE-01, CART-BE-06.
- **Acceptance criteria:** client-sent prices are ignored; insufficient stock → 400; order persists.
- **Testing:** tests for happy path, tampered price, insufficient stock.
- **Status:** `DONE` — `POST /api/orders` is authenticated, rebuilds items and totals from the stored cart and current catalogue prices, validates stock, ignores client prices, persists the order, and clears the cart; 9 integration tests; commit `6f7baf6`.

### ORDER-BE-03 — List and fetch my orders
- **Priority:** P0
- **Module:** Orders
- **Objective:** `GET /api/orders` (mine) and `GET /api/orders/:id` (ownership enforced).
- **Likely files:** order controller/route.
- **Dependencies:** ORDER-BE-02.
- **Acceptance criteria:** users see only their orders; others get 404/403.
- **Testing:** ownership tests with two users.
- **Status:** `DONE` — `GET /api/orders` returns only the authenticated user's orders newest-first and `GET /api/orders/:id` enforces ownership (another user's order and malformed ids both return 404); 17 order-route tests; commit `6366417`.

### ORDER-BE-04 — Admin order list and status updates
- **Priority:** P1
- **Module:** Orders/Admin
- **Objective:** Admin list + validated status transitions.
- **Likely files:** order controller/route, `isAdmin`.
- **Dependencies:** ORDER-BE-03.
- **Acceptance criteria:** only admins can list all/update; invalid transitions rejected.
- **Testing:** role tests + transition tests.
- **Status:** `DONE` — admins can list every order (with customer name/email) and transition orders through pending → processing → shipped → delivered or cancel early states; customers get 403, invalid transitions and unknown statuses are rejected, and setting the same status is a safe no-op; 13 admin tests; commit `0d2655a`.

### ORDER-BE-05 — Decrement stock atomically
- **Priority:** P1
- **Module:** Orders/Inventory
- **Objective:** Reduce `countInStock` atomically on order creation; restore on cancel.
- **Likely files:** order service, `product.model.js`.
- **Dependencies:** ORDER-BE-02.
- **Acceptance criteria:** no overselling under concurrent orders; cancel restores stock.
- **Testing:** concurrency test.
- **Status:** `DONE` — order creation reserves stock with conditional atomic `$inc` updates, rolls back earlier lines when a later line fails, records `stockReserved`, and cancellation restores stock exactly once via `stockRestored`; 5 tests cover decrement, restore, no-restore for unreserved orders, a two-user concurrency race, and rollback; commit `4d18eef`.

### ORDER-FE-01 — Submit checkout to the API
- **Priority:** P1
- **Module:** Checkout UI
- **Objective:** Replace the mock form submission with order creation; show real summary/errors.
- **Likely files:** `frontend/src/components/Cart/CheckOut.jsx`.
- **Dependencies:** ORDER-BE-02, CART-FE-01.
- **Acceptance criteria:** successful checkout creates an order and clears the cart.
- **Testing:** component test for success/failure.
- **Status:** `DONE` — checkout renders real cart lines and totals, posts the shipping address with a COD payment intent to `POST /api/orders`, disables submit for an empty cart, shows API errors without losing the form, refreshes the cart, and shows an order confirmation; the checkout route now requires authentication; 5 component tests; commit `54036f5`.

### ORDER-FE-02 — Connect My Orders
- **Priority:** P1
- **Module:** Orders UI
- **Objective:** Fetch and render the user's real orders.
- **Likely files:** `frontend/src/pages/MyOrders.jsx`.
- **Dependencies:** ORDER-BE-03.
- **Acceptance criteria:** real data, loading/empty/error states.
- **Testing:** component test.
- **Status:** `DONE` — My Orders now fetches `GET /api/orders`, renders real items, dates, totals, and status badges, and handles loading, empty, error, and retry states; 4 component tests plus 3 hook tests; commit `1de419d`.

### ORDER-FE-03 — Connect admin order management
- **Priority:** P1
- **Module:** Admin UI
- **Objective:** List all orders and persist status changes.
- **Likely files:** `frontend/src/pages/AdminOrderManagementPage.jsx`.
- **Dependencies:** ORDER-BE-04.
- **Acceptance criteria:** status change persists and survives reload.
- **Testing:** component test with mocked API.
- **Status:** `DONE` — the admin page fetches `GET /api/orders/admin/all`, shows customer, total, and status, and offers only the backend's allowed transitions; each change persists through `PATCH /api/orders/:id/status`, invalidates the admin query, and surfaces API errors; 6 component tests plus 2 hook tests; commit `1df360b`.

### ORDER-FE-04 — Add order confirmation page
- **Priority:** P2
- **Module:** Checkout UI
- **Objective:** Post-checkout confirmation showing order id and summary.
- **Likely files:** new `OrderConfirmationPage.jsx`, `App.jsx`.
- **Dependencies:** ORDER-FE-01.
- **Acceptance criteria:** accessible after checkout; direct access with invalid id shows not-found.
- **Testing:** route/component tests.
- **Status:** `DONE` — added the protected `/orders/:orderId/confirmation` route backed by `useOrder` and `GET /api/orders/:id`; the page shows the order id, date, status/payment badges, item lines with totals, address, and a full price breakdown. COD checkout now navigates to it, and My Orders links each order id to it; 404/foreign ids show a not-found state and other failures remain retryable; 8 new tests (6 page + 2 hook); commit `b9fd9f7`.

---

# Phase 6 — Payments (removed by PAY-09)

### PAY-01 — Add SSLCommerz configuration
- **Priority:** P1
- **Module:** Payments
- **Objective:** Use **SSLCommerz** (Bangladesh). Add sandbox/live env keys (`SSLCZ_STORE_ID`, `SSLCZ_STORE_PASSWD`, `SSLCZ_IS_SANDBOX`, callback URLs) and a payment service stub.
- **Likely files:** `backend/.env.example`, new `backend/src/services/sslcommerz.service.js`.
- **Dependencies:** ORDER-BE-02.
- **Acceptance criteria:** config is validated at startup; sandbox/live is selectable by env; no secrets committed.
- **Testing:** config validation test (missing keys fail fast).
- **Status:** `DONE` — SSLCommerz env keys are documented in `.env.example`/`README`, a Zod schema validates them, startup aborts before connecting when configuration is incomplete, sandbox is the safe default and `SSLCZ_IS_SANDBOX=false` selects live, and the service stub refuses to fake a session; 10 tests; commit `205eec6`. Removed by `PAY-09` on 2026-12-20.

### PAY-02 — Create payment intent/session
- **Priority:** P1
- **Module:** Payments
- **Objective:** Server endpoint creates a payment for an order; amount comes from the DB.
- **Likely files:** payment controller/route/service.
- **Dependencies:** PAY-01.
- **Acceptance criteria:** client cannot set the amount; response includes the provider reference.
- **Testing:** mocked provider tests.
- **Status:** `DONE` — `POST /api/payments/session` requires auth, looks up only the caller's order, rejects paid/cancelled/COD orders, builds the SSLCommerz payload from the stored total (client amounts are ignored), validates the gateway response, and persists the transaction id/session key; 11 route tests and 6 provider tests; commit `904b4de`. Removed by `PAY-09` on 2026-12-20.

### PAY-03 — Confirm payment via webhook
- **Priority:** P1
- **Module:** Payments
- **Objective:** Verify webhook signature, mark order paid, be idempotent.
- **Likely files:** payment route/controller.
- **Dependencies:** PAY-02.
- **Acceptance criteria:** forged webhooks rejected; duplicate events are safe.
- **Testing:** signature + idempotency tests.
- **Status:** `DONE` — `POST /api/payments/ipn` matches the order by transaction id, rejects foreign store ids and amount/currency mismatches, exchanges `val_id` with the SSLCommerz validation API before marking the order paid once (duplicates are no-ops), and cancels unpaid orders with a single stock restore on failure; 12 IPN tests plus 4 validation-client tests; commit `91ed6b4`. Removed by `PAY-09` on 2026-12-20.

### PAY-04 — Wire the checkout payment button
- **Priority:** P1
- **Module:** Checkout UI
- **Objective:** Replace the decorative PayPal button with the real flow.
- **Likely files:** `frontend/src/components/Cart/CheckOut.jsx`.
- **Dependencies:** PAY-02.
- **Acceptance criteria:** payment success/failure reflected in UI and order status.
- **Testing:** component test with mocked provider.
- **Status:** `DONE` — checkout offers cash on delivery or SSLCommerz; online orders are created first, then `POST /api/payments/session` returns the gateway URL and the browser redirects there. A failed session keeps the order with a retry action, and `?payment=success|failed|cancelled` return states never claim the order is paid before the IPN arrives; 5 new component tests plus 1 hook test; commit `69964af`. Removed by `PAY-09` on 2026-12-20.

### PAY-09 — Remove SSLCommerz payment integration
- **Priority:** P1
- **Module:** Payments / checkout
- **Objective:** Remove all SSLCommerz functionality and environment requirements so the app runs as a cash-on-delivery storefront without payment-provider credentials.
- **Likely files:** backend payment routes/config/controllers/services/validators, order model/service/route/validator, `backend/.env.example`, `render.yaml`, frontend checkout/payment/refund UI and hooks, tests, README, `docs/API.md`, `progress.md`.
- **Dependencies:** PAY-01–PAY-08, ORDER-FE-06.
- **Acceptance criteria:** no SSLCommerz routes, config validation, env variables, client code, or refund/session UI remain; server starts without any `SSLCZ_*` variables; order creation accepts only `cod`; COD checkout, order confirmation, cancellation, admin order management, and notifications keep working; docs and tests reflect COD-only behavior.
- **Testing:** backend lint, full Vitest suite, and coverage; frontend lint, full Vitest suite, coverage, and production build; Render Blueprint validation; repository-wide search for remaining SSLCommerz references.
- **Status:** `DONE` — removed SSLCommerz config/service/controllers/routes/validators, order payment-session and refund fields, `PATCH /api/orders/:id/refund`, frontend payment/refund hooks and UI, and all `SSLCZ_*` env entries from `.env.example`/`render.yaml`/docs. Order payment method is COD-only. Backend 564 tests (48 files), frontend 494 tests (72 files), lint, coverage, and build pass.

---

# Phase 7 — Admin APIs

### ADMIN-BE-01 — List users
- **Priority:** P1
- **Module:** Admin
- **Objective:** Admin-only paginated user list without password fields.
- **Likely files:** new admin routes/controllers.
- **Dependencies:** AUTH-01.
- **Acceptance criteria:** non-admins get 403; passwords never serialized.
- **Testing:** role + serialization tests.
- **Status:** `DONE` — `GET /api/admin/users` requires auth plus the admin role, validates `page`/`pageSize`/`role`/`search`, caps page size at 100, escapes search regexes, and projects only `name email role createdAt updatedAt`; 11 integration tests; commit `4c6cd8e`.

### ADMIN-BE-02 — Update user role
- **Priority:** P1
- **Module:** Admin
- **Objective:** Change role within `customer|admin`; prevent removing the last admin.
- **Likely files:** admin controller/route.
- **Dependencies:** ADMIN-BE-01.
- **Acceptance criteria:** invalid roles rejected; last-admin guard works.
- **Testing:** tests for valid/invalid/last-admin.
- **Status:** `DONE` — `PATCH /api/admin/users/:id/role` validates the enum, returns 404 for malformed/unknown ids, treats same-role updates as no-ops, refuses to demote the only admin, and returns only public fields; 9 role tests added (20 admin-user tests total); commit `f0c30a0`.

### ADMIN-BE-03 — Delete user safely
- **Priority:** P2
- **Module:** Admin
- **Objective:** Delete a user with guards (not self, not last admin) and cart cleanup.
- **Likely files:** admin controller/route.
- **Dependencies:** ADMIN-BE-02.
- **Acceptance criteria:** guards enforced; related data handled.
- **Testing:** guard tests.
- **Status:** `DONE` — `DELETE /api/admin/users/:id` requires the admin role, rejects self-deletion and last-admin deletion, returns 404 for malformed/unknown ids, clears only the target user's cart, and preserves order history; 8 deletion tests (28 admin-user tests total); commit `881715c`.

### ADMIN-BE-04 — Dashboard metrics
- **Priority:** P2
- **Module:** Admin
- **Objective:** Revenue, order count, product count, recent orders from the DB.
- **Likely files:** admin controller/route.
- **Dependencies:** ORDER-BE-04.
- **Acceptance criteria:** metrics match seeded data; no mock values.
- **Testing:** seeded aggregation test.
- **Status:** `DONE` — `GET /api/admin/metrics` is admin-only and returns non-cancelled revenue, total order/product/user counts, and the five newest orders with populated customer names/emails; 5 seeded integration tests cover authorization, totals, recent-order ordering/limit, draft products, and an empty store; commit `04e25f6`.

### ADMIN-FE-01 — Connect user management
- **Priority:** P1
- **Module:** Admin UI
- **Objective:** Real user list, role change, and delete actions. (Add-user moved to `ADMIN-BE-05`; the fake form was removed rather than left as dead code.)
- **Likely files:** `frontend/src/pages/AdminUserManagement.jsx`.
- **Dependencies:** ADMIN-BE-03.
- **Acceptance criteria:** actions persist; role options match backend enum.
- **Testing:** component tests.
- **Status:** `DONE` — the page fetches `GET /api/admin/users` with search/role filters and pagination, changes roles through `PATCH /api/admin/users/:id/role` (customer/admin only), deletes through `DELETE /api/admin/users/:id` with a confirmation, and surfaces backend last-admin/self-delete errors; 12 component tests plus 4 hook tests; commit `47dca44`.

### ADMIN-BE-05 — Create a user from the admin UI
- **Priority:** P1
- **Module:** Admin
- **Objective:** Add an admin-only create-user endpoint so the user-management page can add accounts.
- **Likely files:** `backend/src/controllers/admin/createUser.controller.js`, `backend/src/routes/admin.route.js`.
- **Dependencies:** ADMIN-BE-02.
- **Acceptance criteria:** admin-only; hashes the password; validates name/email/password/role; duplicate email returns 409; returns public fields only.
- **Testing:** role, validation, duplicate-email, and serialization tests.
- **Status:** `DONE` — `POST /api/admin/users` is admin-only, validates name/email/password/role, hashes passwords, defaults role to customer, returns only public fields, and maps existing emails (case-insensitive) to 409; 11 integration tests (39 admin-user tests total); commit `4dc5ab7`.

### ADMIN-BE-06 — List all products for admins
- **Priority:** P1
- **Module:** Admin
- **Objective:** Admin-only product list that includes drafts, with search, filters, and pagination.
- **Likely files:** `backend/src/controllers/admin/listProducts.controller.js`, `backend/src/routes/admin.route.js`.
- **Dependencies:** PROD-FIX-05.
- **Acceptance criteria:** only admins can read drafts; response includes stock, price, SKU, publish state, and pagination metadata.
- **Testing:** role enforcement, draft visibility, filters, and pagination.
- **Status:** `DONE` — `GET /api/admin/products` is admin-only, includes drafts, validates pagination/search/category/collection/publish/sort filters, escapes regex searches, and returns pagination metadata; 12 integration tests; commit `859f5a4`.

### ADMIN-FE-02 — Connect product management
- **Priority:** P1
- **Module:** Admin UI
- **Objective:** Real product list + delete.
- **Likely files:** `frontend/src/pages/AdminProductsManagement.jsx`.
- **Dependencies:** PROD-FIX-01, PROD-FIX-05, ADMIN-BE-06.
- **Acceptance criteria:** list reflects DB; delete persists.
- **Testing:** component tests.
- **Status:** `DONE` — the page fetches `GET /api/admin/products` with search/status filters and pagination, shows price/stock/publish state, links to the editor, deletes through `DELETE /api/products/delete-product/:id` with confirmation, invalidates both admin and public product queries, and surfaces API errors; 10 component tests plus 3 hook tests; commit `5a30252`.

### ADMIN-FE-03 — Connect edit product
- **Priority:** P1
- **Module:** Admin UI
- **Objective:** Load product by `:productId`, validate arrays/numbers, save via API.
- **Likely files:** `frontend/src/pages/AdminEditProductPage.jsx`.
- **Dependencies:** ADMIN-FE-02.
- **Acceptance criteria:** loads/saves real product; invalid input shows field errors.
- **Testing:** test load, save, validation.
- **Status:** `DONE` — the page loads `GET /api/admin/products/:id` (admins can edit drafts), pre-fills every field, validates numbers/arrays/image URLs, saves through `PUT /api/products/edit-product/:id`, shows field-level errors, and handles loading/not-found/API-error states; 7 component tests plus 3 hook tests and 4 new admin-product API tests; commit `e62ca64`.

### ADMIN-FE-04 — Connect admin dashboard
- **Priority:** P2
- **Module:** Admin UI
- **Objective:** Replace mock metrics/recent orders with the metrics API.
- **Likely files:** `frontend/src/pages/AdminHomePage.jsx`.
- **Dependencies:** ADMIN-BE-04.
- **Acceptance criteria:** dashboard shows DB-backed numbers.
- **Testing:** component test.
- **Status:** `DONE` — `AdminHomePage` now loads `GET /api/admin/metrics` through `useAdminMetrics`, shows loader/error/empty states, renders revenue (cancelled excluded), order/product/user totals, and the five newest orders with customer names, emails, totals, and status badges; 8 new tests (5 page + 3 hook); 237 frontend tests total; commit `0d5f1a6`.

### ADMIN-FE-05 — Fix admin sidebar logout
- **Priority:** P2
- **Module:** Admin UI
- **Objective:** Clear the session when an admin logs out from the sidebar.
- **Likely files:** `frontend/src/components/Admin/AdminSidebar.jsx`.
- **Dependencies:** ADMIN-FE-04.
- **Acceptance criteria:** Logout calls `authStore.logout`, clears the user, and redirects to `/login`; failures show an error instead of silently navigating.
- **Testing:** component test with a mocked store.
- **Status:** `DONE` — the sidebar Logout now awaits `authStore.logout`, shows a disabled "Logging out…" state, redirects to `/login` with `replace`, and keeps the admin signed in with an inline error when the request fails; 5 sidebar tests (2 new) cover the store call, redirect, and failure path; 292 frontend tests; commit `42b2d31`.

---

# Phase 8 — Catalog Depth

### REV-01 — Add Review model
- **Priority:** P2
- **Module:** Reviews
- **Objective:** Schema: product, user, rating 1–5, comment; one review per user/product.
- **Likely files:** new `backend/src/models/review.model.js`.
- **Dependencies:** ORDER-BE-03 (verified-purchase optional).
- **Acceptance criteria:** uniqueness enforced; rating bounds validated.
- **Testing:** model tests.
- **Status:** `DONE` — added `Review` (`product`, `user`, integer `rating` 1–5, trimmed optional comment ≤1000 chars, timestamps) with a unique compound `{ product, user }` index; 11 model tests cover persistence, optional comments, rating bounds, required refs, comment length, duplicate rejection, and cross-product/cross-user cases; backend now at 287 tests; commit `ccd06a6`.

### REV-02 — Add review routes and rating aggregation
- **Priority:** P2
- **Module:** Reviews
- **Objective:** Create/list reviews and keep `product.rating`/`numReviews` in sync.
- **Likely files:** review controller/route, product model update.
- **Dependencies:** REV-01.
- **Acceptance criteria:** aggregates update on create/delete; only one review per user/product.
- **Testing:** aggregation tests.
- **Status:** `DONE` — added public `GET /api/products/:id/reviews` (newest first, reviewer name only), authenticated `POST` (creates, or updates the caller's existing review; trims/blanks empty comments) and `DELETE` (caller's own review only), all scoped to published products; `review.service.js` recomputes `product.rating`/`numReviews` to one decimal after every write; 20 integration tests cover auth, validation, draft/unknown products, duplicate handling, trimming, listing order, ownership, and aggregate resets; backend now at 307 tests; commit `78fb970`.

### REV-03 — Add review UI
- **Priority:** P2
- **Module:** Reviews UI
- **Objective:** Show reviews and a submit form on product details.
- **Likely files:** `ProductDetails.jsx`, new review components.
- **Dependencies:** REV-02.
- **Acceptance criteria:** logged-in users can review; guests see a login prompt.
- **Testing:** component tests.
- **Status:** `DONE` — product details render a `ProductReviews` section with the rating summary, newest-first list, loader/error/empty states, and a star + comment form for signed-in customers (guests get a login link); the form prefills and updates the caller's own review and supports deleting it. Hooks invalidate the review list, product detail, and cached product lists after writes; 16 tests (11 component + 5 hook); commit `eeeb2d5`.

### WISH-01 — Add wishlist API
- **Priority:** P2
- **Module:** Wishlist
- **Objective:** Add/remove/list wishlist items per user.
- **Likely files:** new model/routes/controllers.
- **Dependencies:** AUTH-01.
- **Acceptance criteria:** per-user isolation; duplicates prevented.
- **Testing:** integration tests.
- **Status:** `DONE` — added a per-user `Wishlist` model (unique user, product refs), `GET/POST /api/wishlist` and `DELETE /api/wishlist/:productId`, all authenticated. Saves are idempotent via `$addToSet`, removal is idempotent, drafts disappear from reads, and responses expose only catalogue-safe product fields; 13 integration tests cover auth, isolation, duplicates, unpublished products, summary shape, and malformed ids; backend now at 320 tests; commit `8357fc1`.

### WISH-02 — Add wishlist UI
- **Priority:** P2
- **Module:** Wishlist UI
- **Objective:** Toggle + wishlist page.
- **Likely files:** `ProductDetails.jsx`, new page.
- **Dependencies:** WISH-01.
- **Acceptance criteria:** toggles persist; page lists items.
- **Testing:** component tests.
- **Status:** `DONE` — product details now include a save/remove toggle (guests get a login prompt and no request is sent), and the protected `/wishlist` page lists saved products with links, prices/discounts, cart-safe cards, and a Remove action plus loading/error/empty states. TanStack Query hooks invalidate the wishlist after writes, and the navbar links to the page for signed-in customers. 15 new tests (4 button + 6 page + 5 hook); 276 frontend tests; commit `23fb696`.

### COUP-01 — Add coupon API
- **Priority:** P2
- **Module:** Coupons
- **Objective:** Validate a code and compute discount server-side at checkout.
- **Likely files:** new model/controller/route, order service.
- **Dependencies:** ORDER-BE-02.
- **Acceptance criteria:** expired/invalid codes rejected; discount cannot be forged.
- **Testing:** tests per rule.
- **Status:** `DONE` — added a `Coupon` model (case-insensitive unique code, percentage/fixed value, minimum order, expiry, active flag, optional percentage cap) and an authenticated `POST /api/coupons/validate` that rebuilds the cart subtotal from catalogue prices and returns the server-computed discount. Order creation accepts an optional `couponCode`, re-validates it before reserving stock, and stores `couponCode`/`discountAmount` with a reduced `totalPrice`; forged totals are ignored. 21 integration tests cover auth, validation, inactive/expired codes, minimums, caps, rounding, case-insensitivity, forged payloads, and order-time rejection without stock changes; backend now at 350 tests; commit `db9228b`.

### COUP-02 — Add coupon UI
- **Priority:** P2
- **Module:** Coupons UI
- **Objective:** Apply/remove a code in the cart/checkout.
- **Likely files:** `CartContent.jsx`, `CheckOut.jsx`.
- **Dependencies:** COUP-01.
- **Acceptance criteria:** totals update from server response.
- **Testing:** component tests.
- **Status:** `DONE` — checkout now has a coupon form that previews a code through the backend, shows the server-computed subtotal/discount/total, and lets the customer remove it; validation errors appear inline without blocking checkout, and the applied code is sent with the order (the backend re-validates it and owns the discount). 8 new tests (4 form + 2 hook + 2 checkout); 285 frontend tests; commit `8e8df37`.

### COUP-03 — Add admin coupon management API
- **Priority:** P2
- **Module:** Backend coupons
- **Objective:** Let administrators list, create, update, and remove coupons through authenticated admin endpoints.
- **Likely files:** `backend/src/routes/admin.route.js`, `backend/src/controllers/admin/{list,create,update,delete}Coupon.controller.js`, `backend/src/validator/{adminCouponsQuery,coupon}.validator.js`, `backend/tests/admin.coupons.test.js`.
- **Dependencies:** COUP-01, SEC-05.
- **Acceptance criteria:** admin-only `GET/POST /api/admin/coupons` and `PATCH/DELETE /api/admin/coupons/:id`; list supports pagination, literal code search, and active-state filtering; creates/updates normalize codes uppercase, enforce `percentage|fixed`, value ≥ 0.01, percentage ≤ 100, non-negative minimum/cap, and valid expiry; updates re-validate the merged coupon; duplicate codes return 409 and missing/malformed ids return 404; customer validation is unchanged.
- **Testing:** Supertest coverage for auth/forbidden, pagination and defaults, search escaping, active filters, invalid filters, create normalization/defaults and validation cases, duplicate conflicts, subset updates and merged validation, delete, and 404s.
- **Status:** `DONE` — added admin-only coupon routes using `sendSuccess`/`paginationMeta`, a query validator (page/pageSize/limit/search/isActive), and a shared coupon schema with uppercase code normalization, total-field checks, and a merged full re-validation on PATCH so type-only changes cannot bypass the percentage cap. Duplicate codes flow through the existing 11000 handler to 409 and invalid ids to 404. 23 new Supertest cases in `admin.coupons.test.js` cover all rules; backend now at 450 tests; commit `c45dc90`.

### COUP-04 — Add admin coupon list page
- **Priority:** P2
- **Module:** Frontend admin
- **Objective:** Give administrators a paginated, filterable view of existing coupon codes and rules.
- **Likely files:** `frontend/src/api/admin.js`, `frontend/src/hooks/useAdminCoupons.js`, `frontend/src/lib/queryClient.js`, `frontend/src/pages/AdminCouponManagementPage.jsx`, `frontend/src/App.jsx`, `frontend/src/components/Admin/AdminSidebar.jsx`, their tests.
- **Dependencies:** COUP-03.
- **Acceptance criteria:** `getAdminCoupons` and `useAdminCoupons` call `/admin/coupons` with `page`/`pageSize`/`search`/`isActive`; a lazy `/admin/coupons` route and "Coupons" sidebar link render a paginated table with code, discount, minimum order, maximum discount, expiry, and active state; search and status filters reset to page 1; loading, error with retry, empty, and pagination states work accessibly.
- **Testing:** API helper and hook tests, page tests for loading/error/empty/rows/search/status filter/pagination/axe scan, and sidebar link/active-state tests.
- **Status:** `DONE` — added `getAdminCoupons`, `useAdminCoupons` (normalized `coupons`/pagination metadata with `keepPreviousData`), admin coupon query keys, a lazy `/admin/coupons` route, and a "Coupons" sidebar link with `FaTags`. `AdminCouponManagementPage` renders a captioned table with `scope="col"` headers, formats percentage/fixed discounts, shows "Never"/"None"/"Unknown" for missing expiry/caps/invalid dates, and keeps Previous/Next pagination. Eleven new frontend tests cover the API call, hook filtering/fallback, page states, rows and axe scan, search and status reset-to-page-1, pagination, and sidebar link/active state; frontend now at 415 tests; commit `0bfdb93`.

### COUP-05 — Add admin coupon create and edit form
- **Priority:** P2
- **Module:** Frontend admin / backend coupons
- **Objective:** Let administrators create and edit coupons from the admin area without calling the API by hand.
- **Likely files:** `backend/src/controllers/admin/getCoupon.controller.js`, `backend/src/routes/admin.route.js`, `frontend/src/api/admin.js`, `frontend/src/hooks/useAdminCoupons.js`, `frontend/src/lib/queryClient.js`, `frontend/src/pages/AdminCouponFormPage.jsx`, `frontend/src/pages/AdminCouponManagementPage.jsx`, `frontend/src/App.jsx`, their tests.
- **Dependencies:** COUP-03, COUP-04.
- **Acceptance criteria:** API helpers and TanStack Query mutations cover get/create/update; lazy `/admin/coupons/new` and `/admin/coupons/:couponId/edit` routes render a shared form prefilled on edit and reachable from the list; the form collects code, discount type, value, minimum order, maximum discount, expiry date, and active state; invalid percentage/min/max values are blocked client-side; API errors are surfaced; success navigates back to the list.
- **Testing:** backend detail endpoint auth/404/response tests; API helper and hook tests for detail/create/update; form tests for loader/error/not-found, create payload, edit prefill/update payload, client validation, API errors, and axe scan.
- **Status:** `DONE` — added admin `GET /api/admin/coupons/:id` for direct edit loading, `getAdminCoupon`/`createAdminCoupon`/`updateAdminCoupon`, `useAdminCoupon`/`useCreateCoupon`/`useUpdateCoupon` (mutations invalidate the coupon root), and a shared `AdminCouponFormPage` wired to lazy create/edit routes. The form uses React Hook Form + Zod to validate code, value, percentage cap, non-negative minimum/cap, and date, converts expiry to UTC end-of-day (or `null`), shows inline `role="alert"` API errors with a toast, and navigates back to `/admin/coupons`. The coupon list now has an Add Coupon button and per-row Edit links. Two backend tests plus fifteen frontend tests cover the new endpoint, helpers/hooks, form states, validation, API errors, and retained list behavior; backend now at 452 tests and frontend at 430 tests; commit `fe45ec3`.

### COUP-06 — Add admin coupon delete action
- **Priority:** P2
- **Module:** Frontend admin
- **Objective:** Let administrators remove coupons from the Coupons page.
- **Likely files:** `frontend/src/api/admin.js`, `frontend/src/hooks/useAdminCoupons.js`, `frontend/src/pages/AdminCouponManagementPage.jsx`, their tests.
- **Dependencies:** COUP-04, COUP-05.
- **Acceptance criteria:** `deleteAdminCoupon` and `useDeleteCoupon` call/delete `/admin/coupons/:id` and invalidate the coupon root; each row has a Delete button with confirmation and an accessible label; success/error toasts are shown, the button is disabled while pending, and deleting the last row on a later page returns to the previous page.
- **Testing:** API helper and hook tests plus page tests for confirmation, dismissal, success, failure, pending disabled state, previous-page fallback, and retained axe accessibility.
- **Status:** `DONE` — added `deleteAdminCoupon` and `useDeleteCoupon` (invalidating `queryKeys.admin.couponsRoot`), wired a destructive Delete button per coupon row with a `Delete <CODE>` accessible name, confirmation prompt, success/error toasts, and pending disabled/label state. Deleting the sole row on a later page steps back one page. One API, one hook, and five page tests cover the flow; frontend now at 437 tests; commit `0452df4`.

### PROD-FIX-15 — Escape public product search and validate numeric filters
- **Priority:** P2
- **Module:** Backend products
- **Objective:** Make public catalogue search/filtering safe against regex injection and malformed numeric input.
- **Likely files:** `backend/src/controllers/products/getAllProduct.controller.js`, `backend/src/controllers/products/singleProduct.controller.js`, `backend/src/controllers/products/getSimilarProduct.controller.js`, `backend/tests/products.test.js`.
- **Dependencies:** PROD-FIX-06, PROD-FIX-07, PROD-FIX-08.
- **Acceptance criteria:** `search` is escaped before building the regex so metacharacters are literal; `minPrice`/`maxPrice` accept non-negative numbers and return `400` for malformed/negative values or `minPrice > maxPrice`; malformed public product detail/similar ids return `404` instead of a Mongoose cast `500`; existing filters, drafts, and pagination stay unchanged.
- **Testing:** Supertest for literal regex metacharacters, inclusive price ranges, invalid/negative/inverted price filters, malformed detail and similar ids, plus the existing suite.
- **Status:** `DONE` — escaped `search` with the same regex-escape helper pattern as the admin lists, added non-negative price parsing with clear `400` errors and an inverted-range check, and added `isValidObjectId` guards returning the standard `404 Product not found` envelope on detail/similar routes. Five new backend tests cover literal metacharacters, price range filtering, malformed/negative/inverted price filters, and malformed ids; backend now at 457 tests; commit `8fd60b4`.

### SEC-10 — Add a global API rate limiter
- **Priority:** P2
- **Module:** Backend security
- **Objective:** Cap per-IP request volume for the whole API, not just auth and cart routes.
- **Likely files:** `backend/src/middlewares/rateLimit.middleware.js`, `backend/src/app.js`, `backend/tests/apiRateLimit.test.js`, `backend/.env.example`, `docs/API.md`.
- **Dependencies:** SEC-01 (existing rate-limit middleware), DEPLOY-01.
- **Acceptance criteria:** a configurable limiter (default 300 requests/min/IP, overridable via `API_RATE_LIMIT_WINDOW_MS`/`API_RATE_LIMIT_MAX`) is mounted on `/api`; `/api/health` remains exempt; excess requests return the shared JSON `429` envelope and standard rate-limit headers; the stricter auth/cart limiters still apply.
- **Testing:** Supertest for the 429 envelope and headers after the configured limit, health probes bypassing the limiter, plus existing auth/cart limiter suites.
- **Status:** `DONE` — added `apiRateLimiter` to the shared rate-limit middleware and mounted it on `/api` after the `/api/health` route so probes stay exempt. Overrides are documented in `.env.example`; two new tests cover the 429 envelope/headers and health exemption while the existing auth/cart suites pass unchanged. Backend now at 459 tests; commit `012103b`.

### PROD-FIX-16 — Return 404 for malformed admin product ids
- **Priority:** P2
- **Module:** Backend products
- **Objective:** Keep malformed product ids on admin edit/delete routes from surfacing as `500` cast errors.
- **Likely files:** `backend/src/controllers/products/editProduct.controller.js`, `backend/src/controllers/products/deleteProduct.controller.js`, `backend/tests/products.test.js`.
- **Dependencies:** PROD-FIX-15.
- **Acceptance criteria:** malformed ids on `PUT /api/products/edit-product/:id` and `DELETE /api/products/delete-product/:id` return the standard `404 Product not found` envelope; auth/role checks, validation, valid ids, and unknown-id behavior remain unchanged.
- **Testing:** Supertest cases for malformed ids on both routes plus the existing product/admin suites.
- **Status:** `DONE` — guarded both controllers with `mongoose.isValidObjectId` before any Mongoose query, returning the existing `404 Product not found` payload for malformed ids on edit and delete. Two new tests cover malformed ids on both routes; backend now at 461 tests; commit `0665182`.

### ERR-02 — Map Mongoose CastError as a client error in `normalizeError`
- **Priority:** P2
- **Module:** Backend error handling
- **Objective:** Prevent uncaught Mongoose cast failures from surfacing as generic `500` responses.
- **Likely files:** `backend/src/utils/errorHandler.js`, `backend/tests/errorHandler.test.js`.
- **Dependencies:** PROD-FIX-16.
- **Acceptance criteria:** `normalizeError` maps `CastError` to `400` with a generic message and no raw value/path details; existing validation, duplicate-key, client-status, and `500` fallback mappings remain unchanged.
- **Testing:** Unit test with a real `mongoose.Error.CastError` plus the existing `errorHandler` suite.
- **Status:** `DONE` — added a `CastError` branch returning `400 Invalid request value` without echoing the rejected input or internal path. One new unit test covers a real Mongoose cast error; backend now at 462 tests; commit `31a2eb4`.

### A11Y-05 — Add captions and header scopes to older admin tables
- **Priority:** P2
- **Module:** Frontend admin accessibility
- **Objective:** Give every admin table a programmatic name and column header scopes.
- **Likely files:** `frontend/src/pages/AdminHomePage.jsx`, `AdminOrderManagementPage.jsx`, `AdminProductsManagement.jsx`, `AdminUserManagement.jsx`, their tests.
- **Dependencies:** A11Y-01, A11Y-02.
- **Acceptance criteria:** the Dashboard recent-orders, admin Orders, Products, and Users tables each have an `sr-only` caption and `scope="col"` on every header cell; visual layout and behavior are unchanged; axe scans keep passing.
- **Testing:** extend the four existing page tests to assert the caption-accessible table names and header scopes; run frontend tests, lint, and production build.
- **Status:** `DONE` — added `sr-only` captions and `scope="col"` to all headers on the Dashboard recent-orders table and the admin Orders, Products, and Users tables, and extended each page test to assert the table name and headers. Frontend remains at 437 tests; commit `04c9010`.

### A11Y-06 — Complete the manual colour-contrast review
- **Priority:** P2
- **Module:** Frontend accessibility / design tokens
- **Objective:** Audit actual UI colour pairings and fix verified WCAG AA contrast failures without breaking the brand token.
- **Likely files:** `frontend/tailwind.config.js`, `frontend/src/index.css`, `frontend/src/components/ui/button-variants.js`, `frontend/src/components/{Common,Layout,Products,Reviews,Profile,Cart,Admin}/`, `frontend/src/pages/`, `frontend/src/test/contrast.test.js`.
- **Dependencies:** A11Y-01, A11Y-02, A11Y-05.
- **Acceptance criteria:** text, links, status/rating indicators, form errors/placeholders, hover states, admin table text, CSS foreground/muted tokens, and image overlays meet WCAG AA against their actual backgrounds; the `#EA2E0E` brand token is preserved with an accessible foreground or justified shade; regression tests cover palette ratios and forbid known failing utility classes; frontend tests, coverage, lint, and build pass.
- **Testing:** Vitest contrast/palette regression tests plus component class assertions and existing accessibility scans; `npm test`, `npm run test:coverage`, `npm run lint`, `npm run build`.
- **Status:** `DONE` — kept `#EA2E0E` and switched filled/selected brand controls to `text-slate-950` (4.70:1; 5.18:1 on the 90% hover), added `hello-red-700` (`#C2260E`, 5.87:1 on white) for brand links/icons, darkened `--primary-foreground`/`--destructive-foreground` to match and `--muted-foreground` to slate-600 (passes on white, slate-100, and slate-200), moved error text to red-700, rating stars to amber-700 with slate-500 empty stars, admin links to blue-700, admin table/email text to slate-600, the disabled checkout email to slate-700, footer/top-bar hovers to readable colours, the invalid search placeholder utility to `placeholder:text-slate-700`, and Hero/Slider overlays to 60%/70% black scrims. Added `frontend/src/test/contrast.test.js` (WCAG ratio checks for brand/CSS tokens plus a source guard against failing classes) and component assertions for buttons, search placeholder, hero scrim, footer hovers, and admin links/emails. Frontend now at 484 tests (72 files); `npm test`, `npm run test:coverage` (88.75% statements / 89.23% lines), `npm run lint` (0 warnings), and `npm run build` all pass; commit `3ec0159`.

### ERR-03 — Respect middleware HTTP statuses for malformed and oversized request bodies
- **Priority:** P2
- **Module:** Backend error handling
- **Objective:** Return safe client errors from body-parser failures instead of leaking parser messages or misusing status fields.
- **Likely files:** `backend/src/middlewares/error.middleware.js`, `backend/tests/monitoring.test.js`, `docs/API.md`.
- **Dependencies:** ERR-01, ERR-02, MON-01.
- **Acceptance criteria:** malformed JSON returns a `400` envelope with a generic message, oversized bodies return a `413` envelope with a generic message, neither is logged as a server error or includes a stack, and middleware errors exposing `.status` are honoured while existing behavior is preserved.
- **Testing:** Supertest cases for malformed JSON, oversized bodies, and `.status`-only middleware errors, plus the existing monitoring suite.
- **Status:** `DONE` — mapped `entity.parse.failed` to `400 Malformed JSON body` and `entity.too.large` to `413 Request body too large` with no stack/details and no server-error logging, and taught the fallback status check to read `err.status` as well as `err.statusCode`. Three new tests cover malformed JSON through the real app, oversized bodies, and `.status`-only middleware errors; backend now at 465 tests; commit `ddd1b4d`.

### IMG-01 — Add Cloudinary upload backend
- **Priority:** P2
- **Module:** Media
- **Objective:** Use **Cloudinary**. Accept multipart upload, validate type/size, upload via the Cloudinary SDK, and store the returned secure URL.
- **Likely files:** `backend/.env.example`, new upload middleware/service/route, `product.model.js`.
- **Dependencies:** SEC-02.
- **Acceptance criteria:** rejects non-images/oversized files; credentials stay server-side; returns a stored secure URL.
- **Testing:** upload validation tests with a mocked Cloudinary client.
- **Status:** `DONE` — added `POST /api/admin/uploads/image` (auth + admin) using a multer memory upload limited to 5MB and JPEG/PNG/WebP MIME types, plus a Cloudinary stream service that reads credentials only from `CLOUDINARY_*` env vars and returns `{ url, publicId }`. Multer and provider failures are normalized to safe client/server errors, and missing credentials disable uploads instead of leaking config. 14 tests cover auth/role, missing/oversized/unsupported/unexpected files, the mocked upload success path, provider failures, and the service's config/stream branches; backend now at 364 tests; commit `2557b60`.

### IMG-02 — Add image upload UI
- **Priority:** P2
- **Module:** Media UI
- **Objective:** Replace the dead file input on admin edit with real upload + previews.
- **Likely files:** `AdminEditProductPage.jsx`.
- **Dependencies:** IMG-01.
- **Acceptance criteria:** uploads appear in the product and persist.
- **Testing:** component test with mocked upload.
- **Status:** `DONE` — the admin editor now uploads images through `POST /api/admin/uploads/image`, validates type/size locally for fast feedback, appends secure URLs with filename-derived alt text, shows previews with remove actions, keeps partial successes, and reports failures inline. 7 new tests (5 editor + 1 API + 1 existing suite path); 290 frontend tests; commit `86556fe`.

### INV-01 — Inventory rules
- **Priority:** P2
- **Module:** Inventory
- **Objective:** Prevent cart/order quantities above stock; add low-stock flag.
- **Likely files:** cart service, order service, product model.
- **Dependencies:** ORDER-BE-05.
- **Acceptance criteria:** over-stock operations rejected; low-stock state exposed.
- **Testing:** boundary tests.
- **Status:** `DONE` — verified that the cart and order services already reject quantities above stock (including the atomic order-time decrement) and added the missing low-stock signal: `Product` now exposes a derived `isLowStock` virtual (1–N units, `LOW_STOCK_THRESHOLD` default 5) in API JSON. Product details show "Only N left in stock — order soon." and the admin table shows a Low badge. 9 new tests cover threshold boundaries, serialization, non-persistence, the public product payload, and both UI surfaces; backend now at 329 tests; commit `1b43009`.

---

# Phase 9 — Quality & Release

### TEST-01 — Backend coverage target
- **Priority:** P1
- **Module:** Testing
- **Objective:** Cover auth, products, cart, orders at ≥70%.
- **Likely files:** `backend/tests/**`.
- **Dependencies:** TOOL-01, ORDER-BE-04.
- **Acceptance criteria:** coverage report meets target; CI runs it.
- **Testing:** the task is testing.
- **Status:** `DONE` — added `npm run test:coverage` with v8 coverage, global 70% thresholds plus explicit 70% targets for auth, cart, orders, and products (products branches at 60%), CI now runs coverage, and delete-product tests lifted products controllers above the target; current totals: 93.35% lines, 83.12% branches, 96.69% functions; 3 new tests (271 backend); commit `650b668`.

### TEST-02 — Frontend coverage target
- **Priority:** P2
- **Module:** Testing
- **Objective:** Cover stores, API client, and critical pages.
- **Likely files:** `frontend/src/**/*.test.jsx`.
- **Dependencies:** TOOL-03, INT-14.
- **Acceptance criteria:** critical flows tested; CI runs it.
- **Testing:** the task is testing.
- **Status:** `DONE` — added `npm run test:coverage` with v8 coverage, global 70% thresholds plus explicit 70% targets for auth, cart, orders, and products (products branches at 60%), CI now runs coverage, and delete-product tests lifted products controllers above the target; current totals: 93.35% lines, 83.12% branches, 96.69% functions; 3 new tests (271 backend); commit `650b668`.

### TEST-03 — Frontend coverage in CI
- **Priority:** P2
- **Module:** Testing
- **Objective:** Prevent silent frontend coverage regressions.
- **Likely files:** `frontend/vitest.config.js`, `frontend/package.json`, `.github/workflows/ci.yml`.
- **Dependencies:** TEST-02.
- **Acceptance criteria:** `npm run test:coverage` enforces realistic thresholds, CI runs it, and generated reports stay out of Git and ESLint.
- **Testing:** the coverage run itself plus lint and build.
- **Status:** `DONE` — added `@vitest/coverage-v8`, a `test:coverage` script, and v8 coverage over `src/**/*.{js,jsx}` (excluding `src/main.jsx`) with global thresholds of 82% statements/lines and 75% branches/functions. Current totals: 85.94% statements, 79.61% branches, 79.19% functions, 86.43% lines. CI now runs coverage for the frontend, and `coverage/` is ignored by Git and ESLint. All 324 tests, lint, and the build pass; commit `e6f18d2`.

### A11Y-01 — Accessibility pass
- **Priority:** P2
- **Module:** Frontend quality
- **Objective:** Labels, focus states, keyboard nav, alt text, contrast.
- **Likely files:** components/pages.
- **Dependencies:** INT-17.
- **Acceptance criteria:** no critical axe violations on main pages.
- **Testing:** axe tests.
- **Status:** `DONE` — audited the shared shell and catalog/auth surfaces and fixed every serious/critical finding: labelled the login/register fields and password toggles (with `aria-pressed`), named the search field, newsletter email, price slider, colour swatches (with `aria-pressed`), footer social links, admin menu toggle (with `aria-expanded`/`aria-controls` and a visible focus ring), and cart drawer close button; the cart drawer is now a labelled dialog with `aria-hidden`/`inert` while closed. Added `axe-core` as a dev dependency and 7 jsdom scans (login, register, navbar/drawer, footer, filters, product grid, admin sidebar) that fail on serious/critical violations; colour contrast cannot be evaluated in jsdom and is excluded. Frontend now at 308 tests; commit `618c30b`.

### A11Y-02 — Extend axe coverage to remaining pages
- **Priority:** P2
- **Module:** Frontend quality
- **Objective:** Scan product details, checkout, order history/confirmation, and admin pages.
- **Likely files:** `frontend/src/test/accessibility.test.jsx`.
- **Dependencies:** A11Y-01.
- **Acceptance criteria:** each remaining page has an axe scan with no serious/critical violations; keyboard focus and contrast are reviewed manually where jsdom cannot evaluate them.
- **Testing:** axe tests plus a keyboard walkthrough.
- **Status:** `DONE` — extracted a shared `expectAccessible` helper (with an empty-tree guard) and added axe scans to product details, checkout, order history, order confirmation, wishlist, admin dashboard, admin products, admin users, and admin orders. All nine surfaces are clean for serious/critical violations; the helper also powers the seven existing scans. Colour contrast remains a manual check because jsdom cannot compute it. Frontend now at 317 tests; commit `17e4c51`.

### A11Y-03 — Scan the address UI with axe
- **Priority:** P2
- **Module:** Frontend accessibility
- **Objective:** Audit the saved-address surfaces added after A11Y-02.
- **Likely files:** `frontend/src/components/Profile/AddressBook.test.jsx`, `frontend/src/components/Cart/CheckOut.test.jsx`.
- **Dependencies:** ADDR-02.
- **Acceptance criteria:** the profile address book and the checkout picker each pass `expectAccessible` with no serious/critical findings.
- **Testing:** the two axe scans plus the full suite, lint, and build.
- **Status:** `DONE` — added `expectAccessible` scans for the address book (list, default badge, and form) and for checkout with a saved address present. Both were clean on the first run, so no UI changes were needed. Frontend now at 350 tests; lint, build, and coverage thresholds pass. Commit `bbedc7c`.

### A11Y-04 — Add a skip-to-content link
- **Priority:** P2
- **Module:** Frontend accessibility
- **Objective:** Let keyboard users jump straight to page content.
- **Likely files:** `frontend/src/components/Common/SkipLink.jsx`, `frontend/src/components/Layout/UserLayout.jsx`, `frontend/src/components/Admin/AdminLayout.jsx`.
- **Dependencies:** A11Y-03.
- **Acceptance criteria:** both layouts render a visually hidden "Skip to main content" link that appears on focus and targets `#main-content`; each layout has a focusable `<main id="main-content">`; tests cover the link and landmark, and axe stays clean.
- **Testing:** `SkipLink`, `UserLayout`, and `AdminLayout` component tests plus an axe scan of the link/landmark and the full suite, lint, and build.
- **Status:** `DONE` — added a shared `SkipLink` that is `sr-only` until focused, then appears in the top-left with a visible focus ring. The customer layout keeps its `<main>` and the admin layout's content column is now a `<main id="main-content" tabIndex={-1}>` landmark, so both shells expose the same jump target. Four tests cover the link, the landmark, and their wiring in each layout, plus an axe scan of the link/landmark pair; frontend now at 369 tests; commit `f0974a9`.

### DOC-04 — API documentation
- **Priority:** P2
- **Module:** Documentation
- **Objective:** Document endpoints, auth, payloads, and errors.
- **Likely files:** new `docs/API.md`.
- **Dependencies:** PROD-FIX-08.
- **Acceptance criteria:** every route documented with examples.
- **Testing:** review against route files.
- **Status:** `DONE` — added `docs/API.md` covering auth transports, guest carts, the response envelope, error codes, rate limits, and every route with request/response examples; a scripted cross-check confirmed all 39 API routes (plus the health route) are present and no extra routes are documented. `README.md` now links the reference and no longer lists it as missing.

### DOC-05 — Refresh stale status sections in `progress.md`
- **Priority:** P2
- **Module:** Documentation
- **Objective:** Make the project status document match the current API-driven application.
- **Likely files:** `progress.md`, `TASKS.md`.
- **Dependencies:** DOC-04.
- **Acceptance criteria:** the executive summary, repository structure, verified tech stack, architecture flow, roadmap status, completion estimates, and next actions reflect the current implementation and test counts; the original audit is clearly labelled historical; no stale claims that cart/orders/payments/admin are mock or disconnected remain.
- **Testing:** cross-check the edited document against package manifests, route files, page inventory, test counts, and `TASKS.md`.
- **Status:** `DONE` — rewrote the summary, structure, stack, architecture, roadmap, completion estimate, and next-actions sections for the current API-driven app (902 tests: 465 backend + 437 frontend), relabelled section 2 as the preserved original audit, refreshed the admin/security/table-a11y status, and updated the file inventories. Documentation-only change; commit `3f8f965`.

### DOC-06 — Refresh the stale header and status snapshot in `TASKS.md`
- **Priority:** P2
- **Module:** Documentation
- **Objective:** Make the top of `TASKS.md` match the current completed application.
- **Likely files:** `TASKS.md`.
- **Dependencies:** DOC-05, DEPLOY-02.
- **Acceptance criteria:** header metadata, session status, run/verify table, and verified status snapshot reflect Phases 0–8 complete, Phase 9 in progress, the current test counts, and the actual remaining release work; the historical task log below is preserved.
- **Testing:** cross-check the updated snapshot against `progress.md`, package manifests, and the latest test results; review the diff.
- **Status:** `DONE` — replaced the audit-era header and snapshot (which claimed missing logout/cart, broken filters, and mocked admin screens) with the current state: Phases 0–8 complete, Phase 9 in progress (staging, email flows, alerting, contrast review remaining), 906 tests, and ~92% completion. Fixed the DOC-05 commit reference. Documentation-only change.

### DOC-07 — Fix stale “planned” labels and status text in `README.md`
- **Priority:** P2
- **Module:** Documentation
- **Objective:** Make the README's stack, repository layout, environment table, and status text reflect the implemented app.
- **Likely files:** `README.md`.
- **Dependencies:** DOC-03, PAY-01, IMG-01, DEPLOY-02, DEPLOY-03.
- **Acceptance criteria:** payment and Cloudinary features are no longer labelled planned; repository layout has no `(in progress)` labels; the backend env table lists Cloudinary, low-stock, logging, and rate-limit variables; known limitations include missing email flows and dark mode.
- **Testing:** cross-check against package manifests, env example, route/service directories, and deployment config; review the diff.
- **Status:** `DONE` — updated tech stack, current repository layout (including services, validators, API helpers, query hooks), backend env table, startup-validation wording, project status summary, and known limitations (email flows, staging, alerting, contrast, dark mode). Documentation-only change.

### DEPLOY-04 — Add a repeatable post-deploy smoke-check script
- **Priority:** P2
- **Module:** Backend deployment tooling
- **Objective:** Give deployers one command to verify the deployed API health probe.
- **Likely files:** `backend/scripts/smoke-check.js`, `backend/package.json`, `backend/tests/smokeCheck.test.js`, `README.md`, `docs/API.md`.
- **Dependencies:** DEPLOY-01.
- **Acceptance criteria:** `npm run smoke` checks `${SMOKE_API_URL}/health` (default `http://localhost:3000/api`), validates HTTP 200 with `status: "ok"` and `database: "connected"`, exits zero on success and non-zero with a clear message on invalid URL/network/timeout/HTTP/JSON/payload failures.
- **Testing:** tests for URL building/validation, healthy check, HTTP/JSON/payload/network/timeout failures, and CLI exit/output behavior against a local HTTP server; full backend coverage/lint.
- **Status:** `DONE` — added the smoke-check module and `npm run smoke` script with clear error messages and exit codes; documented usage in README and `docs/API.md`. Backend now at 480 tests (38 files); commit `b61f7ed`.

### DB-02 — Add targeted MongoDB indexes for common query patterns
- **Priority:** P2
- **Module:** Database
- **Objective:** Align schema indexes with the main list/detail/admin/payment query shapes without duplicating existing indexes.
- **Likely files:** all Mongoose models under `backend/src/models/`, `backend/tests/indexes.test.js`, `backend/tests/audit.test.js`, `README.md`.
- **Dependencies:** DB-01.
- **Acceptance criteria:** product, order, user, cart, coupon, review, wishlist, and audit-log models declare indexes matching their hot queries; existing unique indexes remain; redundant standalone order `user` index is removed in favor of its compound prefix; docs note production index-creation considerations.
- **Testing:** model index assertions in `indexes.test.js` plus updated audit index assertions; full backend coverage/lint.
- **Status:** `DONE` — added targeted compound/sparse indexes for storefront/admin product listings, order history/global sort/IPN transaction lookup, user admin listing/refresh-token lookup, cart owner lookup, coupon listing, review listing, and audit log `_id` tiebreakers; documented production index rollout in README. Backend now at 506 tests (42 files).

### UI-01 — Standardize colored buttons to brand #EA2E0E and keep white buttons white
- **Priority:** P2
- **Module:** Frontend design system
- **Objective:** Make every filled/colored button and CTA use the #EA2E0E brand color while ensuring outline/secondary/white buttons remain white.
- **Likely files:** `frontend/tailwind.config.js`, `frontend/src/index.css`, `frontend/src/components/ui/button-variants.js`, `frontend/src/components/Products/{FeaturedCollection,FilterSidebar,ProductDetails}.jsx`, `frontend/src/components/Common/Navbar.jsx`, `frontend/src/components/ui/button-variants.test.js`.
- **Dependencies:** none.
- **Acceptance criteria:** default, destructive, and link button variants use the #EA2E0E brand token; outline and secondary variants use white backgrounds; the featured-collection CTA, navbar Admin pill, selected size/color controls, and mobile filter button follow the same rule; tests assert the variant classes.
- **Testing:** new button-variant tests plus existing product/details/layout/smoke tests; full frontend coverage, lint, and production build.
- **Status:** `DONE` — aligned the Tailwind brand token and CSS primary/destructive variables to #EA2E0E, updated button variants and raw colored CTA/selection controls, kept white buttons white, and added 3 variant tests. Frontend now at 444 tests (68 files).

### NOTIFY-01 — Add Resend transactional email service and templates
- **Priority:** P2
- **Module:** Backend email / notifications
- **Objective:** Provide a validated Resend delivery service and reusable templates for verification, password reset, order confirmation, and order status emails.
- **Likely files:** `backend/src/config/email.js`, `backend/src/services/email.service.js`, `backend/src/services/emailTemplates.js`, `backend/src/server.js`, `backend/tests/emailConfig.test.js`, `backend/tests/emailService.test.js`, `backend/tests/server.test.js`, `backend/.env.example`.
- **Dependencies:** DEPLOY-06.
- **Acceptance criteria:** email config loads `RESEND_API_KEY`, `EMAIL_FROM`, and optional `EMAIL_REPLY_TO`; partial or malformed config fails fast; production startup requires a real key and sender; `sendEmail` posts to the Resend API with timeout/502 error mapping and skips with a secret-free warning when disabled outside production; verification, password-reset, order-confirmation, and order-status templates escape user data and require http(s) links; tests cover config, request payloads, validation, failures, template escaping, and startup validation.
- **Testing:** Vitest unit tests with injected `fetchImpl`/config for every config and service branch, template tests, and a server startup validation test; full backend coverage/lint.
- **Status:** `DONE` — added `loadEmailConfig`/`validateEmailConfig`, `sendEmail` plus high-level verification/reset/order senders, escaped HTML/text templates, production startup validation, and `.env.example` entries. Backend now at 526 tests (44 files); commit `18cd415`.

### DEPLOY-07 — Bound graceful shutdown with a timeout
- **Priority:** P2
- **Module:** Backend deployment / lifecycle
- **Objective:** Prevent a stuck request from hanging shutdown and skipping MongoDB disconnect.
- **Likely files:** `backend/src/server.js`, `backend/tests/shutdown.test.js`, `README.md`.
- **Dependencies:** DEPLOY-05.
- **Acceptance criteria:** shutdown waits up to a configurable timeout (default 10s) for `server.close`; on timeout it calls `closeAllConnections`, still disconnects MongoDB, logs the timeout, and exits non-zero; normal shutdown clears the timer; repeated-signal and close/disconnect error paths still work; README documents the timeout.
- **Testing:** fake-timer tests proving no force-close after a normal close and force-close/disconnect/exit `1` after the timeout, plus existing shutdown/server tests; full backend coverage/lint.
- **Status:** `DONE` — added `DEFAULT_SHUTDOWN_TIMEOUT_MS = 10000`, a timeout-aware `closeServer`, and `timeoutMs` wiring through both handler factories; documented in README. Backend now at 501 tests (41 files).

### AUTH-11 — Revoke other devices' access tokens on password change
- **Priority:** P2
- **Module:** Authentication
- **Objective:** Make password changes invalidate pre-change access tokens in addition to other refresh sessions.
- **Likely files:** `backend/src/controllers/user.controller.js`, `backend/tests/change-password.test.js`, `docs/API.md`.
- **Dependencies:** AUTH-10.
- **Acceptance criteria:** `changePassword` increments `tokenVersion` before signing the caller's replacement token; old caller and other-device access tokens are rejected immediately; the replacement token works; refresh-session behavior is unchanged.
- **Testing:** new test proving old caller/other-device tokens fail on profile and cart after the change while the returned token works; existing refresh-rotation tests still pass; full backend coverage/lint.
- **Status:** `DONE` — bumped `tokenVersion` after clearing refresh tokens and before issuing the replacement session/token; documented in `docs/API.md`. Backend now at 499 tests (41 files); commit `75e726c`.

### AUTH-10 — Invalidate existing access tokens when all sessions are logged out
- **Priority:** P2
- **Module:** Authentication
- **Objective:** Make `logout-all` revoke already-issued access tokens immediately, not just refresh sessions.
- **Likely files:** `backend/src/models/user.model.js`, `backend/src/utils/authSession.js`, `backend/src/middlewares/auth.middleware.js`, `backend/src/middlewares/optionalAuth.middleware.js`, `backend/src/controllers/user.controller.js`, `backend/tests/logout-all.test.js`, `backend/tests/auth.test.js`, `docs/API.md`.
- **Dependencies:** AUTH-09, SEC-11.
- **Acceptance criteria:** users have a `tokenVersion` (default 0) embedded in access tokens; `logout-all` increments it; required and optional auth reject mismatched versions; legacy tokens without a version are treated as 0; other users and fresh logins are unaffected.
- **Testing:** tests proving caller and other-device access tokens are rejected on profile and cart after `logout-all`, fresh login works at the new version, another user's access token stays valid, and a legacy token without `tokenVersion` is accepted; full backend coverage/lint.
- **Status:** `DONE` — added `tokenVersion` to the user schema and JWT payload, version checking in both auth middlewares, and version increment on `logout-all`. Backend now at 498 tests (41 files); commit `4cf6a39`.

### AUTH-09 — Add a "log out of all sessions" endpoint and control
- **Priority:** P2
- **Module:** Authentication / profile
- **Objective:** Let users revoke every refresh session at once from the profile page.
- **Likely files:** `backend/src/controllers/user.controller.js`, `backend/src/routes/user.route.js`, `backend/tests/logout-all.test.js`, `frontend/src/store/authStore.js`, `frontend/src/pages/ProfilePage.jsx`, tests, `docs/API.md`.
- **Dependencies:** AUTH-01, AUTH-03.
- **Acceptance criteria:** authenticated `POST /api/users/logout-all` clears all refresh sessions for the caller, leaves other users untouched, clears auth cookies, returns `200` with `no-store`; the profile page exposes a separate action with loading/error handling; tests cover both sides.
- **Testing:** backend tests for multi-device revocation, cookie clearing, idempotency, other-user isolation, and unauthenticated rejection; frontend store and page tests for success, pending/disabled, and error states; full backend/frontend coverage, lint, and build.
- **Status:** `DONE` — added `logoutAllSessions` and the authenticated route, `logoutAll` in the auth store, and a separate profile button with loading/error handling. Backend now at 497 tests (41 files), frontend at 441 tests (67 files); commit `abed9a9`.

### DEPLOY-06 — Validate `JWT_SECRET` at startup
- **Priority:** P2
- **Module:** Backend authentication / deployment
- **Objective:** Fail fast on a missing or weak JWT signing secret instead of failing at login time.
- **Likely files:** `backend/src/config/authConfig.js`, `backend/src/server.js`, `backend/tests/setup.js`, `backend/tests/authConfig.test.js`, `backend/tests/server.test.js`, `backend/.env.example`, `README.md`.
- **Dependencies:** SEC-11, DEPLOY-01.
- **Acceptance criteria:** `validateJwtSecret` requires a non-empty secret in every environment and at least 32 random characters in production, rejects the example placeholder in production with a clear error naming `JWT_SECRET`, and `startServer` validates before connecting or listening; docs note the behavior.
- **Testing:** unit tests for development/test acceptance, production 32+ acceptance, missing/whitespace rejection, short/placeholder production rejection, plus a startup test proving no connect/listen with an empty `JWT_SECRET`; full backend coverage/lint.
- **Status:** `DONE` — added `validateJwtSecret`, wired it into `startServer` before proxy/payment validation and DB connect, added dummy test setup secret, and documented startup checks. Backend now at 494 tests (40 files); commit `2aa84e0`.

### SEC-11 — Pin the JWT signing algorithm to HS256
- **Priority:** P2
- **Module:** Backend authentication
- **Objective:** Explicitly pin JWT signing and verification to HS256.
- **Likely files:** `backend/src/utils/authSession.js`, `backend/src/middlewares/auth.middleware.js`, `backend/src/middlewares/optionalAuth.middleware.js`, `backend/tests/auth.test.js`, `docs/API.md`.
- **Dependencies:** AUTH-01.
- **Acceptance criteria:** access tokens are signed with `HS256`; required and optional auth verify only `HS256`; tokens signed with another HMAC algorithm are rejected as invalid; normal login/refresh/profile flows still pass; API auth docs mention the algorithm.
- **Testing:** assertions on the issued token header, HS384 token rejection on profile and cart routes, existing auth/cart suites; full backend coverage/lint.
- **Status:** `DONE` — added `JWT_ALGORITHM = "HS256"`, pinned `jwt.sign` and both `jwt.verify` call sites, and documented it in `docs/API.md`. Backend now at 489 tests; commit `4651d85`.

### DEPLOY-05 — Handle SIGTERM/SIGINT with graceful server and database shutdown
- **Priority:** P2
- **Module:** Backend deployment / lifecycle
- **Objective:** Shut down the HTTP server and MongoDB connection cleanly on process signals.
- **Likely files:** `backend/src/server.js`, `backend/src/index.js`, `backend/src/config/connectDB.js`, `backend/tests/shutdown.test.js`, `README.md`.
- **Dependencies:** DB-01, DEPLOY-01.
- **Acceptance criteria:** SIGTERM/SIGINT closes the HTTP server (including idle keep-alive connections), disconnects MongoDB, and exits zero; repeated signals during shutdown are ignored; shutdown errors are logged and exit non-zero while still attempting to close the database; README documents the behavior.
- **Testing:** unit tests with injected server/disconnect/event-target/exit hooks for success, repeated signals, close/disconnect failures, signal registration/disposal, and `disconnectMongoDB`; full backend coverage/lint.
- **Status:** `DONE` — added `disconnectMongoDB`, idempotent `createShutdownHandler`, and `registerShutdownHandlers`; `index.js` registers SIGTERM/SIGINT handlers after startup. Backend now at 487 tests (39 files); commit `60df43c`.

### DEPLOY-01 — Deployment configuration
- **Priority:** P2
- **Module:** Release
- **Objective:** Production build, env checklist, start commands, health check.
- **Likely files:** root config/docs, `backend/src/index.js`.
- **Dependencies:** DOC-03, DOC-04.
- **Acceptance criteria:** documented deploy path; health endpoint exists.
- **Testing:** smoke test on a production build.
- **Status:** `DONE` — added `GET /api/health`, an unauthenticated probe that returns `200` with `{ status: "ok", database: "connected" }` or `503` with `degraded`/`disconnected` and never exposes versions, hosts, or credentials. `README.md` now has a Deployment section with production build/start commands, a full environment checklist, probe configuration, and a post-deploy smoke-test list; `docs/API.md` documents the route. 3 tests cover healthy, degraded, and non-disclosure behaviour; backend now at 379 tests. The smoke test still has to be run against a real environment when one is provisioned.

### DEPLOY-02 — Configure trusted-proxy handling for rate limiting
- **Priority:** P2
- **Module:** Backend deployment / security
- **Objective:** Allow accurate client-IP rate limiting behind a reverse proxy without enabling IP spoofing.
- **Likely files:** `backend/src/config/trustProxy.js`, `backend/src/app.js`, `backend/.env.example`, `backend/tests/trustProxy*.test.js`, `README.md`, `docs/API.md`.
- **Dependencies:** SEC-10, DEPLOY-01.
- **Acceptance criteria:** an opt-in `TRUST_PROXY` setting applies `trust proxy` before the API/auth/cart limiters; positive hop counts and trusted proxy names/IP/CIDR entries are accepted; permissive values (`true`, `*`) and malformed entries are rejected; the default ignores `X-Forwarded-For`; a trusted proxy yields per-forwarded-client rate-limit keys; docs list the setting.
- **Testing:** unit tests for `resolveTrustProxy`, Supertest coverage with one trusted hop proving clients get independent limits, a default-case test proving spoofed headers do not bypass the limit, plus full backend coverage/lint.
- **Status:** `DONE` — added `resolveTrustProxy`/`trustProxySetting` and applied `app.set("trust proxy", ...)` in `app.js`; only an explicit positive hop count or validated proxy names/IP/CIDR list is accepted, permissive or malformed values fall back to `false`. Documented `TRUST_PROXY` in `.env.example`, README, and `docs/API.md`. Backend now at 469 tests (37 files); commit `2d4790d`.

### DEPLOY-03 — Fail fast on a malformed `TRUST_PROXY` setting
- **Priority:** P2
- **Module:** Backend deployment / security
- **Objective:** Stop startup on invalid or permissive proxy-trust configuration instead of silently disabling it.
- **Likely files:** `backend/src/config/trustProxy.js`, `backend/src/server.js`, `backend/tests/trustProxy.test.js`, `backend/tests/server.test.js`, `backend/.env.example`, `README.md`, `docs/API.md`.
- **Dependencies:** DEPLOY-02, DB-01.
- **Acceptance criteria:** `validateTrustProxy` accepts unset, `false`, `0`, positive hop counts, and valid proxy names/IPs/CIDR ranges; permissive or malformed values throw a clear error; `startServer` runs validation before connecting or listening; docs note the startup failure.
- **Testing:** unit tests for valid/disabled/invalid values, a startup test proving no DB connect or listen occurs for `TRUST_PROXY=true`, plus the full backend coverage/lint checks.
- **Status:** `DONE` — added `validateTrustProxy`, wired it into `startServer` before payment validation and database connection, and documented the startup rejection. Backend now at 472 tests (37 files); commit `b34bb0a`.

### PROD-FIX-09 — Split the frontend bundle by route
- **Priority:** P2
- **Module:** Frontend performance
- **Objective:** Keep the initial JS bundle under the 500 kB warning threshold.
- **Likely files:** `frontend/src/App.jsx`, `frontend/src/components/Layout/UserLayout.jsx`, `frontend/src/components/Admin/AdminLayout.jsx`.
- **Dependencies:** DEPLOY-01.
- **Acceptance criteria:** page components load lazily, the layout shell stays mounted while a chunk loads, and the build no longer warns about chunks over 500 kB.
- **Testing:** existing route/component suites plus a production build.
- **Status:** `DONE` — pages now load through `React.lazy`, with `Suspense` inside `UserLayout` and `AdminLayout` so the header/sidebar stay mounted and a `Loader` announces the transition. The main bundle fell from 638.71 kB (192.60 kB gzip) to 347.95 kB (109.91 kB gzip), every other page is a small on-demand chunk, and the build no longer emits the >500 kB warning. All 317 frontend tests, lint, and the production build pass; commit `214a3fc`.

### PROD-FIX-10 — Route-level error boundary
- **Priority:** P2
- **Module:** Frontend resilience
- **Objective:** Replace blank pages on render/chunk failures with a recovery UI.
- **Likely files:** `frontend/src/components/Common/ErrorBoundary.jsx`, `frontend/src/components/Layout/UserLayout.jsx`, `frontend/src/components/Admin/AdminLayout.jsx`.
- **Dependencies:** PROD-FIX-09.
- **Acceptance criteria:** a reusable boundary wraps each layout's routed content, the header/sidebar stay usable, the fallback is accessible and offers retry plus reload, and errors are logged without sensitive data.
- **Testing:** component tests for the fallback, retry, reset-on-navigation, and shell survival.
- **Status:** `DONE` — added `ErrorBoundary`, which catches render errors and failed lazy chunks, logs only the error message and component stack to `console.error`, and supports an optional `onError`/`onReload` hook for future telemetry. The fallback is an `alert` with a heading and "Reload page"/"Try again" actions; it clears automatically when `resetKey` (the pathname) changes. Both layouts wrap their `Suspense` outlet, so the header/sidebar remain mounted. 7 tests cover the happy path, fallback, `onError`, retry recovery, navigation reset, reload handler, and admin-shell survival. Frontend now at 324 tests; commit `58b72db`.

### PROD-FIX-11 — Clear the last lint warning
- **Priority:** P2
- **Module:** Frontend tooling
- **Objective:** Remove the `react-refresh/only-export-components` warning.
- **Likely files:** `frontend/src/components/ui/button.jsx`, `frontend/src/components/ui/button-variants.js`.
- **Dependencies:** none.
- **Acceptance criteria:** `buttonVariants` lives in its own module, `button.jsx` exports only the component, and lint reports zero warnings.
- **Testing:** full frontend lint, tests, and build.
- **Status:** `DONE` — moved the `cva` variant map to `button-variants.js` and left `button.jsx` exporting only `Button`; no other file imported the old re-export. Lint is now clean with **0 errors and 0 warnings**, all 324 tests pass, and the build succeeds; commit `17300d9`.

### PROD-FIX-12 — Finish the admin Shop entry
- **Priority:** P2
- **Module:** Admin UI
- **Objective:** Remove the dead `/admin/shop` placeholder.
- **Likely files:** `frontend/src/components/Admin/AdminSidebar.jsx`, `frontend/src/App.jsx`.
- **Dependencies:** none.
- **Acceptance criteria:** the Shop entry opens the customer storefront in a new tab, no `/admin/shop` route remains, and the link advertises the new tab to screen readers.
- **Testing:** component test for the link target/rel plus the full suite, lint, and build.
- **Status:** `DONE` — the sidebar's Shop item is now a plain link to `/` with `target="_blank"`, `rel="noopener noreferrer"`, and an sr-only "(opens in a new tab)" note; the placeholder route and `FaStore`-only page are gone. Two tests were added to the existing sidebar suite (7 tests total) covering the storefront link and the remaining admin links. All 326 tests, lint, and the build pass; commit `545164b`.

### ADDR-01 — Saved addresses API
- **Priority:** P2
- **Module:** Users / checkout
- **Objective:** Let customers save and reuse shipping addresses.
- **Likely files:** `backend/src/models/user.model.js`, `backend/src/services/address.service.js`, `backend/src/controllers/addresses/**`, `backend/src/routes/user.route.js`, `backend/tests/addresses.test.js`.
- **Dependencies:** none.
- **Acceptance criteria:** authenticated list/create/update/delete, one default, 10-address cap, validation, and ownership enforced on every route.
- **Testing:** Supertest cases for authentication, CRUD, defaults, limits, validation, and cross-user access.
- **Status:** `DONE` — addresses are embedded on the user document and served at `GET/POST /api/users/addresses` and `PATCH/DELETE /api/users/addresses/:addressId`, all behind `authMiddleware`. The first address becomes the default; `isDefault: true` moves the flag, `false` is ignored, deleting the default promotes the next address, and the list is capped at 10. Unknown or foreign ids return `404`, so cross-user access is impossible. 13 Supertest cases cover auth, CRUD, defaults, the cap, validation, and isolation; backend now at 392 tests. `docs/API.md` and the README route table document the endpoints; commit `c66edc4`.

### ADDR-02 — Use saved addresses in the storefront
- **Priority:** P2
- **Module:** Checkout / profile
- **Objective:** Let customers reuse and manage saved addresses in the UI.
- **Likely files:** `frontend/src/api/addresses.js`, `frontend/src/hooks/useAddresses.js`, `frontend/src/components/Profile/AddressBook.jsx`, `frontend/src/components/Cart/CheckOut.jsx`, `frontend/src/pages/ProfilePage.jsx`.
- **Dependencies:** ADDR-01.
- **Acceptance criteria:** checkout lists saved addresses, prefills the default, and fills from a chosen one; the profile can add/edit/delete and move the default; totals remain server-authoritative.
- **Testing:** API-client, hook, address-book, checkout, and profile tests.
- **Status:** `DONE` — added the address API client, `queryKeys.addresses`, and `useAddresses`/create/update/delete hooks. Checkout lists the saved addresses, prefills the default once without overwriting later edits, and fills the shipping form from any chosen address; the order payload still sends only the form's address so pricing stays server-side. The profile gained an `AddressBook` with add/edit/delete and "Make default", including loading, empty, and retry states. 20 new frontend tests (API 4, hooks 6, address book 7, checkout 3); frontend now at 346 tests. Commit `a69c449`.

### PROD-FIX-13 — Lazy-load catalogue imagery
- **Priority:** P2
- **Module:** Frontend performance
- **Objective:** Keep below-the-fold imagery off the critical path.
- **Likely files:** `frontend/src/components/Products/**`, `frontend/src/components/Common/Slider.jsx`, cart/order/wishlist pages.
- **Dependencies:** none.
- **Acceptance criteria:** catalogue and list images use `loading="lazy"` and `decoding="async"`, while the hero and the product-detail main image stay eager.
- **Testing:** component test for the attributes plus the full suite, lint, and build.
- **Status:** `DONE` — added `loading="lazy"`/`decoding="async"` to the product grid, featured and gender collections, carousel, wishlist, cart drawer, checkout summary, order history/confirmation, admin product list, and product-detail thumbnails. The hero and the product-detail main image stay eager so first paint is unaffected. Two `ProductGrid` tests cover the attributes and the alt fallback; all 348 frontend tests, lint, build, and coverage thresholds pass. Commit `e88c134`.

### AUTH-06 — Refresh-token rotation
- **Priority:** P2
- **Module:** Authentication
- **Objective:** Let sessions renew without forcing a fresh login.
- **Likely files:** `backend/src/models/user.model.js`, `backend/src/utils/authSession.js`, `backend/src/controllers/user.controller.js`, `backend/src/routes/user.route.js`, `backend/tests/refresh-token.test.js`.
- **Dependencies:** none.
- **Acceptance criteria:** register/login set a long-lived `httpOnly` refresh cookie scoped to `/api/users`; `POST /api/users/refresh` rotates it and returns a fresh access token; logout revokes it; expired/tampered/reused tokens are rejected; no token values are logged or returned.
- **Testing:** Supertest coverage for cookie flags, rotation, replay rejection, expiry pruning, logout revocation, multi-device sessions, and the 10-session cap.
- **Status:** `DONE` — refresh tokens are opaque 48-byte random values stored only as SHA-256 hashes on the user document (`refreshTokens`, `select: false`), with a 30-day lifetime (`REFRESH_TOKEN_TTL_DAYS`). Register/login set the `refreshToken` cookie scoped to `/api/users` and return only the access token. `POST /api/users/refresh` consumes the presented session, issues a new one plus a new access token, and rejects the old value; logout revokes the session. Seven Supertest cases cover cookie flags, rotation/replay, missing/tampered/wrong-type tokens, expiry pruning, logout revocation, multi-device sessions, and the 10-session cap. Backend now at 399 tests; `docs/API.md`, the README route table, and `.env.example` are updated; commit `fd3d268`.

### AUTH-07 — Renew sessions silently in the frontend
- **Priority:** P2
- **Module:** Frontend auth / API client
- **Objective:** Renew an expired access token without interrupting the customer.
- **Likely files:** `frontend/src/lib/api.js`, `frontend/src/store/authStore.js`, their tests.
- **Dependencies:** AUTH-06.
- **Acceptance criteria:** one `POST /api/users/refresh` per burst of 401s, original request retried once on success, local user cleared on failure, and auth endpoints' own 401s never trigger a refresh loop.
- **Testing:** API-client tests for success, failure, concurrent 401s, excluded auth endpoints, and a retried 401; auth-store test for the expiry handler.
- **Status:** `DONE` — the shared API client now intercepts non-auth `401`s, shares a single in-flight `/users/refresh` rotation across concurrent failures, and retries each original request exactly once. A failed renewal (or a 401 after a successful retry) calls `clearSession`, which nulls the user, marks the store initialized, and lets `ProtectedRoute` redirect to login. Login, register, refresh, and logout are excluded so their 401s surface immediately. Six frontend tests cover success, failure, concurrency, excluded endpoints, retry-loop prevention, and local sign-out; frontend now at 356 tests; commit `7370d0b`.

### AUTH-08 — Let customers change their password
- **Priority:** P2
- **Module:** Backend auth
- **Objective:** Give signed-in customers a way to rotate a compromised password and sign out other devices.
- **Likely files:** `backend/src/controllers/user.controller.js`, `backend/src/routes/user.route.js`, `backend/src/validator/userSchema.validator.js`, `backend/tests/change-password.test.js`.
- **Dependencies:** AUTH-06.
- **Acceptance criteria:** authenticated `POST /api/users/password` verifies the current password, rejects a short or unchanged new password, stores only the bcrypt hash, drops every refresh session and issues a fresh one for the caller, and never returns the password.
- **Testing:** Supertest for success (new password logs in, old one fails), wrong current password, other-device and old-cookie revocation, validation (missing/short/unchanged), and unauthenticated access.
- **Status:** `DONE` — added `changePasswordSchema` and `POST /api/users/password` behind `authMiddleware` and the auth rate limiter. It compares the current password, hashes the new one, clears `refreshTokens`, creates one fresh session for the caller, and returns the public user plus a new access token. Five Supertest cases cover success, wrong current password, revocation of a second device and the old cookie while the caller's rotated cookie still works, validation, and missing auth; backend now at 408 tests; commit `20a9c64`.

### AUTH-09 — Add a change-password form to the profile page
- **Priority:** P2
- **Module:** Frontend account
- **Objective:** Expose the password-change endpoint in the profile page.
- **Likely files:** `frontend/src/api/users.js`, `frontend/src/hooks/useChangePassword.js`, `frontend/src/components/Profile/ChangePassword.jsx`, `frontend/src/pages/ProfilePage.jsx`.
- **Dependencies:** AUTH-08.
- **Acceptance criteria:** a validated form (current, new, confirm) submits through a TanStack Query mutation; success clears the fields and shows a toast; a wrong current password shows the server message inline; mismatched, short, unchanged, and missing values are blocked client-side.
- **Testing:** API-client test, hook test, component tests for success/error/validation plus an axe scan, and a profile-page test asserting the section renders.
- **Status:** `DONE` — added `POST /users/password` to a new users API module, a `useChangePassword` mutation, and a `ChangePassword` card that sits between My Orders and Saved addresses on the profile page. The form uses the same labelled-input patterns as the address book, catches short/mismatched/unchanged passwords before the request, and shows the server's message in a `role="alert"` block. Seven new frontend tests cover the API call, the mutation, success, server rejection, validation, the axe scan, and the profile-page wiring; frontend now at 376 tests; commit `b49cf7c`.

### UX-01 — Explain an expired session on the login page
- **Priority:** P2
- **Module:** Frontend auth
- **Objective:** Make an unrenewable session understandable instead of a surprise logout.
- **Likely files:** `frontend/src/store/authStore.js`, `frontend/src/pages/LoginPage.jsx`, their tests.
- **Dependencies:** AUTH-07.
- **Acceptance criteria:** the expiry handler sets a flag only when a user was signed in; the login page shows an accessible notice for that flag; normal visits and manual logout stay silent; a successful login/register clears the flag.
- **Testing:** store tests for the flag lifecycle plus login-page tests for the notice.
- **Status:** `DONE` — `clearSession` now sets `sessionExpired` only when a signed-in user is cleared and preserves an existing notice. Login, register, logout, and a successful profile fetch clear it. The login page renders a `role="status"` amber notice ("Your session expired. Please sign in again.") above any server error. Four new tests cover the notice lifecycle and its absence on a normal visit; frontend now at 360 tests; commit `d6fd335`.

### SEC-04 — Prevent caching of authenticated responses
- **Priority:** P2
- **Module:** Backend security
- **Objective:** Keep private payloads out of browser and shared caches.
- **Likely files:** `backend/src/middlewares/noStore.middleware.js`, `backend/src/app.js`, `backend/tests/cacheHeaders.test.js`.
- **Dependencies:** none.
- **Acceptance criteria:** user, admin, cart, order, payment, wishlist, and coupon responses plus register/login/refresh set `Cache-Control: no-store` and `Pragma: no-cache`; public product responses stay cacheable.
- **Testing:** Supertest assertions for auth, profile, admin, cart, orders, wishlist, refresh, and the public catalogue.
- **Status:** `DONE` — added a `noStore` middleware and mounted it on the private route groups and auth endpoints. Every response from those groups now carries `Cache-Control: no-store` and `Pragma: no-cache`, including errors; `/api/products/*` and `/api/health` are untouched. Four Supertest cases assert the headers on register/login/refresh, profile/admin, cart/orders/wishlist, and confirm the public catalogue response is not marked no-store. Backend now at 403 tests; commit `3a93160`.

### PROD-FIX-14 — Bound frontend requests with a timeout
- **Priority:** P2
- **Module:** Frontend infrastructure
- **Objective:** Stop a stalled connection from leaving the UI pending indefinitely.
- **Likely files:** `frontend/src/lib/api.js`, `frontend/src/lib/api.test.js`, `frontend/.env.example`.
- **Dependencies:** AUTH-07.
- **Acceptance criteria:** requests abort after `VITE_API_TIMEOUT_MS` (default 15 s) with `ApiError` status `0` and a "Request timed out" message; a caller `AbortSignal` still wins; the refresh request is bounded the same way; timers are cleared after every outcome.
- **Testing:** fake-timer tests for timeout, caller abort, successful cleanup, the env override, and a stalled refresh.
- **Status:** `DONE` — `performRequest` now wraps every fetch in an `AbortController` with `VITE_API_TIMEOUT_MS` (default 15000 ms). A timeout surfaces as `ApiError` status `0` / "Request timed out"; a caller abort keeps its original `AbortError`; the timer and abort listener are cleared in `finally`. The refresh call uses the same default, so a stalled rotation cannot hang a burst of retries. Five tests cover timeout, caller abort, cleanup, the env override, and a stalled refresh; frontend now at 365 tests; commit `cd5c770`.

### ORDER-BE-06 — Let customers cancel their own unpaid order
- **Priority:** P2
- **Module:** Backend orders
- **Objective:** Give customers a safe self-service cancel for orders they no longer want.
- **Likely files:** `backend/src/services/order.service.js`, `backend/src/controllers/orders/cancelOrder.controller.js`, `backend/src/routes/order.route.js`, `backend/tests/orders.test.js`.
- **Dependencies:** ORDER-BE-05, AUTH-06.
- **Acceptance criteria:** `PATCH /api/orders/:id/cancel` cancels only the caller's order, only while it is `pending` and unpaid, restores stock exactly once, is idempotent on retry, and maps other customers' orders to `404` and invalid states to `409`.
- **Testing:** Supertest for success plus stock restoration, retry, another customer's order, paid order, processing order, missing auth, and malformed id.
- **Status:** `DONE` — added `cancelOwnOrder` to the order service and a `PATCH /api/orders/:id/cancel` route behind `authMiddleware`. The status flip is claimed in one conditional `findOneAndUpdate` scoped to the caller, `pending`, and not paid, so racing or repeated cancels cannot release stock twice; reserved stock is returned after the claim. Another customer's order returns `404`, paid or processing orders return `409`, and an already-cancelled order is an idempotent `200`. Five Supertest cases cover all of those paths; backend now at 413 tests; commit `4e3a91c`.

### ORDER-FE-05 — Add a cancel action to My Orders
- **Priority:** P2
- **Module:** Frontend orders
- **Objective:** Let customers cancel a pending unpaid order without contacting an admin.
- **Likely files:** `frontend/src/api/orders.js`, `frontend/src/hooks/useOrders.js`, `frontend/src/pages/MyOrders.jsx`, their tests.
- **Dependencies:** ORDER-BE-06.
- **Acceptance criteria:** the action appears only for `pending` unpaid orders, asks for confirmation before calling the endpoint, refreshes the list on success, and reports failures without losing the confirmation state.
- **Testing:** API helper and mutation coverage plus component tests for visibility, confirmation, keeping the order, success, and failure.
- **Status:** `DONE` — added `cancelOrder`, a `useCancelOrder` mutation that invalidates the order list, and an inline Cancel/Keep confirmation in the My Orders status cell. The action is hidden for delivered, cancelled, and paid orders. Four component tests and one hook test cover the confirmation flow, dismissing it, the error toast, eligibility rules, and list invalidation; frontend now at 381 tests; commit `767bb6e`.

### PAY-05 — Handle a payment that arrives after cancellation
- **Priority:** P2
- **Module:** Backend payments
- **Objective:** Never take money for an order that has already been cancelled.
- **Likely files:** `backend/src/controllers/payments/sslcommerzIpn.controller.js`, `backend/src/utils/logger.js`, `backend/tests/payments.ipn.test.js`.
- **Dependencies:** ORDER-BE-06, PAY-03.
- **Acceptance criteria:** a validated success callback for a cancelled order leaves the order cancelled and the payment unconfirmed, writes a structured warning naming the order and transaction, and still returns `200` so the gateway stops retrying.
- **Testing:** an IPN case for a cancelled order asserting the response, the unchanged order/payment state, and the warning line.
- **Status:** `DONE` — the paid-path `findOneAndUpdate` now also requires `status: { $ne: "cancelled" }`. When the update matches nothing, the handler re-reads the order: a still-uncancelled order keeps the existing "already confirmed" response, while a cancelled one returns `200` with "Payment received for a cancelled order" and logs a `payment_after_cancellation` warning (order id, transaction id, amount) for a manual refund. One IPN test covers the cancelled-order path, the unchanged payment state, and the warning; backend now at 418 tests; commit `27a74a9`. Removed by `PAY-09` on 2026-12-20.

### PAY-06 — Flag and track refunds for cancelled-order payments
- **Priority:** P2
- **Module:** Backend payments / admin orders
- **Objective:** Make money taken after cancellation visible and track its refund.
- **Likely files:** `backend/src/models/order.model.js`, `backend/src/services/order.service.js`, `backend/src/routes/order.route.js`, admin order page, their tests.
- **Dependencies:** PAY-05.
- **Acceptance criteria:** the order's payment gains `needsRefund` (default `false`) and `refundedAt`; a post-cancellation payment sets `needsRefund`; admin-only `PATCH /api/orders/:id/refund` records the refund and clears the flag; admin orders show a "Refund needed" badge and a "Mark refunded" action.
- **Testing:** backend tests for flagging and refund success/repeat/non-admin/unflagged/missing; frontend hook and table tests for the badge, success toast, and failure toast.
- **Status:** `DONE` — added `payment.needsRefund`/`payment.refundedAt`, set the flag in the cancelled-order IPN path, and exposed an admin-only `PATCH /api/orders/:id/refund` (`markOrderRefunded`) that moves the payment to `refunded`, stamps `refundedAt`, and clears the flag with a 409 when nothing is owed. The admin orders table shows a "Refund needed" badge and a "Mark refunded" button wired to a new `useRefundOrder` mutation. Three backend and two frontend tests plus a hook test cover it; backend 420 tests, frontend 384 tests; commit `100015b`. Removed by `PAY-09` on 2026-12-20.

### ORDER-FE-06 — Show the refund state on customer order views
- **Priority:** P2
- **Module:** Frontend orders
- **Objective:** Tell customers when a cancelled order still needs a refund or has been refunded.
- **Likely files:** `frontend/src/components/Orders/RefundBadge.jsx`, `frontend/src/pages/MyOrders.jsx`, `frontend/src/pages/OrderConfirmationPage.jsx`, their tests.
- **Dependencies:** PAY-06.
- **Acceptance criteria:** My Orders and the confirmation page show a "Refund pending" label when a cancelled order has `payment.needsRefund: true`, show a "Refunded" label when a cancelled order has `payment.status: "refunded"`, and show neither label for an ordinary cancelled order.
- **Testing:** component tests for both refund states on each page plus an ordinary cancelled order, and axe scans including the refund-pending state.
- **Status:** `DONE` — added a shared `RefundBadge` used by the My Orders status cell and the confirmation page's payment-status row. It renders "Refund pending" for cancelled orders flagged by `payment.needsRefund`, "Refunded" for cancelled orders with `payment.status: "refunded"`, and nothing otherwise. Four tests cover both labels on My Orders, both states on the confirmation page, the ordinary cancelled order, and axe scans including the refund-pending badge; frontend now at 388 tests; commit `587eea2`. Removed by `PAY-09` on 2026-12-20.

### ORDER-FE-07 — Show the coupon discount on order confirmation
- **Priority:** P2
- **Module:** Frontend orders
- **Objective:** Show the stored coupon discount and code in the confirmation summary so discounted totals add up for customers.
- **Likely files:** `frontend/src/pages/OrderConfirmationPage.jsx`, `frontend/src/pages/OrderConfirmationPage.test.jsx`.
- **Dependencies:** COUP-01, ORDER-FE-04.
- **Acceptance criteria:** the summary shows a `Discount (<CODE>)` row when `discountAmount > 0`, hides the row when there is no discount, and uses the existing price formatting.
- **Testing:** component tests for a discounted order (including the axe scan), an order without a discount, and existing summary coverage.
- **Status:** `DONE` — added a Discount row to `OrderConfirmationPage`'s price breakdown when `discountAmount > 0`, including `couponCode` in parentheses when present and formatting the amount with `formatPrice`. Two new tests cover a discounted order with an axe scan and an order without a discount; frontend now at 404 tests; commit `46f3211`.

### SEC-09 — Add date-range and admin filters to the audit log page
- **Priority:** P2
- **Module:** Frontend admin
- **Objective:** Let administrators narrow the audit trail by admin and date range.
- **Likely files:** `frontend/src/hooks/useAdminAuditLogs.js`, `frontend/src/pages/AdminAuditLogPage.jsx`, their tests.
- **Dependencies:** SEC-08.
- **Acceptance criteria:** the audit log page shows labelled Admin, From, and To controls; the admin selector is populated from the admin user list; applying or clearing filters resets to page 1 and sends `admin`, `from`, and `to` query parameters with ISO day bounds; an invalid date range shows an accessible error and makes no filtered request.
- **Testing:** hook test for forwarding filters, component tests for applying filters with page reset, invalid-range blocking, clearing filters, and axe accessibility.
- **Status:** `DONE` — extended `useAdminAuditLogs` with optional `admin`, `from`, and `to` arguments included in the query key and request; added labelled admin/date controls and Apply/Clear buttons to `AdminAuditLogPage`. The admin selector loads active admins through `useAdminUsers`, dates are sent as UTC start/end-of-day ISO bounds, applying or clearing resets to page 1, and an invalid range is blocked with a `role="alert"` message. Four new tests cover filter requests and page reset, invalid ranges, clearing filters, and hook forwarding; frontend now at 402 tests; commit `7765645`.

### SEC-08 — Add an admin audit log page
- **Priority:** P2
- **Module:** Frontend admin
- **Objective:** Give administrators a screen to review the persisted audit trail.
- **Likely files:** `frontend/src/api/admin.js`, `frontend/src/hooks/useAdminAuditLogs.js`, `frontend/src/lib/queryClient.js`, `frontend/src/pages/AdminAuditLogPage.jsx`, `frontend/src/App.jsx`, `frontend/src/components/Admin/AdminSidebar.jsx`, their tests.
- **Dependencies:** SEC-07.
- **Acceptance criteria:** an API helper and TanStack Query hook request `/admin/audit-logs` with `page`/`pageSize`; a lazy admin route and sidebar link render a newest-first table with time, admin name/email, method, path, and status; loading, error with retry, empty, and pagination states work accessibly.
- **Testing:** API helper and hook tests, component tests for loader/error/empty/rows/pagination/axe, and sidebar link/active-state tests.
- **Status:** `DONE` — added `getAdminAuditLogs`, `useAdminAuditLogs` (normalized `auditLogs`/pagination metadata with `keepPreviousData`), admin audit query keys, a lazy `/admin/audit-logs` route, and an "Audit Log" sidebar link with `FaHistory`. `AdminAuditLogPage` renders an accessible table with a screen-reader caption and `scope="col"` headers, falls back to "Unknown admin" for deleted admins, and paging uses Previous/Next buttons. Ten new frontend tests cover the API call, hook normalization/fallback, page states, paging, axe scans with rows, and sidebar link/active state; frontend now at 398 tests; commit `25e6e6e`.

### SEC-07 — Add an admin-only audit log listing endpoint
- **Priority:** P2
- **Module:** Backend security / observability
- **Objective:** Let administrators read stored audit entries without direct database access.
- **Likely files:** `backend/src/routes/admin.route.js`, `backend/src/controllers/admin/listAuditLogs.controller.js`, `backend/src/validator/adminAuditQuery.validator.js`, `backend/tests/audit.test.js`.
- **Dependencies:** SEC-06.
- **Acceptance criteria:** admin-only `GET /api/admin/audit-logs` returns entries newest-first with `page`/`pageSize` pagination and `total` metadata, optional `admin` and `from`/`to` date filters, and populated admin `name`/`email`; non-admins get `401`/`403` and invalid query values get `400`.
- **Testing:** Supertest for authentication/authorization, ordering and population, pagination, admin plus date-range filters, and malformed admin/date/pagination input.
- **Status:** `DONE` — added an admin-protected route, a Zod query validator (`page`, `pageSize`, `limit`, `admin`, `from`, `to`, range check), and a controller that queries newest-first with paginated metadata and populates only admin name/email. Five Supertest cases cover `401`/`403`, ordering/population/password exclusion, pagination, combined admin and date filters, and invalid filters; backend now at 427 tests; commit `400dc62`.

### SEC-06 — Persist the admin audit trail in MongoDB
- **Priority:** P2
- **Module:** Backend security / observability
- **Objective:** Keep an investigation trail for admin changes after logs rotate.
- **Likely files:** `backend/src/models/auditLog.model.js`, `backend/src/services/auditLog.service.js`, `backend/src/middlewares/adminAudit.middleware.js`, `backend/tests/audit.test.js`.
- **Dependencies:** SEC-05.
- **Acceptance criteria:** each audited admin mutation stores request id, admin id, method, sanitized path, status, and timestamp; indexes support newest-first and per-admin queries; persistence errors never fail the response and still emit the stdout audit line.
- **Testing:** backend tests for durable entries on admin writes and rejected input, no entries for reads or customer/anonymous writes, sanitized path storage, index definitions, and a failing persistence write that leaves the response and log line intact.
- **Status:** `DONE` — added an `AuditLog` model (`admin` ref, `requestId`, `method`, `path`, `status`, `createdAt`) with `{ createdAt: -1 }` and `{ admin: 1, createdAt: -1 }` indexes, plus a `recordAdminAction` service called best-effort from `adminAudit` after the stdout line. The middleware now sanitizes the path before both records, and a persistence failure logs an `audit_persist_failed` entry without affecting the completed response. Two new Supertest cases plus expanded assertions cover durable admin/error entries, silent reads and customer writes, query-string stripping, index definitions, and write-failure resilience; backend now at 422 tests; commit `929bc1b`.

### SEC-05 — Audit administrative changes
- **Priority:** P2
- **Module:** Backend security / observability
- **Objective:** Leave a trace of every state-changing admin action.
- **Likely files:** `backend/src/middlewares/adminAudit.middleware.js`, `backend/src/utils/auditLog.js`, `backend/src/app.js`, `backend/tests/audit.test.js`.
- **Dependencies:** MON-01.
- **Acceptance criteria:** admin `POST`/`PUT`/`PATCH`/`DELETE` requests produce one structured `audit` line with the admin id, request id, method, sanitized path, and status; reads and customer/anonymous requests stay silent; query strings never reach the log.
- **Testing:** log-capture Supertest for an admin create, a rejected admin payload, a read, a customer mutation, an anonymous mutation, and a query-string scrub.
- **Status:** `DONE` — added an `adminAudit` middleware mounted on `/api/admin`, `/api/products`, and `/api/orders` before their routers. It waits for the response to finish and logs one JSON `level: "audit"` line when the caller is an authenticated admin, using the existing `sanitizePath`. Reads, failed auth, and customer mutations are not audited. Four Supertest cases cover an admin create, a rejected admin payload, reads, customer/anonymous mutations, and query-string stripping; backend now at 417 tests; commit `cd37518`.

### MON-01 — Error logging
- **Priority:** P2
- **Module:** Observability
- **Objective:** Centralized error logging without secrets; request ids.
- **Likely files:** `backend/src/middlewares/`, `utils/`.
- **Dependencies:** SEC-02.
- **Acceptance criteria:** errors are traceable; no sensitive data logged.
- **Testing:** log-capture tests.
- **Status:** `DONE` — every request now gets a server-generated UUID (`x-request-id` response header, inbound values ignored) used by a structured JSON request log and by a centralized error middleware that logs unexpected 5xx failures once with request id, method, path, status, name, message, and stack. Logs omit query strings, headers, cookies, and bodies so passwords/tokens never leak, and client errors stay unlogged; 5 log-capture tests cover id uniqueness, spoofing, request-log shape, error-log shape, and the 4xx path; backend now at 369 tests; commit `29bde91`.

### MON-02 — Document a log aggregation and alerting baseline
- **Priority:** P2
- **Module:** Observability / deployment
- **Objective:** Give deployers a credential-free baseline for shipping structured logs to an aggregator and alerting on failures.
- **Likely files:** `README.md`, `backend/.env.example` (only if optional variables are added), `progress.md`, `TASKS.md`.
- **Dependencies:** MON-01, DEPLOY-01.
- **Acceptance criteria:** README documents forwarding the existing single-line JSON stdout logs, correlating entries with `x-request-id`, and alerting on 5xx/error spikes, health-check failures, and rate-limit anomalies without hardcoding a provider or committing secrets; any optional environment variables are documented in `.env.example`; existing log shape and tests remain unchanged.
- **Testing:** documentation review plus existing backend logging tests and lint.
- **Status:** `DONE` — documented a provider-neutral aggregation and alerting baseline in `README.md`: forward both stdout/stderr JSON lines, preserve collector ingest timestamps, keep raw lifecycle lines, use the existing `LOG_REQUESTS` toggle (no new env vars), correlate request/error/audit lines with `x-request-id` (and deduplicate error vs completed-request counts), alert on 5xx/error spikes, health-check failures, rate-limit anomalies, and operational events, and store collector credentials outside the repo. Existing log shape/tests are unchanged; backend 574 tests (51 files) and lint pass; commit `f6fcbb5`.

### CAT-01 — Add facet counts to catalogue filters
- **Priority:** P2
- **Module:** Catalog depth / frontend filter sidebar
- **Objective:** Show how many published products match each catalogue filter option without breaking the active filter selections.
- **Likely files:** `backend/src/services/productQuery.service.js`, `backend/src/controllers/products/getProductFacets.controller.js`, `backend/src/routes/product.route.js`, `backend/tests/products.test.js`, `frontend/src/api/products.js`, `frontend/src/hooks/useProducts.js`, `frontend/src/lib/productQuery.js`, `frontend/src/lib/queryClient.js`, `frontend/src/pages/CollectionPage.jsx`, `frontend/src/components/Products/FilterSidebar.jsx`, tests, `docs/API.md`, `README.md`.
- **Dependencies:** PROD-FIX-01, DOC-04.
- **Acceptance criteria:** `GET /api/products/facets` is public and returns deterministic `{ categories, genders, colors, sizes, brands }` option/count arrays for published products using the same filter/search/price parameters as `all-products`; each facet ignores its own filter while applying the others; malformed price bounds reuse the catalogue `400` errors; the collection page fetches facets without paging/sorting and passes them to the sidebar; counts are visible and exposed in accessible labels; selected URL filters stay visible with count `0` when omitted by the response; the sidebar still falls back to its default options if facets fail.
- **Testing:** backend Supertest coverage for published-only counts, disjunctive exclusions, empty matches, collection/search/price filters, validation, and safe 500 handling; frontend API/query/hook/format/component/page tests plus axe; full backend and frontend coverage, lint, and production build.
- **Status:** `DONE` — extracted the shared published-product filter into `productQuery.service.js`, added public `GET /api/products/facets` using a single MongoDB aggregation with per-facet pipelines, and wired `useProductFacets`/`buildFacetQuery` into `CollectionPage` and `FilterSidebar`. Counts render next to options and in accessible labels (singular/plural), selected URL filters remain visible with count `0`, and the sidebar falls back to defaults if facets are unavailable. Backend now at 581 tests (51 files), frontend at 498 tests (72 files); both lint, coverage thresholds, and the production build pass; commit `b1aa809`.

### DARK-01 — Add persisted light/dark/system theme toggle
- **Priority:** P2
- **Module:** Frontend theming / shell polish
- **Objective:** Wire the existing `next-themes` dependency so customers and admins can choose light, dark, or system theme with no light flash on reload.
- **Likely files:** `frontend/src/main.jsx`, `frontend/index.html`, `frontend/src/components/Common/ThemeToggle.jsx`, `frontend/src/components/Common/Navbar.jsx`, `frontend/src/components/Admin/AdminSidebar.jsx`, `frontend/src/index.css`, `frontend/src/components/Common/SkipLink.jsx`, `frontend/src/test/setup.js`, `frontend/src/test/contrast.test.js`, tests, `README.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** A11Y-06.
- **Acceptance criteria:** the app defaults to the system preference, persists `system`/`light`/`dark` under the `theme` localStorage key, and applies the `dark` class plus `color-scheme` before first paint; both storefront and admin shells expose an accessible icon button that cycles system → light → dark with a descriptive label; the dark palette keeps semantic and mapped legacy surfaces/text/borders/placeholders/badges readable (WCAG AA contrast); skip-link focus styling uses semantic tokens; existing components continue to render in tests without a provider.
- **Testing:** component tests for cycling, storage, stored/system dark application, provider-less rendering, shell integration, and the prepaint script; automated dark token/badge contrast checks and compatibility-selector assertions; full frontend test suite, coverage thresholds, lint, and production build.
- **Status:** `DONE` — wrapped the app in `next-themes` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`, `enableColorScheme`, `storageKey="theme"`), added the prepaint script to `frontend/index.html`, and added `ThemeToggle` to the storefront navbar and admin sidebar. Expanded the dark tokens and added a documented dark-mode compatibility layer for legacy light-surface utilities (including placeholders, borders, hover states, and tinted badges) plus semantic skip-link focus styles. Added 9 tests covering system/light/dark cycling, persistence, document `dark` class/color scheme, system dark preference, provider-less rendering, shell integration, prepaint handling, and dark token/badge contrast; frontend now at 507 tests (73 files), lint and production build pass, coverage thresholds pass (89.06% statements / 89.55% lines); commit `1935c66`.

### SEC-01 — Remediate frontend dependency vulnerabilities
- **Priority:** P1
- **Module:** Frontend dependencies / security
- **Objective:** Clear critical and high frontend dependency advisories (including React Router open redirects/XSS, PostCSS, Cross-Spawn, and Zod memory exhaustion) while keeping the application's routing and forms behavior intact.
- **Likely files:** `frontend/package.json`, `frontend/package-lock.json`, `frontend/src/pages/AdminEditProductPage.jsx`, `frontend/src/pages/AdminCouponFormPage.jsx`, `README.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** None.
- **Acceptance criteria:** `cd frontend && npm audit` reports 0 vulnerabilities; `npm ci` succeeds from the committed lockfile; React Router 7, Zod 4, React Hook Form 7.94, and `@hookform/resolvers` 7.0.22 are wired with equivalent validation/error messages; the transitive `glob` used by Tailwind's sucrase CLI is patched; all frontend tests, coverage thresholds, lint, and the production build pass.
- **Testing:** `npm ci`, `npm run lint`, `npm test`, `npm run test:coverage`, `npm run build`, and `npm audit`; existing page tests cover required-field, numeric, negative-value, and percentage-cap validation messages after the Zod 4 migration.
- **Status:** `DONE` — refreshed the lockfile via `npm audit fix` (resolving the critical `cross-spawn` advisory and high transitive findings), upgraded `react-router-dom` 6.30.6 → 7.18.8, `zod` 3.25.76 → 4.6.7, `react-hook-form` 7.54.2 → 7.94.0, and `@hookform/resolvers` 4.1.3 → 7.0.22, and adapted the product/coupon numeric schemas to Zod 4's unified `error` callback so validation messages stay unchanged. Added a `glob ^14.0.6` override for Tailwind/sucrase's CLI dependency. `npm audit` now reports 0 vulnerabilities, `npm ci` succeeds cleanly, and frontend lint, build, 507 tests (73 files), and coverage thresholds (88.98% statements / 89.47% lines) pass; commit `35287a0`.

### AUTH-15 — Harden refresh session rotation and email validation parity
- **Priority:** P2
- **Module:** Backend auth / users
- **Objective:** Prevent concurrent reuse of a refresh token from issuing multiple successors and keep Mongoose email validation aligned with the Zod API contract.
- **Likely files:** `backend/src/utils/authSession.js`, `backend/src/controllers/user.controller.js`, `backend/src/models/user.model.js`, `backend/tests/refresh-token.test.js`, `backend/tests/auth.test.js`, `docs/API.md`.
- **Dependencies:** AUTH-06.
- **Acceptance criteria:** refresh rotation atomically consumes an unexpired token and writes its replacement in one conditional update, so only one concurrent presenter succeeds and the rest receive `401`; expired sessions are pruned without affecting a successful rotation; valid plus-tagged and long-TLD emails accepted by Zod also pass model validation.
- **Testing:** Supertest concurrency test presenting one refresh cookie twice, plus register/login coverage for plus-tagged emails with a long TLD; full backend coverage and lint.
- **Status:** `DONE` — replaced read-then-save rotation with a single conditional pipeline update in `prepareRefreshRotation`, pruned expired sessions on rejection, and removed the unused legacy rotation helper. Updated the user email regex to match the API's non-whitespace local/domain rule. Two new backend tests cover concurrent refresh replay and plus-tagged long-TLD registration/login; backend now at 591 tests (51 files), coverage thresholds and lint pass; commit `5ff0740`.

### PROD-FIX-17 — Complete product payload validation and SEO metadata handling
- **Priority:** P2
- **Module:** Backend products
- **Objective:** Enforce authoritative product payload rules and expose the product model's existing SEO metadata fields through create/edit.
- **Likely files:** `backend/src/validator/productSchema.validator.js`, `backend/tests/products.test.js`, `docs/API.md`.
- **Dependencies:** PROD-FIX-15, PROD-FIX-16.
- **Acceptance criteria:** product create/edit trims required and optional text, rejects blank required values and blank size/color entries, requires positive price and optional discount price > 0 with discount ≤ price, validates whole-number stock ≥ 0, persists `metaTitle`/`metaDescription`/`metaKeywords`, and continues to ignore client-supplied owner while preserving owner on edit.
- **Testing:** Supertest coverage for metadata create/edit persistence, trimmed fields and ignored owner spoofing, invalid prices/discount/stock/list values, plus the existing product suite, full backend coverage, lint, and production audit.
- **Status:** `DONE` — strengthened `productSchema` with trimmed text/list validation, positive price and discount checks, discount ≤ price refinement, integer stock validation, and optional SEO metadata fields already present on the product model. Added eight tests covering metadata persistence on create/edit, owner spoofing protection, trimming, and invalid numeric/blank-list payloads; backend now at 591 tests (51 files), coverage thresholds (96.08% statements / 96.09% lines), lint, and production audit pass; commit `096ff72`.

### ORDER-BE-07 — Make order and payment state transitions atomic
- **Priority:** P2
- **Module:** Backend orders / payments
- **Objective:** Prevent concurrent cancellation and failed-payment callbacks from double-restoring stock, sending duplicate status emails, or overwriting a paid payment record.
- **Likely files:** `backend/src/services/order.service.js`, `backend/src/controllers/payments/sslcommerzIpn.controller.js`, `backend/tests/orders.test.js`, `backend/tests/payments.ipn.test.js`, `backend/tests/order-notifications.test.js`, `docs/API.md`.
- **Dependencies:** ORDER-BE-06, PAY-06, NOTIFY-02.
- **Acceptance criteria:** admin status transitions are claimed atomically against the observed status and retry on concurrent changes; customer/admin/failed-payment cancellation paths share one atomic stock-restoration claim so reserved stock is returned exactly once; failed-payment callbacks atomically mark payment failed without overwriting `paid` and only one callback can cancel the order, restore stock, and send the cancellation email.
- **Testing:** API concurrency tests racing two admin cancellations, customer/admin cancellations, duplicate failure IPNs, and failed-payment notification races; direct service check that the failure transition ignores paid orders; full backend coverage, lint, and production audit.
- **Status:** `DONE` — added an atomic stock-restoration claim in `order.service.js` and replaced read-modify-save admin status writes with conditional status transitions and bounded retries; customer cancellation, admin cancellation, and failed-payment cancellation now share the same single-restore path. Added `failOrderPaymentWithResult` and wired the SSLCommerz IPN failure branch to it so failed callbacks never overwrite paid orders and only the winning cancellation transition sends email/restores stock. Five new tests cover racing admin cancels, racing customer/admin cancels, racing failure callbacks (including one cancellation email), and paid-payment protection; backend now at 596 tests (51 files), coverage thresholds (95.89% statements / 95.89% lines), lint, and production audit pass; commit `f5d8771`. The payment-specific failure helpers were later removed by `PAY-09`; the atomic order status and stock-restoration behavior remains.

### ORDER-BE-08 — Make checkout claim the cart atomically
- **Priority:** P2
- **Module:** Backend cart / orders
- **Objective:** Prevent concurrent `POST /api/orders` requests for the same cart from both creating orders or reserving stock twice.
- **Likely files:** `backend/src/models/cart.model.js`, `backend/src/services/cart.service.js`, `backend/src/services/order.service.js`, `backend/tests/orders.test.js`, `docs/API.md`.
- **Dependencies:** ORDER-BE-07.
- **Acceptance criteria:** a cart can be claimed by only one checkout at a time via a hidden, expiring lock; a concurrent checkout receives `409`; expired claims can be reclaimed; successful checkout atomically empties the cart and releases its own claim; failed reservation/order/cart finalization rolls back the order and stock and releases the claim for retry; claim fields never appear in cart API responses.
- **Testing:** API tests for active-claim rejection, expired-claim recovery, concurrent checkout submissions creating one order/decrement, and simulated order-write failure releasing stock and claim for a successful retry; full backend coverage, lint, and production audit.
- **Status:** `DONE` — added hidden `checkoutLockToken`/`checkoutLockExpiresAt` fields with a two-minute TTL and atomic claim/release/clear helpers in `cart.service.js`. `createOrderFromCart` now claims the cart before reserving stock, atomically clears the cart with the matching claim token, and rolls back the order, reservation, and claim on failure. Four new tests cover active/expired claims, racing checkouts, and failure recovery; backend now at 600 tests (51 files), coverage thresholds (95.83% statements / 95.83% lines), lint, and production audit pass; commit `b5a1b28`.

### PAY-07 — Prevent duplicate active payment sessions
- **Priority:** P2
- **Module:** Backend payments
- **Objective:** Ensure concurrent or repeated `POST /api/payments/session` requests cannot create multiple gateway sessions or overwrite `payment.transactionId` and orphan an earlier session from IPN lookup.
- **Likely files:** `backend/src/models/order.model.js`, `backend/src/services/paymentSession.service.js`, `backend/src/controllers/payments/createPaymentSession.controller.js`, `backend/tests/payments.test.js`, `docs/API.md`.
- **Dependencies:** PAY-02, PAY-03.
- **Acceptance criteria:** a stored pending session is reused on repeat requests without calling SSLCommerz again; concurrent creation attempts use an atomic hidden expiring claim so only one provider call happens and the loser gets `409`; expired claims are reclaimable; provider failures/interrupted writes release the claim with no session fields persisted; existing partial/legacy or failed-payment session fields are rejected rather than overwritten; an order cancelled while creating the session does not persist it; hidden lock fields are never exposed.
- **Testing:** API tests for repeat reuse, active-claim conflict, expired-claim recovery, provider-failure retry, cancellation during provider creation, partial/failed legacy fields, and persisted transaction/reference/gateway fields; full backend coverage, lint, and production audit.
- **Status:** `DONE` — added `payment.gatewayUrl` plus hidden `paymentSessionLockToken`/`paymentSessionLockExpiresAt` on orders, and a new `paymentSession.service.js` with single-flight claim/release, conditional persistence, stored-session reuse, and conflict resolution. The controller now delegates to `startPaymentSession`. Six new tests cover reuse, legacy/failed session refusal, concurrent requests calling the provider once, expired-claim recovery, cancellation during creation, and provider-failure retry; backend now at 606 tests (51 files), coverage thresholds (95.65% statements / 95.65% lines), lint, and production audit pass; commit `d860a91`. Removed by `PAY-09` on 2026-12-20.

### PAY-08 — Require a matching store id on every IPN callback
- **Priority:** P2
- **Module:** Backend payments
- **Objective:** Prevent missing-store or cross-store callbacks from marking payments, cancelling orders, restoring stock, or triggering notifications.
- **Likely files:** `backend/src/validator/sslcommerzIpn.validator.js`, `backend/src/controllers/payments/sslcommerzIpn.controller.js`, `backend/tests/payments.ipn.test.js`, `docs/API.md`.
- **Dependencies:** PAY-03, PAY-07.
- **Acceptance criteria:** `store_id` is required and non-blank for every IPN callback; callbacks with a missing/blank or different `store_id` return `400` before any payment, order, stock, or email change; the requirement covers success and failure notifications.
- **Testing:** Supertest cases for missing `store_id` on success and failure callbacks and a mismatched store on failure, asserting unchanged payment/order state, unchanged reserved stock, and no validation call; full backend coverage, lint, and production audit.
- **Status:** `DONE` — made `store_id` a required trimmed non-empty string in the IPN schema and replaced the optional conditional check with strict equality against the configured store id. Three new tests cover missing store ids on success/failure and wrong-store failure callbacks with order/stock state assertions; backend now at 609 tests (51 files), coverage thresholds (95.65% statements / 95.65% lines), lint, and production audit pass; commit `9ac49cf`. Removed by `PAY-09` on 2026-12-20.

### ORDER-BE-09 — Make cart mutations atomic
- **Priority:** P2
- **Module:** Backend cart
- **Objective:** Prevent concurrent cart add, quantity-update, remove, clear, and login-merge operations from overwriting lines, losing items, exceeding stock, duplicating merges, or creating duplicate carts.
- **Likely files:** `backend/src/models/cart.model.js`, `backend/src/services/cart.service.js`, `backend/src/controllers/cart/*`, `backend/tests/cart.test.js`, `backend/tests/indexes.test.js`, `docs/API.md`.
- **Dependencies:** ORDER-BE-08.
- **Acceptance criteria:** unique sparse cart owner indexes guarantee one cart per owner under concurrent first requests; line mutations use targeted atomic updates so concurrent operations preserve each other's changes; line increments enforce stock without duplication; repricing is revision-checked and retries rather than overwriting newer mutations; login merge uses an expiring hidden claim so guest lines apply once while concurrent user-cart mutations survive and active-merge mutations return `409`; hidden internal fields never leak in responses.
- **Testing:** integration concurrency tests for repeated same-variant adds, stock-exceeding races, distinct-variant adds, mixed add/update/remove races, hidden-field absence, expired/active merge claims, and merge-vs-add races; index assertions; full backend coverage, lint, and production audit.
- **Status:** `DONE` — added hidden `cartRevision`, `mergeLockToken`, and `mergeLockExpiresAt` fields and unique sparse `user`/`guestId` cart indexes. Rewrote cart creation as an upsert with duplicate-key recovery, replaced whole-document saves with conditional positional `$inc`/`$set`/`$pull`/`$push` mutations, added revision-checked `refreshCart` repricing with bounded retries, and implemented a two-minute single-flight login merge claim with stock-capped line merging and adoption race handling. Eight new cart integration tests and updated index assertions cover concurrent mutations, stock caps, hidden fields, expired/active claims, and merge-vs-add races; backend now at 617 tests (51 files), coverage thresholds (94.7% statements / 86.43% branches / 97.42% functions / 94.67% lines), lint, and production audit pass; commit `e29b400`.

### SEC-02 — Remediate backend dev-tooling dependency advisories
- **Priority:** P2
- **Module:** Backend dev dependencies / security
- **Objective:** Clear the two moderate backend `npm audit` advisories in the dev-only `nodemon`/`minimatch` chain without breaking the dev server or relying on the gitignored local lockfile.
- **Likely files:** `backend/package.json`, `backend/package-lock.json` if it should be tracked, `README.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** SEC-01.
- **Acceptance criteria:** `cd backend && npm audit` reports 0 vulnerabilities from a clean install, `npm run dev` still starts with file watching, and backend lint, tests, coverage thresholds, and the index/smoke scripts pass. Any fix must live in tracked configuration because `backend/.gitignore` excludes `package-lock.json` and CI runs `npm install`.
- **Testing:** clean-install `npm audit`, `npm run lint`, `npm test`, `npm run test:coverage`, and a brief dev-server startup check.
- **Status:** `DONE` — added a scoped `overrides` entry in `backend/package.json` pinning `nodemon`'s transitive `minimatch` to `^11.0.8` (resolved to `11.0.19`) so fresh installs stay clean without tracking the gitignored lockfile. A clean install (`node_modules`/`package-lock.json` removed, then `npm install`) reports 0 audit vulnerabilities; `nodemon 3.1.14` starts and restarts on file changes; backend lint, 617 tests (51 files), coverage thresholds (94.7% statements / 86.43% branches / 97.42% functions / 94.67% lines), `npm run smoke`, and `npm run db:indexes` pass; commit `bef0a3e`.

---

## Phase 9 — Email notification backlog

These tasks complete the Resend integration started by NOTIFY-01.

### AUTH-12 — Email verification with resend endpoint
- **Priority:** P2
- **Module:** Authentication / email verification
- **Objective:** Let customers verify their email address and request a fresh verification email.
- **Likely files:** `backend/src/models/user.model.js`, `backend/src/services/emailVerification.service.js`, `backend/src/controllers/user.controller.js`, `backend/src/routes/user.route.js`, `backend/src/validator/userSchema.validator.js`, `backend/tests/email-verification.test.js`, `docs/API.md`.
- **Dependencies:** NOTIFY-01.
- **Acceptance criteria:** users gain `emailVerified` (default `false`) and a hashed single-use verification token with expiry (24h); registration sends a Resend verification email best-effort without failing the response; `POST /api/users/verify-email` marks the matching unexpired token as verified and clears it; an authenticated `POST /api/users/resend-verification` invalidates the previous token, saves a new one, and resends; both endpoints are rate-limited and reveal no account-existence details; tokens are never stored or logged in plain text.
- **Testing:** Supertest with mocked email delivery for registration send, verify success/expired/reused/invalid token, resend invalidation and new token, unauthenticated resend rejection, and email-service failure tolerance; full backend coverage/lint.
- **Status:** `DONE` — added `emailVerified`, select-hidden hashed verification token hash/expiry with a sparse index, a 24-hour single-use token service, best-effort Resend delivery on registration, `POST /api/users/verify-email`, authenticated `POST /api/users/resend-verification`, both behind the auth rate limiter, and generic non-enumerating responses. 12 new tests cover registration delivery/failure tolerance, verify success/expired/reused/invalid/missing token, resend invalidation/verified no-op/failure, and rate limiting; backend now at 538 tests (46 files). Commit `7463d5b`.

### AUTH-13 — Password reset request, confirm, and resend
- **Priority:** P2
- **Module:** Authentication / password reset
- **Objective:** Let customers request a reset link, resend it by repeating the request, and set a new password from the emailed link.
- **Likely files:** `backend/src/models/user.model.js`, `backend/src/services/passwordReset.service.js`, `backend/src/controllers/user.controller.js`, `backend/src/routes/user.route.js`, `backend/src/validator/userSchema.validator.js`, `backend/tests/password-reset.test.js`, `docs/API.md`.
- **Dependencies:** NOTIFY-01, AUTH-11.
- **Acceptance criteria:** `POST /api/users/forgot-password` always returns the same generic `200` response for known and unknown emails, stores only a hashed single-use reset token with expiry (30 minutes), invalidates any previous token, and sends the reset email via Resend; repeating the request resends/replaces the token; `POST /api/users/reset-password` validates the token and new password, updates the hash, clears every refresh session, increments `tokenVersion` to reject existing access tokens, and consumes the token; rate-limited; no tokens logged.
- **Testing:** Supertest with mocked email delivery for known/unknown email non-enumeration, token replacement on resend, successful reset plus old-token rejection, expired/reused/invalid tokens, weak-password validation, and session revocation; full backend coverage/lint.
- **Status:** `DONE` — added select-hidden SHA-256 reset-token hash/expiry fields with a sparse index, `backend/src/services/passwordReset.service.js` (30-minute single-use token, link builder, atomic consume-and-update, best-effort Resend delivery), `POST /api/users/forgot-password` with a generic non-enumerating `200` and token replacement on repeat, and `POST /api/users/reset-password` with validation, session/cookie clearing, `tokenVersion` increment, and a generic invalid/expired/reused-token error. Both routes use the auth rate limiter and delivery failures log only event/type/userId. 9 new tests cover known/unknown emails, token hashing/expiry/replacement, delivery failure tolerance, reset/session revocation, expired/reused/invalid tokens, weak-password validation, and rate limiting; backend now at 547 tests (48 files). Commit `ab7a20a`.

### NOTIFY-02 — Send order confirmation and status emails
- **Priority:** P2
- **Module:** Orders / notifications
- **Objective:** Notify customers transactionally when an order is placed and when its status changes.
- **Likely files:** `backend/src/services/orderNotification.service.js`, `backend/src/services/order.service.js`, `backend/src/controllers/orders/*`, `backend/src/controllers/payments/sslcommerzIpn.controller.js`, tests, `README.md`.
- **Dependencies:** NOTIFY-01, ORDER-03, PAY-03.
- **Acceptance criteria:** creating an order sends an order-confirmation email best-effort (failures are logged and never fail or roll back the order); admin status transitions and customer cancellation send the matching status email only when the status actually changes; payment confirmation/failure handling stays consistent; notification delivery is injectable and does not send duplicates for idempotent retries.
- **Testing:** service/controller tests with mocked email transport for confirmation, each status transition, cancellation, no-op repeated transitions, and email failure tolerance; full backend coverage/lint.
- **Status:** `DONE` — added `backend/src/services/orderNotification.service.js` with injectable senders, customer resolution, a `/orders/:id/confirmation` link, and secret-free failure logging. Order creation sends a confirmation; admin transitions and customer cancellation send status updates only on real changes; duplicate/no-op retries send nothing; payment-specific notification paths were removed with SSLCommerz by `PAY-09`. Delivery failures never fail or roll back an order. The original 13 tests covered confirmation payload/failure tolerance, all status transitions, no-op retries, ownership rejection, URL building, injection, and missing recipients (payment/IPN notification cases were later removed by `PAY-09`); backend now at 560 tests (50 files). Commit `ff4dcb0`.

### AUTH-14 — Frontend verification and password-reset screens
- **Priority:** P2
- **Module:** Frontend authentication
- **Objective:** Give customers UI for email verification, resending verification, forgot password, and setting a new password.
- **Likely files:** `frontend/src/api/users.js`, `frontend/src/store/authStore.js`, `frontend/src/pages/{VerifyEmailPage,ForgotPasswordPage,ResetPasswordPage}.jsx`, login/register/profile pages, `frontend/src/App.jsx`, tests.
- **Dependencies:** AUTH-12, AUTH-13.
- **Acceptance criteria:** login exposes a "Forgot password?" link; register/reset/verification pages show loading, success, and error states with accessible labels and axe-clean markup; the forgot-password page reuses the login page layout, spacing, and visual style; reset-password reads the token from the URL and posts it with the new password; verify-email reads the token and confirms; profile shows verification status and a resend action when unverified.
- **Testing:** component/store/API tests for each screen and flow, including success, validation, server error, and axe scans; full frontend coverage, lint, and production build.
- **Status:** `DONE` — added API helpers for verify/resend/forgot/reset, a login-page "Forgot password?" link, a forgot-password page matching the login page layout, reset-password and verify-email pages reading tokens from the URL, and profile verification status with a resend action. 34 new frontend tests cover API calls, validation, loading, success, server-error, missing-token, strict-mode no-duplicate verification, resend states, route wiring, and axe scans; frontend now at 478 tests (71 files), lint clean, coverage thresholds passed, production build succeeds.

### DEPLOY-08 — Add a safe index-creation script
- **Priority:** P2
- **Module:** Backend deployment / database
- **Objective:** Give deployers a repeatable release command that creates declared MongoDB indexes without dropping existing ones.
- **Likely files:** `backend/scripts/create-indexes.js`, `backend/package.json`, `backend/tests/createIndexes.test.js`, `README.md`, `docs/API.md`.
- **Dependencies:** DB-02, DEPLOY-01.
- **Acceptance criteria:** `npm run db:indexes` connects using `MONGO_URI`, calls `createIndexes()` for every model (never `syncIndexes()`), prints a secret-free per-model summary, exits non-zero with a clear error on connection/index failure, and disconnects cleanly; README documents it as the safe release step and warns `syncIndexes()` drops undeclared indexes.
- **Testing:** unit tests with injected models/connection for success, empty model lists, and failure/disconnect paths, plus a script-level check where practical; full backend coverage/lint.
- **Status:** `DONE` — added `backend/scripts/create-indexes.js` and `npm run db:indexes`. It connects with `MONGO_URI`, calls `createIndexes()` for all 8 models (never `syncIndexes()`), logs a secret-free per-model/index summary, redacts credentials from errors, exits non-zero on connection/index/disconnect failures, and always disconnects. 14 new tests cover injected success, empty-model, connection/index/disconnect failure paths, secret redaction, CLI exit codes, and real in-memory MongoDB index creation and connection failure; backend now at 574 tests (51 files), coverage thresholds pass, and lint is clean. Commit `28b1495`.

### DEPLOY-10 — Add Docker images and a Render Blueprint with a health-ping cron
- **Priority:** P2
- **Module:** Deployment / operations
- **Objective:** Provide reproducible production container images for both apps and a Render Blueprint that deploys the API, frontend, and a cron job that pings the API every 14 minutes.
- **Likely files:** `backend/Dockerfile`, `backend/.dockerignore`, `frontend/Dockerfile`, `frontend/nginx.conf.template`, `frontend/.dockerignore`, `render.yaml`, `backend/scripts/smoke-check.js`, `backend/tests/smokeCheck.test.js`, `README.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** DEPLOY-01, DEPLOY-04, DEPLOY-08.
- **Acceptance criteria:** backend Docker image installs runtime dependencies on Node 22 Alpine, runs as non-root on port `10000`, and starts `src/index.js`; frontend image builds Vite with `VITE_API_URL` or `API_HOST`, serves the SPA from unprivileged nginx on port `10000` with history fallback; `render.yaml` defines `atoz-api`, `atoz-web`, and an `atoz-health-ping` Docker cron on `*/14 * * * *` running `node scripts/smoke-check.js` with the API hostname wired via `fromService`; secrets use `sync: false`/`generateValue`; README documents Docker commands, Blueprint deployment, the complete environment-variable list, and cron/free-plan caveats; smoke-check supports `BACKEND_HOSTNAME` with tests.
- **Testing:** backend smoke-check tests plus full backend coverage/lint, frontend coverage/lint/build with both `VITE_API_URL` and `API_HOST` derivation, YAML and Render Blueprint JSON-schema validation of `render.yaml`, local simulation of the production dependency install and app import, and diff review. Note: no Docker daemon is available in this environment, so live `docker build` could not be run.
- **Status:** `DONE` — added production Dockerfiles, `.dockerignore` files, nginx SPA config, and the Render Blueprint (`atoz-api`, `atoz-web`, `atoz-health-ping`; superseded for Render by the single-service monolith in `DEPLOY-12`, while the Dockerfiles remain as an alternative topology). Extended `backend/scripts/smoke-check.js` with `resolveApiUrl()` so `BACKEND_HOSTNAME` maps to `https://<host>/api`. Added validated `COOKIE_SAME_SITE` support (default `strict`) and fail-fast validation; `DEPLOY-11` later made browser requests same-origin through the frontend nginx proxy so the Blueprint uses `strict`. Verified backend lint and coverage (625 tests/52 files), frontend lint and coverage (507 tests/73 files), production builds with explicit `VITE_API_URL` and derived `API_HOST` (baked URL confirmed in `dist`), missing-build-arg failure, YAML parsing and Render Blueprint JSON-schema validation, and a clean `npm install --omit=dev` app import. Commits `0b00109` and `471575a`.

### DEPLOY-11 — Proxy API requests through the frontend nginx container
- **Priority:** P2
- **Module:** Deployment / operations
- **Objective:** Serve the SPA and `/api/*` from one origin so auth cookies are first-party and work in browsers that block third-party cookies.
- **Likely files:** `frontend/Dockerfile`, `frontend/nginx.conf.template`, `render.yaml`, `README.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** DEPLOY-10.
- **Acceptance criteria:** the frontend nginx container templates its config from `API_SCHEME` and `API_HOST` at startup, proxies `/api/*` to the backend with Host/forwarded headers and SNI, keeps SPA fallback and asset caching, resolves the API hostname at request time so startup does not depend on backend DNS, the Render Blueprint builds the frontend with `VITE_API_URL=/api` and wires `API_HOST`/`API_SCHEME`, and the API keeps `COOKIE_SAME_SITE=strict`.
- **Testing:** render the nginx template with envsubst, validate it with `nginx -t`, run a local nginx functional test against a dummy upstream (proxy path/Host, SPA fallback, asset/index cache headers), verify the Vite build bakes `/api` and no absolute API host, validate `render.yaml` against the Render schema, and run frontend lint/tests/build.
- **Status:** `DONE` — replaced `nginx.conf` with `nginx.conf.template`; the unprivileged nginx entrypoint injects `NGINX_LOCAL_RESOLVERS`, `API_SCHEME`, and `API_HOST`, and proxies `/api/` with `proxy_ssl_server_name`/`proxy_ssl_name`. Updated the frontend Dockerfile build fallback to `VITE_API_URL=/api`, and the Render Blueprint to set `VITE_API_URL=/api`, `API_SCHEME=https`, `API_HOST` from the API service, and `COOKIE_SAME_SITE=strict`. Verified template rendering and `nginx -t` using an extracted Ubuntu nginx binary, functional local nginx proxy/SPA/cache checks, Vite build with `/api` and no absolute API host baked in, Render schema validation, and frontend lint/tests/build. Commit `0975e58`.

### DEPLOY-12 — Serve the SPA from Express for a single free Render Web Service
- **Priority:** P1
- **Module:** Deployment / operations
- **Objective:** Deploy the whole AtoZ app from Render's **New Web Service** as one free Node service, without a paid Blueprint cron job or separate frontend service.
- **Likely files:** `package.json`, `backend/src/app.js`, `backend/src/config/frontend.js`, `backend/src/config/email.js`, `backend/.env.example`, `frontend/.env.production`, `frontend/public/theme.js`, `frontend/index.html`, `render.yaml`, tests, `README.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** DEPLOY-01, DEPLOY-04, DEPLOY-08.
- **Acceptance criteria:** root `package.json` provides `build`, `postinstall`, and `start` scripts that install/build the frontend and install backend production dependencies; production Express serves `frontend/dist`, hashed `/assets` with immutable caching, SPA fallback for client routes, and JSON 404s for unknown `/api/*` routes; production builds default `VITE_API_URL=/api`; Helmet CSP allows Cloudinary images and the external prepaint theme script; `CLIENT_URL` and email links fall back to Render's `RENDER_EXTERNAL_URL`; `render.yaml` defines one free Node web service with no cron; README documents the Render **New Web Service** settings and environment variables.
- **Testing:** backend lint and full Vitest suite/coverage including frontend config and monolith serving tests; frontend lint, full suite/coverage, and production build; root `npm run build`; verify built assets contain `/api` and no localhost API URL; YAML validation of `render.yaml`.
- **Status:** `DONE` — added root `package.json` (`build` installs/builds frontend then installs backend production deps; `postinstall` runs it for Render's default install; `start` runs `node backend/src/index.js`), production static/SPA serving in `backend/src/app.js` with `backend/src/config/frontend.js`, CSP `img-src` allowance for Cloudinary, external `frontend/public/theme.js` prepaint script, `frontend/.env.production` (`VITE_API_URL=/api`), `RENDER_EXTERNAL_URL` fallback for CORS/email links, and a one-service free Node `render.yaml`. Backend 576 tests (50 files), frontend 494 tests (72 files), lint, coverage thresholds, root production build, and YAML validation pass.

### CAT-02 — Add admin product creation and sales-based best sellers
- **Priority:** P1
- **Module:** Admin UI / Products / Orders
- **Objective:** Let admins create products from the UI and rank Best Sellers by actual sales rather than only rating.
- **Likely files:** `frontend/src/api/admin.js`, `frontend/src/hooks/useAdminProduct.js`, `frontend/src/pages/AdminEditProductPage.jsx`, `frontend/src/pages/AdminProductsManagement.jsx`, `frontend/src/App.jsx`, `backend/src/controllers/products/getBestSellerProduct.controller.js`, tests, `docs/API.md`, `README.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** ADMIN-FE-03, ORDER-BE-03, REV-02.
- **Acceptance criteria:** `/admin/products` links to an Add Product screen at `/admin/products/new`; creating a product reuses the existing validation/image uploader, sends `POST /api/products/create-product`, refreshes admin and public product caches, and navigates back to the list; failed creates keep the form values and show the API error; `GET /api/products/best-seller` returns up to 4 published products ordered by units sold in non-cancelled orders, with rating descending and newest first as tie-breakers.
- **Testing:** component/API/hook tests for create success, validation, failure, and cache invalidation; backend integration tests for sales ranking, cancelled-order exclusion, rating tie-breaks, draft exclusion, and the 4-item limit; full backend/frontend coverage, lint, and production build.
- **Status:** `DONE` — `AdminEditProductPage` now handles both create and edit routes, `AdminProductsManagement` has an Add Product action, and `useCreateProduct`/`createAdminProduct` wire the existing create endpoint while invalidating admin/public product queries. Best Sellers now aggregates non-cancelled order item quantities and ranks published products by units sold, then rating, then `createdAt` (newest first), preserving existing response fields/virtuals. Added 3 backend best-seller tests and 5 frontend tests; backend 579 tests (50 files) and frontend 499 tests (72 files), coverage thresholds, lint, and production build pass.

### CAT-03 — Add featured product filtering and home page section
- **Priority:** P2
- **Module:** Products / Storefront
- **Objective:** Make the admin `isFeatured` flag affect the storefront by exposing a public featured filter and rendering featured products on the home page.
- **Likely files:** `backend/src/services/productQuery.service.js`, `backend/tests/products.test.js`, `frontend/src/pages/HomePage.jsx`, `frontend/src/pages/HomePage.test.jsx`, `frontend/src/hooks/useProducts.test.jsx`, `docs/API.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** ADMIN-FE-03, CAT-01.
- **Acceptance criteria:** `GET /api/products/all-products?featured=true` returns only published featured products and excludes featured drafts; the home page requests featured products, renders them in a Featured Products section with loading/error/empty states, and passes the filter through the product query hook.
- **Testing:** backend Supertest coverage for featured filtering and draft exclusion; frontend page/hook tests for the featured request, rendering, and section states; full backend/frontend coverage, lint, and production build.
- **Status:** `DONE` — `buildPublicProductFilter` now applies `isFeatured: true` when `featured` is `true`/`"true"`/`"1"`; `HomePage` renders a Featured Products section using `useProducts({ featured: true, pageSize: 8 })` with loading/error/empty states; `docs/API.md` documents the filter on the catalogue and facets endpoints. Added 1 backend test and 1 frontend test (plus updated HomePage section tests); backend 580 tests (50 files) and frontend 500 tests (72 files), coverage thresholds, lint, and production build pass.

### CAT-04 — Expose material facets and top-rated sorting in catalogue controls
- **Priority:** P2
- **Module:** Products / Storefront
- **Objective:** Surface the backend's existing material filter and popularity sort in the storefront catalogue UI.
- **Likely files:** `backend/src/controllers/products/getProductFacets.controller.js`, `backend/tests/products.test.js`, `frontend/src/components/Products/FilterSidebar.jsx`, `frontend/src/components/Products/FilterSidebar.test.jsx`, `frontend/src/components/Products/SortOptions.jsx`, `frontend/src/components/Products/SortOptions.test.jsx`, `frontend/src/lib/productQuery.test.js`, `docs/API.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** CAT-01.
- **Acceptance criteria:** `GET /api/products/facets` returns `materials` option/count pairs using the same disjunctive rules as the other facets; the sidebar renders Material checkboxes with counts and selected values, writing comma-separated `material` params and clearing the page; the sort menu exposes `popularity` as **Top Rated**; docs and tests cover the new facet and sort.
- **Testing:** backend Supertest coverage for material filtering and material facet counts (including draft exclusion); frontend component/hook tests for material selection/removal, facet counts, selected zero-count values, and the Top Rated label; full backend/frontend coverage, lint, and production build.
- **Status:** `DONE` — added the `materials` facet to the product facets aggregation and a Material checkbox group in `FilterSidebar` with fallback options, facet counts, selected-value visibility, and URL updates; added the **Top Rated** (`popularity`) option to `SortOptions` and documented the material facet in `docs/API.md`. Added 1 backend filter test, extended facet assertions, and 3 frontend tests; backend 581 tests (50 files) and frontend 502 tests (72 files), coverage thresholds, lint, and production build pass.

### CAT-05 — Restore default catalogue filters when facets are empty
- **Priority:** P2
- **Module:** Products / Storefront
- **Objective:** Keep the catalogue sidebar populated with the original default filter options when the facets API returns empty arrays (for example, when no products are published).
- **Likely files:** `frontend/src/components/Products/FilterSidebar.jsx`, `frontend/src/components/Products/FilterSidebar.test.jsx`, `progress.md`, `TASKS.md`.
- **Dependencies:** CAT-01, CAT-04.
- **Acceptance criteria:** an empty facet array falls back to the default options for that dimension while preserving selected URL values; non-empty facet lists still use API values and counts; the sidebar renders Category, Gender, Colors, Sizes, Brand, Material, and Price Range controls even with zero published products.
- **Testing:** component regression test for empty facet arrays plus existing facet-count and selected-value tests; full frontend tests, coverage thresholds, lint, and production build.
- **Status:** `DONE` — `resolveOptions` now uses fallback defaults when a facet dimension is missing or empty and still appends selected values from the URL. Added a regression test for empty facet lists; frontend 503 tests (72 files), coverage thresholds, lint, and production build pass.

### CAT-06 — Add All link to navbar catalogue navigation
- **Priority:** P2
- **Module:** Products / Storefront navigation
- **Objective:** Give desktop and mobile users a direct navbar link to the full product catalogue without changing the existing filter sidebar.
- **Likely files:** `frontend/src/components/Common/Navbar.jsx`, `frontend/src/components/Common/Navbar.test.jsx`, `progress.md`, `TASKS.md`.
- **Dependencies:** CAT-05.
- **Acceptance criteria:** an **All** link appears first in both the desktop navigation and mobile menu, points to `/collections/all`, and the catalogue filter controls remain unchanged.
- **Testing:** navbar link test plus existing filter and collection page tests; full frontend tests, coverage thresholds, lint, and production build.
- **Status:** `DONE` — added the **All** link to the desktop and mobile navbar pointing to `/collections/all`; filter sidebar code was not changed. Added 1 navbar test; frontend 504 tests (72 files), coverage thresholds, lint, and production build pass.

### CAT-07 — Add Draft/Published toggle to admin products table
- **Priority:** P2
- **Module:** Admin / Products
- **Objective:** Let administrators publish or unpublish a product directly from the admin products table without opening the full edit form, while keeping the existing search, status filter, pagination, and delete behavior unchanged.
- **Likely files:** `backend/src/controllers/admin/updateProductStatus.controller.js`, `backend/src/validator/productStatus.validator.js`, `backend/src/routes/admin.route.js`, `backend/tests/admin.products.test.js`, `frontend/src/api/admin.js`, `frontend/src/hooks/useAdminProducts.js`, `frontend/src/pages/AdminProductsManagement.jsx`, related tests, `docs/API.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** ADMIN-FE-03.
- **Acceptance criteria:** each row's Status column renders an accessible Draft/Published switch reflecting `isPublished`; toggling calls `PATCH /api/admin/products/:id/status` with only `isPublished`, shows success/error feedback, updates the cached row, and refreshes admin and public product queries; the endpoint is admin-only, validates a boolean, returns 404 for unknown/invalid ids, and leaves the existing status filter unchanged.
- **Testing:** backend auth/authorization/validation/success/404 endpoint tests; frontend API, hook, component publish/unpublish/error, and axe tests; full backend and frontend tests, coverage thresholds, lint, and production build.
- **Status:** `DONE` — added admin-only `PATCH /api/admin/products/:id/status`, `updateAdminProductStatus`, `useUpdateProductStatus`, and a per-row Draft/Published switch in the Status column; the existing status filter select was left unchanged. Added 6 backend tests and 5 frontend tests; backend 587 tests, frontend 509 tests, coverage thresholds, lint, and production build pass.

### CAT-08 — Unify product cards and show regular/discounted prices on one line
- **Priority:** P2
- **Module:** Frontend / Storefront products
- **Objective:** Show regular and discounted prices on the same line for Newest Arrivals and make every product card across the app use the same layout and price formatting.
- **Likely files:** `frontend/src/components/Products/ProductCard.jsx`, `ProductGrid.jsx`, `frontend/src/components/Common/Slider.jsx`, `frontend/src/pages/WishlistPage.jsx`, `frontend/src/lib/formatPrice.js`, related tests, `frontend/src/test/contrast.test.js`, `progress.md`, `TASKS.md`.
- **Dependencies:** CAT-06, CAT-07.
- **Acceptance criteria:** product grids, the Newest Arrivals slider, and the wishlist render the same shared product card; a discounted product shows the regular price struck through and the discounted price on the same line; a non-discounted product shows only the regular price; prices are formatted consistently; optional card actions (wishlist Remove) still work.
- **Testing:** unit tests for the price formatter, shared card, and slider; existing grid/wishlist/accessibility/contrast tests; full frontend tests and coverage, lint, and production build.
- **Status:** `DONE` — added shared `ProductCard` and `formatPrice`, switched `ProductGrid`, the Newest Arrivals `Slider`, and `WishlistPage` to the shared card, and updated the contrast test after removing the slider's image overlay. Added 8 frontend tests; frontend 522 tests (77 files), 90.92% statements / 91.52% lines coverage, lint, and production build pass; backend unchanged.

### CAT-09 — Refine product card grid, shadow, hover action, and brand button text
- **Priority:** P2
- **Module:** Frontend / Storefront products and brand controls
- **Objective:** Limit product listings to three cards per row on large screens, strengthen light-mode card shadows while keeping dark mode subtle, add an interactive hover/focus product CTA, and use white text on #EA2E0E controls in light mode.
- **Likely files:** `frontend/src/components/Products/ProductCard.jsx`, `ProductGrid.jsx`, `frontend/src/components/Common/Slider.jsx`, `frontend/src/pages/WishlistPage.jsx`, `frontend/src/components/ui/button-variants.js`, `frontend/src/components/Common/Navbar.jsx`, `frontend/src/components/Layout/TopBar.jsx`, `frontend/src/components/Products/FeaturedCollection.jsx`, `frontend/src/components/Products/ProductDetails.jsx`, `frontend/src/index.css`, related tests, `progress.md`, `TASKS.md`.
- **Dependencies:** CAT-08.
- **Acceptance criteria:** product grids, wishlist, and newest-arrivals slider show at most three cards per row on large screens; product cards have a clearly visible light-mode shadow and subtler dark-mode shadow; hovering or focusing a card reveals an interactive "View product" CTA without breaking the card link; filled #EA2E0E buttons, badges, and CTAs use white text with a darker brand hover; white/outline/secondary buttons remain white; contrast regression tests reflect the requested palette.
- **Testing:** unit tests for the shared card CTA/shadow classes, 3-column grid and slider classes, button variants, and colour-contrast guards; full frontend tests and coverage, lint, and production build.
- **Status:** `DONE` — capped `ProductGrid`, wishlist, and slider at three columns on `lg+`; added a stronger light-mode card shadow/ring with subtle dark-mode shadow, image zoom, and a hover/focus "View product" overlay CTA; switched all `bg-hello-red` buttons, badges, and CTAs to `text-white` with `hello-red-700` hover, and light-mode primary/destructive foreground tokens to white. Added 3 frontend tests; frontend 525 tests (77 files), 90.92% statements / 91.52% lines coverage, lint, and production build pass; backend unchanged. Note: white on #EA2E0E is 4.29:1 (requested palette; meets 3:1 large-text AA, brand links keep hello-red-700 at 5.87:1).

### CAT-10 — Refine product cards, home sections, and product-detail drawers
- **Priority:** P2
- **Module:** Frontend / Storefront products and backend product reads
- **Objective:** Remove the card "View product" CTA, add card quick add-to-cart and responsive wishlist hearts, cap each home section at nine products with matching margins and subheadings, replace the Newest Arrivals slider with a grid, and make product-detail Colors, Sizes, Brands, and Material sections collapsible.
- **Likely files:** `frontend/src/components/Products/ProductCard.jsx`, `ProductGrid.jsx`, `NewArrivals.jsx`, `ProductDetails.jsx`, `frontend/src/components/Wishlist/WishlistButton.jsx`, `frontend/src/pages/HomePage.jsx`, `frontend/src/components/Common/Slider.jsx` (removed), `backend/src/controllers/products/newArrivalsProduct.controller.js`, `getBestSellerProduct.controller.js`, related tests, `docs/API.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** CAT-08, CAT-09.
- **Acceptance criteria:** product cards have no hover "View product" button; each card has an add-to-cart action on the right of the name/price and a wishlist heart visible on small screens that appears at the top-right of the image only on hover/focus for larger screens; Featured Products, Best Seller, Newest Arrivals, and Top Wears for Women share container margins, have headings with subheadings, and show at most nine products; Newest Arrivals renders a product grid rather than a slider; product-detail Colors, Sizes, Brands, and Material sections expand and collapse from right-side buttons; backend new-arrivals and best-seller endpoints return up to nine products.
- **Testing:** frontend unit tests for card actions/wishlist heart, home section caps/subheadings/margins, newest-arrivals grid, product-detail drawer toggles, wishlist heart, grid/layout regressions, accessibility, and contrast; backend product endpoint tests for the 9-product caps; full backend and frontend tests, coverage, lint, and frontend production build.
- **Status:** `DONE` — replaced the hover "View product" CTA with a quick add-to-cart button beside the name/price and a responsive wishlist heart (visible on small screens, hover/focus top-right on `md+`); switched Newest Arrivals to the shared product grid, aligned all four home sections on `container mx-auto px-4` with subheadings and a hard 9-product cap, raised backend new-arrivals/best-seller limits to 9, and converted product-detail Colors/Sizes/Brands/Material into collapsible sections with `aria-expanded` toggle buttons. Added backend tests and refreshed frontend tests; backend 588 tests (50 files), frontend 532 tests (76 files), 89.23% statements / 81.41% branches / 83.82% functions / 89.72% lines coverage, backend/frontend lint, and frontend production build pass.

### CAT-11 — Add catalogue pagination and collapsible filter drawers
- **Priority:** P2
- **Module:** Frontend / Storefront catalogue
- **Objective:** Add pagination to the collection product page, present Colors, Sizes, Brand, and Material filters as independent collapsible drawers, and keep the sidebar and page position stable when filters, sizes, colors, brands, or materials are selected.
- **Likely files:** `frontend/src/pages/CollectionPage.jsx`, `frontend/src/components/Products/Pagination.jsx`, `FilterSidebar.jsx`, `SortOptions.jsx`, `frontend/src/hooks/useProducts.js`, `frontend/src/lib/productQuery.js`, related tests, `progress.md`, `TASKS.md`.
- **Dependencies:** CAT-10.
- **Acceptance criteria:** the collection page renders accessible Previous/Next and numbered pagination controls from backend metadata, keeps the current page in the URL, and resets to page 1 when filters or sorting change; Colors, Sizes, Brand, and Material render as collapsed drawers with right-side `aria-expanded` toggle buttons and stay open while options are selected; loaded option ordering is preserved while facets refresh, the previous product page and facet counts remain visible during refetches, filter/page changes keep the same collection route, and scroll position is not reset.
- **Testing:** component tests for pagination rendering, ellipses, disabled boundaries, and callbacks; page tests for query parameters, URL updates, page reset, and same-route behavior; filter sidebar tests for drawer toggles, stable option ordering, open-drawer persistence, and URL updates; hook tests for pagination metadata, malformed fallbacks, and placeholder data; accessibility scan; full frontend tests, coverage, lint, production build, and backend regression tests/lint.
- **Status:** `DONE` — added accessible `Pagination` controls to `CollectionPage` backed by a `useProductPage` hook that preserves the previous page while refetching, keeps `page` in the URL, preserves filters/sort, removes page 1, and uses `preventScrollReset`; converted FilterSidebar Colors/Sizes/Brand/Material to independent collapsible drawers, retained loaded option ordering with stable facet placeholder data, and preserved scroll position on filter/sort updates. Added 14 frontend tests; frontend 546 tests (77 files), 89.45% statements / 81.62% branches / 84.31% functions / 89.93% lines coverage, lint, and production build pass; backend 588 tests, lint, and coverage pass; backend unchanged.

### DEPLOY-14 — Keep the free Render service awake with a 14-minute health call
- **Priority:** P2
- **Module:** Deployment / frontend
- **Objective:** Prevent the free Render web service from sleeping during idle periods by calling the unauthenticated health endpoint every 14 minutes.
- **Likely files:** `frontend/src/api/health.js`, `frontend/src/hooks/useKeepAlive.js`, `frontend/src/App.jsx`, frontend tests, `.github/workflows/keep-alive.yml`, `README.md`, `progress.md`, `TASKS.md`.
- **Dependencies:** DEPLOY-12, DEPLOY-13.
- **Acceptance criteria:** a mounted SPA calls `GET /api/health` every 14 minutes and clears the interval on unmount; ping failures are ignored; a scheduled GitHub Actions workflow pings the deployed health URL every 14 minutes (with manual dispatch and optional `KEEP_ALIVE_URL` repository-variable override); README documents the keep-alive behavior and the external uptime-monitor fallback.
- **Testing:** frontend API/hook tests with fake timers; full frontend tests/coverage, lint, production build, and workflow YAML validation.
- **Status:** `DONE` — added `getHealth`, `useKeepAlive` wired into `App`, and `.github/workflows/keep-alive.yml` (`*/14 * * * *` cron plus `workflow_dispatch`) pinging `https://atoz-2.onrender.com/api/health` by default. Added 5 frontend tests; frontend 514 tests (74 files), coverage thresholds, lint, and production build pass; workflow YAML parses; backend unchanged. Live verification on 2026-12-22 confirmed `https://atoz-2.onrender.com` serves `assets/index-C9i2DIf2.js` containing the 14-minute heartbeat with `timeoutMs: 60000`, `/api/health` returns 200 with `database: connected`, and the `Keep alive` workflow is active on GitHub.

### DEPLOY-13 — Verify the live Render deployment
- **Priority:** P2
- **Module:** Deployment / operations
- **Objective:** Verify that the deployed single-service Render monolith serves a healthy API, published catalogue data, and the built SPA routes.
- **Likely files:** `progress.md`, `TASKS.md` (no application code changes).
- **Dependencies:** DEPLOY-12, published products in the production Atlas database.
- **Acceptance criteria:** `/api/health` returns 200 with the database connected; `npm run smoke` passes against `https://atoz-2.onrender.com/api`; published products and facets are non-empty; `/api/products/:id`, `/api/products/best-seller`, `/api/products/new-arrivals`, `/api/products/similar-product/:id`, `/collections/all`, `/product/:id`, and `/admin/products` respond successfully; the deployed admin bundle includes the CAT-07 publish toggle.
- **Testing:** live HTTP checks with curl and the repository smoke script; documentation review.
- **Status:** `DONE` — verified on 2026-12-22: health 200 (`database: connected`), `npm run smoke` passed, `all-products` returned `total: 3` published products, facets returned populated categories/genders/colors/sizes/brands/materials, product detail/best-seller/new-arrivals/similar-product returned 200, SPA routes returned 200 with `#root`, and the deployed `AdminProductsManagement` chunk contains the CAT-07 publish switch. No staging credentials or write-side production data were used.

### DEPLOY-09 — Provision staging and run the post-deploy smoke test
- **Priority:** P2
- **Module:** Deployment / operations
- **Objective:** Stand up a staging environment, apply database indexes safely, and verify the deployed stack end to end.
- **Likely files:** `README.md`, `progress.md`, `TASKS.md` (environment configuration itself stays outside the repo; secrets are never committed).
- **Dependencies:** DEPLOY-01, DEPLOY-04, DEPLOY-08, DEPLOY-10, DEPLOY-11, DEPLOY-12, AUTH-14, NOTIFY-02.
- **Acceptance criteria:** the staging Render Web Service (or alternative backend/frontend deployment) deploys using the documented production env checklist; the release runs `npm run db:indexes`; `npm run smoke` passes against the deployed API; manual smoke checks cover registration/verification/password reset, catalogue/cart/checkout, COD order confirmation/status emails (if the provider is configured), admin dashboard, and image upload; results are recorded and no credentials are committed.
- **Testing:** deployed smoke command, manual flow checks, and documentation review; no production credentials in the repo.
- **Status:** `BLOCKED` — the live single-service Render deployment at `https://atoz-2.onrender.com` is verified healthy (see `DEPLOY-13`), but full staging/manual verification still requires a write-safe staging target or credentials and completion of registration/verification/password reset, catalogue/cart/checkout, COD order confirmation/status emails (if configured), admin dashboard, and image-upload flow checks; secrets and production test data must not be created or committed from this environment.

---

# Recommended next task

**DEPLOY-09 — Provision staging and run the post-deploy smoke test** (currently `BLOCKED`).

Why: `DEPLOY-13` verified the live single-service Render deployment (`https://atoz-2.onrender.com`) is healthy for the health probe, smoke check, published catalogue/facets, and SPA routes, and both dependency audits report 0 vulnerabilities. Full `DEPLOY-09` staging/manual verification still requires a write-safe staging environment and credentials, and production log drain/alert rules remain to be provisioned.

**Definition of done:** a write-safe staging target and credentials are supplied outside the repo, the app deploys using the documented env checklist, `npm run db:indexes` runs during release, `npm run smoke` passes against the deployed API, the manual registration/cart/checkout/admin/upload flow checks are completed and recorded, and no credentials or production test data are committed.

---

# Recorded decisions

1. Payments: **cash on delivery (COD)**; SSLCommerz integration removed — `PAY-09`.
2. Media storage: **Cloudinary** — `IMG-01`.
3. Auth transport: support **both** the `httpOnly` cookie and `Authorization: Bearer`.
4. Server state: **TanStack React Query**; client state: **Zustand** — `INT-01`, `INT-01A`.

---

# Task index by priority

Phase 0–7 priority work is complete; no P1 tasks remain outstanding.

- **P2:** DEPLOY-09 (full staging/manual smoke flows; `BLOCKED` pending staging credentials); MON-02, CAT-01, CAT-02, CAT-03, CAT-04, CAT-05, CAT-06, CAT-07, CAT-08, CAT-09, CAT-10, CAT-11, DARK-01, SEC-01, SEC-02, DEPLOY-10, DEPLOY-11, DEPLOY-12, DEPLOY-13, DEPLOY-14, AUTH-15, PROD-FIX-17, ORDER-BE-07, ORDER-BE-08, PAY-09 (SSLCommerz removed), and ORDER-BE-09 complete.
