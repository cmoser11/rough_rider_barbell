import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { DROPS_MODULE } from "../../../modules/drops"
import DropsModuleService from "../../../modules/drops/service"
import { DropStatus } from "../../../modules/drops/models/drop"

export type UpdateDropStepInput = {
  id: string
  handle?: string
  title?: string
  subtitle?: string | null
  description?: string | null
  hero_image?: string | null
  launches_at?: Date
  status?: DropStatus
  launched_at?: Date | null
}

export const updateDropStep = createStep(
  "update-drop",
  async (input: UpdateDropStepInput, { container }) => {
    const service: DropsModuleService = container.resolve(DROPS_MODULE)
    const previous = await service.retrieveDrop(input.id)
    const drop = await service.updateDrops(input)

    const restore: UpdateDropStepInput = { id: input.id }
    for (const key of Object.keys(input) as (keyof UpdateDropStepInput)[]) {
      if (key !== "id") {
        ;(restore as Record<string, unknown>)[key] = previous[key]
      }
    }
    return new StepResponse(drop, restore)
  },
  async (restore, { container }) => {
    if (!restore) {
      return
    }
    const service: DropsModuleService = container.resolve(DROPS_MODULE)
    await service.updateDrops(restore)
  }
)
