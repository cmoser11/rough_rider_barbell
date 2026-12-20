import {
  AbstractNotificationProviderService,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  Logger,
  ProviderSendNotificationDTO,
  ProviderSendNotificationResultsDTO,
} from "@medusajs/framework/types"
import { renderTemplate } from "./templates"

type ResendOptions = {
  api_key: string
  from: string
}

type InjectedDependencies = {
  logger: Logger
}

/** Sends email through the Resend HTTP API (https://resend.com/docs/api-reference). */
class ResendNotificationProviderService extends AbstractNotificationProviderService {
  static identifier = "resend"

  protected options_: ResendOptions
  protected logger_: Logger

  constructor({ logger }: InjectedDependencies, options: ResendOptions) {
    super()
    this.options_ = options
    this.logger_ = logger
  }

  static validateOptions(options: Record<string, unknown>) {
    if (!options.api_key || !options.from) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Resend provider needs api_key and from (RESEND_API_KEY, RESEND_FROM_EMAIL)"
      )
    }
  }

  async send(
    notification: ProviderSendNotificationDTO
  ): Promise<ProviderSendNotificationResultsDTO> {
    const { subject, html } = renderTemplate(
      notification.template,
      (notification.data ?? {}) as Record<string, unknown>
    )

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.options_.api_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: notification.from || this.options_.from,
        to: [notification.to],
        subject,
        html,
      }),
    })

    if (!response.ok) {
      const body = await response.text()
      this.logger_.error(`Resend rejected email to ${notification.to}: ${body}`)
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Resend error ${response.status}`
      )
    }

    const result = (await response.json()) as { id?: string }
    return { id: result.id }
  }
}

export default ResendNotificationProviderService
