import { MedusaError } from "@medusajs/framework/utils"
import { ADAPTERS } from "../../../modules/distributor/adapters"

export const ADMIN_DISTRIBUTOR_FIELDS = [
  "*",
  "stock_location.id",
  "stock_location.name",
  "products.id",
]

export function assertAdapter(name?: string) {
  if (name !== undefined && !ADAPTERS[name]) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unknown adapter "${name}". Available: ${Object.keys(ADAPTERS).join(", ")}`
    )
  }
}

export const withProductCount = <T extends { products?: unknown[] | null }>({
  products,
  ...rest
}: T) => ({ ...rest, product_count: products?.length ?? 0 })
