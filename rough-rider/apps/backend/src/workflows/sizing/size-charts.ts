import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { removeRemoteLinkStep } from "@medusajs/medusa/core-flows"
import { SIZING_MODULE } from "../../modules/sizing"
import { setProductLinkStep } from "../common/steps/set-product-link"
import {
  createSizeChartStep,
  deleteSizeChartStep,
  SizeChartData,
  updateSizeChartStep,
} from "./steps/size-chart-steps"

export const createSizeChartWorkflow = createWorkflow(
  "create-size-chart",
  (input: SizeChartData) => new WorkflowResponse(createSizeChartStep(input))
)

export const updateSizeChartWorkflow = createWorkflow(
  "update-size-chart",
  (input: Partial<SizeChartData> & { id: string }) =>
    new WorkflowResponse(updateSizeChartStep(input))
)

/** Deletes a chart and unlinks it from every product that used it. */
export const deleteSizeChartWorkflow = createWorkflow(
  "delete-size-chart",
  (input: { id: string }) => {
    removeRemoteLinkStep(
      transform({ input }, ({ input }): Record<string, Record<string, string>> => ({
        [SIZING_MODULE]: { size_chart_id: input.id },
      }))
    )
    const id = deleteSizeChartStep(input.id)
    return new WorkflowResponse(id)
  }
)

/** Sets (or clears, with null) the size chart a product's page shows. */
export const setProductSizeChartWorkflow = createWorkflow(
  "set-product-size-chart",
  (input: { product_id: string; size_chart_id: string | null }) => {
    const result = setProductLinkStep(
      transform({ input }, ({ input }) => ({
        product_id: input.product_id,
        module: SIZING_MODULE,
        id_key: "size_chart_id",
        relation: "size_chart",
        target_id: input.size_chart_id,
      }))
    )
    return new WorkflowResponse(result)
  }
)
