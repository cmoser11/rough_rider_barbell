export const STORE_DROP_FIELDS = [
  "id",
  "handle",
  "title",
  "subtitle",
  "description",
  "hero_image",
  "launches_at",
  "launched_at",
  "status",
  "products.id",
  "products.handle",
  "products.title",
  "products.thumbnail",
  "products.status",
]

import { DropStatus } from "../../../modules/drops/models/drop"

export const PUBLIC_DROP_STATUSES: DropStatus[] = ["upcoming", "live", "ended"]
