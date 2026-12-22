# Inventory, product data and distributor fulfillment

This guide explains how the Rough Rider store keeps track of products and stock, and how paid orders get handed to outside distributors automatically. Use it to build the same setup into another brand's store, or to hand it to someone (or another Claude chat) who will.

It assumes a **Medusa v2 backend and a Next.js storefront**, as described in [BUILD_A_STOREFRONT.md](BUILD_A_STOREFRONT.md). The code lives in `rough-rider/apps/backend/src` and `rough-rider/apps/storefront/src`. Paths below start from those folders.

What it adds on top of plain Medusa:

1. **Size charts** shown as a size guide on product pages.
2. A **"Ready to sell" checklist** on each product in the admin, so nothing goes live without a category, a price, photos or stock.
3. **Distributors**: print-on-demand printers and 3PL warehouses. Paid orders go to them on their own, tracking comes back to the customer, and warehouse stock counts sync into the store.
4. **Admin alerts** by email when a distributor rejects an order, and a daily low-stock list.

---

## 1. How the pieces fit

There's one database: Medusa's Postgres. It holds products, variants (sizes), photos, categories, prices, stock per location, orders, and the two custom modules below. The admin at `/app` is where people enter and change everything. The storefront reads the same data live:

- **Category pages** come from the product's category.
- **The price-range filter and search** read the product search index (`search/product.ts`). Medusa's built-in `search-ingestion` subscriber re-indexes a product whenever it's created or edited in the admin, so nothing has to be republished by hand. Only data changed by migration scripts needs `lib/reindex-products.ts`.
- **Sold out** comes from stock at the stock locations linked to the web sales channel.

```
 Admin (/app)                      Postgres (Medusa)                     Storefront
 ─────────────                     ─────────────────                     ──────────
 Products, Inventory  ───────────► product, variant, price,  ──────────► category pages,
 Size charts page     ───────────► size_chart ──link── product ───────► size guide modal
 Distributors page    ───────────► distributor ──link── product
                                   distributor ──link── stock_location (3PL)
                                   distributor_order (one per order per distributor)

 order.placed ─► create distributor_orders ─► adapter.submitOrder ─► Medusa fulfillment
 webhook / polling job ─► adapter status "shipped" ─► Medusa shipment ─► "shipped" email
 hourly job ─► adapter.getInventory ─► inventory levels at the warehouse's location
```

---

## 2. Adding a product: the process

This is the routine for whoever runs the store. Put a copy in the brand's README.

1. **Products > Create**: title, description, photos. Pick a thumbnail.
2. Add a **Size** option (S, M, L, XL). Each value becomes a variant.
3. Give every variant a **SKU** and a price in the store's default currency. Distributors match items by SKU, so keep SKUs identical to the distributor's catalog.
4. **Organize > Category**: this decides the shop page. Create categories under Products > Categories.
5. **Sales channels**: keep the default channel, or the product is invisible to the site.
6. **Stock**:
   - Stock you or a warehouse hold: set counts in **Inventory** at the right location.
   - Print-on-demand: turn **Manage inventory** off on each variant, so it never sells out.
7. On the product page, **Selling setup** (side panel): pick a **size guide** and the **distributor**. "Us" means you ship it yourself.
8. Check **Ready to sell**, fix anything orange, then **Publish**.

For many products at once, use **Products > Import** with a CSV file. Export an existing product first to get the columns. Then assign size guides and distributors per product as in step 7.

---

## 3. Sizing module

**Data** (`modules/sizing/models/size-chart.ts`):

```ts
const SizeChart = model.define("size_chart", {
  id: model.id({ prefix: "szch" }).primaryKey(),
  name: model.text().searchable(),           // "Unisex hoodie"
  unit: model.enum(["in", "cm"]).default("in"),
  table: model.json(),                       // { columns: string[], rows: { size, values: string[] }[] }
  notes: model.text().nullable(),            // fit notes
})
```

**Link** (`links/product-size-chart.ts`): one chart serves many products, and a product has at most one chart.

```ts
export default defineLink(SizingModule.linkable.sizeChart, {
  linkable: ProductModule.linkable.product,
  isList: true,
})
```

**Workflows** (`workflows/sizing/size-charts.ts`): create, update and delete chart, and `setProductSizeChartWorkflow({ product_id, size_chart_id | null })`. That last one uses a shared step, `workflows/common/steps/set-product-link.ts`, which swaps a product's single link to another module and undoes the swap if the workflow fails.

**Routes:**

| Route | Purpose |
|---|---|
| `GET/POST /admin/size-charts`, `GET/POST/DELETE /admin/size-charts/:id` | Manage charts |
| `POST /admin/products/:id/size-chart` `{ size_chart_id }` | Assign or clear |
| `GET /store/products/:id/size-chart` | The storefront reads it (published products only) |

