/// <reference types="jest" />
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, ProductStatus } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createProductsWorkflow,
  createSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"
import { DROPS_MODULE } from "../../src/modules/drops"
import DropsModuleService from "../../src/modules/drops/service"
import { createDropWorkflow } from "../../src/workflows/drops/create-drop"
import { launchDropWorkflow } from "../../src/workflows/drops/launch-drop"

jest.setTimeout(120 * 1000)

async function setupStore(container: MedusaContainer) {
  const {
    result: [channel],
  } = await createSalesChannelsWorkflow(container).run({
    input: { salesChannelsData: [{ name: "Test channel" }] },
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
    result: [product],
  } = await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: "Drop Hoodie",
          handle: "drop-hoodie",
          status: ProductStatus.DRAFT,
          options: [{ title: "Size", values: ["M"] }],
          variants: [{ title: "M", options: { Size: "M" }, prices: [] }],
          sales_channels: [{ id: channel.id }],
        },
      ],
    },
  })
  return { headers: { "x-publishable-api-key": key.token }, product }
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("Drops", () => {
      let headers: Record<string, string>
      let productId: string

      beforeEach(async () => {
        const store = await setupStore(getContainer())
        headers = store.headers
        productId = store.product.id
      })

      const createDrop = (status: "draft" | "upcoming" | "ended", handle = "rodeo") =>
        createDropWorkflow(getContainer())
          .run({
            input: {
              handle,
              title: "Rodeo Drop",
              launches_at: new Date(Date.now() + 3600_000),
              status,
              product_ids: [productId],
            },
          })
          .then(({ result }) => result)

      it("lists public drops only, with linked products", async () => {
        await createDrop("upcoming", "public-drop")
        await createDrop("draft", "secret-drop")

        const res = await api.get("/store/drops", { headers })

        expect(res.status).toBe(200)
        const handles = res.data.drops.map((d: { handle: string }) => d.handle)
        expect(handles).toEqual(["public-drop"])
        expect(res.data.drops[0].products[0].id).toBe(productId)
      })

      it("registers interest once per email, case-insensitively", async () => {
        await createDrop("upcoming")

        const first = await api.post(
          "/store/drops/rodeo/interest",
          { email: "Fan@Example.com" },
          { headers }
        )
        const second = await api.post(
          "/store/drops/rodeo/interest",
          { email: "fan@example.com" },
          { headers }
        )

        expect(first.status).toBe(201)
        expect(second.status).toBe(200)
        expect(second.data.already_subscribed).toBe(true)

        const detail = await api.get("/store/drops/rodeo", { headers })
        expect(detail.data.drop.interest_count).toBe(1)
      })

      it("rejects invalid emails and signups for ended drops", async () => {
        await createDrop("ended")

        const badEmail = await api
          .post("/store/drops/rodeo/interest", { email: "not-an-email" }, { headers })
          .catch((e: { response: unknown }) => e.response)
        expect(badEmail.status).toBe(400)

        const ended = await api
          .post("/store/drops/rodeo/interest", { email: "fan@example.com" }, { headers })
          .catch((e: { response: unknown }) => e.response)
        expect(ended.status).toBe(400)
      })

      it("launches a drop: publishes products and marks signups notified", async () => {
        const container = getContainer()
        const drop = await createDrop("upcoming")
        const dropsService: DropsModuleService = container.resolve(DROPS_MODULE)
        await dropsService.createDropInterests([
          { drop_id: drop.id, email: "a@example.com" },
          { drop_id: drop.id, email: "b@example.com" },
        ])

        const { result } = await launchDropWorkflow(container).run({
          input: { id: drop.id },
        })

        expect(result.notified).toHaveLength(2)
        const updated = await dropsService.retrieveDrop(drop.id)
        expect(updated.status).toBe("live")
        expect(updated.launched_at).toBeTruthy()

        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const { data: products } = await query.graph({
          entity: "product",
          fields: ["status"],
          filters: { id: productId },
        })
        expect(products[0].status).toBe("published")

        const interests = await dropsService.listDropInterests({ drop_id: drop.id })
        expect(interests.every((i) => i.notified_at)).toBe(true)

        const again = await launchDropWorkflow(container)
          .run({ input: { id: drop.id } })
          .catch((e) => ({ thrown: e.message }))
        expect(again).toEqual({ thrown: "Cannot launch a drop that is live" })
      })
    })
  },
})
