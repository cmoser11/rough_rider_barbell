/// <reference types="jest" />
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createInventoryItemsWorkflow,
  createOrderWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import { DISTRIBUTOR_MODULE } from "../../src/modules/distributor"
import DistributorModuleService from "../../src/modules/distributor/service"
import {
  createDistributorWorkflow,
  updateDistributorWorkflow,
} from "../../src/workflows/distributors/distributors"
import {
  applyDistributorUpdateWorkflow,
  createDistributorOrdersWorkflow,
  setProductDistributorWorkflow,
  submitDistributorOrderWorkflow,
  syncDistributorInventoryWorkflow,
} from "../../src/workflows/distributors/fulfillment"
import {
  createSizeChartWorkflow,
  setProductSizeChartWorkflow,
  updateSizeChartWorkflow,
} from "../../src/workflows/sizing/size-charts"
import retryDistributorOrders from "../../src/jobs/retry-distributor-orders"

jest.setTimeout(180 * 1000)

const WEBHOOK_SECRET = "test-mock-secret"

/** A region, a sales channel, a stock location that ships, and two products. */
async function setupStore(container: MedusaContainer) {
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillment = container.resolve(Modules.FULFILLMENT)

  const {
    result: [channel],
  } = await createSalesChannelsWorkflow(container).run({
    input: { salesChannelsData: [{ name: "Web" }] },
  })
  const {
    result: [key],
  } = await createApiKeysWorkflow(container).run({
    input: { api_keys: [{ title: "Test", type: "publishable", created_by: "" }] },
  })
  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: { id: key.id, add: [channel.id] },
  })

  const {
    result: [region],
  } = await createRegionsWorkflow(container).run({
    input: { regions: [{ name: "US", currency_code: "usd", countries: ["us"] }] },
  })

  const {
    result: [location],
  } = await createStockLocationsWorkflow(container).run({
    input: { locations: [{ name: "Club Stockroom" }] },
  })
  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
    [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
  })
  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: { id: location.id, add: [channel.id] },
  })

  const { data: profiles } = await query.graph({ entity: "shipping_profile", fields: ["id"] })
  const profileId =
    profiles[0]?.id ??
    (
      await createShippingProfilesWorkflow(container).run({
        input: { data: [{ name: "Default", type: "default" }] },
      })
    ).result[0].id

  const set = await fulfillment.createFulfillmentSets({
    name: "Club shipping",
    type: "shipping",
    service_zones: [{ name: "US", geo_zones: [{ country_code: "us", type: "country" }] }],
  })
  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
    [Modules.FULFILLMENT]: { fulfillment_set_id: set.id },
  })
  const {
    result: [shippingOption],
  } = await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: "Standard",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: set.service_zones[0].id,
        shipping_profile_id: profileId,
        type: { label: "Standard", description: "", code: "standard" },
        prices: [{ currency_code: "usd", amount: 8 }],
      },
    ],
  })

  // Made-to-order products (no stock tracking), as a print-on-demand drop would be.
  const { result: products } = await createProductsWorkflow(container).run({
    input: {
      products: ["Drop Hoodie", "Club Tank"].map((title, i) => ({
        title,
        handle: title.toLowerCase().replace(" ", "-"),
        status: ProductStatus.PUBLISHED,
        shipping_profile_id: profileId,
        options: [{ title: "Size", values: ["M"] }],
        variants: [
          {
            title: "M",
            sku: `SKU-${i}-M`,
            manage_inventory: false,
            options: { Size: "M" },
            prices: [{ currency_code: "usd", amount: 50 }],
          },
        ],
        sales_channels: [{ id: channel.id }],
      })),
    },
  })

  return {
    headers: { "x-publishable-api-key": key.token },
    region,
    channel,
    location,
    shippingOption,
    products,
  }
}

type Store = Awaited<ReturnType<typeof setupStore>>

async function placeOrder(container: MedusaContainer, store: Store, productIndexes: number[]) {
  const { result } = await createOrderWorkflow(container).run({
    input: {
      region_id: store.region.id,
      sales_channel_id: store.channel.id,
      email: "fan@example.com",
      currency_code: "usd",
      status: "pending",
      items: productIndexes.map((i) => ({
        variant_id: store.products[i].variants[0].id,
        quantity: 2,
        title: store.products[i].title,
        unit_price: 50,
      })),
      shipping_address: {
        first_name: "Teddy",
        last_name: "Rider",
        address_1: "1 Ranch Rd",
        city: "Santa Fe",
        country_code: "us",
        postal_code: "87501",
      },
      shipping_methods: [
        { name: "Standard", amount: 8, shipping_option_id: store.shippingOption.id },
      ],
    },
  })
  return result
}

