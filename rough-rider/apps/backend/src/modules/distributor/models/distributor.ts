import { model } from "@medusajs/framework/utils"
import DistributorOrder from "./distributor-order"

export const DISTRIBUTOR_KINDS = ["pod", "warehouse"] as const
export type DistributorKind = (typeof DISTRIBUTOR_KINDS)[number]

/**
 * A company that ships web orders for the store: a print-on-demand printer
 * ("pod", makes each item when ordered, holds no stock) or a warehouse
 * ("warehouse", holds stock the store sent it). `adapter` names the code in
 * ../adapters that talks to its API; API keys live in env vars, never here.
 */
const Distributor = model.define("distributor", {
  id: model.id({ prefix: "dist" }).primaryKey(),
  name: model.text().searchable(),
  kind: model.enum([...DISTRIBUTOR_KINDS]),
  adapter: model.text(),
  is_enabled: model.boolean().default(true),
  settings: model.json().nullable(),
  orders: model.hasMany(() => DistributorOrder, { mappedBy: "distributor" }),
})

export default Distributor
