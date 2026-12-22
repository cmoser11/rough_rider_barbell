import { z } from "@medusajs/framework/zod"

const fields = {
  name: z.string().trim().min(1).max(100),
  kind: z.enum(["pod", "warehouse"]),
  adapter: z.string().trim().min(1).max(50),
  is_enabled: z.boolean().optional(),
  settings: z.record(z.string(), z.unknown()).nullable().optional(),
  stock_location_id: z.string().nullable().optional(),
}

export const AdminCreateDistributorSchema = z.object(fields)
export type AdminCreateDistributorType = z.infer<typeof AdminCreateDistributorSchema>

export const AdminUpdateDistributorSchema = z.object(fields).partial()
export type AdminUpdateDistributorType = z.infer<typeof AdminUpdateDistributorSchema>

export const AdminSetProductDistributorSchema = z.object({
  distributor_id: z.string().nullable(),
})
export type AdminSetProductDistributorType = z.infer<typeof AdminSetProductDistributorSchema>
