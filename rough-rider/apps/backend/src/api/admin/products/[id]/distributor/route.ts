import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { setProductDistributorWorkflow } from "../../../../../workflows/distributors/fulfillment"
import { AdminSetProductDistributorType } from "../../../distributors/validators"

/** Sets or clears (distributor_id: null) who makes or ships the product. */
export async function POST(
  req: MedusaRequest<AdminSetProductDistributorType>,
  res: MedusaResponse
) {
  const { result } = await setProductDistributorWorkflow(req.scope).run({
    input: { product_id: req.params.id, distributor_id: req.validatedBody.distributor_id },
  })
  res.json(result)
}
