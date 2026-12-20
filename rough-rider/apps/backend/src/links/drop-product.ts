import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import DropsModule from "../modules/drops"

// A drop releases one or more products; a product belongs to at most a few drops.
export default defineLink(
  { linkable: DropsModule.linkable.drop, isList: true },
  { linkable: ProductModule.linkable.product, isList: true }
)
