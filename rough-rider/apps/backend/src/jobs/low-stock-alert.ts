import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendAdminAlert } from "../lib/admin-alerts"

type ItemRow = {
  id: string
  sku: string | null
  title: string | null
  location_levels?: { stocked_quantity: number; reserved_quantity: number }[]
  variants?: {
    title: string | null
    manage_inventory: boolean
    product?: { title: string; status: string } | null
  }[]
}

export const lowStockThreshold = () => {
  const value = Number(process.env.LOW_STOCK_THRESHOLD)
  return Number.isFinite(value) && value >= 0 ? value : 5
}

/** Variants of published products whose sellable stock is at or under the threshold. */
export async function findLowStock(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const threshold = lowStockThreshold()
  const { data } = await query.graph({
    entity: "inventory_item",
    fields: [
      "id",
      "sku",
      "title",
      "location_levels.stocked_quantity",
      "location_levels.reserved_quantity",
      "variants.title",
      "variants.manage_inventory",
      "variants.product.title",
      "variants.product.status",
    ],
  })

  return (data as unknown as ItemRow[])
    .map((item) => {
      const variant = item.variants?.[0]
      const available = (item.location_levels ?? []).reduce(
        (sum, level) => sum + Number(level.stocked_quantity) - Number(level.reserved_quantity),
        0
      )
      return { item, variant, available }
    })
    .filter(
      ({ variant, available }) =>
        variant?.manage_inventory &&
        variant.product?.status === "published" &&
        available <= threshold
    )
    .map(({ item, variant, available }) => ({
      product: variant!.product!.title,
      variant: variant!.title ?? item.title ?? "",
      sku: item.sku,
      available,
    }))
}

/** Each morning, emails the owner a list of variants that are running out. */
export default async function lowStockAlert(container: MedusaContainer) {
  const low = await findLowStock(container)
  if (!low.length) {
    return
  }
  const today = new Date().toISOString().slice(0, 10)
  await sendAdminAlert(
    container,
    "low-stock",
    { threshold: lowStockThreshold(), items: low },
    `low-stock-${today}`
  )
}

export const config = {
  name: "low-stock-alert",
  // 14:00 UTC is 7am in Denver (MST).
  schedule: "0 14 * * *",
}
