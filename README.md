# AtoZ

AtoZ is a full-stack e-commerce application with a React storefront and an
Express/MongoDB API. This repository contains two applications:

| Directory  | Description                                   |
| ---------- | --------------------------------------------- |
| `backend/` | Express REST API, MongoDB models, JWT auth    |
| `frontend/`| React + Vite storefront and admin UI          |

## Tech stack

- **Frontend:** React 19, Vite, React Router 7, Tailwind CSS, React Hook Form + Zod 4, next-themes (light/dark/system), Zustand, TanStack Query
- **Backend:** Node.js, Express, MongoDB, Mongoose, JWT, Zod 4
- **Payments:** SSLCommerz (sandbox by default; live-ready)
- **Images:** Cloudinary (product image uploads)
- **Email:** Resend transactional email API (verification, password reset, order updates)

## Prerequisites

- Node.js 20 or newer (developed on Node 26)
- npm 10 or newer
- A MongoDB instance (local `mongod` or a MongoDB Atlas connection string)

## Repository layout

```
atoz/
├── backend/
│   ├── src/
│   │   ├── app.js              # Express app (middleware + routes)
│   │   ├── index.js            # Server entry point
│   │   ├── server.js           # Connect-then-listen bootstrap
│   │   ├── config/             # Environment, database, payments, proxy trust, email
│   │   ├── controllers/        # Request handlers
│   │   ├── middlewares/        # Auth, roles, rate limits, logging, uploads
│   │   ├── models/             # Mongoose schemas
│   │   ├── routes/             # API route definitions
│   │   ├── services/           # Cart, orders, coupons, reviews, wishlist, payments, uploads, email
│   │   ├── utils/              # Auth sessions, errors, logging, responses
│   │   └── validator/          # Zod request schemas
│   ├── scripts/                # Smoke check and safe index creation
│   └── tests/                  # Vitest + Supertest tests
├── frontend/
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
| `CLIENT_URL`  | No       | Comma-separated CORS allowlist. Defaults to `http://localhost:5173`.|
| `MONGO_URI`   | Yes      | MongoDB connection string.                                         |
| `JWT_SECRET`  | Yes      | Secret used to sign and verify JWTs. Required in every environment; production requires a random value of at least 32 characters. |
| `SALT_ROUNDS` | Yes      | bcrypt salt rounds used when hashing passwords.                    |
| `TRUST_PROXY` | No       | Set when behind a reverse proxy/load balancer so rate limits use the client IP (`1` for one hop, or trusted proxy IPs/CIDR ranges). Ignored by default; invalid or permissive values stop startup. |
| `REFRESH_TOKEN_TTL_DAYS` | No | Refresh-session lifetime in days. Defaults to `30`.       |
| `SSLCZ_STORE_ID` | Yes   | SSLCommerz store id (sandbox by default).                          |
| `SSLCZ_STORE_PASSWD` | Yes | SSLCommerz store password.                                     |
| `SSLCZ_IS_SANDBOX` | No  | `true` (default) uses the gateway sandbox; `false` uses live.      |
| `SSLCZ_SUCCESS_URL` | Yes | Absolute URL the gateway redirects to after a successful payment. |
| `SSLCZ_FAIL_URL` | Yes    | Absolute URL the gateway redirects to after a failed payment.      |
| `SSLCZ_CANCEL_URL` | Yes  | Absolute URL the gateway redirects to when payment is cancelled.   |
| `SSLCZ_IPN_URL` | Yes     | Absolute URL for SSLCommerz instant payment notifications.         |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Yes | Cloudinary credentials for product image uploads; uploads return `503` until all three are set. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Production | Resend API key and sender address (`no-reply@example.com` or `AtoZ <no-reply@example.com>`) for transactional email. Required together in production; omitting both outside production disables delivery with a secret-free skipped-email warning. |
| `EMAIL_REPLY_TO` | No | Optional reply-to address for transactional email. |
| `LOW_STOCK_THRESHOLD` | No | Products at or below this stock level are flagged low stock. Defaults to `5`. |
| `LOG_REQUESTS` | No | Structured JSON request logs. Defaults to on outside tests. |
| `API_RATE_LIMIT_*`, `AUTH_RATE_LIMIT_*`, `CART_RATE_LIMIT_*` | No | Optional rate-limit window/max overrides; defaults are documented in `.env.example`. |

Auth, payment, proxy, and email configuration are validated during server
startup, so a missing/short production `JWT_SECRET`, a missing/malformed payment
value, an invalid/permissive `TRUST_PROXY` value, or missing/malformed
production email settings stop the process before it accepts requests.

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
| `VITE_API_URL` | Yes      | Base URL of the backend API, e.g. `http://localhost:3000/api`. |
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
| GET    | `/`                            | Public | Health message                 |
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

### Build and start with Docker

Both apps have production Dockerfiles:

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

Without Docker, the equivalent build and start commands are:

```bash
# Backend: no build step; install production dependencies and start.
cd backend
npm install --omit=dev               # no lockfile is committed for the backend
NODE_ENV=production npm start        # runs node src/index.js

# Frontend: produce static assets for any static host / CDN.
cd ../frontend
npm ci
npm run build                        # output in frontend/dist/
```

