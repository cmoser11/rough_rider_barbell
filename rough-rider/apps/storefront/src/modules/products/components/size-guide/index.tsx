import { getSizeChart } from "@lib/data/size-charts"
import SizeGuideButton from "./size-guide-button"

/** Shows a size guide link when the product has a size chart set in the admin. */
const SizeGuide = async ({ productId }: { productId: string }) => {
  const chart = await getSizeChart(productId)
  if (!chart || !chart.table?.rows?.length) {
    return null
  }
  return <SizeGuideButton chart={chart} />
}

export default SizeGuide
