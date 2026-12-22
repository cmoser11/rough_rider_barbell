import { model } from "@medusajs/framework/utils"
import Distributor from "./distributor"

export const DISTRIBUTOR_ORDER_STATUSES = [
  "pending",
  "submitted",
  "failed",
  "shipped",
  "canceled",
] as const
export type DistributorOrderStatus = (typeof DISTRIBUTOR_ORDER_STATUSES)[number]

/** One order line handed to a distributor, matched to its catalog by SKU. */
export type DistributorLine = {
  line_item_id: string
  quantity: number
  sku: string | null
  title: string
  variant_title: string | null
}

export type DistributorTracking = {
  number: string
  url: string | null
  carrier: string | null
}

/**
 * The part of a store order sent to one distributor. An order whose items
 * come from two distributors gets two of these. `items` holds
 * `{ lines: DistributorLine[] }`.
 */
const DistributorOrder = model
  .define("distributor_order", {
    id: model.id({ prefix: "dord" }).primaryKey(),
    order_id: model.text(),
    status: model.enum([...DISTRIBUTOR_ORDER_STATUSES]).default("pending"),
    items: model.json(),
    external_id: model.text().nullable(),
    fulfillment_id: model.text().nullable(),
    attempts: model.number().default(0),
    last_error: model.text().nullable(),
    next_attempt_at: model.dateTime().nullable(),
    submitted_at: model.dateTime().nullable(),
    shipped_at: model.dateTime().nullable(),
    tracking: model.json().nullable(),
    distributor: model.belongsTo(() => Distributor, { mappedBy: "orders" }),
  })
  .indexes([
    { on: ["order_id"] },
    { on: ["status"] },
    {
      on: ["order_id", "distributor_id"],
      unique: true,
      where: "deleted_at IS NULL",
    },
  ])

export default DistributorOrder