**Admin:** a **Size charts** page (`admin/routes/size-charts/page.tsx`) with a grid editor (`admin/components/size-chart-form.tsx`): add sizes as rows and measurements as columns.

**Storefront:** `lib/data/size-charts.ts` fetches the chart, and `modules/products/components/size-guide/` renders a "Size guide" link and modal above the add-to-cart button. Products with no chart show nothing.

---

## 4. Distributor module

### Data

`modules/distributor/models/distributor.ts`:

```ts
const Distributor = model.define("distributor", {
  id: model.id({ prefix: "dist" }).primaryKey(),
  name: model.text().searchable(),
  kind: model.enum(["pod", "warehouse"]),   // print-on-demand or 3PL
  adapter: model.text(),                    // key in adapters/index.ts, e.g. "mock"
  is_enabled: model.boolean().default(true),
  settings: model.json().nullable(),        // non-secret options; API keys go in env vars
  orders: model.hasMany(() => DistributorOrder, { mappedBy: "distributor" }),
})
```

`modules/distributor/models/distributor-order.ts` records the part of one store order sent to one distributor:

```ts
const DistributorOrder = model.define("distributor_order", {
  id: model.id({ prefix: "dord" }).primaryKey(),
  order_id: model.text(),
  status: model.enum(["pending", "submitted", "failed", "shipped", "canceled"]).default("pending"),
  items: model.json(),                 // { lines: [{ line_item_id, quantity, sku, title, variant_title }] }
  external_id: model.text().nullable(),     // the distributor's order id
  fulfillment_id: model.text().nullable(),  // the Medusa fulfillment it became
  attempts: model.number().default(0),
  last_error: model.text().nullable(),
  next_attempt_at: model.dateTime().nullable(),
  submitted_at, shipped_at,                 // dateTime, nullable
  tracking: model.json().nullable(),        // { number, url, carrier }
  distributor: model.belongsTo(() => Distributor, { mappedBy: "orders" }),
})
// unique (order_id, distributor_id): a repeated order.placed event can't double-submit
```

Two rules learned the hard way:

- **Enum values can't start with a digit.** Medusa builds a GraphQL schema from models, so `"3pl"` breaks `db:generate`. That's why the value is `"warehouse"`.
- **JSON columns merge on update** instead of replacing. To let the admin *remove* a setting or a size row, the update steps clear the column first (`settings: null`, `table: {}`) and then write the new value.

### Links

```ts
// links/distributor-product.ts: who makes or ships a product (at most one)
defineLink(DistributorModule.linkable.distributor, { linkable: ProductModule.linkable.product, isList: true })

// links/distributor-stock-location.ts: a 3PL's warehouse is its own stock location
defineLink(DistributorModule.linkable.distributor, StockLocationModule.linkable.stockLocation)
```

When calling `link.create` / `link.dismiss`, list the modules **in the order `defineLink` uses**, with the distributor or sizing side first and the product second. The other order fails with "Module to type ... was not found".

### The adapter interface

Each distributor's API sits behind one class (`modules/distributor/adapters/types.ts`):

```ts
interface DistributorAdapter {
  submitOrder(input: SubmitOrderInput): Promise<{ external_id: string }>   // throw on rejection
  cancelOrder(externalId: string): Promise<void>
  getOrderStatus(externalId: string): Promise<RemoteOrderUpdate>           // polling
  getInventory?(): Promise<{ sku: string; quantity: number }[]>            // warehouses only
  verifyWebhook?(req: WebhookRequest): Promise<RemoteOrderUpdate | null>  // null = bad signature
}

type SubmitOrderInput = {
  reference: string                 // distributor_order id: send it as the external reference
  order: { id, display_id, email, currency_code }
  lines: { line_item_id, quantity, sku, title, variant_title }[]
  shipping_address: { first_name, last_name, company, address_1, address_2, city,
                      province, postal_code, country_code, phone }
}
type RemoteOrderUpdate = { external_id: string; status: "processing" | "shipped" | "canceled";
                           tracking?: { number: string; url: string | null; carrier: string | null } | null }
```

`adapters/index.ts` is the registry:

```ts
export const ADAPTERS: Record<string, AdapterFactory> = {
  mock: mockAdapter,
  // printful: printfulAdapter,
}
```

**The Mock adapter** (`adapters/mock.ts`) lets the whole flow run before a distributor is signed:

- accepts every order and returns `mock_<timestamp>_<reference>`
- reports "shipped" with fake tracking `ship_after_minutes` later (default 2)
- reports stock from `settings.inventory`, e.g. `{ "TEE-M": 10 }`
- `settings.fail_submissions: true` rejects every order, to try the retry flow
- accepts webhooks whose `x-mock-signature` header equals `MOCK_DISTRIBUTOR_SECRET`

