import { z } from "zod";
import { ORDER_STATUSES } from "../models/order.model.js";

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, { error: "Status must be a string" }),
});

export default updateOrderStatusSchema;
