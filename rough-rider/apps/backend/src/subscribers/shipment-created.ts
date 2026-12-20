import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendOrderEmailWorkflow } from "../workflows/emails/send-order-email"

export default async function shipmentCreatedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; no_notification?: boolean }>) {
  if (data.no_notification) {
    return
  }
  // `id` is the fulfillment; find its order through the order-fulfillment link.
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: links } = await query.graph({
    entity: "order_fulfillment",
    fields: ["order_id"],
    filters: { fulfillment_id: data.id },
  })
  const orderId = links[0]?.order_id
  if (!orderId) {
    return
  }

  await sendOrderEmailWorkflow(container).run({
    input: { order_id: orderId, template: "order-shipped", fulfillment_id: data.id },
  })
}

export const config: SubscriberConfig = {
  event: "shipment.created",
}
