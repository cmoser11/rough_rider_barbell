import { timingSafeEqual } from "crypto"
import { MedusaError } from "@medusajs/framework/utils"
import type {
  AdapterContext,
  AdapterFactory,
  DistributorAdapter,
  RemoteOrderUpdate,
  SubmitOrderInput,
  WebhookRequest,
} from "./types"

/**
 * A stand-in distributor so the whole flow runs before a real one is signed.
 * It accepts every order, "ships" it `ship_after_minutes` later (default 2)
 * with a fake tracking number, and reports whatever stock `settings.inventory`
 * lists (`{ "SKU": quantity }`).
 *
 * Settings: `fail_submissions: true` makes every submit throw, to try the
 * retry flow. Webhooks need the `x-mock-signature` header to equal the
 * MOCK_DISTRIBUTOR_SECRET env var.
 */
class MockAdapter implements DistributorAdapter {
  constructor(private readonly context: AdapterContext) {}

  private get settings() {
    return this.context.settings
  }

  async submitOrder(input: SubmitOrderInput) {
    if (this.settings.fail_submissions) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Mock distributor is set to reject orders (fail_submissions)"
      )
    }
    if (!input.lines.length) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "No lines to submit")
    }
    return { external_id: `mock_${Date.now()}_${input.reference}` }
  }

  async cancelOrder(externalId: string) {
    const status = await this.getOrderStatus(externalId)
    if (status.status === "shipped") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Order already shipped")
    }
  }

  async getOrderStatus(externalId: string): Promise<RemoteOrderUpdate> {
    const submittedAt = Number(externalId.split("_")[1])
    const minutes = Number(this.settings.ship_after_minutes ?? 2)
    if (Number.isFinite(submittedAt) && Date.now() - submittedAt >= minutes * 60_000) {
      return {
        external_id: externalId,
        status: "shipped",
        tracking: {
          number: `MOCK${submittedAt}`,
          url: null,
          carrier: "Mock Post",
        },
      }
    }
    return { external_id: externalId, status: "processing" }
  }

  async getInventory() {
    const inventory = (this.settings.inventory ?? {}) as Record<string, unknown>
    return Object.entries(inventory).map(([sku, quantity]) => ({
      sku,
      quantity: Math.max(0, Math.floor(Number(quantity) || 0)),
    }))
  }

  async verifyWebhook(req: WebhookRequest): Promise<RemoteOrderUpdate | null> {
    const secret = this.context.env.MOCK_DISTRIBUTOR_SECRET
    const header = req.headers["x-mock-signature"]
    const given = Array.isArray(header) ? header[0] : header
    if (!secret || !given) {
      return null
    }
    const a = Buffer.from(secret)
    const b = Buffer.from(given)
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return null
    }
    const body = (req.body ?? {}) as Partial<RemoteOrderUpdate>
    if (!body.external_id || !["processing", "shipped", "canceled"].includes(body.status ?? "")) {
      return null
    }
    return {
      external_id: body.external_id,
      status: body.status!,
      tracking: body.tracking ?? null,
    }
  }
}

export const mockAdapter: AdapterFactory = {
  label: "Mock (testing)",
  description: "Accepts every order and ships it a few minutes later with fake tracking.",
  create: (context) => new MockAdapter(context),
}
