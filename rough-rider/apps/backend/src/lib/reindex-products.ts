import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

/**
 * Rebuilds the product search index, which the store page reads. Workflows
 * run from migration scripts emit events the index may never receive, so
 * scripts that change products call this afterwards. A failure is logged
 * and leaves the product changes in place.
 */
export async function reindexProducts(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const searchModule = container.resolve(Modules.SEARCH, {
      allowUnregistered: true,
    })
    if (searchModule) {
      await searchModule.reindex({ index: "product" })
      logger.info("Rebuilt the product search index.")
    }
  } catch (error) {
    logger.warn(
      `Could not rebuild the product search index: ${(error as Error).message}. ` +
        "Reindex it from the admin API (POST /admin/search-indexes/product/reindex)."
    )
  }
}
