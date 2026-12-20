import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

/**
 * Small fixed-window rate limiter keyed by client IP. It is per process and
 * in memory, which is enough to stop a script hammering the signup form; put
 * a shared limiter (Redis, or the hosting provider's) in front at larger scale.
 */
export function rateLimit({ windowMs, max }: { windowMs: number; max: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>()

  return (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    const now = Date.now()
    const key =
      (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0].trim() ||
      req.ip ||
      "unknown"

    const entry = hits.get(key)
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs })
      if (hits.size > 10000) {
        for (const [k, v] of hits) {
          if (v.resetAt <= now) {
            hits.delete(k)
          }
        }
      }
      return next()
    }

    entry.count += 1
    if (entry.count > max) {
      res.setHeader("Retry-After", Math.ceil((entry.resetAt - now) / 1000))
      return res.status(429).json({ message: "Too many requests, try again soon." })
    }
    return next()
  }
}
