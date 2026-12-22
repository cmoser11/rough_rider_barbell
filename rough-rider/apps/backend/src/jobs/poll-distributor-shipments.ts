import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { getAdapter } from "../modules/distributor/adapters"
import { applyDistributorUpdateWorkflow } from "../workflows/distributors/fulfillment"
import { loadDistributorOrder } from "../workflows/distributors/helpers"
import { DISTRIBUTOR_MODULE } from "../modules/distributor"
import DistributorModuleService from "../modules/distributor/service"

/**
 * Every 30 minutes, asks distributors about orders they have that haven't
 * shipped yet. Webhooks usually get there first; this catches the ones that
 * were missed and covers distributors without webhooks.
 */
export default async function pollDistributorShipments(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const service: DistributorModuleService = container.resolve(DISTRIBUTOR_MODULE)
  const open = await service.listDistributorOrders({ status: "submitted" })

  for (const { id } of open) {
    try {
      const record = await loadDistributorOrder(container, id)
      if (!record?.external_id || !record.distributor?.is_enabled) {
        continue
      }
      const update = await getAdapter(record.distributor).getOrderStatus(record.external_id)
      if (update.status === "processing") {
        continue
      }
      await applyDistributorUpdateWorkflow(container).run({
        input: { id, update: { status: update.status, tracking: update.tracking } },
      })
    } catch (error) {
      logger.warn(`Could not check distributor order ${id}: ${(error as Error).message}`)
    }
  }
}

export const config = {
  name: "poll-distributor-shipments",
  schedule: "*/30 * * * *",
}
