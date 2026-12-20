import Image from "next/image"

import { StoreDrop } from "@lib/data/drops"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Countdown from "./countdown"

export const dropImage = (drop: StoreDrop) =>
  drop.hero_image || drop.products.find((p) => p.thumbnail)?.thumbnail || "/brand/logo.jpg"

const STATUS_LABEL: Record<StoreDrop["status"], string> = {
  upcoming: "Coming soon",
  live: "Live now",
  ended: "Sold out / ended",
}

export default function DropCard({ drop }: { drop: StoreDrop }) {
  return (
    <LocalizedClientLink href={`/drops/${drop.handle}`} className="group block">
      <article className="rr-card flex flex-col small:flex-row overflow-hidden transition-transform group-hover:-translate-y-0.5">
        <div className="relative aspect-square small:w-64 shrink-0 bg-white border-b-2 small:border-b-0 small:border-r-2 border-ink">
          <Image
            src={dropImage(drop)}
            alt=""
            fill
            sizes="(max-width: 1024px) 100vw, 256px"
            className={`object-cover ${drop.status === "ended" ? "grayscale" : ""}`}
          />
        </div>
        <div className="flex flex-col gap-3 p-5">
          <span
            className={`rr-tag self-start ${drop.status === "live" ? "bg-green-700" : drop.status === "ended" ? "bg-ink/60" : ""}`}
          >
            {STATUS_LABEL[drop.status]}
          </span>
          <h3 className="rr-heading text-2xl group-hover:text-saddle">{drop.title}</h3>
          {drop.subtitle && <p className="text-sm text-ink/80">{drop.subtitle}</p>}
          {drop.status === "upcoming" && (
            <Countdown launchesAt={drop.launches_at} size="sm" />
          )}
        </div>
      </article>
    </LocalizedClientLink>
  )
}