The backend listens on `PORT` (default `3000`). Serve `frontend/dist/` from a
static host and point `VITE_API_URL` at the backend's public `/api` URL **at
build time** (Vite inlines it).

### Deploy on Render with Docker

`render.yaml` is a Render Blueprint that provisions:

- `atoz-api` — Docker web service built from `backend/Dockerfile`, health check
  `/api/health`.
- `atoz-web` — Docker web service built from `frontend/Dockerfile`; nginx
  serves the SPA, proxies `/api/*` to `atoz-api`, and checks `/` for health.
- `atoz-health-ping` — Docker cron job built from the backend image that runs
  `node scripts/smoke-check.js` against `GET /api/health` on a
  `*/14 * * * *` schedule.

1. Push this repository to GitHub.
2. In the Render Dashboard choose **New → Blueprint**, select the repository,
   and apply `render.yaml`.
3. Provide values for the `sync: false` environment variables listed below.
   `JWT_SECRET` is generated automatically; `CLIENT_URL`, `API_HOST`,
   `API_SCHEME`, and `BACKEND_HOSTNAME` are wired between the services by the
   Blueprint, and the frontend is built with `VITE_API_URL=/api`.
4. After the first deploy, set the SSLCommerz callback URLs to the actual
   `atoz-web` and `atoz-api` `onrender.com` URLs (or your custom domains):
   `https://<frontend>/checkout?payment=success`, `...?payment=failed`,
   `...?payment=cancelled`, and `https://<api>/api/payments/ipn`.
5. Apply MongoDB indexes once before sending traffic (see **Database indexes**).
   Render's free web plan does not support pre-deploy commands; run
   `npm run db:indexes` from a machine with the production `MONGO_URI`, or
   upgrade the service and add `preDeployCommand: npm run db:indexes`.
6. Verify the deployed API with `SMOKE_API_URL=https://<api>/api npm run smoke`
   from `backend/`, then complete the manual smoke-test checks below.

MongoDB is not offered by Render; use MongoDB Atlas (or another MongoDB
provider) for `MONGO_URI`. Render free web services spin down after 15 minutes
without inbound traffic, so the cron ping keeps `atoz-api` awake. The cron
schedule is UTC standard cron: `*/14 * * * *` runs at minutes 0, 14, 28, 42,
and 56 of each hour. Standard cron cannot express an exact rolling 14-minute
interval across hour boundaries, so the 56-to-00 interval is 4 minutes; the
longest interval is 14 minutes, still inside the 15-minute idle timeout. Render
cron jobs are billed separately with a minimum monthly charge. Free web
services share a workspace monthly instance-hour allowance; keeping only the
API awake leaves room for the frontend to spin down when idle, so check the
Render free-tier limits before running multiple always-on services.

Because `onrender.com` is on the Public Suffix List, the two `onrender.com`
subdomains are cross-site. The Blueprint keeps browser requests same-origin by
having the frontend nginx proxy `/api/*` to `atoz-api`, so auth cookies stay
first-party and `COOKIE_SAME_SITE=strict` works even in browsers that block
third-party cookies (for example Safari). `COOKIE_SAME_SITE=none` remains
available for deployments where the browser calls the API directly across
sites.

### Environment variables

Render automatically provides `RENDER_EXTERNAL_URL` and
`RENDER_EXTERNAL_HOSTNAME`; do not set them manually. The Blueprint uses
`RENDER_EXTERNAL_URL` from `atoz-web` for the API's `CLIENT_URL`, and
`RENDER_EXTERNAL_HOSTNAME` from `atoz-api` for the frontend's `API_HOST` and
the cron's `BACKEND_HOSTNAME`; the frontend also sets `API_SCHEME=https` and
`VITE_API_URL=/api`.

#### Backend (`atoz-api`)

