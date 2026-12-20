import { MedusaContainer } from "@medusajs/framework"
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies"
import {
  ContainerRegistrationKeys,
  ModuleRegistrationName,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"

/**
 * Initial data for the Rough Rider Barbell Club store: one US region in USD,
 * a stock location, two shipping options and placeholder merch. Products and
 * photos are meant to be edited in the admin dashboard afterwards.
 */

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const PLACEHOLDER_IMAGE = `${BACKEND_URL}/static/placeholders/rough-rider-logo.jpg`

const APPAREL_SIZES = ["S", "M", "L", "XL", "XXL"]
const STARTING_STOCK = 25

type SeedProduct = {
  title: string
  handle: string
  category: string
  description: string
  price: number
  sku: string
  weight: number
  sizes?: string[]
  colors?: string[]
}

const PRODUCTS: SeedProduct[] = [
  {
    title: "Rough Rider Club Tee",
    handle: "club-tee",
    category: "Tees",
    description:
      "Heavyweight cotton tee with the Rough Rider skull on the chest. Boxy fit, built to take a beating under the bar.",
    price: 30,
    sku: "RR-TEE",
    weight: 250,
    sizes: APPAREL_SIZES,
    colors: ["Black", "White"],
  },
  {
    title: "Cow Print Hoodie",
    handle: "cow-print-hoodie",
    category: "Hoodies",
    description:
      "Midweight fleece hoodie with a cow print hood lining and the club logo on the back.",
    price: 60,
    sku: "RR-HOODIE",
    weight: 600,
    sizes: APPAREL_SIZES,
    colors: ["Black"],
  },
  {
    title: "Rough Rider Trucker Hat",
    handle: "trucker-hat",
    category: "Headwear",
    description: "Snapback trucker with an embroidered skull patch. One size fits most.",
    price: 28,
    sku: "RR-HAT",
    weight: 120,
  },
  {
    title: "Lifting Straps",
    handle: "lifting-straps",
    category: "Gear",
    description: "Cotton lifting straps for heavy pulls. Sold as a pair.",
    price: 20,
    sku: "RR-STRAPS",
    weight: 100,
  },
  {
    title: "Club Shaker Bottle",
    handle: "shaker-bottle",
    category: "Gear",
    description: "28 oz shaker with a wire whisk ball. Dishwasher safe.",
    price: 18,
    sku: "RR-SHAKER",
    weight: 200,
  },
  {
    title: "Sticker Pack",
    handle: "sticker-pack",
    category: "Gear",
    description: "Five vinyl stickers for your water bottle, belt case or truck.",
    price: 6,
    sku: "RR-STICKERS",
    weight: 20,
  },
]

function buildVariants(product: SeedProduct) {
  const sizes = product.sizes ?? []
  const colors = product.colors ?? []
  const usd = (amount: number) => [{ amount, currency_code: "usd" }]

  if (!sizes.length) {
    return {
      options: [{ title: "Size", values: ["One Size"] }],
      variants: [
        {
          title: "One Size",
          sku: product.sku,
          options: { Size: "One Size" },
          prices: usd(product.price),
        },
      ],
    }
  }

  const options = [{ title: "Size", values: sizes }]
  if (colors.length) {
    options.push({ title: "Color", values: colors })
  }

  const combos = colors.length
    ? colors.flatMap((color) => sizes.map((size) => ({ size, color })))
    : sizes.map((size) => ({ size, color: undefined as string | undefined }))

  return {
    options,
    variants: combos.map(({ size, color }) => ({
      title: color ? `${size} / ${color}` : size,
      sku: [product.sku, size, color].filter(Boolean).join("-").toUpperCase(),
      options: (color ? { Size: size, Color: color } : { Size: size }) as Record<
        string,
        string
      >,
      prices: usd(product.price),
    })),
  }
}

export default async function initial_data_seed({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillmentModuleService = container.resolve(
    ModuleRegistrationName.FULFILLMENT
  )

  logger.info("Seeding Rough Rider store data...")
  const {
    result: [defaultSalesChannel],
  } = await createSalesChannelsWorkflow(container).run({
    input: {
      salesChannelsData: [
        { name: "Online Store", description: "roughrider storefront" },
      ],
    },
  })

  const {
    result: [publishableApiKey],
  } = await createApiKeysWorkflow(container).run({
    input: {
      api_keys: [
        { title: "Storefront", type: "publishable", created_by: "" },
      ],
    },
  })

  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: { id: publishableApiKey.id, add: [defaultSalesChannel.id] },
  })

  await createStoresWorkflow(container).run({
    input: {
      stores: [
        {
          name: "Rough Rider Barbell Club",
          supported_currencies: [{ currency_code: "usd", is_default: true }],
          default_sales_channel_id: defaultSalesChannel.id,
        },
      ],
    },
  })

  const { result: regionResult } = await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name: "United States",
          currency_code: "usd",
          countries: ["us"],
          payment_providers: ["pp_system_default"],
          metadata: { ...DEFAULT_REGION_STORE_POLICIES, shipping_rate: 8 },
        },
      ],
    },
  })
  const region = regionResult[0]

  await createTaxRegionsWorkflow(container).run({
    input: [{ country_code: "us", provider_id: "tp_system" }],
  })

  const { result: stockLocationResult } = await createStockLocationsWorkflow(
    container
  ).run({
    input: {
      locations: [
        {
          name: "Club Stockroom",
          address: { city: "", country_code: "US", address_1: "" },
        },
      ],
    },
  })
  const stockLocation = stockLocationResult[0]

  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
    [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
  })

  // The default shipping profile is created by a core migration script.
  const { data: shippingProfileResult } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  const shippingProfile = shippingProfileResult[0]

  const fulfillmentSet = await fulfillmentModuleService.createFulfillmentSets({
    name: "Club Stockroom shipping",
    type: "shipping",
    service_zones: [
      {
        name: "United States",
        geo_zones: [{ country_code: "us", type: "country" }],
      },
    ],
  })

  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
    [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
  })

  const storeRules = [
    { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
    { attribute: "is_return", value: "false", operator: "eq" as const },
  ]

  await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: "Standard Shipping",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: shippingProfile.id,
        type: {
          label: "Standard",
          description: "Ships in 1-2 business days, arrives in 3-5.",
          code: "standard",
        },
        prices: [
          { currency_code: "usd", amount: 8 },
          { region_id: region.id, amount: 8 },
        ],
        rules: storeRules,
      },
      {
        name: "Express Shipping",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: shippingProfile.id,
        type: {
          label: "Express",
          description: "Ships next business day, arrives in 1-2.",
          code: "express",
        },
        prices: [
          { currency_code: "usd", amount: 20 },
          { region_id: region.id, amount: 20 },
        ],
        rules: storeRules,
      },
    ],
  })

  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: { id: stockLocation.id, add: [defaultSalesChannel.id] },
  })

  logger.info("Seeding Rough Rider products...")
  const categoryNames = [...new Set(PRODUCTS.map((p) => p.category))]
  const { result: categories } = await createProductCategoriesWorkflow(
    container
  ).run({
    input: {
      product_categories: categoryNames.map((name) => ({
        name,
        is_active: true,
      })),
    },
  })

  const {
    result: [merchCollection],
  } = await createCollectionsWorkflow(container).run({
    input: { collections: [{ title: "Club Merch", handle: "club-merch" }] },
  })

  await createProductsWorkflow(container).run({
    input: {
      products: PRODUCTS.map((product) => {
        const { options, variants } = buildVariants(product)
        return {
          title: product.title,
          handle: product.handle,
          description: product.description,
          weight: product.weight,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          collection_id: merchCollection.id,
          category_ids: [categories.find((c) => c.name === product.category)!.id],
          thumbnail: PLACEHOLDER_IMAGE,
          images: [{ url: PLACEHOLDER_IMAGE }],
          options,
          variants,
          sales_channels: [{ id: defaultSalesChannel.id }],
        }
      }),
    },
  })

  const { data: inventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id"],
  })

  await createInventoryLevelsWorkflow(container).run({
    input: {
      inventory_levels: inventoryItems.map((item) => ({
        location_id: stockLocation.id,
        stocked_quantity: STARTING_STOCK,
        inventory_item_id: item.id,
      })),
    },
  })

  logger.info("Finished seeding Rough Rider store data.")
}
