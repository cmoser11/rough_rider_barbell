import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { getAdapter } from "../../../modules/distributor/adapters"

type LevelInput = { inventory_item_id: string; location_id: string; stocked_quantity: number }

export type InventorySyncPlan = {
  create: LevelInput[]
  update: (LevelInput & { id: string })[]
  unmatched_skus: string[]
}

/**
 * Asks a 3PL for its stock by SKU and works out which inventory levels at
 * the warehouse's stock location need creating or changing.
 */
export const computeInventorySyncStep = createStep(
  "compute-inventory-sync",
  async (input: { distributor_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const empty: InventorySyncPlan = { create: [], update: [], unmatched_skus: [] }

    const { data } = await query.graph({
      entity: "distributor",
      fields: ["id", "kind", "adapter", "settings", "is_enabled", "stock_location.id"],
      filters: { id: input.distributor_id },
    })
    const distributor = data[0] as unknown as
      | {
          kind: string
          adapter: string
          settings: Record<string, unknown> | null
          is_enabled: boolean
          stock_location?: { id: string } | null
        }
      | undefined
    const locationId = distributor?.stock_location?.id
    if (!distributor?.is_enabled || distributor.kind !== "warehouse" || !locationId) {
      return new StepResponse(empty)
    }

    const adapter = getAdapter(distributor)
    if (!adapter.getInventory) {
      return new StepResponse(empty)
    }
    const remote = await adapter.getInventory()
    if (!remote.length) {
      return new StepResponse(empty)
    }

    const quantityBySku = new Map(remote.map((row) => [row.sku, row.quantity]))
    const { data: items } = await query.graph({
      entity: "inventory_item",
      fields: ["id", "sku"],
      filters: { sku: [...quantityBySku.keys()] },
    })
    const itemIds = items.map((item) => item.id)
    const matched = new Set(items.map((item) => item.sku))

    const { data: levels } = itemIds.length
      ? await query.graph({
          entity: "inventory_level",
          fields: ["id", "inventory_item_id", "stocked_quantity"],
          filters: { location_id: locationId, inventory_item_id: itemIds },
        })
      : { data: [] as { id: string; inventory_item_id: string; stocked_quantity: number }[] }
    const levelByItem = new Map(levels.map((level) => [level.inventory_item_id, level]))

    const plan: InventorySyncPlan = {
      ...empty,
      unmatched_skus: [...quantityBySku.keys()].filter((sku) => !matched.has(sku)),
    }
    for (const item of items) {
      const quantity = quantityBySku.get(item.sku!)!
      const level = levelByItem.get(item.id)
      const row = { inventory_item_id: item.id, location_id: locationId, stocked_quantity: quantity }
      if (!level) {
        plan.create.push(row)
      } else if (Number(level.stocked_quantity) !== quantity) {
        plan.update.push({ ...row, id: level.id })
      }
    }
    return new StepResponse(plan)
  }
)
