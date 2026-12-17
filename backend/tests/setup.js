process.env.NODE_ENV = "test";

// Dummy JWT secret so startup/config validation can run in tests.
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret";

// Dummy SSLCommerz credentials so startup/config validation can run in tests.
process.env.SSLCZ_STORE_ID = "test-store-id";
process.env.SSLCZ_STORE_PASSWD = "test-store-password";
process.env.SSLCZ_IS_SANDBOX = "true";
process.env.SSLCZ_SUCCESS_URL = "http://localhost:5173/checkout?payment=success";
process.env.SSLCZ_FAIL_URL = "http://localhost:5173/checkout?payment=failed";
process.env.SSLCZ_CANCEL_URL =
  "http://localhost:5173/checkout?payment=cancelled";
process.env.SSLCZ_IPN_URL = "http://localhost:3000/api/payments/ipn";
