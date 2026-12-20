import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { DROPS_MODULE } from "../../../modules/drops"
import DropsModuleService from "../../../modules/drops/service"

export const deleteDropStep = createStep(
  "delete-drop",
  async (id: string, { container }) => {
    const service: DropsModuleService = container.resolve(DROPS_MODULE)
    await service.softDeleteDrops(id)
    return new StepResponse(id, id)
  },
  async (id, { container }) => {
    if (!id) {
      return
    }
    const service: DropsModuleService = container.resolve(DROPS_MODULE)
    await service.restoreDrops(id)
  }
)
