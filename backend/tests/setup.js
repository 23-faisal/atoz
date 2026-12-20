process.env.NODE_ENV = "test";

// Dummy JWT secret so startup/config validation can run in tests.
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret";
