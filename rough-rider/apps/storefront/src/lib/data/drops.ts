"use server"

import { sdk } from "@lib/config"

export type DropStatus = "upcoming" | "live" | "ended"

export type StoreDrop = {
  id: string
  handle: string
  title: string
  subtitle: string | null
  description: string | null
  hero_image: string | null
  launches_at: string
  launched_at: string | null
  status: DropStatus
  interest_count?: number
  products: {
    id: string
    handle: string
    title: string
    thumbnail: string | null
    status: string
  }[]
}

// Drops change state on a schedule, so they are cached briefly rather than
// until a tag is revalidated.
const REVALIDATE_SECONDS = 30

export const listDrops = async (): Promise<StoreDrop[]> => {
  return sdk.client
    .fetch<{ drops: StoreDrop[] }>("/store/drops", {
      next: { revalidate: REVALIDATE_SECONDS },
    })
    .then(({ drops }) => drops)
    .catch(() => [])
}

export const getDrop = async (handle: string): Promise<StoreDrop | null> => {
  return sdk.client
    .fetch<{ drop: StoreDrop }>(`/store/drops/${encodeURIComponent(handle)}`, {
      next: { revalidate: REVALIDATE_SECONDS },
    })
    .then(({ drop }) => drop)
    .catch(() => null)
}

/** The drop to feature on the home page: the live one, else the next upcoming one. */
export const getFeaturedDrop = async (): Promise<StoreDrop | null> => {
  const drops = await listDrops()
  const live = drops.find((d) => d.status === "live")
  if (live) {
    return live
  }
  return (
    drops
      .filter((d) => d.status === "upcoming")
      .sort((a, b) => +new Date(a.launches_at) - +new Date(b.launches_at))[0] ??
    null
  )
}

export type InterestFormState = {
  status: "idle" | "success" | "error"
  message?: string
}

export async function registerDropInterest(
  handle: string,
  _prev: InterestFormState,
  formData: FormData
): Promise<InterestFormState> {
  const email = String(formData.get("email") ?? "").trim()
  const phone = String(formData.get("phone") ?? "").trim()
  const smsOptIn = formData.get("sms_opt_in") === "on"

  if (!email) {
    return { status: "error", message: "Enter your email." }
  }

  try {
    const result = await sdk.client.fetch<{ already_subscribed: boolean }>(
      `/store/drops/${encodeURIComponent(handle)}/interest`,
      {
        method: "POST",
        body: {
          email,
          ...(phone ? { phone, sms_opt_in: smsOptIn } : {}),
        },
      }
    )
    return {
      status: "success",
      message: result.already_subscribed
        ? "You're already on the list. We'll email you at launch."
        : "You're on the list. We'll email you the second it drops.",
    }
  } catch (error) {
    const message = (error as Error)?.message || ""
    return {
      status: "error",
      message: /email/i.test(message)
        ? "That email doesn't look right."
        : /too many/i.test(message)
          ? "Too many tries. Give it a minute."
          : "Something went wrong. Try again.",
    }
  }
}
