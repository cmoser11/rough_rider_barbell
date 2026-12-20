import { Metadata } from "next"
import Image from "next/image"

import { BRAND } from "@lib/brand"
import { getFeaturedDrop } from "@lib/data/drops"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Countdown from "@modules/drops/components/countdown"

export const revalidate = 30

export const metadata: Metadata = {
  title: "Links",
  description: "Shop Rough Rider Barbell Club merch, upcoming drops and more.",
}

/**
 * Link-in-bio page for Instagram. Set the profile link to /links on the
 * live domain. Kept light (no nav or footer) for Instagram's in-app browser.
 */
export default async function LinksPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const [drop, region] = await Promise.all([getFeaturedDrop(), getRegion(countryCode)])

  const products = region
    ? (
        await listProducts({
          regionId: region.id,
          queryParams: { limit: 4, fields: "id,title,handle,thumbnail" },
        })
      ).response.products
    : []

  return (
    <div className="min-h-screen cow-print py-8 px-4">
      <div className="mx-auto max-w-md flex flex-col items-center gap-5">
        <Image
          src={BRAND.logo}
          alt="Rough Rider Barbell Club"
          width={112}
          height={112}
          priority
          className="rounded-full border-4 border-ink"
        />
        <div className="text-center bg-bone border-2 border-ink px-4 py-2">
          <h1 className="font-western text-2xl leading-tight">Rough Rider</h1>
          <p className="text-[11px] uppercase tracking-[0.25em]">Barbell Club</p>
        </div>

        {drop && (
          <LocalizedClientLink
            href={`/drops/${drop.handle}`}
            className="w-full rr-card bg-ink text-bone border-ink p-4 flex flex-col gap-2 items-center text-center"
          >
            <span className="text-[11px] uppercase tracking-[0.25em] text-saddle-light font-semibold">
              {drop.status === "live" ? "Live now" : "Next drop"}
            </span>
            <span className="font-display uppercase tracking-wider text-xl">
              {drop.title}
            </span>
            {drop.status === "upcoming" && (
              <Countdown launchesAt={drop.launches_at} size="sm" />
            )}
            <span className="text-xs underline">
              {drop.status === "live" ? "Shop the drop" : "Get notified"}
            </span>
          </LocalizedClientLink>
        )}

        <nav className="w-full flex flex-col gap-3">
          <LocalizedClientLink href="/store" className="rr-btn-primary w-full">
            Shop all merch
          </LocalizedClientLink>
          <LocalizedClientLink href="/drops" className="rr-btn-secondary w-full">
            Drops
          </LocalizedClientLink>
          <LocalizedClientLink href="/account" className="rr-btn-secondary w-full">
            My orders
          </LocalizedClientLink>
          <a
            href={BRAND.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="rr-btn-secondary w-full"
          >
            Instagram @{BRAND.instagramHandle}
          </a>
        </nav>

        {products.length > 0 && (
          <div className="w-full bg-bone border-2 border-ink p-3">
            <p className="font-display uppercase tracking-wider text-sm mb-3 text-center">
              Best sellers
            </p>
            <div className="grid grid-cols-2 gap-3">
              {products.map((product) => (
                <LocalizedClientLink
                  key={product.id}
                  href={`/products/${product.handle}`}
                  className="flex flex-col gap-1"
                >
                  <div className="relative aspect-square border-2 border-ink bg-white">
                    {product.thumbnail && (
                      <Image
                        src={product.thumbnail}
                        alt={product.title}
                        fill
                        sizes="200px"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <span className="text-xs font-semibold uppercase">{product.title}</span>
                </LocalizedClientLink>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
