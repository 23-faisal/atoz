# AtoZ API Reference

The AtoZ backend is an Express + MongoDB REST API. This document is the
contract every client can rely on; it is checked against the route files in
`backend/src/routes/`.

- **Base URL:** `http://localhost:3000` (configurable with `PORT`)
- **API prefix:** `/api`
- **Content type:** `application/json` for every request and response except
  `POST /api/admin/uploads/image`, which takes `multipart/form-data`

## Authentication

Every route marked **Auth** requires a signed-in user; **Admin** additionally
requires the `admin` role. Two transports are accepted:

1. The `token` `httpOnly` cookie set by register/login (`sameSite: "strict"`,
   `secure` in production).
2. An `Authorization: Bearer <jwt>` header, for API clients.

Access tokens are HS256 JWTs containing the user id, name, email, role, and
`tokenVersion`, and expire after 36 hours; tokens signed with another algorithm
or an outdated `tokenVersion` are rejected as invalid. Register/login also set a rotating
`refreshToken` cookie (also `httpOnly`, `sameSite: "strict"`, scoped to
`/api/users`, 30 days by default). `POST /api/users/refresh` exchanges it for a
fresh access token and rotates the refresh token; the old value is rejected
immediately. Logout revokes the presented refresh session; `logout-all` revokes
every refresh session for the signed-in user. Registration emails a 24-hour
single-use email-verification link and exposes `emailVerified` on the public
user; only the token hash is stored on the user document. A completed password
reset revokes every refresh session and increments `tokenVersion`, invalidating
all existing access tokens.

Missing credentials are `401`; insufficient role is `403`. Auth and private
data responses are sent with `Cache-Control: no-store` and `Pragma: no-cache`.

Guest carts are identified by the `x-guest-id` header (any non-empty string,
stored by the browser). Logging in merges the guest cart into the user cart.

## Response envelope

Successful responses:

```json
{
  "success": true,
  "message": "Products fetched successfully",
  "products": []
}
```

The resource fields live at the top level. Paginated lists always include
`total`, `page`, `pageSize`, and `totalPages`.

Errors:

```json
{
  "success": false,
  "message": "Validation failed",
  "details": [{ "field": "price", "message": "Price must be a number" }]
}
```

`details` is present for `400` validation failures. Every response includes an
`x-request-id` header; quote it when reporting a server error.

| Status | Meaning |
| ------ | ------- |
| `400` | Invalid body, query, or business rule |
| `401` | Missing/invalid token, or wrong credentials |
| `403` | Authenticated but not allowed (admin routes, CORS origin) |
| `404` | Resource not found or not visible to the caller |
| `409` | Unique constraint conflict (e.g. email, SKU), or a concurrent checkout/status update conflict |
| `413` | Request body too large |
| `429` | Rate limit exceeded |
| `500` | Unexpected server error (logged with the request id) |
| `502` / `503` | Payment or image provider unavailable/not configured |

## Rate limits

| Scope | Default | Overrides |
| ----- | ------- | --------- |
| All `/api/*` except `GET /api/health` | 300 requests / min / IP | `API_RATE_LIMIT_WINDOW_MS`, `API_RATE_LIMIT_MAX` |
| `POST /api/users/register`, `POST /api/users/login`, `POST /api/users/refresh`, `POST /api/users/verify-email`, `POST /api/users/resend-verification`, `POST /api/users/forgot-password`, `POST /api/users/reset-password` | 20 requests / 15 min / IP | `AUTH_RATE_LIMIT_WINDOW_MS`, `AUTH_RATE_LIMIT_MAX` |
| `/api/cart/*` | 120 requests / min / IP | `CART_RATE_LIMIT_WINDOW_MS`, `CART_RATE_LIMIT_MAX` |

Exceeding a limit returns `429` with the standard error envelope. The
`/api/users` and `/api/cart` routes keep their stricter limits in addition to
the general API cap. `GET /api/health` is never rate-limited.

Limits are keyed by client IP. When the API sits behind a reverse proxy or load
balancer, set `TRUST_PROXY` to the number of trusted proxy hops (for example
`1`) or to trusted proxy IPs/CIDR ranges so `X-Forwarded-For` is used safely;
otherwise all clients share the proxy's IP. When unset, forwarded headers are
ignored. Invalid or permissive values such as `true` or `*` stop server startup with a clear error.

## Endpoint index

