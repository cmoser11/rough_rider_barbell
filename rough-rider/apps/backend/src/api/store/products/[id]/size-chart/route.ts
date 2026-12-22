import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
  ProductStatus,
} from "@medusajs/framework/utils"

/** The size guide for a published product, or `size_chart: null` if it has none. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "size_chart.id",
      "size_chart.name",
      "size_chart.unit",
      "size_chart.table",
      "size_chart.notes",
    ],
    filters: { id: req.params.id, status: ProductStatus.PUBLISHED },
  })
  if (!data[0]) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
  }
  const product = data[0] as unknown as { size_chart?: unknown }
  res.json({ size_chart: product.size_chart ?? null })
}
