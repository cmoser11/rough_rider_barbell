import type { DistributorLine, DistributorTracking } from "../models/distributor-order"

export type DistributorAddress = {
  first_name: string | null
  last_name: string | null
  company: string | null
  address_1: string | null
  address_2: string | null
  city: string | null
  province: string | null
  postal_code: string | null
  country_code: string | null
  phone: string | null
}

export type SubmitOrderInput = {
  /** The distributor_order id; send it as the distributor's reference so retries can't double-submit. */
  reference: string
  order: {
    id: string
    display_id: number
    email: string | null
    currency_code: string
  }
  lines: DistributorLine[]
  shipping_address: DistributorAddress
}

export type RemoteOrderStatus = "processing" | "shipped" | "canceled"

export type RemoteOrderUpdate = {
  external_id: string
  status: RemoteOrderStatus
  tracking?: DistributorTracking | null
}

export type WebhookRequest = {
  headers: Record<string, string | string[] | undefined>
  body: unknown
  rawBody?: Buffer | string
}

/**
 * Everything the store needs from a distributor. Connecting a real one
 * (Printful, ShipBob...) means writing one class that implements this and
 * adding it to the registry in ./index.ts.
 */
export interface DistributorAdapter {
  /** Sends the order; returns the distributor's id for it. Throw on failure. */
  submitOrder(input: SubmitOrderInput): Promise<{ external_id: string }>
  /** Cancels an order that has not shipped. Throw if it can't be canceled. */
  cancelOrder(externalId: string): Promise<void>
  /** Current status and tracking, used by the polling job. */
  getOrderStatus(externalId: string): Promise<RemoteOrderUpdate>
  /** Warehouse stock by SKU. Only 3PL adapters implement it. */
  getInventory?(): Promise<{ sku: string; quantity: number }[]>
  /**
   * Checks a webhook's signature and turns it into an update. Returns null
   * for a request that fails the check or that the store doesn't act on.
   */
  verifyWebhook?(req: WebhookRequest): Promise<RemoteOrderUpdate | null>
}

export type AdapterContext = {
  /** The distributor's non-secret settings from the admin. */
  settings: Record<string, unknown>
  /** Process env, for API keys. */
  env: NodeJS.ProcessEnv
}

export type AdapterFactory = {
  label: string
  description: string
  create(context: AdapterContext): DistributorAdapter
}