| Method | Route | Access |
| ------ | ----- | ------ |
| GET | `/` | Public |
| GET | `/api/health` | Public |
| POST | `/api/users/register` | Public |
| POST | `/api/users/verify-email` | Public (token) |
| POST | `/api/users/resend-verification` | Auth |
| POST | `/api/users/forgot-password` | Public |
| POST | `/api/users/reset-password` | Public (token) |
| POST | `/api/users/login` | Public |
| POST | `/api/users/refresh` | Public (refresh cookie) |
| POST | `/api/users/password` | Auth |
| GET | `/api/users/profile` | Auth |
| POST | `/api/users/logout-all` | Auth |
| GET | `/api/users/addresses` | Auth |
| POST | `/api/users/addresses` | Auth |
| PATCH | `/api/users/addresses/:addressId` | Auth |
| DELETE | `/api/users/addresses/:addressId` | Auth |
| POST | `/api/users/logout` | Public |
| GET | `/api/products/all-products` | Public |
| GET | `/api/products/facets` | Public |
| GET | `/api/products/best-seller` | Public |
| GET | `/api/products/new-arrivals` | Public |
| GET | `/api/products/similar-product/:id` | Public |
| GET | `/api/products/:id` | Public |
| POST | `/api/products/create-product` | Admin |
| PUT | `/api/products/edit-product/:id` | Admin |
| DELETE | `/api/products/delete-product/:id` | Admin |
| GET | `/api/products/:id/reviews` | Public |
| POST | `/api/products/:id/reviews` | Auth |
| DELETE | `/api/products/:id/reviews` | Auth |
| GET | `/api/cart` | Public (user or guest) |
| POST | `/api/cart/items` | Public (user or guest) |
| PATCH | `/api/cart/items/:lineId` | Public (user or guest) |
| DELETE | `/api/cart/items/:lineId` | Public (user or guest) |
| DELETE | `/api/cart` | Public (user or guest) |
| GET | `/api/wishlist` | Auth |
| POST | `/api/wishlist` | Auth |
| DELETE | `/api/wishlist/:productId` | Auth |
| POST | `/api/coupons/validate` | Auth |
| POST | `/api/orders` | Auth |
| GET | `/api/orders` | Auth |
| GET | `/api/orders/:id` | Auth |
| GET | `/api/orders/admin/all` | Admin |
| PATCH | `/api/orders/:id/cancel` | Auth |
| PATCH | `/api/orders/:id/refund` | Admin |
| PATCH | `/api/orders/:id/status` | Admin |
| POST | `/api/payments/session` | Auth |
| POST | `/api/payments/ipn` | Public (SSLCommerz) |
| GET | `/api/admin/users` | Admin |
| POST | `/api/admin/users` | Admin |
| PATCH | `/api/admin/users/:id/role` | Admin |
| DELETE | `/api/admin/users/:id` | Admin |
| GET | `/api/admin/products` | Admin |
| GET | `/api/admin/products/:id` | Admin |
| GET | `/api/admin/metrics` | Admin |
| GET | `/api/admin/audit-logs` | Admin |
| GET | `/api/admin/coupons` | Admin |
| GET | `/api/admin/coupons/:id` | Admin |
| POST | `/api/admin/coupons` | Admin |
| PATCH | `/api/admin/coupons/:id` | Admin |
| DELETE | `/api/admin/coupons/:id` | Admin |
| POST | `/api/admin/uploads/image` | Admin |

---

## Health

### GET `/`

```json
{
  "success": true,
  "message": "Welcome to the backend server"
}
```

### GET `/api/health`

Public liveness/readiness probe for hosting platforms. It reports only whether
the process is up and the database connection is usable.

Healthy (`200`):

```json
{
  "success": true,
  "message": "Service healthy",
  "status": "ok",
  "database": "connected"
}
```

Database unavailable (`503`):

```json
{
  "success": false,
  "message": "Service unavailable",
  "status": "degraded",
  "database": "disconnected"
}
```

For a post-deploy check, `cd backend && npm run smoke` calls
`${SMOKE_API_URL}/health` (`SMOKE_API_URL` defaults to
`http://localhost:3000/api`) and exits non-zero if the endpoint is unreachable,
times out, returns non-`200`, returns invalid JSON, or does not report
`status: "ok"` / `database: "connected"`.

---

## Users

### POST `/api/users/register`

Public. Creates a customer and signs them in.

Body:

```json
{
  "name": "Ayesha Rahman",
  "email": "ayesha@example.com",
  "password": "secret123"
}
```

`name` ≥ 3 characters, a valid email, `password` ≥ 6 characters. `400` when the
email is taken.

`201` response:

```json
{
  "success": true,
  "message": "User registered successfully",
  "user": { "_id": "...", "name": "Ayesha Rahman", "email": "ayesha@example.com", "role": "customer", "emailVerified": false },
  "token": "<jwt>"
}
```

Also sets the `token` and `refreshToken` cookies. Registration issues a 24-hour
single-use verification token stored only as a SHA-256 hash and emails a link to
`<first CLIENT_URL origin>/verify-email?token=<raw-token>` through Resend. Email
delivery is best-effort: a provider failure is logged without the token and
does not fail registration. The raw token is never returned in the API response.

The frontend handles verification at `/verify-email?token=<raw-token>`,
forgot-password requests at `/forgot-password` (linked from login), and password
resets at `/reset-password?token=<raw-reset-token>`. The profile page shows the
email verification status and exposes a resend action when unverified.

### POST `/api/users/verify-email`

Public. Body `{ "token": "<raw verification token>" }`. Consumes an unexpired
token, marks `emailVerified: true`, and clears the stored hash and expiry.
`200`:

```json
{ "success": true, "message": "Email verified successfully" }
```

