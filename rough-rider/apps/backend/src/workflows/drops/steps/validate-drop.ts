import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

type ValidateDropInput = {
  drop?: { id: string; status: string } | null
  allowed_statuses: string[]
  action: string
}

export const validateDropStep = createStep(
  "validate-drop",
  async ({ drop, allowed_statuses, action }: ValidateDropInput) => {
    if (!drop) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Drop not found")
    }
    if (!allowed_statuses.includes(drop.status)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Cannot ${action} a drop that is ${drop.status}`
      )
    }
    return new StepResponse(drop)
  }
)
