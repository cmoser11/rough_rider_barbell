import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { DROPS_MODULE } from "../../../modules/drops"
import DropsModuleService from "../../../modules/drops/service"

export type CreateDropInterestStepInput = {
  drop_id: string
  email: string
  phone?: string | null
  sms_opt_in?: boolean
}

/**
 * Adds a fan to a drop's interest list. Signing up twice with the same email
 * is not an error: the existing signup is returned with `created: false`.
 */
export const createDropInterestStep = createStep(
  "create-drop-interest",
  async (input: CreateDropInterestStepInput, { container }) => {
    const service: DropsModuleService = container.resolve(DROPS_MODULE)
    const email = input.email.trim().toLowerCase()

    const [existing] = await service.listDropInterests(
      { drop_id: input.drop_id, email },
      { take: 1 }
    )
    if (existing) {
      return new StepResponse({ interest: existing, created: false }, null)
    }

    const interest = await service.createDropInterests({
      drop_id: input.drop_id,
      email,
      phone: input.phone ?? null,
      sms_opt_in: Boolean(input.sms_opt_in && input.phone),
    })
    return new StepResponse({ interest, created: true }, interest.id)
  },
  async (createdId, { container }) => {
    if (!createdId) {
      return
    }
    const service: DropsModuleService = container.resolve(DROPS_MODULE)
    await service.deleteDropInterests(createdId)
  }
)
