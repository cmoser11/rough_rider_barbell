import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PUBLIC_DROP_STATUSES, STORE_DROP_FIELDS } from "./helpers"

/** Lists public drops, soonest launch first. Draft drops are never returned. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: drops } = await query.graph({
    entity: "drop",
    fields: STORE_DROP_FIELDS,
    filters: { status: PUBLIC_DROP_STATUSES as never },
    pagination: { order: { launches_at: "DESC" }, take: 50 },
  })

  res.json({ drops })
}
