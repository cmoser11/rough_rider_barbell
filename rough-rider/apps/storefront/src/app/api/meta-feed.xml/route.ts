import { sdk } from "@lib/config"
import { getRegion } from "@lib/data/regions"
import { getDefaultCountryCode, getRequestOrigin } from "@lib/util/site"
import { listRegions } from "@lib/data/regions"
import { HttpTypes } from "@medusajs/types"

/**
 * Product catalog feed for Meta Commerce Manager (Instagram Shopping).
 * Add https://<your-domain>/api/meta-feed.xml as a scheduled data feed in
 * Commerce Manager. One item per variant, grouped by product.
 */
// Built on request (not at build time), so the build never depends on the
// backend being up. Backend data and the response are cached for an hour.
export const dynamic = "force-dynamic"
const FEED_CACHE_SECONDS = 3600

const BRAND = "Rough Rider Barbell Club"
const PAGE_SIZE = 100

const xml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")

async function fetchAllProducts(regionId: string) {
  const products: HttpTypes.StoreProduct[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await sdk.client.fetch<{ products: HttpTypes.StoreProduct[]; count: number }>(
      "/store/products",
      {
        query: {
          region_id: regionId,
          limit: PAGE_SIZE,
          offset,
          fields:
            "id,title,handle,description,thumbnail,*images,*variants,*variants.options,*variants.options.option,*variants.calculated_price,+variants.inventory_quantity,*categories",
        },
        next: { revalidate: FEED_CACHE_SECONDS },
      }
    )
    products.push(...page.products)
    if (products.length >= page.count || !page.products.length) {
      return products
    }
  }
}

export async function GET(request: Request) {
  const origin = getRequestOrigin(request)
  const regions = await listRegions()
  const countryCode = getDefaultCountryCode(regions)
  const region = await getRegion(countryCode)

  if (!region) {
    return new Response("No region configured", { status: 500 })
  }

  const products = await fetchAllProducts(region.id)
  const absolute = (url?: string | null) =>
    !url ? "" : url.startsWith("http") ? url : `${origin}${url}`

  const items = products.flatMap((product) =>
    (product.variants ?? []).map((variant) => {
      const price = variant.calculated_price
      const options = Object.fromEntries(
        (variant.options ?? []).map((o) => [o.option?.title?.toLowerCase(), o.value])
      )
      const inStock =
        !variant.manage_inventory ||
        variant.allow_backorder ||
        (variant.inventory_quantity ?? 0) > 0
      const images = (product.images ?? []).map((i) => absolute(i.url)).filter(Boolean)
      const imageLink = absolute(product.thumbnail) || images[0] || `${origin}/brand/logo.jpg`

      return `    <item>
      <g:id>${xml(variant.sku || variant.id)}</g:id>
      <g:item_group_id>${xml(product.id)}</g:item_group_id>
      <g:title>${xml(product.title)}</g:title>
      <g:description>${xml(product.description || product.title)}</g:description>
      <g:link>${xml(`${origin}/${countryCode}/products/${product.handle}?v_id=${variant.id}`)}</g:link>
      <g:image_link>${xml(imageLink)}</g:image_link>
${images
  .filter((url) => url !== imageLink)
  .slice(0, 10)
  .map((url) => `      <g:additional_image_link>${xml(url)}</g:additional_image_link>\n`)
  .join("")}      <g:brand>${xml(BRAND)}</g:brand>
      <g:condition>new</g:condition>
      <g:availability>${inStock ? "in stock" : "out of stock"}</g:availability>
      <g:price>${xml(
        `${Number(price?.original_amount ?? price?.calculated_amount ?? 0).toFixed(2)} ${(
          price?.currency_code || region.currency_code
        ).toUpperCase()}`
      )}</g:price>
${
  price && price.calculated_amount != null && price.original_amount != null &&
  price.calculated_amount < price.original_amount
    ? `      <g:sale_price>${xml(`${Number(price.calculated_amount).toFixed(2)} ${price.currency_code?.toUpperCase()}`)}</g:sale_price>\n`
    : ""
}${options.size ? `      <g:size>${xml(options.size)}</g:size>\n` : ""}${
        options.color ? `      <g:color>${xml(options.color)}</g:color>\n` : ""
      }${
        product.categories?.[0]
          ? `      <g:product_type>${xml(product.categories[0].name)}</g:product_type>\n`
          : ""
      }    </item>`
    })
  )

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${xml(BRAND)}</title>
    <link>${xml(origin)}</link>
    <description>${xml(`${BRAND} product catalog`)}</description>
${items.join("\n")}
  </channel>
</rss>`

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  })
}
