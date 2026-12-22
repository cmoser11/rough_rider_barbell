import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { syncDistributorInventoryWorkflow } from "../../../../../workflows/distributors/fulfillment"

/** Runs the warehouse stock sync now instead of waiting for the hourly job. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await syncDistributorInventoryWorkflow(req.scope).run({
    input: { distributor_id: req.params.id },
  })
  res.json(result)
}
