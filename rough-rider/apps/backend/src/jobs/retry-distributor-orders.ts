import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { DISTRIBUTOR_MODULE } from "../modules/distributor"
import DistributorModuleService from "../modules/distributor/service"
import { submitDistributorOrderWorkflow } from "../workflows/distributors/fulfillment"

/**
 * Every 15 minutes, resubmits distributor orders that failed and are due a
 * retry, plus any left pending for over 10 minutes (say the server
 * restarted mid-submit).
 */
export default async function retryDistributorOrders(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const service: DistributorModuleService = container.resolve(DISTRIBUTOR_MODULE)
  const now = new Date()

  const [failed, stuck] = await Promise.all([
    service.listDistributorOrders({
      status: "failed",
      next_attempt_at: { $lte: now },
    }),
    service.listDistributorOrders({
      status: "pending",
      created_at: { $lte: new Date(now.getTime() - 10 * 60_000) },
    }),
  ])

  for (const record of [...failed, ...stuck]) {
    try {
      const { result } = await submitDistributorOrderWorkflow(container).run({
        input: { id: record.id },
      })
      logger.info(`Retried distributor order ${record.id}: ${result.status}`)
    } catch (error) {
      logger.error(`Retry of distributor order ${record.id} errored: ${(error as Error).message}`)
    }
  }
}

export const config = {
  name: "retry-distributor-orders",
  schedule: "*/15 * * * *",
}