| Variable | Required | Notes |
| -------- | -------- | ----- |
| `NODE_ENV` | Yes | Set to `production`; enables secure cookies and hides stack traces. |
| `PORT` | No | Defaults to `3000`; the Docker image and Blueprint use `10000`. |
| `CLIENT_URL` | Yes | Comma-separated exact frontend origins allowed by CORS, e.g. `https://atoz-web.onrender.com`. Blueprint derives it from `atoz-web`'s `RENDER_EXTERNAL_URL`. |
| `TRUST_PROXY` | No | Set to `1` on Render (the Blueprint does this) so rate limiting uses the client IP behind Render's proxy. |
| `COOKIE_SAME_SITE` | No | `strict` (default), `lax`, or `none`. Set to `none` only when the browser calls the API directly across sites; production also sets `Secure`. The Blueprint keeps requests same-origin via the frontend proxy and sets `strict`. Invalid values stop startup. |
| `MONGO_URI` | Yes | MongoDB Atlas/production connection string. |
| `JWT_SECRET` | Yes | Random secret of at least 32 characters in production; the Blueprint generates it. Never reuse the development value. |
| `SALT_ROUNDS` | Yes | bcrypt cost, e.g. `10`. |
| `REFRESH_TOKEN_TTL_DAYS` | No | Refresh-session lifetime; defaults to `30`. |
| `LOW_STOCK_THRESHOLD` | No | Defaults to `5`. |
| `LOG_REQUESTS` | No | Defaults to on outside tests; logs are JSON lines. Admin mutations are also written as `level: "audit"` lines with the admin id and outcome, and persisted to the `auditlogs` collection. |
| `API_RATE_LIMIT_WINDOW_MS`, `API_RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_WINDOW_MS`, `AUTH_RATE_LIMIT_MAX`, `CART_RATE_LIMIT_WINDOW_MS`, `CART_RATE_LIMIT_MAX` | No | Optional rate-limit overrides; see `backend/.env.example` for defaults. |
| `SSLCZ_STORE_ID`, `SSLCZ_STORE_PASSWD` | Yes | SSLCommerz credentials (sandbox or live). |
| `SSLCZ_IS_SANDBOX` | Yes | `true` for sandbox, `false` for live. Blueprint defaults to `true`. |
| `SSLCZ_SUCCESS_URL`, `SSLCZ_FAIL_URL`, `SSLCZ_CANCEL_URL` | Yes | Public frontend URLs, e.g. `https://<frontend>/checkout?payment=success`. |
| `SSLCZ_IPN_URL` | Yes | Public `https://<api>/api/payments/ipn`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Yes | Image uploads return `503` until all three are set. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Yes | Transactional email via Resend; verified sender address. Startup fails in production when missing or when the example placeholder key is used. |
| `EMAIL_REPLY_TO` | No | Optional reply-to mailbox for transactional email. |

The backend refuses to start when `JWT_SECRET` is missing (or weak in
production), SSLCommerz configuration is incomplete, production email settings
are missing/malformed, `TRUST_PROXY` is invalid, or `COOKIE_SAME_SITE` is not
`strict`, `lax`, or `none`. CORS only allows the exact origins listed in
`CLIENT_URL`.

#### Frontend (`atoz-web`)

| Variable | Required | Notes |
| -------- | -------- | ----- |
| `API_HOST` | Yes (or `VITE_API_URL`) | API hostname (no scheme) used by the nginx `/api/*` proxy and as the build-time fallback. Blueprint derives it from `atoz-api`'s `RENDER_EXTERNAL_HOSTNAME`. |
| `API_SCHEME` | No | Scheme for the nginx API proxy; defaults to `https`. Set to `http` for a local plain-HTTP backend. |
| `VITE_API_URL` | No | API base URL baked in at build time. Blueprint sets `/api` so browser requests go through nginx; set an absolute URL only for direct cross-origin API calls. Required for a local `docker build` unless `API_HOST` is supplied as a build arg. |
| `VITE_API_TIMEOUT_MS` | No | Optional request timeout in milliseconds; defaults to `15000`. |

#### Health-ping cron (`atoz-health-ping`)

| Variable | Required | Notes |
| -------- | -------- | ----- |
| `BACKEND_HOSTNAME` | Yes (or `SMOKE_API_URL`) | Blueprint derives it from `atoz-api`'s `RENDER_EXTERNAL_HOSTNAME`; `smoke-check.js` turns it into `https://<BACKEND_HOSTNAME>/api`. |
| `SMOKE_API_URL` | No | Explicit API base URL (for example a custom domain); takes precedence over `BACKEND_HOSTNAME`. |

The cron uses `backend/Dockerfile` with `dockerCommand: node
scripts/smoke-check.js`, so it exits after one health request and needs no
database or application credentials.

### Database indexes

Models declare indexes for the main storefront, admin listing, payment lookup,
cart owner, review, wishlist, and refresh-token query paths. Index definitions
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
SMOKE_API_URL=https://api.example.com/api npm run smoke
# or, for the Render Blueprint where BACKEND_HOSTNAME is set:
BACKEND_HOSTNAME=atoz-api.onrender.com npm run smoke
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
6. Upload one image in the admin product editor.
7. Start an SSLCommerz sandbox payment before switching to live credentials.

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
  `email_skipped`, `email_delivery_failed`, and
  `payment_after_cancellation`. A payment-after-cancellation warning includes
  the order, transaction, and amount so the refund can be handled manually.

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
- **Other actionable events:** route `payment_after_cancellation` warnings to
  the operations queue for refund follow-up, and alert on
  `email_delivery_failed` or `audit_persist_failed` if notification delivery
  or the durable audit trail is business-critical.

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
guest merge, coupons, checkout, SSLCommerz payments and order lifecycle,
reviews, wishlist, Cloudinary uploads, Resend email verification and password
reset with matching verification, forgot-password, and reset-password screens,
order confirmation/status emails, the admin dashboard/management screens
with audit logs, and persisted light/dark/system theming with an accessible
theme toggle and prepaint handling to avoid a light flash.

## Known limitations

- Deployment is documented and the health probe exists, but no staging or
  production environment has been provisioned or smoke-tested yet. The Docker
  images and Render Blueprint (`render.yaml`, including the 14-minute health
  ping cron) are checked in and the underlying build steps were verified
  locally; a live `docker build`/Render deploy still requires a Docker daemon
  and Render credentials.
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
