import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { DISTRIBUTOR_MODULE } from "../modules/distributor"
import DistributorModuleService from "../modules/distributor/service"
import { syncDistributorInventoryWorkflow } from "../workflows/distributors/fulfillment"

/** Hourly, copies each warehouse's (3PL's) stock counts into the store. */
export default async function syncDistributorInventory(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const service: DistributorModuleService = container.resolve(DISTRIBUTOR_MODULE)
  const warehouses = await service.listDistributors({ kind: "warehouse", is_enabled: true })

  for (const distributor of warehouses) {
    try {
      const { result } = await syncDistributorInventoryWorkflow(container).run({
        input: { distributor_id: distributor.id },
      })
      if (result.created || result.updated) {
        logger.info(
          `Synced stock from ${distributor.name}: ${result.created} new, ${result.updated} changed`
        )
      }
      if (result.unmatched_skus.length) {
        logger.warn(
          `${distributor.name} reports SKUs the store doesn't have: ${result.unmatched_skus.join(", ")}`
        )
      }
    } catch (error) {
      logger.error(`Stock sync from ${distributor.name} failed: ${(error as Error).message}`)
    }
  }
}

export const config = {
  name: "sync-distributor-inventory",
  schedule: "5 * * * *",
}
