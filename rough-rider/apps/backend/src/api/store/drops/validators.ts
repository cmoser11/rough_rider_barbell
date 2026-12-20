import { z } from "@medusajs/framework/zod"

export const StoreDropInterestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid phone number")
    .optional()
    .nullable(),
  sms_opt_in: z.boolean().optional().default(false),
})

export type StoreDropInterestType = z.infer<typeof StoreDropInterestSchema>
