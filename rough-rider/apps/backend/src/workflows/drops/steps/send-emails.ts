import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

export type EmailToSend = {
  to: string
  template: string
  data: Record<string, unknown>
  idempotency_key?: string
}

const BATCH_SIZE = 50

/**
 * Sends emails without failing the surrounding workflow: a signup or launch
 * should still succeed if the email service is briefly down. Failures are
 * logged and the addresses that did get an email are returned.
 */
export const sendEmailsStep = createStep(
  "send-emails",
  async (emails: EmailToSend[], { container }) => {
    const notificationService = container.resolve(Modules.NOTIFICATION)
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    const sent: string[] = []

    for (let i = 0; i < emails.length; i += BATCH_SIZE) {
      const batch = emails.slice(i, i + BATCH_SIZE)
      const results = await Promise.allSettled(
        batch.map((email) =>
          notificationService.createNotifications({
            to: email.to,
            channel: "email",
            template: email.template,
            data: email.data,
            idempotency_key: email.idempotency_key,
          })
        )
      )
      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          sent.push(batch[index].to)
        } else {
          logger.warn(
            `Could not send "${batch[index].template}" email to ${batch[index].to}: ${result.reason}`
          )
        }
      })
    }

    return new StepResponse(sent)
  }
)
