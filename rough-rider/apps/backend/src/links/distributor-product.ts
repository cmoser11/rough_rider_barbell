import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import DistributorModule from "../modules/distributor"

// The distributor that makes or ships a product. A product has at most one;
// products with none are fulfilled by hand.
export default defineLink(DistributorModule.linkable.distributor, {
  linkable: ProductModule.linkable.product,
  isList: true,
})
