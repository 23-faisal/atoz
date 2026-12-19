import { z } from "zod";

/**
 * SSLCommerz posts IPN payloads as form fields, so every value arrives as a
 * string. Only the fields we act on are kept.
 */
export const sslcommerzIpnSchema = z.object({
  tran_id: z
    .string({ error: "tran_id is required" })
    .trim()
    .min(1, "tran_id is required"),
  status: z
    .string({ error: "status is required" })
    .trim()
    .min(1, "status is required"),
  val_id: z.string().trim().optional(),
  store_id: z
    .string({ error: "store_id is required" })
    .trim()
    .min(1, "store_id is required"),
  amount: z.union([z.string(), z.number()]).optional(),
  currency: z.string().trim().optional(),
});

export default sslcommerzIpnSchema;
