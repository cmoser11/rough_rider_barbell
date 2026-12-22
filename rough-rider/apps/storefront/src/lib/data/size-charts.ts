"use server"

import { sdk } from "@lib/config"
import { CATALOG_REVALIDATE_SECONDS } from "./catalog-cache"

export type StoreSizeChart = {
  id: string
  name: string
  unit: "in" | "cm"
  table: { columns: string[]; rows: { size: string; values: string[] }[] }
  notes: string | null
}

/** The size guide set on the product in the admin, or null. */
export const getSizeChart = async (productId: string): Promise<StoreSizeChart | null> => {
  return sdk.client
    .fetch<{ size_chart: StoreSizeChart | null }>(
      `/store/products/${encodeURIComponent(productId)}/size-chart`,
      { next: { revalidate: CATALOG_REVALIDATE_SECONDS } }
    )
    .then(({ size_chart }) => size_chart)
    .catch(() => null)
}
