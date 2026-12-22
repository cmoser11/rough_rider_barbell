import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createDistributorWorkflow } from "../../../workflows/distributors/distributors"
import { ADMIN_DISTRIBUTOR_FIELDS, assertAdapter, withProductCount } from "./helpers"
import { AdminCreateDistributorType } from "./validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "distributor",
    fields: ADMIN_DISTRIBUTOR_FIELDS,
    pagination: { order: { name: "ASC" } },
  })
  res.json({ distributors: data.map(withProductCount) })
}

export async function POST(
  req: MedusaRequest<AdminCreateDistributorType>,
  res: MedusaResponse
) {
  assertAdapter(req.validatedBody.adapter)
  const { result } = await createDistributorWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  res.status(201).json({ distributor: result })
}
