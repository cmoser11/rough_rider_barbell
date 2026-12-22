import { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  updateProductCategoriesWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  PLACEHOLDER_IMAGE,
  PRODUCTS,
  STARTING_STOCK,
  buildVariants,
} from "./initial-data-seed"

/**
 * Narrows an existing store to the launch lineup in PRODUCTS (hoodie and
 * tank). Stores seeded before this lineup get any missing products created,
 * and every other product is set to draft, so it stays in the admin but
 * leaves the storefront. Categories left with no published products are
 * hidden. The product search index, which the store page reads, is then
 * rebuilt so it drops the drafted products. On a fresh database the seed
 * already matches, so nothing changes.
 */
export default async function lineup_hoodie_and_tank({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["id", "default_sales_channel_id"],
  })
  const store = stores[0]
  const salesChannelId = store?.default_sales_channel_id
  if (!salesChannelId) {
    logger.info("No seeded store found; skipping lineup update.")
    return
  }

  const { data: existing } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "status"],
  })
  const existingHandles = new Set(existing.map((p) => p.handle))
  const missing = PRODUCTS.filter((p) => !existingHandles.has(p.handle))

  if (missing.length) {
    const [{ data: foundCategories }, { data: collections }, { data: profiles }, { data: locations }] =
      await Promise.all([
        query.graph({ entity: "product_category", fields: ["id", "name"] }),
        query.graph({
          entity: "product_collection",
          fields: ["id"],
          filters: { handle: "club-merch" },
        }),
        query.graph({ entity: "shipping_profile", fields: ["id", "type"] }),
        query.graph({ entity: "stock_location", fields: ["id"] }),
      ])

    const categories: { id: string; name: string }[] = [...foundCategories]

    const shippingProfile =
      profiles.find((p) => p.type === "default") ?? profiles[0]
    const stockLocation = locations[0]
    if (!shippingProfile || !stockLocation) {
      logger.warn("No shipping profile or stock location; skipping lineup update.")
      return
    }

    const neededCategories = [...new Set(missing.map((p) => p.category))].filter(
      (name) => !categories.some((c) => c.name === name)
    )
    if (neededCategories.length) {
      const { result } = await createProductCategoriesWorkflow(container).run({
        input: {
          product_categories: neededCategories.map((name) => ({
            name,
            is_active: true,
          })),
        },
      })
      categories.push(...result.map((c) => ({ id: c.id, name: c.name })))
    }

    const { result: created } = await createProductsWorkflow(container).run({
      input: {
        products: missing.map((product) => {
          const { options, variants } = buildVariants(product)
          return {
            title: product.title,
            handle: product.handle,
            description: product.description,
            weight: product.weight,
            status: ProductStatus.PUBLISHED,
            shipping_profile_id: shippingProfile.id,
            collection_id: collections[0]?.id,
            category_ids: [categories.find((c) => c.name === product.category)!.id],
            thumbnail: PLACEHOLDER_IMAGE,
            images: [{ url: PLACEHOLDER_IMAGE }],
            options,
            variants,
            sales_channels: [{ id: salesChannelId }],
          }
        }),
      },
    })

    const { data: variants } = await query.graph({
      entity: "product_variant",
      fields: ["inventory_items.inventory_item_id"],
      filters: { product_id: created.map((p) => p.id) },
    })
    const inventoryItemIds = variants.flatMap((v) =>
      (v.inventory_items ?? []).map((i) => i!.inventory_item_id)
    )
    if (inventoryItemIds.length) {
      await createInventoryLevelsWorkflow(container).run({
        input: {
          inventory_levels: inventoryItemIds.map((inventory_item_id) => ({
            inventory_item_id,
            location_id: stockLocation.id,
            stocked_quantity: STARTING_STOCK,
          })),
        },
      })
    }
    logger.info(`Added ${created.map((p) => p.title).join(", ")} to the store.`)
  }

  let changed = missing.length > 0

  const lineup = new Set(PRODUCTS.map((p) => p.handle))
  const toDraft = existing.filter(
    (p) => !lineup.has(p.handle) && p.status === ProductStatus.PUBLISHED
  )
  if (toDraft.length) {
    await updateProductsWorkflow(container).run({
      input: {
        selector: { id: toDraft.map((p) => p.id) },
        update: { status: ProductStatus.DRAFT },
      },
    })
    logger.info(`Moved ${toDraft.length} product(s) out of the lineup to draft.`)
    changed = true
  }

  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id", "is_active", "products.status"],
  })
  const emptyCategories = categories.filter(
    (c) =>
      c.is_active &&
      !(c.products ?? []).some((p) => p?.status === ProductStatus.PUBLISHED)
  )
  if (emptyCategories.length) {
    await updateProductCategoriesWorkflow(container).run({
      input: {
        selector: { id: emptyCategories.map((c) => c.id) },
        update: { is_active: false },
      },
    })
    logger.info(`Hid ${emptyCategories.length} empty categor${emptyCategories.length === 1 ? "y" : "ies"}.`)
    changed = true
  }

  if (!changed) {
    return
  }

  // Workflows run here emit events that the search index may never receive,
  // so rebuild it directly. A failure leaves the catalog change in place.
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
