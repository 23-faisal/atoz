import { z } from "zod";

const addressFields = {
  label: z.string().trim().max(30, "Label is too long"),
  fullName: z
    .string()
    .trim()
    .min(1, "Full name is required")
    .max(80, "Full name is too long"),
  phone: z
    .string()
    .trim()
    .min(6, "Phone number is too short")
    .max(30, "Phone number is too long"),
  address: z
    .string()
    .trim()
    .min(1, "Address is required")
    .max(200, "Address is too long"),
  city: z
    .string()
    .trim()
    .min(1, "City is required")
    .max(80, "City is too long"),
  postalCode: z.string().trim().max(20, "Postal code is too long"),
  country: z
    .string()
    .trim()
    .min(1, "Country is required")
    .max(80, "Country is too long"),
  isDefault: z.boolean(),
};

export const createAddressSchema = z.object({
  ...addressFields,
  label: addressFields.label.optional().default(""),
  postalCode: addressFields.postalCode.optional().default(""),
  country: addressFields.country.optional().default("Bangladesh"),
  isDefault: addressFields.isDefault.optional().default(false),
});

export const updateAddressSchema = z
  .object({
    label: addressFields.label.optional(),
    fullName: addressFields.fullName.optional(),
    phone: addressFields.phone.optional(),
    address: addressFields.address.optional(),
    city: addressFields.city.optional(),
    postalCode: addressFields.postalCode.optional(),
    country: addressFields.country.optional(),
    isDefault: addressFields.isDefault.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  });