`400` with `"Invalid or expired verification token"` for unknown, expired, or
already-used tokens (the same generic message for all three). A missing/empty
token returns `400` `"Validation failed"` with a `token` detail.

### POST `/api/users/resend-verification`

Auth. Invalidates any previous verification token for the signed-in user, saves
a fresh 24-hour token, and resends the verification email. Always responds with
the same generic `200` for verified and unverified accounts; already-verified
accounts receive no new token or email. Delivery failures are logged without
the token and still return the same response.

```json
{
  "success": true,
  "message": "If your email needs verification, a verification email has been sent"
}
```

### POST `/api/users/forgot-password`

Public. Body `{ "email": "ayesha@example.com" }`. When the email belongs to an
account, any previous reset token is invalidated, a fresh single-use 30-minute
token is stored only as a SHA-256 hash, and a Resend email is sent with a link to
`<first CLIENT_URL origin>/reset-password?token=<raw-token>`. Repeating the
request replaces the previous token and resends the email. Email delivery is
best-effort: provider failures are logged without the token, link, or email
address and still return the same response.

The response is always the same generic `200`, whether or not the email is
registered, so the endpoint cannot be used to enumerate accounts:

```json
{
  "success": true,
  "message": "If an account exists for that email, a password reset link has been sent"
}
```

A missing or malformed email returns `400` `"Validation failed"` with an
`email` detail. The frontend forgot-password screen reuses the login page layout
and shows the same generic response without revealing whether the account
exists.

### POST `/api/users/reset-password`

Public. Body:

```json
{ "token": "<raw reset token>", "newPassword": "new-secret-123" }
```

Consumes an unexpired token atomically, replaces the password (minimum 6
characters), clears the stored token hash and expiry, revokes every refresh
session, and increments `tokenVersion`; the caller's auth cookies are also
cleared. Existing access tokens and refresh cookies are rejected immediately.

`200`:

```json
{ "success": true, "message": "Password reset successfully" }
```

`400` with `"Invalid or expired password reset token"` for unknown, expired, or
already-used tokens (the same generic message for all three). A missing/empty
token or a new password shorter than 6 characters returns `400`
`"Validation failed"` with a `token` or `newPassword` detail, and does not
consume the token.

### POST `/api/users/login`

Public. Body `{ "email", "password" }`. `401` for unknown email or wrong
password (same message for both).

`200` response:

```json
{
  "success": true,
  "message": "User logged in successfully",
  "user": { "_id": "...", "name": "...", "email": "...", "role": "customer", "emailVerified": false },
  "token": "<jwt>"
}
```

Also sets the `token` and `refreshToken` cookies. If `x-guest-id` is sent, that
guest cart is merged into the user's cart before the response (skipped while
another login holds the guest cart's two-minute merge claim, so lines are never
applied twice).

### POST `/api/users/refresh`

Public, but requires the `refreshToken` cookie. Rotates the refresh session and
returns a fresh access token. `200`:

```json
{
  "success": true,
  "message": "Session refreshed successfully",
  "user": { "_id": "...", "name": "...", "email": "...", "role": "customer", "emailVerified": false },
  "token": "<jwt>"
}
```

The response also sets new `token` and `refreshToken` cookies. The presented
refresh token is consumed atomically, so replaying it or presenting it
concurrently returns `401` for every request except the single rotation that
issued the replacement (as do a missing, tampered, or expired token). Only the
newest 10 sessions are kept per user; additional sign-ins drop the oldest.

### GET `/api/users/profile`

Auth. `200`:

```json
{
  "success": true,
  "message": "User profile fetched successfully",
  "user": { "_id": "...", "name": "...", "email": "...", "role": "customer", "emailVerified": false }
}
```

`404` if the token references a deleted user.

### POST `/api/users/password`

Auth. Changes the signed-in user's password. Body:

```json
{ "currentPassword": "secret123", "newPassword": "new-secret-123" }
```

`200` returns the public user and a fresh access token, and replaces the
`refreshToken` cookie. The password must be at least 6 characters and must
differ from the current one. Every other device is signed out: only the new
refresh session is kept, and `tokenVersion` is incremented so access tokens
issued before the change are rejected immediately; the returned token works at
the new version. `401` means the current password is wrong; `400` means the
payload is invalid.

### POST `/api/users/logout`

Public. Revokes the presented refresh session and clears the `token` and
`refreshToken` cookies. `200`:

```json
{ "success": true, "message": "User logged out successfully" }
```

### POST `/api/users/logout-all`

Auth. Revokes every refresh session stored for the signed-in user (all devices)
and clears the caller's `token` and `refreshToken` cookies. Other users'
sessions are untouched. `200`:

```json
{
  "success": true,
  "message": "User logged out of all sessions successfully"
}
```

The response is sent with `Cache-Control: no-store`. Access tokens issued
before the call are rejected immediately because the user's `tokenVersion` is
incremented; refreshes are rejected for every revoked session. Signing in again
issues tokens at the new version.

### Saved addresses

