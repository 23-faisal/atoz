# AtoZ

AtoZ is a full-stack e-commerce application with a React storefront and an
Express/MongoDB API. This repository contains two applications:

| Directory  | Description                                   |
| ---------- | --------------------------------------------- |
| `backend/` | Express REST API, MongoDB models, JWT auth    |
| `frontend/`| React + Vite storefront and admin UI          |

## Tech stack

- **Frontend:** React 19, Vite, React Router, Tailwind CSS, Zustand, TanStack Query
- **Backend:** Node.js, Express, MongoDB, Mongoose, JWT, Zod
- **Payments:** SSLCommerz (planned)
- **Images:** Cloudinary (planned)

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
│   │   ├── config/             # Environment + database setup
│   │   ├── controllers/        # Request handlers
│   │   ├── middlewares/        # Auth and role checks
│   │   ├── models/             # Mongoose schemas
│   │   ├── routes/             # API route definitions
│   │   └── utils/              # Shared helpers
│   └── tests/                  # Vitest + Supertest tests
├── frontend/
│   └── src/
│       ├── components/         # Reusable UI components
│       ├── pages/              # Route-level pages
│       ├── hooks/              # Shared hooks
│       ├── lib/                # Utilities and API client (in progress)
│       ├── store/              # Zustand stores (in progress)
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
process exits with a non-zero status.

### Backend environment variables

| Variable      | Required | Description                                                        |
| ------------- | -------- | ------------------------------------------------------------------ |
| `NODE_ENV`    | No       | `development`, `test`, or `production`. Defaults to development.   |
| `PORT`        | No       | HTTP port. Defaults to `3000`.                                     |
| `CLIENT_URL`  | No       | Comma-separated CORS allowlist. Defaults to `http://localhost:5173`.|
| `MONGO_URI`   | Yes      | MongoDB connection string.                                         |
| `JWT_SECRET`  | Yes      | Secret used to sign and verify JWTs.                               |
| `SALT_ROUNDS` | Yes      | bcrypt salt rounds used when hashing passwords.                    |
| `SSLCZ_STORE_ID` | Yes   | SSLCommerz store id (sandbox by default).                          |
| `SSLCZ_STORE_PASSWD` | Yes | SSLCommerz store password.                                     |
| `SSLCZ_IS_SANDBOX` | No  | `true` (default) uses the gateway sandbox; `false` uses live.      |
| `SSLCZ_SUCCESS_URL` | Yes | Absolute URL the gateway redirects to after a successful payment. |
| `SSLCZ_FAIL_URL` | Yes    | Absolute URL the gateway redirects to after a failed payment.      |
| `SSLCZ_CANCEL_URL` | Yes  | Absolute URL the gateway redirects to when payment is cancelled.   |
| `SSLCZ_IPN_URL` | Yes     | Absolute URL for SSLCommerz instant payment notifications.         |

Payment configuration is validated during server startup, so a missing or
malformed value stops the process before it accepts requests.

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
| `VITE_API_URL` | Yes      | Base URL of the backend API, e.g. `http://localhost:3000/api`. The shared API client (planned in `INT-01`) consumes this value. |

### Frontend scripts

| Command         | Description                                  |
| --------------- | -------------------------------------------- |
| `npm run dev`   | Start the Vite development server            |
| `npm run build` | Create a production build in `dist/`         |
| `npm run preview` | Preview the production build              |
| `npm test`      | Run the Vitest + Testing Library suite       |
| `npm run test:watch` | Run tests in watch mode                 |
| `npm run lint`  | Run ESLint                                   |

## API overview

All routes are prefixed with `/api`. See [`docs/API.md`](docs/API.md) for the
full reference (every route, payloads, and error codes). Successful responses use
`{ "success": true, "message": "...", ...resource }`, with the resource fields
(e.g. `products`, `orders`, `cart`) at the top level and `total`, `page`,
`pageSize`, and `totalPages` on paginated lists. Errors use
`{ "success": false, "message": "..." }` plus `details` for validation
failures.

| Method | Route                          | Access | Description                    |
| ------ | ------------------------------ | ------ | ------------------------------ |
| GET    | `/`                            | Public | Health message                 |
| POST   | `/api/users/register`          | Public | Register a user                |
| POST   | `/api/users/login`             | Public | Log in and receive a JWT cookie|
| GET    | `/api/users/profile`           | Auth   | Current user profile           |
| POST   | `/api/users/logout`            | Public | Clear the auth cookie          |
| GET    | `/api/products/all-products`   | Public | List products                  |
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

Authentication accepts either the `httpOnly` session cookie set at login or
an `Authorization: Bearer <token>` header.

## Testing

Both applications use Vitest.

```bash
cd backend && npm test && npm run lint
cd frontend && npm test && npm run lint && npm run build
```

These same checks run automatically in GitHub Actions for every push and pull
request to `main` (see `.github/workflows/ci.yml`). The backend job runs ESLint
and the Vitest + Supertest suite with coverage thresholds (using an in-memory
MongoDB); the frontend job runs ESLint, the Vitest + Testing Library suite, and
the production build.

## Project status

See `progress.md` for the current project status and `TASKS.md` for the
prioritized roadmap. Development rules are documented in `AGENTS.md`.

## Known limitations

- Production deployment configuration and a health check (`DEPLOY-01`) are not
  in place yet.
- Request and error logs are single-line JSON with a per-request `x-request-id`;
  there is no log aggregation or alerting yet.
- Automated axe scans cover the shared shell, auth, catalog grid, filters, and
  admin sidebar; product details, checkout, order pages, and the rest of admin
  still need coverage (`A11Y-02`). Colour contrast is checked manually because
  jsdom cannot evaluate it.
