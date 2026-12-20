import { model } from "@medusajs/framework/utils"
import DropInterest from "./drop-interest"

export const DROP_STATUSES = ["draft", "upcoming", "live", "ended"] as const
export type DropStatus = (typeof DROP_STATUSES)[number]

/**
 * A scheduled merch release. While "upcoming" the storefront shows a countdown
 * and collects interest; at `launches_at` the launch job publishes the linked
 * products, marks the drop "live" and emails everyone who opted in.
 */
const Drop = model.define("drop", {
  id: model.id({ prefix: "drop" }).primaryKey(),
  handle: model.text().unique(),
  title: model.text().searchable(),
  subtitle: model.text().nullable(),
  description: model.text().nullable(),
  hero_image: model.text().nullable(),
  launches_at: model.dateTime(),
  status: model.enum([...DROP_STATUSES]).default("draft"),
  launched_at: model.dateTime().nullable(),
  interests: model.hasMany(() => DropInterest, { mappedBy: "drop" }),
})

export default Drop
