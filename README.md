# AtoZ

AtoZ is a full-stack e-commerce application with a React storefront and an
Express/MongoDB API. It is structured as two applications that can run
separately in development and deploy as one free Node web service on Render:

| Directory  | Description                                   |
| ---------- | --------------------------------------------- |
| `backend/` | Express REST API, MongoDB models, JWT auth; serves the built SPA in production |
| `frontend/`| React + Vite storefront and admin UI          |

## Tech stack

- **Frontend:** React 19, Vite, React Router 7, Tailwind CSS, React Hook Form + Zod 4, next-themes (light/dark/system), Zustand, TanStack Query
- **Backend:** Node.js, Express, MongoDB, Mongoose, JWT, Zod 4
- **Payments:** Cash on delivery (COD)
- **Images:** Cloudinary (product image uploads)
- **Email:** Resend transactional email API (verification, password reset, order updates)

## Prerequisites

- Node.js 20 or newer (developed on Node 26)
- npm 10 or newer
- A MongoDB instance (local `mongod` or a MongoDB Atlas connection string)

## Repository layout

```
atoz/
├── package.json                # Monolith build/start scripts for Render
├── backend/
│   ├── src/
│   │   ├── app.js              # Express app (middleware, API routes, SPA serving)
│   │   ├── index.js            # Server entry point
│   │   ├── server.js           # Connect-then-listen bootstrap
│   │   ├── config/             # Environment, database, proxy trust, email, frontend assets
│   │   ├── controllers/        # Request handlers
│   │   ├── middlewares/        # Auth, roles, rate limits, logging, uploads
│   │   ├── models/             # Mongoose schemas
│   │   ├── routes/             # API route definitions
│   │   ├── services/           # Cart, orders, coupons, reviews, wishlist, uploads, email
│   │   ├── utils/              # Auth sessions, errors, logging, responses
│   │   └── validator/          # Zod request schemas
│   ├── scripts/                # Smoke check and safe index creation
│   └── tests/                  # Vitest + Supertest tests
├── frontend/
│   ├── public/theme.js         # Pre-paint theme script (CSP-safe external file)
│   ├── .env.production         # Same-origin /api default for production builds
│   └── src/
│       ├── api/                # API domain helpers
│       ├── components/         # Reusable UI components
│       ├── pages/              # Route-level pages
│       ├── hooks/              # TanStack Query hooks
│       ├── lib/                # API client, query client, utilities
│       ├── store/              # Zustand auth and cart stores
│       └── test/               # Vitest + Testing Library tests
└── README.md
```

## Backend setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MongoDB URI and a strong JWT secret
npm run dev
```

The API listens on `http://localhost:3000` by default. The server connects to
MongoDB **before** it starts accepting requests; if the connection fails the
process exits with a non-zero status. On `SIGTERM` or `SIGINT` it stops
accepting connections, closes idle keep-alive connections, disconnects MongoDB,
and exits zero; repeated signals during shutdown are ignored and shutdown
errors are logged and exit non-zero. Shutdown is bounded by a 10-second
timeout: if the HTTP server has not closed by then, remaining connections are
force-closed, MongoDB is still disconnected, and the process exits non-zero.

### Backend environment variables

