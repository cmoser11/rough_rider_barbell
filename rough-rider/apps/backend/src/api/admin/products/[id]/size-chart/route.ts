import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { setProductSizeChartWorkflow } from "../../../../../workflows/sizing/size-charts"
import { AdminSetProductSizeChartType } from "../../../size-charts/validators"

/** Sets or clears (size_chart_id: null) the product's size chart. */
export async function POST(
  req: MedusaRequest<AdminSetProductSizeChartType>,
  res: MedusaResponse
) {
  const { result } = await setProductSizeChartWorkflow(req.scope).run({
    input: { product_id: req.params.id, size_chart_id: req.validatedBody.size_chart_id },
  })
  res.json(result)
}
