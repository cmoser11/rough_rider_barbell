import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { sendEmailsStep } from "../drops/steps/send-emails"

export type SendOrderEmailInput = {
  order_id: string
  template: "order-placed" | "order-shipped"
  fulfillment_id?: string
}

type OrderForEmail = {
  id: string
  email: string | null
  display_id: number
  total: number
  currency_code: string
  fulfillments?: {
    id: string
    labels?: { tracking_number: string | null; tracking_url: string | null }[]
  }[]
}

/** Sends a customer an order email (confirmation or shipped notice). */
export const sendOrderEmailWorkflow = createWorkflow(
  "send-order-email",
  (input: SendOrderEmailInput) => {
    const { data: orders } = useQueryGraphStep({
      entity: "order",
      fields: [
        "id",
        "email",
        "display_id",
        "total",
        "currency_code",
        "fulfillments.id",
        "fulfillments.labels.tracking_number",
        "fulfillments.labels.tracking_url",
      ],
      filters: { id: input.order_id },
    })

    const emails = transform({ orders, input }, ({ orders, input }) => {
      const order = orders[0] as unknown as OrderForEmail | undefined
      if (!order?.email) {
        return []
      }
      const fulfillment = order.fulfillments?.find(
        (f) => f.id === input.fulfillment_id
      )
      const label = fulfillment?.labels?.[0]

      return [
        {
          to: order.email,
          template: input.template,
          idempotency_key: `${input.template}-${input.fulfillment_id ?? order.id}`,
          data: {
            display_id: order.display_id,
            total_label: new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: order.currency_code.toUpperCase(),
            }).format(Number(order.total)),
            tracking_number: label?.tracking_number ?? null,
            tracking_url: label?.tracking_url ?? null,
          },
        },
      ]
    })

    const sent = sendEmailsStep(emails)
    return new WorkflowResponse(sent)
  }
)
