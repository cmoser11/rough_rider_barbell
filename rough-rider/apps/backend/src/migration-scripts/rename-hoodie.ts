import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { reindexProducts } from "../lib/reindex-products"
import { PRODUCTS } from "./initial-data-seed"

const OLD_HANDLE = "cow-print-hoodie"
const NEW_HANDLE = "rough-rider-hoodie"

/**
 * Renames the Cow Print Hoodie to the Rough Rider Hoodie in stores seeded
 * before the rename: new title, handle (and so URL) and description from
 * PRODUCTS. Does nothing when the old hoodie isn't there.
 */
export default async function rename_hoodie({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const hoodie = PRODUCTS.find((p) => p.handle === NEW_HANDLE)!
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: { handle: [OLD_HANDLE, NEW_HANDLE] },
  })
  const old = products.find((p) => p.handle === OLD_HANDLE)
  if (!old || products.some((p) => p.handle === NEW_HANDLE)) {
    return
  }

  await updateProductsWorkflow(container).run({
    input: {
      selector: { id: old.id },
      update: {
        title: hoodie.title,
        handle: hoodie.handle,
        description: hoodie.description,
      },
    },
  })
  logger.info(`Renamed the hoodie to "${hoodie.title}".`)

  await reindexProducts(container)
}
