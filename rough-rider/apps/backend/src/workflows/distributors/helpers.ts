import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createOrderFulfillmentWorkflow } from "@medusajs/medusa/core-flows"
import { DISTRIBUTOR_MODULE } from "../../modules/distributor"
import { DistributorLine } from "../../modules/distributor/models/distributor-order"
import DistributorModuleService from "../../modules/distributor/service"

export const MAX_SUBMIT_ATTEMPTS = 6

/** 5 min, 10, 20, 40... capped at 6 hours. */
export const nextAttemptAt = (attempts: number) =>
  new Date(Date.now() + Math.min(5 * 2 ** Math.max(attempts - 1, 0), 360) * 60_000)

export const linesOf = (record: { items: unknown }): DistributorLine[] =>
  ((record.items as { lines?: DistributorLine[] } | null)?.lines ?? []).filter(
    (line) => line.quantity > 0
  )

export function distributorService(container: MedusaContainer): DistributorModuleService {
  return container.resolve(DISTRIBUTOR_MODULE)
}

export async function loadDistributorOrder(container: MedusaContainer, id: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "distributor_order",
    fields: [
      "*",
      "distributor.id",
      "distributor.name",
      "distributor.kind",
      "distributor.adapter",
      "distributor.is_enabled",
      "distributor.settings",
      "distributor.stock_location.id",
    ],
    filters: { id },
  })
  return data[0] ?? null
}

type RecordForFulfillment = {
  id: string
  order_id: string
  items: unknown
  fulfillment_id: string | null
  distributor?: { kind: string; stock_location?: { id: string } | null } | null
}

/**
 * Records the distributor's part of the order as a Medusa fulfillment (once),
 * taking stock from the warehouse's location for a 3PL. Returns its id.
 */
export async function ensureFulfillment(
  container: MedusaContainer,
  record: RecordForFulfillment
): Promise<string> {
  if (record.fulfillment_id) {
    return record.fulfillment_id
  }
  const locationId =
    record.distributor?.kind === "warehouse" ? record.distributor.stock_location?.id : undefined

  const { result } = await createOrderFulfillmentWorkflow(container).run({
    input: {
      order_id: record.order_id,
      items: linesOf(record).map((line) => ({
        id: line.line_item_id,
        quantity: line.quantity,
      })),
      ...(locationId ? { location_id: locationId } : {}),
      metadata: { distributor_order_id: record.id },
    },
  })
  await distributorService(container).updateDistributorOrders({
    id: record.id,
    fulfillment_id: result.id,
  })
  return result.id
}
