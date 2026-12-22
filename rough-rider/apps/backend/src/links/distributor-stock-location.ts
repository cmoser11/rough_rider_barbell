import { defineLink } from "@medusajs/framework/utils"
import StockLocationModule from "@medusajs/medusa/stock-location"
import DistributorModule from "../modules/distributor"

// A 3PL warehouse is its own stock location, so the site's stock counts come
// from what the warehouse reports. Print-on-demand distributors have none.
export default defineLink(
  DistributorModule.linkable.distributor,
  StockLocationModule.linkable.stockLocation
)
