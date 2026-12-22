import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { createOrderShipmentWorkflow } from "@medusajs/medusa/core-flows"
import { sendAdminAlert } from "../../../lib/admin-alerts"
import { RemoteOrderUpdate } from "../../../modules/distributor/adapters"
import { distributorService, ensureFulfillment, linesOf, loadDistributorOrder } from "../helpers"

export type ApplyRemoteUpdateInput = {
  id: string
  update: Omit<RemoteOrderUpdate, "external_id">
}

/**
 * Applies what the distributor reported. "shipped" records the shipment with
 * its tracking, which fires shipment.created and sends the customer the
 * shipped email. "canceled" marks the record and emails the owner. Updates
 * for records already shipped or canceled are ignored, so webhooks and the
 * polling job can both report the same change.
 */
export const applyRemoteUpdateStep = createStep(
  "apply-remote-update",
  async ({ id, update }: ApplyRemoteUpdateInput, { container }) => {
    const service = distributorService(container)
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    const record = await loadDistributorOrder(container, id)

    if (!record || ["shipped", "canceled"].includes(record.status)) {
      return new StepResponse({ id, applied: false })
    }

    if (update.status === "shipped") {
      const fulfillmentId = await ensureFulfillment(container, record)
      const tracking = update.tracking ?? null
      await createOrderShipmentWorkflow(container).run({
        input: {
          order_id: record.order_id,
          fulfillment_id: fulfillmentId,
          items: linesOf(record).map((line) => ({
            id: line.line_item_id,
            quantity: line.quantity,
          })),
          labels: tracking
            ? [
                {
                  tracking_number: tracking.number,
                  tracking_url: tracking.url ?? "",
                  label_url: "",
                },
              ]
            : [],
        },
      })
      await service.updateDistributorOrders({
        id,
        status: "shipped",
        shipped_at: new Date(),
        tracking,
        last_error: null,
      })
      logger.info(`Distributor order ${id} shipped${tracking ? ` (${tracking.number})` : ""}`)
      return new StepResponse({ id, applied: true })
    }

    if (update.status === "canceled") {
      await service.updateDistributorOrders({
        id,
        status: "canceled",
        last_error: "Canceled by the distributor",
      })
      const { data } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity: "order", fields: ["display_id"], filters: { id: record.order_id } })
      await sendAdminAlert(
        container,
        "distributor-order-failed",
        {
          display_id: data[0]?.display_id,
          distributor: record.distributor?.name ?? "Unknown distributor",
          error: "The distributor canceled this order. Refund or reship it by hand.",
          attempts: record.attempts,
          giving_up: true,
        },
        `distributor-order-canceled-${id}`
      )
      return new StepResponse({ id, applied: true })
    }

    return new StepResponse({ id, applied: false })
  }
)
