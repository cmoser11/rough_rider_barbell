import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { sendOrderEmailWorkflow } from "../workflows/emails/send-order-email"

export default async function orderPlacedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await sendOrderEmailWorkflow(container).run({
    input: { order_id: data.id, template: "order-placed" },
  })
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
