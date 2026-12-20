import { Modules } from "@medusajs/framework/utils"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  createRemoteLinkStep,
  dismissRemoteLinkStep,
  useQueryGraphStep,
} from "@medusajs/medusa/core-flows"
import { DROPS_MODULE } from "../../modules/drops"
import { updateDropStep, UpdateDropStepInput } from "./steps/update-drop"

export type UpdateDropWorkflowInput = UpdateDropStepInput & {
  product_ids?: string[]
}

export const updateDropWorkflow = createWorkflow(
  "update-drop",
  (input: UpdateDropWorkflowInput) => {
    const dropData = transform({ input }, ({ input }) => {
      const { product_ids: _ids, ...data } = input
      return data
    })
    const drop = updateDropStep(dropData)

    when({ input }, ({ input }) => Array.isArray(input.product_ids)).then(() => {
      const { data: current } = useQueryGraphStep({
        entity: "drop",
        fields: ["id", "products.id"],
        filters: { id: input.id },
      })

      const changes = transform({ current, input }, ({ current, input }) => {
        const existing = new Set(
          (current[0]?.products ?? [])
            .filter((p): p is NonNullable<typeof p> => Boolean(p))
            .map((p) => p.id)
        )
        const wanted = new Set(input.product_ids ?? [])
        const toLink = (product_id: string) => ({
          [DROPS_MODULE]: { drop_id: input.id },
          [Modules.PRODUCT]: { product_id },
        })
        return {
          add: [...wanted].filter((id) => !existing.has(id)).map(toLink),
          remove: [...existing].filter((id) => !wanted.has(id)).map(toLink),
        }
      })

      dismissRemoteLinkStep(changes.remove)
      createRemoteLinkStep(changes.add)
    })

    return new WorkflowResponse(drop)
  }
)
