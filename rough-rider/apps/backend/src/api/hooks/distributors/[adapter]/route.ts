import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { DISTRIBUTOR_MODULE } from "../../../../modules/distributor"
import { ADAPTERS, getAdapter } from "../../../../modules/distributor/adapters"
import DistributorModuleService from "../../../../modules/distributor/service"
import { applyDistributorUpdateWorkflow } from "../../../../workflows/distributors/fulfillment"

/**
 * Status updates from a distributor, e.g. POST /hooks/distributors/mock.
 * Point the distributor's webhook setting here. The adapter checks the
 * signature; anything that fails it gets a 401.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  const service: DistributorModuleService = req.scope.resolve(DISTRIBUTOR_MODULE)
  const adapterName = req.params.adapter

  if (!ADAPTERS[adapterName]) {
    return res.status(404).json({ message: "Unknown distributor" })
  }
  const distributors = await service.listDistributors({ adapter: adapterName, is_enabled: true })
  if (!distributors.length) {
    return res.status(404).json({ message: "Unknown distributor" })
  }

  const webhookRequest = {
    headers: req.headers,
    body: req.body,
    rawBody: (req as unknown as { rawBody?: Buffer }).rawBody,
  }

  for (const distributor of distributors) {
    const adapter = getAdapter(distributor)
    const update = adapter.verifyWebhook ? await adapter.verifyWebhook(webhookRequest) : null
    if (!update) {
      continue
    }
    const [record] = await service.listDistributorOrders({
      distributor_id: distributor.id,
      external_id: update.external_id,
    })
    if (!record) {
      logger.warn(`Webhook from ${distributor.name} for unknown order ${update.external_id}`)
      return res.json({ received: true })
    }
    if (update.status !== "processing") {
      await applyDistributorUpdateWorkflow(req.scope).run({
        input: { id: record.id, update: { status: update.status, tracking: update.tracking } },
      })
    }
    return res.json({ received: true })
  }

  return res.status(401).json({ message: "Invalid signature" })
}