Every address route is scoped to the signed-in user; another customer's
address id always returns `404`. An address has `_id`, `label`, `fullName`,
`phone`, `address`, `city`, `postalCode`, `country`, and `isDefault`. A list
holds at most 10 addresses, and the first one saved becomes the default.

#### GET `/api/users/addresses`

Auth. `200`:

```json
{
  "success": true,
  "message": "Addresses fetched successfully",
  "addresses": [
    {
      "_id": "...",
      "label": "Home",
      "fullName": "AtoZ Customer",
      "phone": "01700000000",
      "address": "12 Test Street",
      "city": "Dhaka",
      "postalCode": "1207",
      "country": "Bangladesh",
      "isDefault": true
    }
  ]
}
```

#### POST `/api/users/addresses`

Auth. Body: `fullName`, `phone`, `address`, and `city` are required; `label`,
`postalCode`, `country` (defaults to `"Bangladesh"`), and `isDefault` are
optional. `201` returns the created `address` and the full `addresses` list.
`400` when validation fails or the 10-address limit is reached.

#### PATCH `/api/users/addresses/:addressId`

Auth. Accepts any subset of the create fields. Sending `isDefault: true` moves
the default flag from the previous address; `isDefault: false` is ignored so a
non-empty list always keeps one default. `200` returns the updated `address`
and the full `addresses` list. `400` for an empty body, `404` for an unknown or
foreign address.

#### DELETE `/api/users/addresses/:addressId`

Auth. Removes the address; if it was the default, the next saved address is
promoted. `200` returns the remaining `addresses`. `404` for an unknown or
foreign address.

---

## Products

Product objects include catalogue fields, optional SEO metadata (`metaTitle`,
`metaDescription`, `metaKeywords`), plus the computed `isLowStock` virtual
(`0 < countInStock <= LOW_STOCK_THRESHOLD`, default 5). Out-of-stock
(`countInStock === 0`) is not reported as low.

### GET `/api/products/all-products`

Public; only published products. Query parameters (all optional, `all` is
treated as "no filter" for the list filters):

| Parameter | Notes |
| --------- | ----- |
| `collection`, `category`, `gender` | Exact match |
| `material`, `brand`, `size` | Comma-separated, OR match |
| `color` | Exact match |
| `minPrice`, `maxPrice` | Numeric price range |
| `search` | Case-insensitive name/description/brand search |
| `sortBy` | `priceAsc`, `priceDesc`, `popularity` (rating) |
| `page` | Default `1` |
| `pageSize` | Default `20`, max `100` |
| `limit` | Legacy alias for `pageSize` |

`200`:

```json
{
  "success": true,
  "message": "Products fetched successfully",
  "total": 42,
  "page": 1,
  "pageSize": 20,
  "totalPages": 3,
  "products": []
}
```

### GET `/api/products/facets`

Public; only published products contribute. Returns deterministic option/count
pairs for the catalogue sidebar facets (`categories`, `genders`, `colors`,
`sizes`, `brands`) using the same filter parameters as
`GET /api/products/all-products` (`collection`, `category`, `gender`,
`material`, `brand`, `size`, `color`, `minPrice`, `maxPrice`, `search`);
pagination and sorting parameters are ignored. Each facet ignores its own
filter so every option in that dimension remains selectable while the other
filters, collection, search, and price range still apply. Values are sorted
alphabetically and counts are numbers of matching published products (each
array value such as a size or color counts once per product). Malformed price
bounds return the same `400` errors as the list endpoint.

`200`:

```json
{
  "success": true,
  "message": "Product facets fetched successfully",
  "facets": {
    "categories": [{ "value": "Shirts", "count": 2 }],
    "genders": [{ "value": "Men", "count": 2 }],
    "colors": [{ "value": "Red", "count": 2 }],
    "sizes": [{ "value": "M", "count": 2 }],
    "brands": [{ "value": "AtoZ", "count": 2 }]
  }
}
```

An array is empty when no published product matches the other active filters
for that dimension. Selected URL filter values absent from the returned arrays
remain visible with a count of `0` in the storefront sidebar.

### GET `/api/products/best-seller`

Public. Up to 4 published products ordered by rating.

```json
{ "success": true, "message": "Best seller products found successfully", "bestSellerProduct": [] }
```

### GET `/api/products/new-arrivals`

Public. Up to 8 published products, newest first.

```json
{ "success": true, "message": "Successfully found new arrivals product", "newArrivals": [] }
```

### GET `/api/products/similar-product/:id`

Public. Up to 4 published products with the same gender and category,
excluding `:id`. `404` if the base product is not published/found.

```json
{ "success": true, "message": "Similar product found successfully", "similarProduct": [] }
```

### GET `/api/products/:id`

Public. `404` for unknown or unpublished products.

```json
{ "success": true, "message": "Product found successfully", "product": { "_id": "...", "name": "...", "isLowStock": false } }
```

### POST `/api/products/create-product`

Admin. Creates a product. `isPublished` defaults to `false`.

