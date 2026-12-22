import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  deleteSizeChartWorkflow,
  updateSizeChartWorkflow,
} from "../../../../workflows/sizing/size-charts"
import { AdminUpdateSizeChartType } from "../validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "size_chart",
    fields: ["*", "products.id", "products.title"],
    filters: { id: req.params.id },
  })
  if (!data[0]) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Size chart not found")
  }
  res.json({ size_chart: data[0] })
}

export async function POST(
  req: MedusaRequest<AdminUpdateSizeChartType>,
  res: MedusaResponse
) {
  const { result } = await updateSizeChartWorkflow(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })
  res.json({ size_chart: result })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  await deleteSizeChartWorkflow(req.scope).run({ input: { id: req.params.id } })
  res.json({ id: req.params.id, object: "size_chart", deleted: true })
}
