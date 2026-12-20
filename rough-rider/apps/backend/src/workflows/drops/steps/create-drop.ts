import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { DROPS_MODULE } from "../../../modules/drops"
import DropsModuleService from "../../../modules/drops/service"
import { DropStatus } from "../../../modules/drops/models/drop"

export type CreateDropStepInput = {
  handle: string
  title: string
  subtitle?: string | null
  description?: string | null
  hero_image?: string | null
  launches_at: Date
  status?: DropStatus
}

export const createDropStep = createStep(
  "create-drop",
  async (input: CreateDropStepInput, { container }) => {
    const service: DropsModuleService = container.resolve(DROPS_MODULE)
    const drop = await service.createDrops(input)
    return new StepResponse(drop, drop.id)
  },
  async (dropId, { container }) => {
    if (!dropId) {
      return
    }
    const service: DropsModuleService = container.resolve(DROPS_MODULE)
    await service.deleteDrops(dropId)
  }
)
