import { loadSslCommerzConfig } from "../config/sslcommerz.js";

/**
 * Resolve the validated SSLCommerz configuration for the current environment.
 *
 * Session creation and IPN verification are implemented in PAY-02/PAY-03.
 */
export const getSslCommerzConfig = (env = process.env) =>
  loadSslCommerzConfig(env);

/**
 * Placeholder for creating a hosted checkout session.
 *
 * Failing loudly keeps checkout from pretending a payment was started before
 * the gateway integration exists.
 */
export const createSslCommerzSession = async () => {
  throw new Error("SSLCommerz session creation is not implemented yet");
};
