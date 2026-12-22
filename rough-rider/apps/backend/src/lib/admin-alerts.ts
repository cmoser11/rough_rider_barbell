import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

/**
 * Emails the store owner (ADMIN_ALERT_EMAIL) about something that needs a
 * person: a distributor rejecting an order, low stock. Without the env var
 * the alert is only logged. Never throws, so a mail outage can't break the
 * flow that raised the alert.
 */
export async function sendAdminAlert(
  container: MedusaContainer,
  template: string,
  data: Record<string, unknown>,
  idempotencyKey?: string
) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const to = process.env.ADMIN_ALERT_EMAIL
  if (!to) {
    logger.warn(`[admin alert: ${template}] ${JSON.stringify(data)} (set ADMIN_ALERT_EMAIL to email these)`)
    return
  }
  try {
    const notifications = container.resolve(Modules.NOTIFICATION)
    await notifications.createNotifications({
      to,
      channel: "email",
      template,
      data,
      idempotency_key: idempotencyKey,
    })
  } catch (error) {
    logger.error(`Could not send "${template}" alert: ${(error as Error).message}`)
  }
}
