export type DropStatus = "draft" | "upcoming" | "live" | "ended"

export type AdminDrop = {
  id: string
  handle: string
  title: string
  subtitle: string | null
  description: string | null
  hero_image: string | null
  launches_at: string
  launched_at: string | null
  status: DropStatus
  interest_count: number
  products: { id: string; title: string; handle: string; thumbnail: string | null; status: string }[]
}

export type DropInput = {
  handle: string
  title: string
  subtitle?: string | null
  description?: string | null
  hero_image?: string | null
  launches_at: string
  status: DropStatus
  product_ids: string[]
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...init,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.message || `Request failed (${response.status})`)
  }
  return response.json()
}

export const dropsApi = {
  list: () => request<{ drops: AdminDrop[] }>("/admin/drops"),
  get: (id: string) => request<{ drop: AdminDrop }>(`/admin/drops/${id}`),
  create: (data: DropInput) =>
    request<{ drop: AdminDrop }>("/admin/drops", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<DropInput>) =>
    request<{ drop: AdminDrop }>(`/admin/drops/${id}`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  remove: (id: string) =>
    request<{ deleted: boolean }>(`/admin/drops/${id}`, { method: "DELETE" }),
  launch: (id: string) =>
    request<{ notified: number }>(`/admin/drops/${id}/launch`, { method: "POST" }),
  interests: (id: string) =>
    request<{
      interests: { id: string; email: string; phone: string | null; sms_opt_in: boolean; created_at: string; notified_at: string | null }[]
      count: number
    }>(`/admin/drops/${id}/interests`),
  products: () =>
    request<{ products: { id: string; title: string; thumbnail: string | null; status: string }[] }>(
      "/admin/products?fields=id,title,thumbnail,status&limit=200&order=title"
    ),
}

export const STATUS_COLORS: Record<DropStatus, "grey" | "orange" | "green" | "red"> = {
  draft: "grey",
  upcoming: "orange",
  live: "green",
  ended: "red",
}

/** Converts an ISO date to the value a datetime-local input expects (local time). */
export const toLocalInput = (iso: string) => {
  const date = new Date(iso)
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
