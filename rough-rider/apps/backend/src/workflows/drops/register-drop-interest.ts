import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { dropUrl, formatLaunchDate } from "../../lib/storefront"
import { createDropInterestStep } from "./steps/create-drop-interest"
import { sendEmailsStep } from "./steps/send-emails"
import { validateDropStep } from "./steps/validate-drop"

export type RegisterDropInterestInput = {
  handle: string
  email: string
  phone?: string | null
  sms_opt_in?: boolean
}

export const registerDropInterestWorkflow = createWorkflow(
  "register-drop-interest",
  (input: RegisterDropInterestInput) => {
    const { data: drops } = useQueryGraphStep({
      entity: "drop",
      fields: ["id", "handle", "title", "status", "launches_at"],
      filters: { handle: input.handle },
    })

    const drop = transform({ drops }, ({ drops }) => drops[0] ?? null)
    validateDropStep({
      drop,
      allowed_statuses: ["upcoming", "live"],
      action: "sign up for",
    })

    const result = createDropInterestStep(
      transform({ drop, input }, ({ drop, input }) => ({
        drop_id: drop!.id,
        email: input.email,
        phone: input.phone,
        sms_opt_in: input.sms_opt_in,
      }))
    )

    when({ result, drop }, ({ result, drop }) => {
      return result.created && drop?.status === "upcoming"
    }).then(() => {
      const emails = transform({ result, drop }, ({ result, drop }) => [
        {
          to: result.interest.email,
          template: "drop-interest-confirmed",
          idempotency_key: `drop-interest-confirmed-${result.interest.id}`,
          data: {
            drop_title: drop!.title,
            drop_url: dropUrl(drop!.handle),
            launches_at_label: formatLaunchDate(drop!.launches_at),
          },
        },
      ])
      sendEmailsStep(emails)
    })

    return new WorkflowResponse(result)
  }
)
