import { z } from "@medusajs/framework/zod"

const label = z.string().trim().min(1).max(40)

const table = z
  .object({
    columns: z.array(label).min(1).max(12),
    rows: z
      .array(
        z.object({
          size: label,
          values: z.array(z.string().trim().max(40)),
        })
      )
      .min(1)
      .max(20),
  })
  .refine(
    (t) => t.rows.every((row) => row.values.length === t.columns.length),
    "Every size needs one value per measurement"
  )

const fields = {
  name: z.string().trim().min(1).max(100),
  unit: z.enum(["in", "cm"]).optional(),
  table,
  notes: z.string().trim().max(1000).nullable().optional(),
}

export const AdminCreateSizeChartSchema = z.object(fields)
export type AdminCreateSizeChartType = z.infer<typeof AdminCreateSizeChartSchema>

export const AdminUpdateSizeChartSchema = z.object(fields).partial()
export type AdminUpdateSizeChartType = z.infer<typeof AdminUpdateSizeChartSchema>

export const AdminSetProductSizeChartSchema = z.object({
  size_chart_id: z.string().nullable(),
})
export type AdminSetProductSizeChartType = z.infer<typeof AdminSetProductSizeChartSchema>
