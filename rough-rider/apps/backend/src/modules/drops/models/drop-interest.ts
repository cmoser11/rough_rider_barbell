import { model } from "@medusajs/framework/utils"
import Drop from "./drop"

/** A fan who asked to be notified when a drop goes live. */
const DropInterest = model
  .define("drop_interest", {
    id: model.id({ prefix: "dint" }).primaryKey(),
    email: model.text(),
    phone: model.text().nullable(),
    sms_opt_in: model.boolean().default(false),
    notified_at: model.dateTime().nullable(),
    drop: model.belongsTo(() => Drop, { mappedBy: "interests" }),
  })
  .indexes([
    {
      on: ["drop_id", "email"],
      unique: true,
      where: "deleted_at IS NULL",
    },
  ])

export default DropInterest
