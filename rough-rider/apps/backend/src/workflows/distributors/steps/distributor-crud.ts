import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { DISTRIBUTOR_MODULE } from "../../../modules/distributor"
import { DistributorKind } from "../../../modules/distributor/models/distributor"
import { distributorService } from "../helpers"

export type DistributorData = {
  name: string
  kind: DistributorKind
  adapter: string
  is_enabled?: boolean
  settings?: Record<string, unknown> | null
}

export const createDistributorStep = createStep(
  "create-distributor",
  async (input: DistributorData, { container }) => {
    const distributor = await distributorService(container).createDistributors(input)
    return new StepResponse(distributor, distributor.id)
  },
  async (id, { container }) => {
    if (id) {
      await distributorService(container).deleteDistributors(id)
    }
  }
)

export const updateDistributorStep = createStep(
  "update-distributor",
  async (input: Partial<DistributorData> & { id: string }, { container }) => {
    const service = distributorService(container)
    const previous = await service.retrieveDistributor(input.id)
    // JSON columns merge on update, so clear settings first to let the admin
    // remove keys, not only add or change them.
    if (input.settings !== undefined) {
      await service.updateDistributors({ id: input.id, settings: null })
    }
    const distributor = await service.updateDistributors(input)
    return new StepResponse(distributor, previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }
    const service = distributorService(container)
    await service.updateDistributors({ id: previous.id, settings: null })
    await service.updateDistributors({
      id: previous.id,
      name: previous.name,
      kind: previous.kind,
      adapter: previous.adapter,
      is_enabled: previous.is_enabled,
      settings: previous.settings,
    })
  }
)

export const deleteDistributorStep = createStep(
  "delete-distributor",
  async (id: string, { container }) => {
    await distributorService(container).softDeleteDistributors(id)
    return new StepResponse(id, id)
  },
  async (id, { container }) => {
    if (id) {
      await distributorService(container).restoreDistributors(id)
    }
  }
)

const locationLink = (distributorId: string, locationId: string) => ({
  [DISTRIBUTOR_MODULE]: { distributor_id: distributorId },
  [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
})

/** Links the distributor to a stock location (its warehouse), or unlinks it with null. */
export const setDistributorLocationStep = createStep(
  "set-distributor-location",
  async (input: { distributor_id: string; stock_location_id: string | null }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const link = container.resolve(ContainerRegistrationKeys.LINK)
    const { data } = await query.graph({
      entity: "distributor",
      fields: ["id", "stock_location.id"],
      filters: { id: input.distributor_id },
    })
    const previousId: string | null = data[0]?.stock_location?.id ?? null

    if (previousId !== input.stock_location_id) {
      if (previousId) {
        await link.dismiss(locationLink(input.distributor_id, previousId))
      }
      if (input.stock_location_id) {
        await link.create(locationLink(input.distributor_id, input.stock_location_id))
      }
    }
    return new StepResponse(input, { ...input, previous_id: previousId })
  },
  async (state, { container }) => {
    if (!state || state.previous_id === state.stock_location_id) {
      return
    }
    const link = container.resolve(ContainerRegistrationKeys.LINK)
    if (state.stock_location_id) {
      await link.dismiss(locationLink(state.distributor_id, state.stock_location_id))
    }
    if (state.previous_id) {
      await link.create(locationLink(state.distributor_id, state.previous_id))
    }
  }
)
