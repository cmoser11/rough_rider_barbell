import { Modules } from "@medusajs/framework/utils"
import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { createRemoteLinkStep } from "@medusajs/medusa/core-flows"
import { DROPS_MODULE } from "../../modules/drops"
import { createDropStep, CreateDropStepInput } from "./steps/create-drop"

export type CreateDropWorkflowInput = CreateDropStepInput & {
  product_ids?: string[]
}

export const createDropWorkflow = createWorkflow(
  "create-drop",
  (input: CreateDropWorkflowInput) => {
    const dropData = transform({ input }, ({ input }) => {
      const { product_ids: _ids, ...data } = input
      return data
    })
    const drop = createDropStep(dropData)

    const links = transform({ drop, input }, ({ drop, input }) =>
      (input.product_ids ?? []).map((product_id) => ({
        [DROPS_MODULE]: { drop_id: drop.id },
        [Modules.PRODUCT]: { product_id },
      }))
    )
    createRemoteLinkStep(links)

    return new WorkflowResponse(drop)
  }
)
