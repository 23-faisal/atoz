import { z } from "zod";

const requiredText = (label) =>
  z
    .string({ error: `${label} must be text` })
    .trim()
    .min(1, `${label} is required`);

const optionalText = z.string().trim().optional();

const stringList = (label, singular) =>
  z
    .array(
      z
        .string({ error: `${label} must be text` })
        .trim()
        .min(1, `${singular} cannot be empty`)
    )
    .min(1, `At least one ${singular} is required`);

export const productSchema = z
  .object({
    name: requiredText("Name"),
    description: requiredText("Description"),
    price: z
      .number({ error: "Price must be a number" })
      .positive("Price must be greater than 0"),
    discountPrice: z
      .number({ error: "Discount price must be a number" })
      .positive("Discount price must be greater than 0")
      .optional(),
    countInStock: z
      .number({ error: "Count must be a number" })
      .int("Count must be a whole number")
      .min(0, "Count must be a non-negative integer"),
    category: requiredText("Category"),
    sku: requiredText("SKU"),
    brand: optionalText,
    sizes: stringList("Sizes", "size"),
    colors: stringList("Colors", "color"),
    collections: requiredText("Collection"),
    material: optionalText,
    gender: z
      .enum(["Men", "Women", "Unisex"], { error: "Gender is invalid" })
      .optional(),
    images: z
      .array(
        z.object({
          url: z.string().url("Image URL must be valid"),
          altText: optionalText,
        })
      )
      .min(1, "At least one image is required"),
    isFeatured: z.boolean().optional(),
    isPublished: z.boolean().optional(),
    tags: z.array(z.string().trim()).optional(),
    metaTitle: optionalText,
    metaDescription: optionalText,
    metaKeywords: optionalText,
    dimensions: z
      .object({
        length: z.number().optional(),
        width: z.number().optional(),
        height: z.number().optional(),
      })
      .optional(),
    weight: z.number().optional(),
  })
  .refine(
    (product) =>
      product.discountPrice === undefined ||
      product.discountPrice <= product.price,
    {
      message: "Discount price cannot be greater than price",
      path: ["discountPrice"],
    }
  );

export default productSchema;