```json
{
  "name": "Linen Shirt",
  "description": "Breathable summer shirt.",
  "price": 2500,
  "discountPrice": 2100,
  "countInStock": 12,
  "sku": "SHIRT-LINEN-01",
  "category": "Shirts",
  "brand": "AtoZ",
  "sizes": ["M", "L"],
  "colors": ["White", "Blue"],
  "collections": "Summer",
  "material": "Linen",
  "gender": "Men",
  "images": [{ "url": "https://cdn.example.com/shirt.jpg", "altText": "White linen shirt" }],
  "isFeatured": true,
  "isPublished": true,
  "tags": ["summer"],
  "metaTitle": "Linen Shirt | AtoZ",
  "metaDescription": "Breathable linen shirt for summer.",
  "metaKeywords": "linen, summer shirt",
  "dimensions": { "length": 30, "width": 20, "height": 2 },
  "weight": 300
}
```

Required: `name`, `description`, `price` (> 0), `countInStock` (integer ≥ 0),
`sku`, `category`, at least one non-empty `sizes`, `colors`, and `images`
entry, and `collections`. Required text and optional text values are trimmed;
list entries cannot be blank; an optional `discountPrice` must be > 0 and
cannot exceed `price`. Unknown fields such as `user` are ignored: create
assigns the authenticated admin as owner, and edit preserves the existing
owner. `409` on a duplicate SKU.

`201`:

```json
{ "success": true, "message": "Product created successfully", "product": {} }
```

### PUT `/api/products/edit-product/:id`

Admin. Accepts the **same full payload** as create (it is not a partial
update). `404` for an unknown id, `409` for a SKU clash.

```json
{ "success": true, "message": "Product updated successfully", "product": {} }
```

### DELETE `/api/products/delete-product/:id`

Admin. `200`:

```json
{ "success": true, "message": "Product deleted successfully" }
```

`400` when no id is supplied, `404` when the product does not exist.

---

## Reviews

Reviews are one-per-user-per-product. `POST` creates the caller's review or
replaces it on a second call; `DELETE` removes only the caller's review.

### GET `/api/products/:id/reviews`

Public. Newest first, each review populated with the author's `name`.

```json
{
  "success": true,
  "message": "Reviews fetched successfully",
  "total": 2,
  "reviews": [
    {
      "_id": "...",
      "rating": 5,
      "comment": "Great fit.",
      "createdAt": "...",
      "updatedAt": "...",
      "user": { "_id": "...", "name": "Ayesha Rahman" }
    }
  ]
}
```

`404` if the product is not published/found.

### POST `/api/products/:id/reviews`

Auth. Body:

```json
{ "rating": 5, "comment": "Great fit." }
```

`rating` must be an integer from 1 to 5; `comment` is optional, up to 1000
characters. `201` when created, `200` when updating. The product's aggregate
rating is recalculated and returned:

```json
{
  "success": true,
  "message": "Review created successfully",
  "review": {},
  "product": { "_id": "...", "rating": 5, "numReviews": 1 }
}
```

### DELETE `/api/products/:id/reviews`

Auth. Deletes the caller's review. `404` when the product does not exist or the
caller has no review.

```json
{
  "success": true,
  "message": "Review deleted successfully",
  "product": { "_id": "...", "rating": 0, "numReviews": 0 }
}
```

---

## Cart

Every cart route works for a signed-in user or a guest identified by
`x-guest-id`; sending neither returns `400`. Prices, stock, and totals always
come from the catalogue, never from the request. There is one cart per owner:
unique owner indexes make concurrent first requests share that cart.

Cart mutations use targeted atomic updates, and total recalculation is
revision-checked, so concurrent add, quantity-update, remove, clear, and
login-merge operations preserve each other's lines. While a login merge holds
the guest cart's claim, guest cart mutations return `409`
("Cart is being merged; please retry"). Persistent update contention returns
`409` ("Cart changed while updating; please retry"). Internal lock/revision
fields are never returned.

Cart shape:

```json
{
  "_id": "...",
  "user": "...",
  "guestId": "...",
  "products": [
    { "productId": "...", "size": "M", "color": "White", "quantity": 2 }
  ],
  "totalPrice": 4200
}
```

All cart routes return the recalculated cart under `cart`.

### GET `/api/cart`

```json
{ "success": true, "message": "Cart fetched successfully", "cart": {} }
```

### POST `/api/cart/items`

Body:

```json
{ "productId": "<24-hex id>", "size": "M", "color": "White", "quantity": 1 }
```

`quantity` defaults to 1, integer 1–99. Adding the same product/size/color
increments the existing line atomically without exceeding stock, and concurrent
adds of distinct variants are all kept. Rejects quantities above stock and
unpublished products with `400`; `409` when the guest cart is being merged or
update contention cannot be resolved.

### PATCH `/api/cart/items/:lineId`

Body `{ "quantity": 2 }` (integer 1–99). Updates only the matching line, so
concurrent adds or changes to other lines survive. `404` when the line is not
in the cart; `400` when the quantity exceeds stock; `409` while the guest cart
is being merged or update contention cannot be resolved.

```json
{ "success": true, "message": "Cart updated successfully", "cart": {} }
```

### DELETE `/api/cart/items/:lineId`

