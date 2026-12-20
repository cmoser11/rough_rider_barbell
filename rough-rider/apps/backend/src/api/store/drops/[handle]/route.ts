import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { DROPS_MODULE } from "../../../../modules/drops"
import DropsModuleService from "../../../../modules/drops/service"
import { PUBLIC_DROP_STATUSES, STORE_DROP_FIELDS } from "../helpers"

/** One public drop plus how many fans have signed up for it. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const dropsService: DropsModuleService = req.scope.resolve(DROPS_MODULE)

  const { data } = await query.graph({
    entity: "drop",
    fields: STORE_DROP_FIELDS,
    filters: { handle: req.params.handle, status: PUBLIC_DROP_STATUSES as never },
  })

  const drop = data[0]
  if (!drop) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Drop not found")
  }

  const [, interestCount] = await dropsService.listAndCountDropInterests(
    { drop_id: drop.id },
    { take: 1, select: ["id"] }
  )

  res.json({ drop: { ...drop, interest_count: interestCount } })
}
