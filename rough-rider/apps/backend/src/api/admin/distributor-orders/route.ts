import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** Distributor orders, filtered by ?order_id= or ?status=. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const filters: Record<string, string> = {}
  for (const key of ["order_id", "status"] as const) {
    const value = req.query[key]
    if (typeof value === "string" && value) {
      filters[key] = value
    }
  }
  const { data } = await query.graph({
    entity: "distributor_order",
    fields: ["*", "distributor.id", "distributor.name", "distributor.kind"],
    filters,
    pagination: { order: { created_at: "DESC" }, take: 100 },
  })
  res.json({ distributor_orders: data })
}