Removes one line atomically without overwriting concurrent changes to other
lines. `404` when it is not in the cart; `409` while the guest cart is being
merged or update contention cannot be resolved.

```json
{ "success": true, "message": "Item removed from cart", "cart": {} }
```

### DELETE `/api/cart`

Empties the cart atomically (idempotent); `409` while the guest cart is being
merged or update contention cannot be resolved.

```json
{ "success": true, "message": "Cart cleared successfully", "cart": {} }
```

---

## Wishlist

Scoped to the signed-in user; adding twice is idempotent and removing a
missing product is a no-op. `products` is the full updated wishlist.

### GET `/api/wishlist`

```json
{ "success": true, "message": "Wishlist fetched successfully", "products": [] }
```

### POST `/api/wishlist`

Body `{ "productId": "<id>" }`. `404` for unknown or unpublished products.

```json
{ "success": true, "message": "Added to wishlist", "products": [] }
```

### DELETE `/api/wishlist/:productId`

```json
{ "success": true, "message": "Removed from wishlist", "products": [] }
```

`404` only when `:productId` is not a valid product id.

---

## Coupons

### POST `/api/coupons/validate`

Auth. Previews a coupon against the signed-in user's current cart. The subtotal
is rebuilt from the catalogue; the request only supplies the code.

```json
{ "code": "SAVE10" }
```

`200`:

```json
{
  "success": true,
  "message": "Coupon applied",
  "coupon": {
    "code": "SAVE10",
    "discountType": "percentage",
    "value": 10,
    "minOrderValue": 1000,
    "maxDiscount": 500,
    "expiresAt": "2027-01-01T00:00:00.000Z"
  },
  "itemsPrice": 2500,
  "discountAmount": 250,
  "totalPrice": 2250
}
```

`400` for an unknown, inactive, expired, or ineligible code (message explains
which), and `400` for an empty cart. Unknown codes are never distinguished from
inactive ones in a way that leaks campaign data beyond the message.

---

## Orders

Order objects contain `items` (product snapshot: `productId`, `name`, `image`,
`price`, `size`, `color`, `quantity`), `shippingAddress`, `payment`
(`method`: `cod`/`sslcommerz`, `status`: `pending`/`paid`/`failed`/`refunded`,
`transactionId`, `reference`, `gatewayUrl`, `paidAt`), `status`
(`pending`/`processing`/`shipped`/`delivered`/`cancelled`), `itemsPrice`,
`discountAmount`, `couponCode`, `shippingPrice`, `taxPrice`, `totalPrice`, and
timestamps.

Order emails are best-effort and never change the order result: creating an
order sends a confirmation email; a real admin status transition, a customer
cancellation, or a failed payment that cancels the order sends the matching
status email. No email is sent for an idempotent no-op or duplicate callback,
and a delivery failure is logged without failing or rolling back the order.
Payment confirmation changes only the payment status, so it does not send a
status email.

Order status transitions and stock restoration are claimed atomically on the
backend. Concurrent admin/customer cancellations or duplicate failure callbacks
cannot both cancel an order or return its reserved stock twice, and retrying a
cancelled order never restores its stock again. A failed-payment notification
never overwrites a payment that was already marked paid. If concurrent status
updates keep contending, the status endpoint returns `409` and asks for a
retry.

### POST `/api/orders`

Auth. Builds the order from the user's cart, re-validates stock and any coupon,
reserves stock, and clears the cart.

```json
{
  "shippingAddress": {
    "fullName": "Ayesha Rahman",
    "phone": "+8801700000000",
    "address": "12 Road 5",
    "city": "Dhaka",
    "postalCode": "1205",
    "country": "Bangladesh"
  },
  "payment": { "method": "cod" },
  "couponCode": "SAVE10"
}
```

`payment.method` defaults to `cod`; `couponCode` is optional and re-validated
server-side. `400` for an empty cart, insufficient stock, or an invalid coupon.
The backend claims the cart with an atomic two-minute lock before reserving
stock, so concurrent submissions for the same cart receive `409`
("Checkout is already in progress") after the first one claims it and only one
order can be created. Failed writes roll back the order and stock and release
the claim so the customer can retry; an expired claim is reclaimable. A
successful order sends a confirmation email to the customer through Resend;
delivery failure is logged and does not fail or roll back the order.

`201`:

```json
{ "success": true, "message": "Order created successfully", "order": {} }
```

### GET `/api/orders`

Auth. The caller's orders, newest first.

```json
{ "success": true, "message": "Orders fetched successfully", "orders": [] }
```

### GET `/api/orders/:id`

Auth. `404` when the order does not exist or belongs to someone else.

```json
{ "success": true, "message": "Order fetched successfully", "order": {} }
```

### GET `/api/orders/admin/all`

Admin. Every order, newest first, with customer name/email populated.

```json
{ "success": true, "message": "Orders fetched successfully", "orders": [] }
```

### PATCH `/api/orders/:id/cancel`

Auth. Cancels the caller's own order while it is `pending` and unpaid, and
restores the reserved stock once. Repeating the request returns the already
cancelled order without returning the stock again. Another customer's order is
`404`; a paid or already-processing order is `409`. Only the first real
cancellation sends the cancellation email; a retry does not send another one.

