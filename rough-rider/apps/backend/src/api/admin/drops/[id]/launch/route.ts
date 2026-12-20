import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { launchDropWorkflow } from "../../../../../workflows/drops/launch-drop"

/** Launch a drop now instead of waiting for its scheduled time. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await launchDropWorkflow(req.scope).run({
    input: { id: req.params.id },
  })
  res.json({ drop: result.drop, notified: result.notified.length })
}
