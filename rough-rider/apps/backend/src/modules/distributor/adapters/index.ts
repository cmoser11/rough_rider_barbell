import { MedusaError } from "@medusajs/framework/utils"
import { mockAdapter } from "./mock"
import type { AdapterFactory, DistributorAdapter } from "./types"

/**
 * Every distributor integration, keyed by the name stored in a distributor's
 * `adapter` field. To connect a real distributor, add its adapter file next
 * to mock.ts and register it here, e.g. `printful: printfulAdapter`.
 */
export const ADAPTERS: Record<string, AdapterFactory> = {
  mock: mockAdapter,
}

export function getAdapter(distributor: {
  adapter: string
  settings?: Record<string, unknown> | null
}): DistributorAdapter {
  const factory = ADAPTERS[distributor.adapter]
  if (!factory) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `No distributor adapter named "${distributor.adapter}"`
    )
  }
  return factory.create({ settings: distributor.settings ?? {}, env: process.env })
}

export * from "./types"
