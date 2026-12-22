import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createSizeChartWorkflow } from "../../../workflows/sizing/size-charts"
import { AdminCreateSizeChartType } from "./validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: size_charts } = await query.graph({
    entity: "size_chart",
    fields: ["*", "products.id"],
    pagination: { order: { name: "ASC" } },
  })
  res.json({
    size_charts: size_charts.map(({ products, ...chart }) => ({
      ...chart,
      product_count: products?.length ?? 0,
    })),
  })
}

export async function POST(
  req: MedusaRequest<AdminCreateSizeChartType>,
  res: MedusaResponse
) {
  const { result } = await createSizeChartWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  res.status(201).json({ size_chart: result })
}
