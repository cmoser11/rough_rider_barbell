import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { sendAdminAlert } from "../../../lib/admin-alerts"
import { DistributorAddress, getAdapter } from "../../../modules/distributor/adapters"
import {
  distributorService,
  ensureFulfillment,
  linesOf,
  loadDistributorOrder,
  MAX_SUBMIT_ATTEMPTS,
  nextAttemptAt,
} from "../helpers"

export type SubmitResult = {
  id: string
  status: "submitted" | "failed" | "canceled" | "skipped"
  error?: string
}

type OrderForSubmit = {
  id: string
  status: string
  display_id: number
  email: string | null
  currency_code: string
  shipping_address?: DistributorAddress | null
}

/**
 * Sends one distributor_order to its distributor and records the result. A
 * rejection doesn't throw: the record is marked failed with the error and a
 * retry time, and the owner gets an email once retries run out.
 */
export const submitDistributorOrderStep = createStep(
  "submit-distributor-order",
  async (input: { id: string; reset_attempts?: boolean }, { container }) => {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const service = distributorService(container)

    const record = await loadDistributorOrder(container, input.id)
    if (!record || !["pending", "failed"].includes(record.status)) {
      return new StepResponse<SubmitResult>({ id: input.id, status: "skipped" })
    }

    const { data: orders } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "status",
        "display_id",
        "email",
        "currency_code",
        "shipping_address.first_name",
        "shipping_address.last_name",
        "shipping_address.company",
        "shipping_address.address_1",
        "shipping_address.address_2",
        "shipping_address.city",
        "shipping_address.province",
        "shipping_address.postal_code",
        "shipping_address.country_code",
        "shipping_address.phone",
      ],
      filters: { id: record.order_id },
    })
    const order = orders[0] as unknown as OrderForSubmit | undefined

    if (!order || order.status === "canceled") {
      await service.updateDistributorOrders({ id: record.id, status: "canceled" })
      return new StepResponse<SubmitResult>({ id: record.id, status: "canceled" })
    }

    const attempts = (input.reset_attempts ? 0 : record.attempts) + 1
    try {
      if (!record.distributor?.is_enabled) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          `Distributor ${record.distributor?.name ?? ""} is disabled`
        )
      }
      if (!order.shipping_address) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "The order has no shipping address")
      }
      const lines = linesOf(record)
      const missingSku = lines.find((line) => !line.sku)
      if (missingSku) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `"${missingSku.title}" has no SKU, so the distributor can't match it`
        )
      }

      const adapter = getAdapter(record.distributor)
      const { external_id } = await adapter.submitOrder({
        reference: record.id,
        order: {
          id: order.id,
          display_id: order.display_id,
          email: order.email,
          currency_code: order.currency_code,
        },
        lines,
        shipping_address: order.shipping_address,
      })

      await service.updateDistributorOrders({
        id: record.id,
        status: "submitted",
        external_id,
        attempts,
        submitted_at: new Date(),
        last_error: null,
        next_attempt_at: null,
      })
    } catch (error) {
      const message = (error as Error).message
      const givingUp = attempts >= MAX_SUBMIT_ATTEMPTS
      await service.updateDistributorOrders({
        id: record.id,
        status: "failed",
        attempts,
        last_error: message,
        next_attempt_at: givingUp ? null : nextAttemptAt(attempts),
      })
      logger.warn(
        `Distributor order ${record.id} (order #${order.display_id}) failed, attempt ${attempts}: ${message}`
      )
      if (attempts === 1 || givingUp) {
        await sendAdminAlert(
          container,
          "distributor-order-failed",
          {
            display_id: order.display_id,
            distributor: record.distributor?.name ?? "Unknown distributor",
            error: message,
            attempts,
            giving_up: givingUp,
          },
          `distributor-order-failed-${record.id}-${attempts}`
        )
      }
      return new StepResponse<SubmitResult>({ id: record.id, status: "failed", error: message })
    }

    // The distributor has the order. Recording the fulfillment can fail on
    // its own (say, someone fulfilled an item by hand); the shipment flow
    // tries again, so only note it.
    try {
      await ensureFulfillment(container, record)
    } catch (error) {
      const message = `Sent to distributor, but the fulfillment wasn't recorded: ${(error as Error).message}`
      logger.warn(`Distributor order ${record.id}: ${message}`)
      await service.updateDistributorOrders({ id: record.id, last_error: message })
    }

    return new StepResponse<SubmitResult>({ id: record.id, status: "submitted" })
  }
)
