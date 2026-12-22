import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

type Variant = {
  id: string
  title: string | null
  sku: string | null
  manage_inventory: boolean
  prices?: { currency_code: string; amount: number }[]
  inventory_items?: {
    inventory?: { location_levels?: { stocked_quantity: number }[] } | null
  }[]
}

type ProductRow = {
  id: string
  status: string
  thumbnail: string | null
  images?: { id: string }[]
  categories?: { id: string; name: string }[]
  sales_channels?: { id: string }[]
  options?: { title: string }[]
  variants?: Variant[]
  size_chart?: { id: string; name: string } | null
  distributor?: { id: string; name: string; kind: string } | null
}

export type ReadinessCheck = {
  key: string
  label: string
  ok: boolean
  detail?: string
}

const names = (variants: Variant[]) =>
  variants.map((v) => v.title ?? v.sku ?? v.id).join(", ")

/**
 * What a product still needs before it shows up right on the site: in its
 * category, inside the price-range filter, with stock, photos and a size guide.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const [{ data: products }, { data: stores }] = await Promise.all([
    query.graph({
      entity: "product",
      fields: [
        "id",
        "status",
        "thumbnail",
        "images.id",
        "categories.id",
        "categories.name",
        "sales_channels.id",
        "options.title",
        "variants.id",
        "variants.title",
        "variants.sku",
        "variants.manage_inventory",
        "variants.prices.currency_code",
        "variants.prices.amount",
        "variants.inventory_items.inventory.location_levels.stocked_quantity",
        "size_chart.id",
        "size_chart.name",
        "distributor.id",
        "distributor.name",
        "distributor.kind",
      ],
      filters: { id: req.params.id },
    }),
    query.graph({
      entity: "store",
      fields: ["supported_currencies.currency_code", "supported_currencies.is_default"],
    }),
  ])

  const product = products[0] as unknown as ProductRow | undefined
  if (!product) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
  }

  const currencies = (stores[0]?.supported_currencies ?? []) as {
    currency_code: string
    is_default: boolean
  }[]
  const currency = (currencies.find((c) => c.is_default) ?? currencies[0])?.currency_code ?? "usd"

  const variants = product.variants ?? []
  const unpriced = variants.filter(
    (v) => !(v.prices ?? []).some((p) => p.currency_code === currency && Number(p.amount) > 0)
  )
  const noSku = variants.filter((v) => !v.sku)
  const madeToOrder = product.distributor?.kind === "pod"
  const outOfStock = variants.filter((v) => {
    if (!v.manage_inventory) {
      return false
    }
    const stocked = (v.inventory_items ?? []).reduce(
      (sum, item) =>
        sum +
        (item.inventory?.location_levels ?? []).reduce(
          (s, level) => s + Number(level.stocked_quantity),
          0
        ),
      0
    )
    return stocked <= 0
  })
  const trackedPod = madeToOrder ? variants.filter((v) => v.manage_inventory) : []
  const hasSizes = (product.options ?? []).some((o) => o.title.trim().toLowerCase() === "size")

  const checks: ReadinessCheck[] = [
    {
      key: "images",
      label: "Photos",
      ok: (product.images?.length ?? 0) > 0 && !!product.thumbnail,
      detail: !product.images?.length
        ? "Add at least one image in the Media section."
        : !product.thumbnail
          ? "Pick a thumbnail in the Media section."
          : undefined,
    },
    {
      key: "category",
      label: "Category",
      ok: (product.categories?.length ?? 0) > 0,
      detail: product.categories?.length
        ? product.categories.map((c) => c.name).join(", ")
        : "Set a category in Organize so it shows on the right shop page.",
    },
    {
      key: "prices",
      label: `Price (${currency.toUpperCase()})`,
      ok: variants.length > 0 && unpriced.length === 0,
      detail: !variants.length
        ? "Add variants (sizes) first."
        : unpriced.length
          ? `No ${currency.toUpperCase()} price on: ${names(unpriced)}`
          : undefined,
    },
    {
      key: "sku",
      label: "SKUs",
      ok: variants.length > 0 && noSku.length === 0,
      detail: noSku.length
        ? `Distributors match items by SKU. Missing on: ${names(noSku)}`
        : undefined,
    },
    madeToOrder
      ? {
          key: "stock",
          label: "Made to order",
          ok: trackedPod.length === 0,
          detail: trackedPod.length
            ? `Print-on-demand items shouldn't track stock. Turn off "Manage inventory" on: ${names(trackedPod)}`
            : "Never sells out; the printer makes each one.",
        }
      : {
          key: "stock",
          label: "Stock",
          ok: variants.length > 0 && outOfStock.length === 0,
          detail: outOfStock.length ? `No stock for: ${names(outOfStock)}` : undefined,
        },
    ...(hasSizes
      ? [
          {
            key: "size_chart",
            label: "Size guide",
            ok: !!product.size_chart,
            detail: product.size_chart?.name ?? "Pick a size chart in Selling setup.",
          },
        ]
      : []),
    {
      key: "distributor",
      label: "Fulfillment",
      ok: !!product.distributor,
      detail: product.distributor
        ? `Shipped by ${product.distributor.name}`
        : "No distributor: orders for this product are fulfilled by hand.",
    },
    {
      key: "sales_channel",
      label: "Sales channel",
      ok: (product.sales_channels?.length ?? 0) > 0,
      detail: product.sales_channels?.length
        ? undefined
        : "Add the product to the Default Sales Channel.",
    },
    {
      key: "published",
      label: "Published",
      ok: product.status === "published",
      detail: product.status === "published" ? undefined : `Status is ${product.status}.`,
    },
  ]

  // A missing distributor is fine (manual fulfillment), so it doesn't block "ready".
  const ready = checks.every((check) => check.ok || check.key === "distributor")
  res.json({
    ready,
    checks,
    size_chart_id: product.size_chart?.id ?? null,
    distributor_id: product.distributor?.id ?? null,
  })
}