medusaIntegrationTestRunner({
  env: { MOCK_DISTRIBUTOR_SECRET: WEBHOOK_SECRET },
  testSuite: ({ api, getContainer }) => {
    let store: Store

    beforeEach(async () => {
      process.env.MOCK_DISTRIBUTOR_SECRET = WEBHOOK_SECRET
      store = await setupStore(getContainer())
    })

    const service = () =>
      getContainer().resolve<DistributorModuleService>(DISTRIBUTOR_MODULE)

    const addPrinter = async (settings: Record<string, unknown> = {}) => {
      const { result } = await createDistributorWorkflow(getContainer()).run({
        input: { name: "Mock Printer", kind: "pod", adapter: "mock", settings },
      })
      await setProductDistributorWorkflow(getContainer()).run({
        input: { product_id: store.products[0].id, distributor_id: result.id },
      })
      return result
    }

    const sendOrder = async (orderId: string) => {
      const { result: ids } = await createDistributorOrdersWorkflow(getContainer()).run({
        input: { order_id: orderId },
      })
      for (const id of ids) {
        await submitDistributorOrderWorkflow(getContainer()).run({ input: { id } })
      }
      return ids
    }

    describe("Distributor fulfillment", () => {
      it("sends a paid order's distributor items and records a fulfillment", async () => {
        const printer = await addPrinter()
        const order = await placeOrder(getContainer(), store, [0, 1])

        const ids = await sendOrder(order.id)
        expect(ids).toHaveLength(1)

        const [record] = await service().listDistributorOrders({ order_id: order.id })
        expect(record).toEqual(
          expect.objectContaining({
            distributor_id: printer.id,
            status: "submitted",
            attempts: 1,
          })
        )
        expect(record.external_id).toMatch(/^mock_/)
        expect(record.fulfillment_id).toBeTruthy()
        // Only the hoodie went to the printer; the tank stays for manual fulfillment.
        const lines = (record.items as { lines: { sku: string; quantity: number }[] }).lines
        expect(lines).toEqual([expect.objectContaining({ sku: "SKU-0-M", quantity: 2 })])

        // Running it again (a repeated order.placed event) creates nothing new.
        expect(await sendOrder(order.id)).toEqual([])
      })

      it("leaves orders with no distributor products alone", async () => {
        await addPrinter()
        const order = await placeOrder(getContainer(), store, [1])
        expect(await sendOrder(order.id)).toEqual([])
      })

      it("marks a rejected order failed and the retry job resubmits it", async () => {
        const printer = await addPrinter({ fail_submissions: true })
        const order = await placeOrder(getContainer(), store, [0])
        await sendOrder(order.id)

        let [record] = await service().listDistributorOrders({ order_id: order.id })
        expect(record.status).toBe("failed")
        expect(record.last_error).toMatch(/fail_submissions/)
        expect(record.next_attempt_at).toBeTruthy()

        await updateDistributorWorkflow(getContainer()).run({
          input: { id: printer.id, settings: {} },
        })
        await service().updateDistributorOrders({
          id: record.id,
          next_attempt_at: new Date(Date.now() - 1000),
        })
        await retryDistributorOrders(getContainer())

        ;[record] = await service().listDistributorOrders({ order_id: order.id })
        expect(record.status).toBe("submitted")
        expect(record.attempts).toBe(2)
      })

      it("records the shipment from a signed webhook", async () => {
        await addPrinter()
        const order = await placeOrder(getContainer(), store, [0])
        await sendOrder(order.id)
        const [record] = await service().listDistributorOrders({ order_id: order.id })

        const body = {
          external_id: record.external_id,
          status: "shipped",
          tracking: { number: "1Z999", url: "https://track.example/1Z999", carrier: "UPS" },
        }
        await expect(
          api.post("/hooks/distributors/mock", body, {
            headers: { "x-mock-signature": "wrong" },
          })
        ).rejects.toMatchObject({ response: { status: 401 } })

        const res = await api.post("/hooks/distributors/mock", body, {
          headers: { "x-mock-signature": WEBHOOK_SECRET },
        })
        expect(res.status).toBe(200)

        const [shipped] = await service().listDistributorOrders({ order_id: order.id })
        expect(shipped.status).toBe("shipped")
        expect(shipped.tracking).toEqual(expect.objectContaining({ number: "1Z999" }))

        const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
        const { data } = await query.graph({
          entity: "order",
          fields: ["fulfillments.shipped_at", "fulfillments.labels.tracking_number"],
          filters: { id: order.id },
        })
        const fulfillment = data[0].fulfillments![0]!
        expect(fulfillment.shipped_at).toBeTruthy()
        expect(fulfillment.labels![0]!.tracking_number).toBe("1Z999")

        // A second report of the same shipment is ignored.
        const { result } = await applyDistributorUpdateWorkflow(getContainer()).run({
          input: { id: record.id, update: { status: "shipped" } },
        })
        expect(result.applied).toBe(false)
      })

      it("copies a warehouse's stock counts into its stock location", async () => {
        const container = getContainer()
        const {
          result: [warehouse],
        } = await createStockLocationsWorkflow(container).run({
          input: { locations: [{ name: "Mock Warehouse" }] },
        })
        await createInventoryItemsWorkflow(container).run({
          input: { items: [{ sku: "WH-TEE-M", title: "Tee M" }] },
        })
        const { result: distributor } = await createDistributorWorkflow(container).run({
          input: {
            name: "Mock 3PL",
            kind: "warehouse",
            adapter: "mock",
            settings: { inventory: { "WH-TEE-M": 40, "NOT-A-SKU": 3 } },
            stock_location_id: warehouse.id,
          },
        })

        const first = await syncDistributorInventoryWorkflow(container).run({
          input: { distributor_id: distributor.id },
        })
        expect(first.result).toEqual({ created: 1, updated: 0, unmatched_skus: ["NOT-A-SKU"] })

        await updateDistributorWorkflow(container).run({
          input: { id: distributor.id, settings: { inventory: { "WH-TEE-M": 12 } } },
        })
        const second = await syncDistributorInventoryWorkflow(container).run({
          input: { distributor_id: distributor.id },
        })
        expect(second.result.updated).toBe(1)

        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const { data } = await query.graph({
          entity: "inventory_level",
          fields: ["stocked_quantity"],
          filters: { location_id: warehouse.id },
        })
        expect(data.map((l) => Number(l.stocked_quantity))).toEqual([12])
      })
    })

    describe("Size charts", () => {
      it("serves a product's size chart to the storefront", async () => {
        const container = getContainer()
        const productId = store.products[0].id

        let res = await api.get(`/store/products/${productId}/size-chart`, {
          headers: store.headers,
        })
        expect(res.data.size_chart).toBeNull()

        const { result: chart } = await createSizeChartWorkflow(container).run({
          input: {
            name: "Unisex hoodie",
            unit: "in",
            table: {
              columns: ["Chest", "Length"],
              rows: [{ size: "M", values: ["42", "28"] }],
            },
          },
        })
        await setProductSizeChartWorkflow(container).run({
          input: { product_id: productId, size_chart_id: chart.id },
        })

        res = await api.get(`/store/products/${productId}/size-chart`, {
          headers: store.headers,
        })
        expect(res.data.size_chart).toEqual(
          expect.objectContaining({
            name: "Unisex hoodie",
            table: { columns: ["Chest", "Length"], rows: [{ size: "M", values: ["42", "28"] }] },
          })
        )

        // Editing replaces the table, so a removed size really goes away.
        await updateSizeChartWorkflow(container).run({
          input: {
            id: chart.id,
            table: { columns: ["Chest"], rows: [{ size: "L", values: ["44"] }] },
          },
        })
        res = await api.get(`/store/products/${productId}/size-chart`, {
          headers: store.headers,
        })
        expect(res.data.size_chart.table).toEqual({
          columns: ["Chest"],
          rows: [{ size: "L", values: ["44"] }],
        })

        await setProductSizeChartWorkflow(container).run({
          input: { product_id: productId, size_chart_id: null },
        })
        res = await api.get(`/store/products/${productId}/size-chart`, {
          headers: store.headers,
        })
        expect(res.data.size_chart).toBeNull()
      })
    })
  },
})
