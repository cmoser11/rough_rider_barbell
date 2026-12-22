import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createDistributorOrdersWorkflow,
  submitDistributorOrderWorkflow,
} from "../workflows/distributors/fulfillment"

/**
 * Hands each paid order to its distributors. Stripe captures on checkout, so
 * a placed order is a paid one. Failures are recorded on the distributor
 * order and retried by the retry-distributor-orders job.
 */
export default async function sendOrderToDistributors({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const { result: ids } = await createDistributorOrdersWorkflow(container).run({
      input: { order_id: data.id },
    })
    for (const id of ids) {
      await submitDistributorOrderWorkflow(container).run({ input: { id } })
    }
  } catch (error) {
    logger.error(`Could not send order ${data.id} to distributors: ${(error as Error).message}`)
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "order-placed-distributor" },
}
