import { getFeaturedDrop } from "@lib/data/drops"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Countdown from "./countdown"

/** Home-page strip for the live drop, or the next upcoming one. */
export default async function FeaturedDrop() {
  const drop = await getFeaturedDrop()
  if (!drop) {
    return null
  }
  const isLive = drop.status === "live"

  return (
    <section className="bg-ink text-bone border-b-2 border-ink">
      <div className="content-container py-6 flex flex-col small:flex-row small:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] uppercase tracking-[0.25em] text-saddle-light font-semibold">
            {isLive ? "Live now" : "Next drop"}
          </span>
          <p className="font-display uppercase tracking-wider text-2xl">{drop.title}</p>
          {drop.subtitle && <p className="text-sm text-bone/70">{drop.subtitle}</p>}
        </div>
        <div className="flex flex-col xsmall:flex-row xsmall:items-center gap-4">
          {!isLive && <Countdown launchesAt={drop.launches_at} size="sm" />}
          <LocalizedClientLink
            href={`/drops/${drop.handle}`}
            className="rr-btn bg-bone text-ink border-bone hover:bg-saddle hover:border-saddle hover:text-bone"
          >
            {isLive ? "Shop the drop" : "Notify me"}
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}
