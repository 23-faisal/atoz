import { z } from "zod";
import { ORDER_STATUSES } from "../models/order.model.js";

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, {
    invalid_type_error: "Status must be a string",
  }),
});

export default updateOrderStatusSchema;
