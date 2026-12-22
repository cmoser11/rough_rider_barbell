import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { DistributorLine } from "../../../modules/distributor/models/distributor-order"
import { distributorService } from "../helpers"

type OrderItemRow = {
  id: string
  quantity: number
  title: string
  variant_title: string | null
  variant_sku: string | null
  product_id: string | null
  requires_shipping?: boolean | null
}

/**
 * Splits an order's items by the distributor each product is assigned to and
 * creates one pending distributor_order per distributor. Items whose product
 * has no enabled distributor are left for manual fulfillment. Safe to run
 * twice for the same order: distributors that already have a record are
 * skipped.
 */
export const createDistributorOrdersStep = createStep(
  "create-distributor-orders",
  async (input: { order_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const service = distributorService(container)

    const { data: orders } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "status",
        "items.id",
        "items.quantity",
        "items.title",
        "items.variant_title",
        "items.variant_sku",
        "items.product_id",
        "items.requires_shipping",
      ],
      filters: { id: input.order_id },
    })
    const order = orders[0] as unknown as
      | { id: string; status: string; items?: OrderItemRow[] }
      | undefined
    if (!order || order.status === "canceled") {
      return new StepResponse([] as string[], [] as string[])
    }

    const items = (order.items ?? []).filter(
      (item) => item.product_id && item.requires_shipping !== false
    )
    const productIds = [...new Set(items.map((item) => item.product_id!))]
    if (!productIds.length) {
      return new StepResponse([] as string[], [] as string[])
    }

    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "distributor.id", "distributor.is_enabled"],
      filters: { id: productIds },
    })
    const distributorOf = new Map<string, string>()
    for (const product of products as unknown as {
      id: string
      distributor?: { id: string; is_enabled: boolean } | null
    }[]) {
      if (product.distributor?.is_enabled) {
        distributorOf.set(product.id, product.distributor.id)
      }
    }

    const groups = new Map<string, DistributorLine[]>()
    for (const item of items) {
      const distributorId = distributorOf.get(item.product_id!)
      if (!distributorId) {
        continue
      }
      const lines = groups.get(distributorId) ?? []
      lines.push({
        line_item_id: item.id,
        quantity: Number(item.quantity),
        sku: item.variant_sku,
        title: item.title,
        variant_title: item.variant_title,
      })
      groups.set(distributorId, lines)
    }

    const existing = await service.listDistributorOrders({ order_id: order.id })
    const taken = new Set(existing.map((record) => record.distributor_id))
    const toCreate = [...groups.entries()]
      .filter(([distributorId]) => !taken.has(distributorId))
      .map(([distributor_id, lines]) => ({
        order_id: order.id,
        distributor_id,
        items: { lines },
      }))

    const created = toCreate.length ? await service.createDistributorOrders(toCreate) : []
    const ids = created.map((record) => record.id)
    return new StepResponse(ids, ids)
  },
  async (ids, { container }) => {
    if (!ids?.length) {
      return
    }
    await distributorService(container).deleteDistributorOrders(ids)
  }
)
