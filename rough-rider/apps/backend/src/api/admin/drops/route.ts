import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { DROPS_MODULE } from "../../../modules/drops"
import DropsModuleService from "../../../modules/drops/service"
import { createDropWorkflow } from "../../../workflows/drops/create-drop"
import { ADMIN_DROP_FIELDS } from "./helpers"
import { AdminCreateDropType } from "./validators"


export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const dropsService: DropsModuleService = req.scope.resolve(DROPS_MODULE)

  const { data: drops } = await query.graph({
    entity: "drop",
    fields: ADMIN_DROP_FIELDS,
    pagination: { order: { launches_at: "DESC" } },
  })

  const withCounts = await Promise.all(
    drops.map(async (drop) => {
      const [, interest_count] = await dropsService.listAndCountDropInterests(
        { drop_id: drop.id },
        { take: 1, select: ["id"] }
      )
      return { ...drop, interest_count }
    })
  )

  res.json({ drops: withCounts })
}

export async function POST(
  req: MedusaRequest<AdminCreateDropType>,
  res: MedusaResponse
) {
  const { result } = await createDropWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  res.status(201).json({ drop: result })
}
