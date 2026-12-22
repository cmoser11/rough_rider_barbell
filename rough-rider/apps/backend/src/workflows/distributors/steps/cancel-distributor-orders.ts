import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { sendAdminAlert } from "../../../lib/admin-alerts"
import { getAdapter } from "../../../modules/distributor/adapters"
import { distributorService, loadDistributorOrder } from "../helpers"

/**
 * After a store order is canceled, cancels its distributor orders that
 * haven't shipped. If a distributor refuses, the record keeps its status,
 * notes the error and the owner is emailed to sort it out by hand.
 */
export const cancelDistributorOrdersStep = createStep(
  "cancel-distributor-orders",
  async (input: { order_id: string }, { container }) => {
    const service = distributorService(container)
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    const records = await service.listDistributorOrders({
      order_id: input.order_id,
      status: ["pending", "failed", "submitted"],
    })

    const canceled: string[] = []
    for (const { id } of records) {
      const record = await loadDistributorOrder(container, id)
      if (!record) {
        continue
      }
      try {
        if (record.external_id && record.distributor) {
          await getAdapter(record.distributor).cancelOrder(record.external_id)
        }
        await service.updateDistributorOrders({ id, status: "canceled", next_attempt_at: null })
        canceled.push(id)
      } catch (error) {
        const message = `Couldn't cancel at the distributor: ${(error as Error).message}`
        logger.warn(`Distributor order ${id}: ${message}`)
        await service.updateDistributorOrders({ id, last_error: message })
        await sendAdminAlert(
          container,
          "distributor-order-failed",
          {
            display_id: null,
            distributor: record.distributor?.name ?? "Unknown distributor",
            error: `${message}. The store order was canceled; stop it with the distributor directly.`,
            attempts: record.attempts,
            giving_up: true,
          },
          `distributor-cancel-failed-${id}`
        )
      }
    }
    return new StepResponse(canceled)
  }
)
