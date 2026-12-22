export type SizeChartTable = {
  columns: string[]
  rows: { size: string; values: string[] }[]
}

export type AdminSizeChart = {
  id: string
  name: string
  unit: "in" | "cm"
  table: SizeChartTable
  notes: string | null
  product_count?: number
}

export type SizeChartInput = Omit<AdminSizeChart, "id" | "product_count">

export type DistributorKind = "pod" | "warehouse"

export type AdminDistributor = {
  id: string
  name: string
  kind: DistributorKind
  adapter: string
  is_enabled: boolean
  settings: Record<string, unknown> | null
  stock_location: { id: string; name: string } | null
  product_count: number
}

export type DistributorInput = {
  name: string
  kind: DistributorKind
  adapter: string
  is_enabled: boolean
  settings: Record<string, unknown> | null
  stock_location_id: string | null
}

export type DistributorOrderStatus = "pending" | "submitted" | "failed" | "shipped" | "canceled"

export type AdminDistributorOrder = {
  id: string
  order_id: string
  status: DistributorOrderStatus
  external_id: string | null
  fulfillment_id: string | null
  attempts: number
  last_error: string | null
  next_attempt_at: string | null
  submitted_at: string | null
  shipped_at: string | null
  tracking: { number: string; url: string | null; carrier: string | null } | null
  items: { lines: { line_item_id: string; quantity: number; sku: string | null; title: string; variant_title: string | null }[] }
  distributor: { id: string; name: string; kind: DistributorKind } | null
}

export type ReadinessCheck = { key: string; label: string; ok: boolean; detail?: string }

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

const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: "POST", body: JSON.stringify(body) })

export const sizeChartsApi = {
  list: () => request<{ size_charts: AdminSizeChart[] }>("/admin/size-charts"),
  create: (data: SizeChartInput) => post<{ size_chart: AdminSizeChart }>("/admin/size-charts", data),
  update: (id: string, data: Partial<SizeChartInput>) =>
    post<{ size_chart: AdminSizeChart }>(`/admin/size-charts/${id}`, data),
  remove: (id: string) => request(`/admin/size-charts/${id}`, { method: "DELETE" }),
}

export const distributorsApi = {
  list: () => request<{ distributors: AdminDistributor[] }>("/admin/distributors"),
  create: (data: DistributorInput) =>
    post<{ distributor: AdminDistributor }>("/admin/distributors", data),
  update: (id: string, data: Partial<DistributorInput>) =>
    post<{ distributor: AdminDistributor }>(`/admin/distributors/${id}`, data),
  remove: (id: string) => request(`/admin/distributors/${id}`, { method: "DELETE" }),
  syncInventory: (id: string) =>
    post<{ created: number; updated: number; unmatched_skus: string[] }>(
      `/admin/distributors/${id}/sync-inventory`,
      {}
    ),
  adapters: () =>
    request<{ adapters: { key: string; label: string; description: string }[] }>(
      "/admin/distributor-adapters"
    ),
  stockLocations: () =>
    request<{ stock_locations: { id: string; name: string }[] }>(
      "/admin/stock-locations?fields=id,name&limit=100"
    ),
  orders: (orderId: string) =>
    request<{ distributor_orders: AdminDistributorOrder[] }>(
      `/admin/distributor-orders?order_id=${encodeURIComponent(orderId)}`
    ),
  retry: (id: string) => post<{ status: string; error?: string }>(`/admin/distributor-orders/${id}/retry`, {}),
}

export const productSetupApi = {
  readiness: (productId: string) =>
    request<{
      ready: boolean
      checks: ReadinessCheck[]
      size_chart_id: string | null
      distributor_id: string | null
    }>(`/admin/products/${productId}/readiness`),
  setSizeChart: (productId: string, sizeChartId: string | null) =>
    post(`/admin/products/${productId}/size-chart`, { size_chart_id: sizeChartId }),
  setDistributor: (productId: string, distributorId: string | null) =>
    post(`/admin/products/${productId}/distributor`, { distributor_id: distributorId }),
}

export const DISTRIBUTOR_ORDER_COLORS: Record<DistributorOrderStatus, "grey" | "orange" | "green" | "red" | "blue"> = {
  pending: "grey",
  submitted: "blue",
  failed: "red",
  shipped: "green",
  canceled: "orange",
}

export const KIND_LABELS: Record<DistributorKind, string> = {
  pod: "Print-on-demand",
  warehouse: "Warehouse (3PL)",
}
