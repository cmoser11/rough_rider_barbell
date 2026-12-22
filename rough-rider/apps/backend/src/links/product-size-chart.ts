import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import SizingModule from "../modules/sizing"

// One size chart serves many products; a product has at most one chart.
export default defineLink(SizingModule.linkable.sizeChart, {
  linkable: ProductModule.linkable.product,
  isList: true,
})
