import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { removeRemoteLinkStep } from "@medusajs/medusa/core-flows"
import { DISTRIBUTOR_MODULE } from "../../modules/distributor"
import {
  createDistributorStep,
  deleteDistributorStep,
  DistributorData,
  setDistributorLocationStep,
  updateDistributorStep,
} from "./steps/distributor-crud"

type WithLocation = { stock_location_id?: string | null }

export const createDistributorWorkflow = createWorkflow(
  "create-distributor",
  (input: DistributorData & WithLocation) => {
    const data = transform({ input }, ({ input }) => {
      const { stock_location_id: _location, ...rest } = input
      return rest
    })
    const distributor = createDistributorStep(data)

    when({ input }, ({ input }) => !!input.stock_location_id).then(() => {
      setDistributorLocationStep(
        transform({ distributor, input }, ({ distributor, input }) => ({
          distributor_id: distributor.id,
          stock_location_id: input.stock_location_id ?? null,
        }))
      )
    })

    return new WorkflowResponse(distributor)
  }
)

export const updateDistributorWorkflow = createWorkflow(
  "update-distributor",
  (input: Partial<DistributorData> & WithLocation & { id: string }) => {
    const data = transform({ input }, ({ input }) => {
      const { stock_location_id: _location, ...rest } = input
      return rest
    })
    const distributor = updateDistributorStep(data)

    when({ input }, ({ input }) => input.stock_location_id !== undefined).then(() => {
      setDistributorLocationStep(
        transform({ input }, ({ input }) => ({
          distributor_id: input.id,
          stock_location_id: input.stock_location_id ?? null,
        }))
      )
    })

    return new WorkflowResponse(distributor)
  }
)

/** Deletes a distributor and unlinks its products and stock location. */
export const deleteDistributorWorkflow = createWorkflow(
  "delete-distributor",
  (input: { id: string }) => {
    removeRemoteLinkStep(
      transform({ input }, ({ input }): Record<string, Record<string, string>> => ({
        [DISTRIBUTOR_MODULE]: { distributor_id: input.id },
      }))
    )
    return new WorkflowResponse(deleteDistributorStep(input.id))
  }
)
