import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { DISTRIBUTOR_MODULE } from "../../../../../modules/distributor"
import DistributorModuleService from "../../../../../modules/distributor/service"
import { submitDistributorOrderWorkflow } from "../../../../../workflows/distributors/fulfillment"

/** Sends a failed distributor order again now, resetting its attempt count. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service: DistributorModuleService = req.scope.resolve(DISTRIBUTOR_MODULE)
  const record = await service.retrieveDistributorOrder(req.params.id)
  if (!["failed", "pending"].includes(record.status)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `Only failed or pending orders can be retried (this one is ${record.status})`
    )
  }
  const { result } = await submitDistributorOrderWorkflow(req.scope).run({
    input: { id: record.id, reset_attempts: true },
  })
  res.json(result)
}