If the hosted SSLCommerz page is still open and the customer pays after
cancelling, the IPN handler acknowledges the callback so retries stop but never
marks the cancelled order paid; it sets `payment.needsRefund` and writes a
`payment_after_cancellation` warning for a manual refund.

```json
{
  "success": true,
  "message": "Order cancelled successfully",
  "order": { "status": "cancelled", "stockRestored": true }
}
```

### PATCH `/api/orders/:id/refund`

Admin. Records that a refund was issued for an order flagged with
`payment.needsRefund: true`. Sets `payment.status` to `refunded`,
`payment.needsRefund` to `false`, and `payment.refundedAt`. An unflagged order
returns `409` ("This order does not need a refund"); an unknown id returns
`404`.

```json
{
  "success": true,
  "message": "Order marked as refunded",
  "order": { "payment": { "status": "refunded", "needsRefund": false } }
}
```

### PATCH `/api/orders/:id/status`

Admin. Moves an order between allowed statuses; illegal transitions are `400`.
Cancelling restores reserved stock exactly once. Each real transition sends one
status email to the order's customer; setting the current status again is a
no-op and sends nothing.

```json
{ "status": "shipped" }
```

```json
{ "success": true, "message": "Order status updated successfully", "order": {} }
```

---

## Payments (SSLCommerz)

Sandbox is used unless `SSLCZ_IS_SANDBOX=false`. Credentials live only in the
backend environment.

### POST `/api/payments/session`

Auth. Starts a hosted checkout for one of the caller's unpaid `sslcommerz`
orders, or returns the stored session when one already exists. The amount is
read from the stored order.

An atomic two-minute claim ensures only one request can create a provider
session for an order at a time. Repeating the request after creation returns
the same `transactionId`, `sessionKey`, and `gatewayUrl` without contacting
the provider again. A concurrent attempt while creation is in progress returns
`409` ("Payment session creation is already in progress"); incomplete legacy
session fields also return `409` ("Payment session already exists") instead of
being overwritten. Provider failures or an order becoming ineligible release
the claim without persisting session fields, so the customer can retry.

```json
{ "orderId": "<order id>" }
```

`200`:

```json
{
  "success": true,
  "message": "Payment session created",
  "payment": {
    "orderId": "...",
    "transactionId": "ATOZ-...",
    "sessionKey": "...",
    "gatewayUrl": "https://sandbox.sslcommerz.com/...",
    "amount": 2250,
    "currency": "BDT"
  }
}
```

`404` for an unknown/foreign order; `400` for a cancelled order, an already
paid order, or an order whose method is not `sslcommerz`; `409` when a session
is already being created or stored session fields cannot be reused; `502`/`503`
when the provider is unreachable or not configured.

### POST `/api/payments/ipn`

Public webhook called by SSLCommerz (`application/x-www-form-urlencoded`).
Requires `tran_id`, `status`, and `store_id`; accepts optional `val_id`,
`amount`, and `currency`.

A missing or blank `store_id` returns `400` ("Validation failed") and a
`store_id` that differs from the configured SSLCommerz store returns `400`
("Invalid payment notification"). Both checks apply to success and failure
callbacks before any payment, order, stock, or notification state changes.

- Successful, validated payments mark the payment `paid`; the order status is
  unchanged and no extra status email is sent.
- Failed/cancelled notifications atomically mark the payment `failed` without
  overwriting a paid record; a pending or processing order is cancelled, its
  reserved stock is restored exactly once, and one cancellation email is sent
  even when callbacks race or replay.
- Replays are idempotent, return `{ "success": true, "message": "Payment already confirmed" }`
  for successful duplicates, and do not send duplicate emails.
- Invalid store ids/signatures/amounts return `400`; unknown transactions
  return `404`.

Orders are never marked paid from a browser redirect — only this verified
server-side notification does that.

---

## Admin

All admin routes require Auth + the `admin` role (`403` otherwise).

### GET `/api/admin/users`

Query: `page`, `pageSize` (max 100), `limit` (legacy), `role`
(`customer`/`admin`), `search` (name/email, ≤ 100 chars).

```json
{
  "success": true,
  "message": "Users fetched successfully",
  "total": 12,
  "page": 1,
  "pageSize": 20,
  "totalPages": 1,
  "users": [
    { "_id": "...", "name": "...", "email": "...", "role": "customer", "createdAt": "...", "updatedAt": "..." }
  ]
}
```

Password hashes are never returned.

### POST `/api/admin/users`

```json
{ "name": "New Admin", "email": "admin@example.com", "password": "secret123", "role": "admin" }
```

`role` defaults to `customer`. `201` returns `user`; `409` for a duplicate
email.

### PATCH `/api/admin/users/:id/role`

```json
{ "role": "admin" }
```

`200` with `user`. Setting the role the user already has returns
`"User role unchanged"` with the same `200`.

### DELETE `/api/admin/users/:id`

