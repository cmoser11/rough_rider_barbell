import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { cancelDistributorOrdersWorkflow } from "../workflows/distributors/fulfillment"

/** Stops a canceled order's unshipped distributor orders. */
export default async function cancelAtDistributors({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await cancelDistributorOrdersWorkflow(container).run({ input: { order_id: data.id } })
}

export const config: SubscriberConfig = {
  event: "order.canceled",
  context: { subscriberId: "order-canceled-distributor" },
}
