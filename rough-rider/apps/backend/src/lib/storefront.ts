/** Public storefront URLs used in emails and the product feed. */
export const STOREFRONT_URL = (
  process.env.STOREFRONT_URL || "http://localhost:8000"
).replace(/\/$/, "")

export const STOREFRONT_COUNTRY = process.env.STOREFRONT_COUNTRY || "us"

export const dropUrl = (handle: string) =>
  `${STOREFRONT_URL}/${STOREFRONT_COUNTRY}/drops/${handle}`

export const formatLaunchDate = (date: Date | string) =>
  new Date(date).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: process.env.STORE_TIMEZONE || "America/Denver",
    timeZoneName: "short",
  })