`200` with the deleted user's id. `404` when it does not exist, `400` when an
admin targets their own account or would remove the last admin. The user's
cart is deleted; order history is kept.

```json
{ "success": true, "message": "User deleted successfully", "user": { "_id": "..." } }
```

### GET `/api/admin/products`

Admin view of every product, including drafts. Query: `page`, `pageSize`
(max 100), `limit`, `search`, `category`, `collections`, `isPublished`
(`true`/`false`), `sortBy` (`newest`/`priceAsc`/`priceDesc`).

```json
{
  "success": true,
  "message": "Products fetched successfully",
  "total": 5,
  "page": 1,
  "pageSize": 20,
  "totalPages": 1,
  "products": []
}
```

### GET `/api/admin/products/:id`

Admin. Fetches a draft or published product for editing. `404` for an invalid
or unknown id.

```json
{ "success": true, "message": "Product found successfully", "product": {} }
```

### GET `/api/admin/metrics`

```json
{
  "success": true,
  "message": "Dashboard metrics fetched successfully",
  "metrics": {
    "revenue": 0,
    "orderCount": 0,
    "productCount": 0,
    "userCount": 0,
    "recentOrders": []
  }
}
```

`revenue` sums non-cancelled orders; `productCount` includes drafts;
`recentOrders` holds the 5 newest orders with the customer's name/email.

### GET `/api/admin/audit-logs`

Paginated, newest-first view of persisted admin mutations. Query: `page`,
`pageSize` (max 100), `limit`, `admin` (24-char user id), `from`, and `to`
(inclusive ISO date/time bounds on `createdAt`). Invalid filters return `400`;
`from` after `to` is rejected. Each entry's `admin` is populated with `name`
and `email` only.

```json
{
  "success": true,
  "message": "Audit logs fetched successfully",
  "total": 1,
  "page": 1,
  "pageSize": 20,
  "totalPages": 1,
  "auditLogs": [
    {
      "_id": "...",
      "requestId": "...",
      "admin": { "_id": "...", "name": "Admin", "email": "admin@example.com" },
      "method": "PATCH",
      "path": "/api/orders/123/status",
      "status": 200,
      "createdAt": "..."
    }
  ]
}
```

### Admin coupons

Admin only.

- `GET /api/admin/coupons` — paginated, newest-first list. Query: `page`,
  `pageSize` (max 100), `limit`, `search` (literal match on code), and
  `isActive` (`true`/`false`). Returns `coupons` with the shared pagination
  metadata (`total`, `page`, `pageSize`, `totalPages`).
- `GET /api/admin/coupons/:id` — returns one `coupon` for editing; `404` for
  unknown or malformed ids.
- `POST /api/admin/coupons` — creates a coupon. `code` is trimmed and
  uppercased; `discountType` is `percentage` or `fixed`; `value` is at least
  `0.01` and at most `100` for percentage coupons; optional `minOrderValue`,
  `maxDiscount`, `expiresAt` (ISO date or `null`), and `isActive`. Returns
  `201` with the `coupon`; duplicate codes (case-insensitive) return `409`.
- `PATCH /api/admin/coupons/:id` — updates any subset of the same fields. The
  merged coupon is re-validated, so changing only `discountType` cannot bypass
  the percentage cap. Returns `404` for unknown or malformed ids and `409` for
  duplicate codes.
- `DELETE /api/admin/coupons/:id` — deletes a coupon and returns its `_id`;
  `404` for unknown or malformed ids. Existing orders keep their stored coupon
  code and discount totals.

Coupon payload example:

```json
{
  "code": "SAVE10",
  "discountType": "percentage",
  "value": 10,
  "minOrderValue": 1000,
  "maxDiscount": 500,
  "expiresAt": "2027-01-01T00:00:00.000Z",
  "isActive": true
}
```

### POST `/api/admin/uploads/image`

Admin. `multipart/form-data` with exactly one `image` file (JPEG, PNG, or
WebP, ≤ 5 MB). Returns the Cloudinary secure URL and public id to store in a
product's `images` array.

`201`:

```json
{
  "success": true,
  "message": "Image uploaded",
  "image": { "url": "https://res.cloudinary.com/...", "publicId": "atoz/products/..." }
}
```

`400` for a missing/oversized/unsupported file, `502` when Cloudinary rejects
the upload, and `503` when the `CLOUDINARY_*` variables are not configured.

## Admin audit trail

Every successful or rejected `POST`/`PUT`/`PATCH`/`DELETE` made by an
authenticated admin under `/api/admin`, `/api/products`, or `/api/orders` is
recorded two ways:

1. A JSON stdout line with `level: "audit"`, the request id, admin id, method,
   sanitized path, and status.
2. A durable `AuditLog` document (`requestId`, `admin`, `method`, `path`,
   `status`, `createdAt`) indexed newest-first and by admin.

Reads, customer mutations, and anonymous requests are not recorded. Query
strings are stripped before either record is written. If persistence fails,
the response and stdout audit line are unaffected and an
`audit_persist_failed` error line is logged. Stored entries can be listed with
`GET /api/admin/audit-logs`.
