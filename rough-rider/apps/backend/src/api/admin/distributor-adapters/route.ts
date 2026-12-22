import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ADAPTERS } from "../../../modules/distributor/adapters"

/** The distributor integrations this server has code for. */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({
    adapters: Object.entries(ADAPTERS).map(([key, adapter]) => ({
      key,
      label: adapter.label,
      description: adapter.description,
    })),
  })
}
