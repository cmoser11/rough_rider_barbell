import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { batchInventoryItemLevelsWorkflow } from "@medusajs/medusa/core-flows"
import { DISTRIBUTOR_MODULE } from "../../modules/distributor"
import { setProductLinkStep } from "../common/steps/set-product-link"
import { applyRemoteUpdateStep, ApplyRemoteUpdateInput } from "./steps/apply-remote-update"
import { cancelDistributorOrdersStep } from "./steps/cancel-distributor-orders"
import { computeInventorySyncStep } from "./steps/compute-inventory-sync"
import { createDistributorOrdersStep } from "./steps/create-distributor-orders"
import { submitDistributorOrderStep } from "./steps/submit-distributor-order"

/**
 * Creates a pending distributor_order for each distributor with items in the
 * order. Returns their ids; submit each with submitDistributorOrderWorkflow.
 */
export const createDistributorOrdersWorkflow = createWorkflow(
  "create-distributor-orders",
  (input: { order_id: string }) => new WorkflowResponse(createDistributorOrdersStep(input))
)

/**
 * Sends one distributor_order to its distributor (first try or a retry).
 * `reset_attempts` starts the retry count over, for a manual retry.
 */
export const submitDistributorOrderWorkflow = createWorkflow(
  "submit-distributor-order",
  (input: { id: string; reset_attempts?: boolean }) => new WorkflowResponse(submitDistributorOrderStep(input))
)

/** Applies a status change the distributor reported (webhook or polling). */
export const applyDistributorUpdateWorkflow = createWorkflow(
  "apply-distributor-update",
  (input: ApplyRemoteUpdateInput) => new WorkflowResponse(applyRemoteUpdateStep(input))
)

/** Cancels a canceled store order's unshipped distributor orders. */
export const cancelDistributorOrdersWorkflow = createWorkflow(
  "cancel-distributor-orders",
  (input: { order_id: string }) => new WorkflowResponse(cancelDistributorOrdersStep(input))
)

/** Sets the warehouse stock location's levels to what a 3PL reports. */
export const syncDistributorInventoryWorkflow = createWorkflow(
  "sync-distributor-inventory",
  (input: { distributor_id: string }) => {
    const plan = computeInventorySyncStep(input)

    when({ plan }, ({ plan }) => plan.create.length + plan.update.length > 0).then(() => {
      batchInventoryItemLevelsWorkflow.runAsStep({
        input: transform({ plan }, ({ plan }) => ({
          create: plan.create,
          update: plan.update,
          delete: [],
        })),
      })
    })

    return new WorkflowResponse(
      transform({ plan }, ({ plan }) => ({
        created: plan.create.length,
        updated: plan.update.length,
        unmatched_skus: plan.unmatched_skus,
      }))
    )
  }
)

/** Sets (or clears, with null) the distributor that makes or ships a product. */
export const setProductDistributorWorkflow = createWorkflow(
  "set-product-distributor",
  (input: { product_id: string; distributor_id: string | null }) => {
    const result = setProductLinkStep(
      transform({ input }, ({ input }) => ({
        product_id: input.product_id,
        module: DISTRIBUTOR_MODULE,
        id_key: "distributor_id",
        relation: "distributor",
        target_id: input.distributor_id,
      }))
    )
    return new WorkflowResponse(result)
  }
)