### The flows

All logic is in workflows (`workflows/distributors/`). The shared helpers are in `helpers.ts`.

1. **Order paid, sent out.** `subscribers/order-placed-distributor.ts` listens to `order.placed`. Stripe captures at checkout, so placed means paid.
   - `createDistributorOrdersWorkflow` groups the order's items by their product's distributor and creates one `pending` record per distributor.
   - Items whose product has no enabled distributor are skipped and stay for manual fulfillment.
   - Then `submitDistributorOrderWorkflow` runs for each record. It calls `adapter.submitOrder` and marks the record `submitted`. Then it creates the Medusa fulfillment with `createOrderFulfillmentWorkflow`, taking stock from the warehouse's location for a 3PL.
2. **Rejections.** The submit step doesn't throw. It marks the record `failed` with `last_error` and a backoff `next_attempt_at` (5 min, 10, 20... capped at 6 h, up to 6 attempts). It emails `ADMIN_ALERT_EMAIL` on the first failure and when it gives up. It also checks up front for missing SKUs, a missing address, or a disabled distributor.
3. **Retry.** `jobs/retry-distributor-orders.ts` runs every 15 min. It resubmits `failed` records that are due, and `pending` ones older than 10 min (say the server restarted mid-submit). The admin's **Retry now** button resets the attempt count.
4. **Shipped.** Updates arrive two ways:
   - `POST /hooks/distributors/:adapter` (`api/hooks/distributors/[adapter]/route.ts`): the adapter verifies the signature, so the middleware keeps the raw body with `bodyParser: { preserveRawBody: true }`.
   - `jobs/poll-distributor-shipments.ts`, every 30 min, which also covers missed webhooks.

   Both run `applyDistributorUpdateWorkflow`. It creates the shipment with `createOrderShipmentWorkflow` plus a tracking label, which fires `shipment.created`. The existing subscriber then sends the customer the "shipped" email. Repeat reports are ignored. A "canceled" report marks the record and emails the owner.
5. **Store order canceled.** `subscribers/order-canceled-distributor.ts` calls `adapter.cancelOrder` for unshipped records. If the distributor refuses, the owner gets an email. (Medusa only lets you cancel an order after its fulfillments are canceled.)
6. **Warehouse stock.** `jobs/sync-distributor-inventory.ts` runs hourly (or on demand with the **Sync stock** button). It calls `getInventory()`, matches SKUs to inventory items, and sets levels at the warehouse's stock location with `batchInventoryItemLevelsWorkflow`. SKUs the store doesn't have are logged.
7. **Low stock.** `jobs/low-stock-alert.ts` runs daily at 14:00 UTC. It emails variants of published products with `LOW_STOCK_THRESHOLD` (default 5) or fewer available, which is stocked minus reserved. Made-to-order variants are skipped.

Alert emails go through `lib/admin-alerts.ts`, with templates `distributor-order-failed` and `low-stock` in `modules/resend/templates.ts`. Without `ADMIN_ALERT_EMAIL`, they're only logged.

### Admin API and screens

| Route | Purpose |
|---|---|
| `GET/POST /admin/distributors`, `GET/POST/DELETE /admin/distributors/:id` | Manage distributors (`stock_location_id` links the warehouse) |
| `POST /admin/distributors/:id/sync-inventory` | Stock sync now |
| `GET /admin/distributor-adapters` | Integrations this server has code for |
| `GET /admin/distributor-orders?order_id=` | Records for an order |
| `POST /admin/distributor-orders/:id/retry` | Resubmit now |
| `POST /admin/products/:id/distributor` `{ distributor_id }` | Assign or clear |
| `GET /admin/products/:id/readiness` | Checklist, plus the product's current size chart and distributor ids |

Screens:

- **Distributors** page (`admin/routes/distributors/`, `components/distributor-form.tsx`)
- **Ready to sell** widget (`widgets/product-readiness.tsx`, zone `product.details`)
- **Selling setup** widget (`widgets/product-selling-setup.tsx`, `product.details.side`)
- **Distributors** box on orders, with status, tracking, errors and Retry (`widgets/order-distributor.tsx`, `order.details.side`)

The readiness checklist checks photos and thumbnail, a category, a default-currency price on every variant, SKUs, stock (or "made to order" for POD), a size guide when there's a Size option, a distributor (informational only), a sales channel, and published status.

---

## 5. Connecting a real distributor

