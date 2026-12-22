import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  deleteDistributorWorkflow,
  updateDistributorWorkflow,
} from "../../../../workflows/distributors/distributors"
import { ADMIN_DISTRIBUTOR_FIELDS, assertAdapter, withProductCount } from "../helpers"
import { AdminUpdateDistributorType } from "../validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "distributor",
    fields: ADMIN_DISTRIBUTOR_FIELDS,
    filters: { id: req.params.id },
  })
  if (!data[0]) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Distributor not found")
  }
  res.json({ distributor: withProductCount(data[0]) })
}

export async function POST(
  req: MedusaRequest<AdminUpdateDistributorType>,
  res: MedusaResponse
) {
  assertAdapter(req.validatedBody.adapter)
  const { result } = await updateDistributorWorkflow(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })
  res.json({ distributor: result })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  await deleteDistributorWorkflow(req.scope).run({ input: { id: req.params.id } })
  res.json({ id: req.params.id, object: "distributor", deleted: true })
}
