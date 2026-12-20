import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { DROPS_MODULE } from "../../../modules/drops"
import DropsModuleService from "../../../modules/drops/service"

export const markInterestsNotifiedStep = createStep(
  "mark-interests-notified",
  async (interestIds: string[], { container }) => {
    if (!interestIds.length) {
      return new StepResponse([], [])
    }
    const service: DropsModuleService = container.resolve(DROPS_MODULE)
    const now = new Date()
    await service.updateDropInterests(
      interestIds.map((id) => ({ id, notified_at: now }))
    )
    return new StepResponse(interestIds, interestIds)
  },
  async (interestIds, { container }) => {
    if (!interestIds?.length) {
      return
    }
    const service: DropsModuleService = container.resolve(DROPS_MODULE)
    await service.updateDropInterests(
      interestIds.map((id) => ({ id, notified_at: null }))
    )
  }
)