| Variable      | Required | Description                                                        |
| ------------- | -------- | ------------------------------------------------------------------ |
| `NODE_ENV`    | No       | `development`, `test`, or `production`. Defaults to development.   |
| `PORT`        | No       | HTTP port. Defaults to `3000`.                                     |
| `CLIENT_URL`  | No       | Comma-separated CORS allowlist and first origin for email links. Falls back to Render's `RENDER_EXTERNAL_URL` when unset; defaults to `http://localhost:5173` for CORS and localhost for email links. |
| `FRONTEND_DIST_DIR` | No | Override for the built frontend directory served in production. Defaults to `<repo>/frontend/dist`. |
| `MONGO_URI`   | Yes      | MongoDB connection string.                                         |
| `JWT_SECRET`  | Yes      | Secret used to sign and verify JWTs. Required in every environment; production requires a random value of at least 32 characters. |
| `SALT_ROUNDS` | Yes      | bcrypt salt rounds used when hashing passwords.                    |
| `TRUST_PROXY` | No       | Set when behind a reverse proxy/load balancer so rate limits use the client IP (`1` for one hop, or trusted proxy IPs/CIDR ranges). Ignored by default; invalid or permissive values stop startup. |
| `REFRESH_TOKEN_TTL_DAYS` | No | Refresh-session lifetime in days. Defaults to `30`.       |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Yes | Cloudinary credentials for product image uploads; uploads return `503` until all three are set. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Production | Resend API key and sender address (`no-reply@example.com` or `AtoZ <no-reply@example.com>`) for transactional email. Required together in production; omitting both outside production disables delivery with a secret-free skipped-email warning. |
| `EMAIL_REPLY_TO` | No | Optional reply-to address for transactional email. |
| `LOW_STOCK_THRESHOLD` | No | Products at or below this stock level are flagged low stock. Defaults to `5`. |
| `LOG_REQUESTS` | No | Structured JSON request logs. Defaults to on outside tests. |
| `API_RATE_LIMIT_*`, `AUTH_RATE_LIMIT_*`, `CART_RATE_LIMIT_*` | No | Optional rate-limit window/max overrides; defaults are documented in `.env.example`. |

Auth, proxy, and email configuration are validated during server startup, so a
missing/short production `JWT_SECRET`, an invalid/permissive `TRUST_PROXY`
value, or missing/malformed production email settings stop the process before
it accepts requests.

Never commit the real `.env` file. Commit only `.env.example`.

### Backend scripts

| Command         | Description                              |
| --------------- | ---------------------------------------- |
| `npm run dev`   | Start with nodemon and auto-reload       |
| `npm start`     | Start the server                         |
| `npm test`      | Run the Vitest + Supertest suite         |
| `npm run test:watch` | Run tests in watch mode             |
| `npm run test:coverage` | Run tests with coverage and thresholds |
| `npm run lint`  | Run ESLint                               |
| `npm run smoke` | Check a running API's health endpoint (`SMOKE_API_URL`) |
| `npm run db:indexes` | Safely create declared MongoDB indexes (`MONGO_URI`) |

## Frontend setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Vite serves the app on `http://localhost:5173` by default. The backend CORS
allowlist (`CLIENT_URL`) must include this origin.

### Frontend environment variables

| Variable       | Required | Description                                      |
| -------------- | -------- | ------------------------------------------------ |
| `VITE_API_URL` | Yes (dev) / No (prod build) | Base URL of the backend API, e.g. `http://localhost:3000/api` for local development. Production builds default to same-origin `/api` via `.env.production`; set an absolute URL only when hosting the frontend separately. |
| `VITE_API_TIMEOUT_MS` | No | Request timeout in milliseconds. Defaults to `15000`. |

### Frontend scripts

| Command         | Description                                  |
| --------------- | -------------------------------------------- |
| `npm run dev`   | Start the Vite development server            |
| `npm run build` | Create a production build in `dist/`         |
| `npm run preview` | Preview the production build              |
| `npm test`      | Run the Vitest + Testing Library suite       |
| `npm run test:coverage` | Run tests with v8 coverage and thresholds |
| `npm run test:watch` | Run tests in watch mode                 |
| `npm run lint`  | Run ESLint                                   |

## API overview

All routes are prefixed with `/api`. See [`docs/API.md`](docs/API.md) for the
full reference (every route, payloads, and error codes). Successful responses use
`{ "success": true, "message": "...", ...resource }`, with the resource fields
(e.g. `products`, `orders`, `cart`) at the top level and `total`, `page`,
`pageSize`, and `totalPages` on paginated lists. Errors use
`{ "success": false, "message": "..." }` plus `details` for validation
failures. Auth and private responses are marked `Cache-Control: no-store`.
The browser client aborts a request after `VITE_API_TIMEOUT_MS` (default 15 s).