1. **Pick the account type.** Print-on-demand (Printful, Printify, Gelato) for drops and collabs. A 3PL (ShipBob, ShipMonk) for regular stock.
2. **Write the adapter.** Create `modules/distributor/adapters/<name>.ts`, implementing `DistributorAdapter`, and add it to `ADAPTERS`. Use `mock.ts` as the template. Map:
   - `submitOrder`: the distributor's "create order" call. Send `reference` as their external id, so retries can be deduplicated on their side, and match items by `sku`.
   - `getOrderStatus` / `verifyWebhook`: map their statuses to `processing | shipped | canceled` and pull out tracking. Check the signature against `req.rawBody` using their documented method.
   - `cancelOrder`, and for a 3PL, `getInventory`.
   - Throw `MedusaError` with a readable message. It ends up in `last_error` and the alert email.
3. **Add the API key** as an env var: locally in `.env`, on Railway in the backend's variables. Document it in `.env.template`. Never put keys in `settings`.
4. **For a 3PL:** create a stock location for the warehouse (Settings > Locations & Shipping), link it to the web sales channel, and give it a fulfillment set and shipping option like the club stockroom's.
5. **In the admin:** Distributors > Add, pick the integration, and for a 3PL choose the warehouse location. Then set it as the distributor on each product it handles.
6. **Point their webhook** at `https://<backend>/hooks/distributors/<name>`.
7. **Moving all web orders to the distributor:** send stock to the warehouse and run **Sync stock**. Then unlink the club stockroom from the web sales channel (`linkSalesChannelsToStockLocationWorkflow` with `remove`, or in the admin). Club stock then stays for in-person sales only.
8. **Test it** with the distributor's sandbox or a real low-cost order before turning it on for everything.

---

## 6. Values to change for another brand

| What | Where |
|---|---|
| Brand name and colors in emails | `modules/resend/templates.ts` |
| Owner's alert email | `ADMIN_ALERT_EMAIL` |
| Low-stock threshold, email time | `LOW_STOCK_THRESHOLD`, `jobs/low-stock-alert.ts` (`schedule`, in UTC) |
| Retry backoff and max attempts | `workflows/distributors/helpers.ts` |
| Job schedules | `config.schedule` in each `jobs/*.ts` |
| Location names, currency | the brand's seed script; readiness reads the store's default currency |
| Integrations offered | `modules/distributor/adapters/index.ts` |

Copying this into another Medusa store:

1. Copy these folders:
   - `modules/sizing`, `modules/distributor`
   - the three `links/*` files
   - `workflows/sizing`, `workflows/distributors`, `workflows/common`
   - the two `*-distributor` subscribers and the four jobs
   - `lib/admin-alerts.ts`
   - `api/admin/{size-charts,distributors,distributor-adapters,distributor-orders}`, `api/admin/products/[id]/*`, `api/store/products/[id]/size-chart`, `api/hooks/distributors`
   - the admin pages, widgets, components and `admin/lib/fulfillment-api.ts`
   - the storefront `size-guide` component and `lib/data/size-charts.ts`
2. Add the middleware entries from `api/middlewares.ts` and register both modules in `medusa-config.ts`.
3. Run `npx medusa db:migrate`. It creates the tables and the link tables.

---

## 7. Checking it works

Automated, from `rough-rider/apps/backend` with Docker's Postgres running:

```bash
DB_USERNAME=postgres DB_PASSWORD=postgres npm run test:integration:http
```

`integration-tests/http/distributors.spec.ts` covers:

- an order sent to the Mock printer becoming a fulfillment, and a repeat event creating nothing new
- products with no distributor being left alone
- a rejected order failing, then the retry job resubmitting it
- a signed webhook recording the shipment with tracking, and a bad signature getting a 401
- warehouse stock sync creating and updating levels
- the store size-chart route, including that an edited chart really drops removed sizes

By hand, locally:

1. Add a **Mock** distributor with `{ "ship_after_minutes": 1 }`.
2. Create a test product with photos, S–XL sizes with SKUs, a price, a category and a size chart, with Mock as its distributor. The checklist should go green.
3. Open the storefront and check that the product is on its category page, inside the right price-range filter, and that **Size guide** opens.
4. Buy it with Stripe test card `4242 4242 4242 4242`. The order page's **Distributors** box should say `submitted`.
5. Within 30 minutes, the polling job marks it `shipped` and the "shipped" email appears in the server log (or in Resend).

Common pitfalls:

- **No SKU**: the order fails with a clear error. Add SKUs and press Retry.
- **Product not on the site**: check the sales channel, published status and category in the readiness box.
- **Webhook gets 401**: the signature header or secret doesn't match. Check the env var on the server.
- **Stock shows 0 on the site after the move**: the warehouse location isn't linked to the web sales channel, or SKUs differ from the distributor's.
