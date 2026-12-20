import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { DROPS_MODULE } from "../../../../modules/drops"
import DropsModuleService from "../../../../modules/drops/service"
import { deleteDropWorkflow } from "../../../../workflows/drops/delete-drop"
import { updateDropWorkflow } from "../../../../workflows/drops/update-drop"
import { ADMIN_DROP_FIELDS } from "../helpers"
import { AdminUpdateDropType } from "../validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const dropsService: DropsModuleService = req.scope.resolve(DROPS_MODULE)

  const { data } = await query.graph({
    entity: "drop",
    fields: ADMIN_DROP_FIELDS,
    filters: { id: req.params.id },
  })
  if (!data[0]) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Drop not found")
  }

  const [, interest_count] = await dropsService.listAndCountDropInterests(
    { drop_id: req.params.id },
    { take: 1, select: ["id"] }
  )

  res.json({ drop: { ...data[0], interest_count } })
}

export async function POST(
  req: MedusaRequest<AdminUpdateDropType>,
  res: MedusaResponse
) {
  const { result } = await updateDropWorkflow(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })
  res.json({ drop: result })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  await deleteDropWorkflow(req.scope).run({ input: { id: req.params.id } })
  res.json({ id: req.params.id, object: "drop", deleted: true })
}
