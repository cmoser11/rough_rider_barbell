import { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"

import { getDrop } from "@lib/data/drops"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import Countdown from "@modules/drops/components/countdown"
import { dropImage } from "@modules/drops/components/drop-card"
import InterestForm from "@modules/drops/components/interest-form"
import ProductPreview from "@modules/products/components/product-preview"

export const revalidate = 30

type Props = { params: Promise<{ countryCode: string; handle: string }> }

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { handle } = await props.params
  const drop = await getDrop(handle)
  if (!drop) {
    return {}
  }
  const image = dropImage(drop)
  return {
    title: drop.title,
    description:
      drop.subtitle ||
      `${drop.title}: a limited Rough Rider Barbell Club drop. Get notified when it goes live.`,
    openGraph: {
      title: drop.title,
      description: drop.subtitle ?? undefined,
      images: image.startsWith("/") ? undefined : [image],
    },
  }
}

const formatLaunch = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: process.env.NEXT_PUBLIC_STORE_TIMEZONE || "America/Denver",
    timeZoneName: "short",
  })

export default async function DropPage(props: Props) {
  const { countryCode, handle } = await props.params
  const [drop, region] = await Promise.all([getDrop(handle), getRegion(countryCode)])

  if (!drop || !region) {
    notFound()
  }

  const isLive = drop.status === "live"
  const productIds = drop.products.map((p) => p.id)
  const liveProducts =
    isLive && productIds.length
      ? (
          await listProducts({
            regionId: region.id,
            queryParams: { id: productIds, limit: 50 },
          })
        ).response.products
      : []

  return (
    <div>
      <section className="cow-print border-b-2 border-ink">
        <div className="content-container py-8 small:py-16">
          <div className="rr-card bg-bone grid grid-cols-1 small:grid-cols-2">
            <div className="relative aspect-[4/3] small:aspect-square border-b-2 small:border-b-0 small:border-r-2 border-ink bg-white">
              <Image
                src={dropImage(drop)}
                alt={drop.title}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className={`object-cover ${drop.status === "ended" ? "grayscale" : ""}`}
              />
            </div>
            <div className="flex flex-col gap-5 p-6 small:p-10 justify-center">
              <span
                className={`rr-tag self-start ${isLive ? "bg-green-700" : drop.status === "ended" ? "bg-ink/60" : ""}`}
              >
                {isLive ? "Live now" : drop.status === "ended" ? "Ended" : "Upcoming drop"}
              </span>
              <h1 className="rr-heading text-4xl small:text-5xl leading-none">
                {drop.title}
              </h1>
              {drop.subtitle && (
                <p className="font-display uppercase tracking-wider text-saddle">
                  {drop.subtitle}
                </p>
              )}
              {drop.description && (
                <p className="text-ink/80 whitespace-pre-line">{drop.description}</p>
              )}

              {drop.status === "upcoming" && (
                <>
                  <div className="flex flex-col gap-2">
                    <p className="text-xs font-semibold uppercase tracking-widest">
                      Drops {formatLaunch(drop.launches_at)}
                    </p>
                    <Countdown launchesAt={drop.launches_at} />
                  </div>
                  <InterestForm handle={drop.handle} />
                  {(drop.interest_count ?? 0) >= 5 && (
                    <p className="text-sm font-semibold">
                      {drop.interest_count} people are waiting on this drop
                    </p>
                  )}
                </>
              )}
              {isLive && (
                <a href="#shop" className="rr-btn-primary self-start">
                  Shop the drop
                </a>
              )}
              {drop.status === "ended" && (
                <p className="text-sm">
                  This drop is over. Check the shop for what&apos;s still in stock.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section id="shop" className="content-container py-10 small:py-16">
        <h2 className="rr-heading text-2xl small:text-3xl mb-8">
          {isLive ? "Shop the drop" : "What's dropping"}
        </h2>
        {isLive ? (
          <ul className="grid grid-cols-2 small:grid-cols-3 gap-x-4 small:gap-x-6 gap-y-10">
            {liveProducts.map((product) => (
              <li key={product.id}>
                <ProductPreview product={product} region={region} isFeatured />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="grid grid-cols-2 small:grid-cols-3 gap-x-4 small:gap-x-6 gap-y-10">
            {drop.products.map((product) => (
              <li key={product.id} className="flex flex-col gap-3">
                <div className="relative aspect-square border-2 border-ink bg-white shadow-[4px_4px_0_0_#0B0B0B] overflow-hidden">
                  {product.thumbnail && (
                    <Image
                      src={product.thumbnail}
                      alt={product.title}
                      fill
                      sizes="(max-width: 1024px) 50vw, 33vw"
                      className={`object-cover ${drop.status === "upcoming" ? "blur-[2px] scale-105" : ""}`}
                    />
                  )}
                  {drop.status === "upcoming" && (
                    <span className="absolute inset-x-0 bottom-0 bg-ink text-bone text-center text-[11px] uppercase tracking-widest py-1">
                      Coming soon
                    </span>
                  )}
                </div>
                <p className="font-semibold uppercase tracking-wide text-sm">
                  {product.title}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
