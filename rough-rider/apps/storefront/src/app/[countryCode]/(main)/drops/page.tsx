import { Metadata } from "next"

import { listDrops } from "@lib/data/drops"
import DropCard from "@modules/drops/components/drop-card"

export const revalidate = 30

export const metadata: Metadata = {
  title: "Drops",
  description:
    "Limited Rough Rider Barbell Club releases. Get notified the second a drop goes live.",
}

export default async function DropsPage() {
  const drops = await listDrops()
  const active = drops
    .filter((d) => d.status !== "ended")
    .sort((a, b) => +new Date(a.launches_at) - +new Date(b.launches_at))
  const past = drops.filter((d) => d.status === "ended")

  return (
    <div className="content-container py-10 small:py-16 flex flex-col gap-12">
      <header className="flex flex-col gap-2">
        <span className="rr-tag self-start">Limited releases</span>
        <h1 className="rr-heading text-4xl small:text-5xl">Drops</h1>
        <p className="text-ink/80 max-w-xl">
          Small runs, no restocks. Tap a drop and hit &quot;Notify me&quot; to get
          an email the moment it goes live.
        </p>
      </header>

      {active.length ? (
        <section className="flex flex-col gap-6">
          {active.map((drop) => (
            <DropCard key={drop.id} drop={drop} />
          ))}
        </section>
      ) : (
        <p className="rr-card p-6 bg-bone">
          No drops scheduled right now. Follow us on Instagram so you don&apos;t
          miss the next one.
        </p>
      )}

      {past.length > 0 && (
        <section className="flex flex-col gap-6">
          <h2 className="rr-heading text-2xl">Past drops</h2>
          {past.map((drop) => (
            <DropCard key={drop.id} drop={drop} />
          ))}
        </section>
      )}
    </div>
  )
}
