import { ProductStatus } from "@medusajs/framework/utils"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  updateProductsWorkflow,
  useQueryGraphStep,
} from "@medusajs/medusa/core-flows"
import { dropUrl } from "../../lib/storefront"
import { markInterestsNotifiedStep } from "./steps/mark-interests-notified"
import { sendEmailsStep } from "./steps/send-emails"
import { updateDropStep } from "./steps/update-drop"
import { validateDropStep } from "./steps/validate-drop"

export type LaunchDropInput = { id: string }

type DropForLaunch = {
  id: string
  handle: string
  title: string
  status: string
  products?: { id: string }[]
  interests?: { id: string; email: string; notified_at: Date | null }[]
}

/**
 * Takes a drop live: publishes its products, marks it live and emails
 * everyone on its interest list who has not been emailed yet.
 */
export const launchDropWorkflow = createWorkflow(
  "launch-drop",
  (input: LaunchDropInput) => {
    const { data: drops } = useQueryGraphStep({
      entity: "drop",
      fields: [
        "id",
        "handle",
        "title",
        "status",
        "products.id",
        "interests.id",
        "interests.email",
        "interests.notified_at",
      ],
      filters: { id: input.id },
    })

    const drop = transform(
      { drops },
      ({ drops }) => (drops[0] as DropForLaunch | undefined) ?? null
    )
    validateDropStep({
      drop,
      allowed_statuses: ["draft", "upcoming"],
      action: "launch",
    })

    const productIds = transform({ drop }, ({ drop }) =>
      (drop?.products ?? []).map((p) => p.id)
    )

    when({ productIds }, ({ productIds }) => productIds.length > 0).then(() => {
      updateProductsWorkflow.runAsStep({
        input: {
          selector: { id: productIds },
          update: { status: ProductStatus.PUBLISHED },
        },
      })
    })

    const launched = updateDropStep(
      transform({ input }, ({ input }) => ({
        id: input.id,
        status: "live" as const,
        launched_at: new Date(),
      }))
    )

    const pending = transform({ drop }, ({ drop }) =>
      (drop?.interests ?? []).filter((interest) => !interest.notified_at)
    )

    const emails = transform({ drop, pending }, ({ drop, pending }) =>
      pending.map((interest) => ({
        to: interest.email,
        template: "drop-launched",
        idempotency_key: `drop-launched-${interest.id}`,
        data: { drop_title: drop!.title, drop_url: dropUrl(drop!.handle) },
      }))
    )
    const sentTo = sendEmailsStep(emails)

    const notifiedIds = transform({ pending, sentTo }, ({ pending, sentTo }) => {
      const sent = new Set(sentTo)
      return pending.filter((i) => sent.has(i.email)).map((i) => i.id)
    })
    markInterestsNotifiedStep(notifiedIds)

    return new WorkflowResponse({ drop: launched, notified: notifiedIds })
  }
)
