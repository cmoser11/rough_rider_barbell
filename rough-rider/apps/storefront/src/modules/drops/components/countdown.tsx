"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

const UNITS = [
  { label: "Days", ms: 86400000 },
  { label: "Hrs", ms: 3600000 },
  { label: "Min", ms: 60000 },
  { label: "Sec", ms: 1000 },
]

function split(remaining: number) {
  let rest = Math.max(remaining, 0)
  return UNITS.map((unit) => {
    const value = Math.floor(rest / unit.ms)
    rest -= value * unit.ms
    return { label: unit.label, value }
  })
}

/**
 * Live countdown to a drop. When it hits zero the page is refreshed every few
 * seconds until the backend's launch job has taken the drop live.
 */
export default function Countdown({
  launchesAt,
  size = "lg",
}: {
  launchesAt: string
  size?: "sm" | "lg"
}) {
  const router = useRouter()
  const target = new Date(launchesAt).getTime()
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    // Start on the client only, so server and client render the same markup.
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick, 0)
    const interval = setInterval(tick, 1000)
    return () => {
      clearTimeout(first)
      clearInterval(interval)
    }
  }, [])

  const remaining = now === null ? null : target - now
  const launched = remaining !== null && remaining <= 0

  useEffect(() => {
    if (launched) {
      const poll = setInterval(() => router.refresh(), 10000)
      return () => clearInterval(poll)
    }
  }, [launched, router])

  if (launched) {
    return (
      <p className="font-display uppercase tracking-wider text-saddle animate-pulse">
        Dropping now...
      </p>
    )
  }

  const parts = split(remaining ?? 0)
  const box =
    size === "lg"
      ? "min-w-[64px] small:min-w-[84px] py-3 text-3xl small:text-4xl"
      : "min-w-[48px] py-1.5 text-xl"

  return (
    <div className="flex gap-2" role="timer" aria-live="off">
      {parts.map((part) => (
        <div
          key={part.label}
          className={`bg-ink text-bone text-center border-2 border-ink ${box}`}
        >
          <div className="font-display tabular-nums leading-none">
            {remaining === null ? "--" : String(part.value).padStart(2, "0")}
          </div>
          <div className="text-[10px] uppercase tracking-widest mt-1 text-bone/70">
            {part.label}
          </div>
        </div>
      ))}
    </div>
  )
}
