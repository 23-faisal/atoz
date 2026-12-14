import { z } from "zod";

export const SSLCOMMERZ_SANDBOX_URL = "https://sandbox.sslcommerz.com";
export const SSLCOMMERZ_LIVE_URL = "https://securepay.sslcommerz.com";

const requiredString = (name) =>
  z
    .string({ required_error: `${name} is required` })
    .trim()
    .min(1, `${name} is required`);

const requiredUrl = (name) =>
  z
    .string({ required_error: `${name} is required` })
    .trim()
    .min(1, `${name} is required`)
    .url(`${name} must be a valid URL`);

/**
 * Shape of the SSLCommerz environment configuration.
 *
 * Sandbox is the default so a misconfigured `SSLCZ_IS_SANDBOX` can never send
 * real money to the live gateway.
 */
export const sslcommerzEnvSchema = z.object({
  SSLCZ_STORE_ID: requiredString("SSLCZ_STORE_ID"),
  SSLCZ_STORE_PASSWD: z
    .string({ required_error: "SSLCZ_STORE_PASSWD is required" })
    .min(1, "SSLCZ_STORE_PASSWD is required"),
  SSLCZ_IS_SANDBOX: z
    .enum(["true", "false"], {
      invalid_type_error: "SSLCZ_IS_SANDBOX must be true or false",
    })
    .optional()
    .default("true"),
  SSLCZ_SUCCESS_URL: requiredUrl("SSLCZ_SUCCESS_URL"),
  SSLCZ_FAIL_URL: requiredUrl("SSLCZ_FAIL_URL"),
  SSLCZ_CANCEL_URL: requiredUrl("SSLCZ_CANCEL_URL"),
  SSLCZ_IPN_URL: requiredUrl("SSLCZ_IPN_URL"),
});

/**
 * Validate the environment and return the payment configuration.
 *
 * Called during server startup so a missing credential fails fast instead of
 * surfacing halfway through a customer's checkout.
 *
 * @param {Record<string, string | undefined>} [env]
 */
export const loadSslCommerzConfig = (env = process.env) => {
  const parsed = sslcommerzEnvSchema.parse(env);
  const isSandbox = parsed.SSLCZ_IS_SANDBOX !== "false";

  return {
    storeId: parsed.SSLCZ_STORE_ID,
    storePassword: parsed.SSLCZ_STORE_PASSWD,
    isSandbox,
    baseUrl: isSandbox ? SSLCOMMERZ_SANDBOX_URL : SSLCOMMERZ_LIVE_URL,
    successUrl: parsed.SSLCZ_SUCCESS_URL,
    failUrl: parsed.SSLCZ_FAIL_URL,
    cancelUrl: parsed.SSLCZ_CANCEL_URL,
    ipnUrl: parsed.SSLCZ_IPN_URL,
  };
};