| Method | Route                          | Access | Description                    |
| ------ | ------------------------------ | ------ | ------------------------------ |
| GET    | `/`                            | Public | SPA HTML in production; JSON welcome outside production |
| POST   | `/api/users/register`          | Public | Register a user                |
| POST   | `/api/users/verify-email`      | Public | Verify an email with a token   |
| POST   | `/api/users/resend-verification` | Auth | Resend the verification email  |
| POST   | `/api/users/forgot-password`   | Public | Request a password-reset email |
| POST   | `/api/users/reset-password`    | Public | Set a new password from a token|
| POST   | `/api/users/login`             | Public | Log in and receive JWT cookies |
| POST   | `/api/users/refresh`           | Public | Rotate the session and get a JWT|
| POST   | `/api/users/password`          | Auth   | Change the password            |
| GET    | `/api/users/profile`           | Auth   | Current user profile           |
| GET    | `/api/users/addresses`         | Auth   | List saved addresses           |
| POST   | `/api/users/addresses`         | Auth   | Save an address                |
| PATCH  | `/api/users/addresses/:addressId` | Auth | Update a saved address        |
| DELETE | `/api/users/addresses/:addressId` | Auth | Delete a saved address        |
| POST   | `/api/users/logout`            | Public | Clear the auth cookie          |
| GET    | `/api/products/all-products`   | Public | List products                  |
| GET    | `/api/products/facets`         | Public | Catalogue filter facet counts  |
| GET    | `/api/products/best-seller`    | Public | Best-selling products          |
| GET    | `/api/products/new-arrivals`   | Public | New arrivals                   |
| GET    | `/api/products/similar-product/:id` | Public | Similar products         |
| GET    | `/api/products/:id`            | Public | Single product                 |
| POST   | `/api/products/create-product` | Admin  | Create a product               |
| PUT    | `/api/products/edit-product/:id` | Admin | Update a product              |
| DELETE | `/api/products/delete-product/:id` | Admin | Delete a product            |
| GET    | `/api/products/:id/reviews`    | Public | List a product's reviews       |
| POST   | `/api/products/:id/reviews`    | Auth   | Create or update your review   |
| DELETE | `/api/products/:id/reviews`    | Auth   | Delete your review             |
| GET    | `/api/wishlist`                | Auth   | List saved products            |
| POST   | `/api/wishlist`                | Auth   | Save a product                 |
| DELETE | `/api/wishlist/:productId`     | Auth   | Remove a saved product         |
| POST   | `/api/coupons/validate`        | Auth   | Preview a coupon for the cart  |
| POST   | `/api/admin/uploads/image`     | Admin  | Upload a product image         |
| GET    | `/api/health`                  | Public | Liveness/readiness probe       |

Authentication accepts either the `httpOnly` session cookie set at login or
an `Authorization: Bearer <token>` header. Register/login also set a rotating
`refreshToken` cookie; `POST /api/users/refresh` exchanges it for a fresh
access token, logout revokes it, and the web client renews an expired access
token once automatically before retrying the original request. Repeating
`POST /api/users/forgot-password` replaces the previous reset token and resends
the email; completing a reset signs out every existing session.

## Testing

Both applications use Vitest.

```bash
cd backend && npm run test:coverage && npm run lint
cd frontend && npm run test:coverage && npm run lint && npm run build
```

After changing dependencies, run `npm audit` in both apps. Both audits are
currently clean (0 vulnerabilities). The frontend lockfile overrides the
transitive `glob` used by Tailwind's `sucrase` CLI to a patched release, and
`backend/package.json` overrides `nodemon`'s transitive `minimatch` to the
patched 11.x line so fresh installs stay clean even though the backend
lockfile is gitignored.

These same checks run automatically in GitHub Actions for every push and pull
request to `main` (see `.github/workflows/ci.yml`). The backend job runs ESLint
and the Vitest + Supertest suite with coverage thresholds (using an in-memory
MongoDB); the frontend job runs ESLint, the Vitest + Testing Library suite with
coverage thresholds, and the production build.

## Deployment

AtoZ can run as a single free Node web service on Render (recommended), or as
two Docker containers when a separate frontend/API topology is needed.

### Recommended: Render Web Service (one free Node service)

Deploy the whole application with Render's **New Web Service** — choose
**Web Services → New Web Service**, runtime **Node**. Do not choose a Static
Site, a Docker service, or the paid cron job from older deployment notes.

