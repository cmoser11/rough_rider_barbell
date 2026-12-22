import { model } from "@medusajs/framework/utils"

export const SIZE_CHART_UNITS = ["in", "cm"] as const
export type SizeChartUnit = (typeof SIZE_CHART_UNITS)[number]

/**
 * The measurements table stored in `table`: one column per measurement
 * (chest, length, sleeve...) and one row per size, with a value per column.
 */
export type SizeChartTable = {
  columns: string[]
  rows: { size: string; values: string[] }[]
}

/**
 * A reusable size guide. One chart (say "Unisex hoodie") is linked to every
 * product cut from the same pattern, and the storefront shows it as the
 * product page's size guide.
 */
const SizeChart = model.define("size_chart", {
  id: model.id({ prefix: "szch" }).primaryKey(),
  name: model.text().searchable(),
  unit: model.enum([...SIZE_CHART_UNITS]).default("in"),
  table: model.json(),
  notes: model.text().nullable(),
})

export default SizeChart
