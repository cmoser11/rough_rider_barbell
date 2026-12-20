import { z } from "@medusajs/framework/zod"

const handle = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes")

const dropFields = {
  handle,
  title: z.string().trim().min(1).max(200),
  subtitle: z.string().trim().max(300).nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  hero_image: z.string().trim().url().nullable().optional(),
  launches_at: z.coerce.date(),
  status: z.enum(["draft", "upcoming", "live", "ended"]).optional(),
  product_ids: z.array(z.string()).optional(),
}

export const AdminCreateDropSchema = z.object(dropFields)
export type AdminCreateDropType = z.infer<typeof AdminCreateDropSchema>

export const AdminUpdateDropSchema = z.object(dropFields).partial()
export type AdminUpdateDropType = z.infer<typeof AdminUpdateDropSchema>