| Render setting | Value |
| -------------- | ----- |
| Repository / Root Directory | This repository; leave Root Directory empty (repo root) |
| Runtime | Node |
| Build Command | `npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Instance Type | Free |

The root `package.json` drives the monolith build:

- `npm run build` installs frontend dev dependencies with `npm ci`, builds
  `frontend/dist` with Vite, and installs backend production dependencies.
  `frontend/.env.production` sets `VITE_API_URL=/api`, so the built SPA calls
  the API on its own origin.
- `postinstall` runs the same build if Render uses its default install
  command (`npm install` or `yarn`), so the build also works without a custom
  build command.
- `npm start` runs `node backend/src/index.js`. When `NODE_ENV=production`,
  Express serves the built SPA at `/`, serves hashed `/assets/*` files with
  immutable caching, returns the SPA for client-side routes, and keeps unknown
  `/api/*` routes as JSON `404` responses. Outside production the root route
  remains the API welcome JSON.

Because the SPA and API share one origin, browser auth cookies stay
first-party and `COOKIE_SAME_SITE=strict` works. No frontend build-time
environment variables need to be set on Render.

Steps:

1. Push this repository to GitHub.
2. In the Render Dashboard choose **New → Web Service**, connect the
   repository, and enter the settings in the table above.
3. Add the environment variables below (at minimum `NODE_ENV`, `MONGO_URI`,
   `JWT_SECRET`, `SALT_ROUNDS`, `RESEND_API_KEY`, `EMAIL_FROM`, and the
   Cloudinary credentials if admin image uploads are needed). `TRUST_PROXY=1`
   is required on Render so rate limiting sees the client IP behind Render's
   proxy.
4. Deploy. Render supplies `PORT` and `RENDER_EXTERNAL_URL` automatically; do
   not set them manually. `RENDER_EXTERNAL_URL` is used for CORS and email
   links when `CLIENT_URL` is unset. Set `CLIENT_URL` when using a custom
   domain (for example `https://shop.example.com`).
5. Apply MongoDB indexes once from a machine with the production `MONGO_URI`
   (Render's free web plan does not support pre-deploy commands):
   `cd backend && npm run db:indexes`.
6. Verify the deployment with `SMOKE_API_URL=https://<service>.onrender.com/api npm run smoke`
   from `backend/`, then complete the manual smoke-test checks below.

`render.yaml` is also checked in as a one-service Blueprint (`atoz`, free Node
web service, no cron job). You can apply it with **New → Blueprint** or simply
use it as a reference for the manual Web Service settings. Render free web
services spin down after 15 minutes without inbound traffic and wake on the
next request; the old paid health-ping cron is no longer required or included.

#### Monolith environment variables (Render Web Service)

| Variable | Required | Notes |
| -------- | -------- | ----- |
| `NODE_ENV` | Yes | Set to `production`; enables SPA serving, secure cookies, and hides stack traces. |
| `MONGO_URI` | Yes | MongoDB Atlas (or another MongoDB provider) connection string. |
| `JWT_SECRET` | Yes | Random secret of at least 32 characters in production. The Blueprint generates one; never reuse the development value. |
| `SALT_ROUNDS` | Yes | bcrypt cost, e.g. `10`. |
| `TRUST_PROXY` | Yes on Render | Set to `1` so rate limiting uses the client IP behind Render's proxy. Invalid/permissive values stop startup. |
| `CLIENT_URL` | No on Render | Comma-separated exact frontend origins for CORS and email links. Falls back to `RENDER_EXTERNAL_URL`; set it for a custom domain. |
| `COOKIE_SAME_SITE` | No | Defaults to `strict`; keep `strict` for the same-origin monolith. Invalid values stop startup. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Yes | Transactional email via Resend; startup fails in production when missing or when the example placeholder key is used. |
| `EMAIL_REPLY_TO` | No | Optional reply-to mailbox for transactional email. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Recommended | Product image uploads return `503` until all three are set; the server still starts without them. |
| `REFRESH_TOKEN_TTL_DAYS` | No | Refresh-session lifetime; defaults to `30`. |
| `LOW_STOCK_THRESHOLD` | No | Defaults to `5`. |
| `LOG_REQUESTS` | No | Defaults to on outside tests; logs are JSON lines. Admin mutations are also written as `level: "audit"` lines with the admin id and outcome, and persisted to the `auditlogs` collection. |
| `API_RATE_LIMIT_WINDOW_MS`, `API_RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_WINDOW_MS`, `AUTH_RATE_LIMIT_MAX`, `CART_RATE_LIMIT_WINDOW_MS`, `CART_RATE_LIMIT_MAX` | No | Optional rate-limit overrides; see `backend/.env.example` for defaults. |
| `FRONTEND_DIST_DIR` | No | Optional override for the built frontend directory; defaults to `<repo>/frontend/dist`. |
| `PORT`, `RENDER_EXTERNAL_URL` | Auto | Supplied by Render; do not set manually. |

The backend refuses to start when `JWT_SECRET` is missing (or weak in
production), production email settings are missing/malformed, `TRUST_PROXY` is
invalid, or `COOKIE_SAME_SITE` is not `strict`, `lax`, or `none`. CORS only
allows the exact origins listed in `CLIENT_URL` (plus `RENDER_EXTERNAL_URL`).

#### Frontend environment variables

Only needed for local development or a separately hosted frontend:

| Variable | Required | Notes |
| -------- | -------- | ----- |
| `VITE_API_URL` | Local dev only | Defaults to same-origin `/api` in production builds via `.env.production`; local `.env` typically sets `http://localhost:3000/api`. Set an absolute URL only for a separate frontend deployment. |
| `VITE_API_TIMEOUT_MS` | No | Optional request timeout in milliseconds; defaults to `15000`. |
| `API_HOST` / `API_SCHEME` | Docker frontend only | Used by the optional frontend nginx container's `/api` proxy; not needed for the monolith. |

### Alternative: Docker images

The checked-in Dockerfiles still support a separate frontend/API topology:

- `backend/Dockerfile` installs runtime dependencies on Node 22 Alpine and runs
  `node src/index.js` on port `10000` as the unprivileged `node` user.
- `frontend/Dockerfile` builds the Vite app with `VITE_API_URL` (or derives the
  same-origin `/api` path from `API_HOST`) and serves `dist/` from an
  unprivileged nginx image on port `10000`. nginx proxies `/api/*` to the
  backend, with SPA fallback to `index.html` and long-lived caching for hashed
  assets.

```bash
# Backend image
docker build -t atoz-api ./backend
docker run --rm -p 3000:10000 --env-file backend/.env -e PORT=10000 atoz-api

# Frontend image: nginx proxies /api to API_HOST at runtime.
docker build \
  --build-arg API_HOST=host.docker.internal:3000 \
  -t atoz-web ./frontend
docker run --rm -p 8080:10000 \
  -e API_SCHEME=http \
  -e API_HOST=host.docker.internal:3000 \
  atoz-web
```

On Linux, `host.docker.internal` requires
`--add-host=host.docker.internal:host-gateway` on `docker run` (and a backend
listening on `0.0.0.0`). To call an API directly instead of through the nginx
proxy, build with an absolute `--build-arg VITE_API_URL=https://<api>/api` and
set `COOKIE_SAME_SITE=none` on the backend when the frontend and API are on
different sites.

For a local container connecting to a MongoDB running on the host, use a
reachable `MONGO_URI` (for example a MongoDB Atlas connection string).

Without Docker, the equivalent monolith build and start commands are:

```bash
npm run build                         # installs/builds frontend + installs backend prod deps
NODE_ENV=production npm start         # Express API + built SPA on PORT (default 3000)
```

To host the frontend separately instead, run `npm ci && npm run build` in
`frontend/`, serve `frontend/dist/` from a static host, and set
`VITE_API_URL` to the backend's public `/api` URL **at build time** (Vite
inlines it).

### Database indexes

Models declare indexes for the main storefront, admin listing, cart owner,
review, wishlist, and refresh-token query paths. Index definitions
live beside the schemas. Apply them with the safe release step before sending
traffic (and after deploying schema/index changes):

```bash
cd backend
npm run db:indexes
```

The script connects with `MONGO_URI`, calls `Model.createIndexes()` for every
model, prints a secret-free per-model/index summary, exits non-zero on
connection/index/disconnect failures, and always disconnects. Ensure the
MongoDB user can create indexes and run this before peak traffic. The script
never calls `syncIndexes()`: `syncIndexes()` can drop indexes not declared in
the schemas, so avoid substituting it blindly or running it against large
collections during peak load.

### Health check

`GET /api/health` is unauthenticated and safe for platform probes:

```json
{ "success": true, "message": "Service healthy", "status": "ok", "database": "connected" }
```

It returns `503` with `{ "success": false, "status": "degraded", "database": "disconnected" }`
when MongoDB is not connected. Configure the platform's readiness probe to
treat any non-`200` as unhealthy. The probe never returns versions, hosts, or
credentials.

### Smoke test after deploying

Run the automated health check against the deployed API base URL:

```bash
cd backend
SMOKE_API_URL=https://<service>.onrender.com/api npm run smoke
# or, if you prefer to pass only the hostname:
BACKEND_HOSTNAME=<service>.onrender.com npm run smoke
```

`SMOKE_API_URL` takes precedence; if it is unset, `BACKEND_HOSTNAME` is
converted to `https://<hostname>/api`. With neither set, the script defaults to
`http://localhost:3000/api`. The script requests
`GET <resolved-api-base>/health`, expects HTTP `200` with `status: "ok"` and
`database: "connected"`, and exits non-zero with a clear message on network,
timeout, HTTP, or payload failures. It complements the manual flow checks:

1. `GET /api/health` returns `200`.
2. Register a test customer and confirm the `token` cookie is `Secure`.
3. Browse `/api/products/all-products`, add an item to the cart, and load the
   cart.
4. Place a COD order and open its confirmation page.
5. Sign in as an admin and load the dashboard metrics.
6. Create a published product from **Admin → Products → Add Product** and
   confirm it appears in All Products, New Arrivals, and (with orders) Best
   Sellers; when marked featured it also appears in Featured Products on the
   home page.
7. Upload one image in the admin product editor.

### Keeping the free Render service awake

Render free web services sleep after about 15 minutes without traffic. AtoZ
keeps the API warm in two ways:

- **Open app tabs:** every mounted SPA calls `GET <api>/health` every 14
  minutes (`frontend/src/hooks/useKeepAlive.js`). The request is ignored if it
  fails, so a background heartbeat never interrupts the UI.
- **Scheduled GitHub Actions ping:** `.github/workflows/keep-alive.yml` calls
  `https://atoz-2.onrender.com/api/health` every 14 minutes, and can be run
  manually from the repository's **Actions → Keep alive → Run workflow**
  screen. Set a repository variable named `KEEP_ALIVE_URL` to point the ping at
  a different deployment.

GitHub scheduled workflows can occasionally be delayed during high load. For a
guaranteed wake-up when no browser is open, point an external uptime monitor at
`GET /api/health` with a check interval of 14 minutes or less. The health
endpoint is unauthenticated and excluded from the API rate limiter.

### Log aggregation and alerting baseline

The API writes newline-delimited JSON to stdout/stderr; it does not embed a
logging provider or credentials. Forward both streams to your hosting
platform's log drain or an agent/sidecar that preserves each line's original
JSON payload and the collector's ingestion timestamp (the application does not
add timestamps to log entries). Startup, shutdown, and fatal bootstrap lines
are sometimes plain text, so keep raw output and do not silently discard
non-JSON lines. Configure any collector credentials in the deployment
platform's secret store, never in this repository or `.env.example`. No extra
application environment variables are required for this baseline;
`LOG_REQUESTS` is the only logging toggle.

`LOG_REQUESTS` (documented in `backend/.env.example`) controls only the
per-request `level: "info"` lines and defaults to on outside tests. Error,
warning, and audit lines still use structured JSON when request logging is
disabled, so leave it enabled in deployed environments.

Structured lines to route and retain:

- **Requests** (`level: "info"`, stdout): `requestId`, `method`, `path`,
  `status`, and `durationMs`. `path` has the query string stripped.
- **Unexpected server failures** (`level: "error"`, stderr): `requestId`,
  `method`, `path`, `status`, `name`, `message`, and server-side `stack`.
  Only failures with status `>= 500` are logged; expected client errors are
  not.
- **Admin audit** (`level: "audit"`, stdout): `requestId`, `adminId`, `method`,
  `path`, and `status` for state-changing admin requests. The same entries are
  also persisted and viewable through the admin audit log.
- **Warnings** (`level: "warn"`, stderr): operational events such as
  `email_skipped` and `email_delivery_failed`.

Request bodies, headers, cookies, query strings, and credentials are
deliberately omitted from application logs. Keep those exclusions when adding
collector processors or alert annotations.

**Correlating an incident.** Every response, including errors and `429`s,
carries a server-generated UUID in `x-request-id`; inbound client values are
ignored. Quote that header when reporting a failure and filter request,
server-error, and admin-audit lines by the same `requestId` to join the
response to its request metadata, stack trace, and audit record. A failed
request normally produces both an error line and a completed-request line
with the same id, so count only one level or deduplicate by `requestId` when
calculating error rates.

**Suggested alert signals.** Tune thresholds to normal traffic volume and
route alerts through the hosting/observability platform of your choice:

- **5xx and error spikes:** alert on a sustained rise in `level: "error"`
  lines (for example, above baseline over five minutes) and on request lines
  with `status >= 500`, grouped by `path` and `status`. Exclude
  `/api/health` from the application error-rate alert so health probes are
  handled by the dedicated check below. Use `requestId` to open the matching
  stack trace.
- **Health-check failures:** configure the platform or an external uptime
  probe to call `GET /api/health` and alert on any non-`200` response or
  missing successful checks (for example, two consecutive failures). A `503`
  means the process is reachable but MongoDB is disconnected; it also appears
  as a request line with `path: "/api/health"` and `status: 503`.
- **Rate-limit anomalies:** alert on sudden or sustained increases in request
  lines with `status: 429`, grouped by `path`. Auth-route spikes may indicate
  credential stuffing; cart or general API spikes may indicate scraping or a
  stuck client. Response `RateLimit-*` and `Retry-After` headers are visible
  at the edge/client but are not part of the JSON request log. Application
  logs intentionally omit client IPs, so use proxy/platform metrics if
  per-IP investigation is needed, and verify `TRUST_PROXY` is configured when
  the API sits behind a proxy.
- **Other actionable events:** alert on `email_delivery_failed` or
  `audit_persist_failed` if notification delivery or the durable audit trail
  is business-critical.

Keep enough retention to investigate incidents and audit investigations.
After deploying a new environment, verify that both stdout and stderr reach the
collector, that JSON lines parse, that `x-request-id` is searchable, and that
each alert rule can be triggered in staging without committing collector
credentials.

## Project status

See `progress.md` for the current project status and `TASKS.md` for the
prioritized roadmap. Development rules are documented in `AGENTS.md`.

Core commerce flows are implemented and API-driven: cookie/Bearer auth with
rotating refresh sessions, catalogue search/filter/sort/pagination with
disjunctive filter facet counts, cart and
guest merge, coupons, cash-on-delivery checkout and order lifecycle,
reviews, wishlist, Cloudinary uploads, Resend email verification and password
reset with matching verification, forgot-password, and reset-password screens,
order confirmation/status emails, the admin dashboard/management screens
with audit logs, and persisted light/dark/system theming with an accessible
theme toggle and prepaint handling to avoid a light flash.

## Known limitations

- Deployment is documented and the health probe exists, but no staging or
  production environment has been provisioned or smoke-tested yet. The
  single-service Render monolith setup (`package.json`, `render.yaml`,
  Express SPA serving) and the alternative Docker images were verified locally;
  a live Render deploy still requires a Render account and credentials.
- Request, error, audit, and warning logs are single-line JSON; request,
  server-error, and admin-audit lines carry the response's `x-request-id`.
  The README documents a provider-neutral aggregation and alerting baseline,
  but no production log drain or alert rules have been provisioned yet.
- Automated axe scans cover the shared shell, auth and auth-email screens,
  catalog, product details, checkout, orders, wishlist, and admin pages; colour
  contrast is covered by a manual WCAG AA review plus an automated contrast
  regression test because jsdom cannot evaluate rendered colours. Dark mode
  keeps legacy light-surface utilities readable through a compatibility layer
  in `frontend/src/index.css`; new components should use semantic tokens.
