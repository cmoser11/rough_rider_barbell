import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

export type SetProductLinkStepInput = {
  product_id: string
  /** The other module's name, e.g. "sizing". */
  module: string
  /** The other side's id key in the link, e.g. "size_chart_id". */
  id_key: string
  /** The relation name on the product, e.g. "size_chart". */
  relation: string
  /** The record to link, or null to unlink. */
  target_id: string | null
}

type Previous = SetProductLinkStepInput & { previous_id: string | null }

// The other module comes first: link keys must follow the order in defineLink,
// and both links (size chart, distributor) are defined with the product second.
const linkFor = (input: SetProductLinkStepInput, id: string) => ({
  [input.module]: { [input.id_key]: id },
  [Modules.PRODUCT]: { product_id: input.product_id },
})

/**
 * Points a product's single link to another module's record at a new target,
 * dismissing the one it had. Used for the product's size chart and
 * distributor, where a product has at most one of each.
 */
export const setProductLinkStep = createStep(
  "set-product-link",
  async (input: SetProductLinkStepInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const link = container.resolve(ContainerRegistrationKeys.LINK)

    const { data } = await query.graph({
      entity: "product",
      fields: ["id", `${input.relation}.id`],
      filters: { id: input.product_id },
    })
    const current = (data[0] as unknown as Record<string, { id: string } | null> | undefined)?.[
      input.relation
    ]
    const previousId = current?.id ?? null

    if (previousId !== input.target_id) {
      if (previousId) {
        await link.dismiss(linkFor(input, previousId))
      }
      if (input.target_id) {
        await link.create(linkFor(input, input.target_id))
      }
    }

    return new StepResponse(
      { product_id: input.product_id, target_id: input.target_id },
      { ...input, previous_id: previousId } as Previous
    )
  },
  async (previous, { container }) => {
    if (!previous || previous.previous_id === previous.target_id) {
      return
    }
    const link = container.resolve(ContainerRegistrationKeys.LINK)
    if (previous.target_id) {
      await link.dismiss(linkFor(previous, previous.target_id))
    }
    if (previous.previous_id) {
      await link.create(linkFor(previous, previous.previous_id))
    }
  }
)
