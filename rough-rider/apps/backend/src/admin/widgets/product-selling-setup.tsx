import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading, Label, Select, Text, toast } from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { distributorsApi, KIND_LABELS, productSetupApi, sizeChartsApi } from "../lib/fulfillment-api"

const NONE = "__none__"

/** Picks the product's size chart and the distributor that ships it. */
const ProductSellingSetupWidget = ({ data: product }: DetailWidgetProps<AdminProduct>) => {
  const queryClient = useQueryClient()
  const readinessKey = ["product-readiness", product.id]
  const { data: readiness } = useQuery({
    queryKey: readinessKey,
    queryFn: () => productSetupApi.readiness(product.id),
  })
  const { data: charts } = useQuery({ queryKey: ["size-charts"], queryFn: sizeChartsApi.list })
  const { data: distributors } = useQuery({ queryKey: ["distributors"], queryFn: distributorsApi.list })

  const change = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action()
      await queryClient.invalidateQueries({ queryKey: readinessKey })
      await queryClient.invalidateQueries({ queryKey: ["size-charts"] })
      await queryClient.invalidateQueries({ queryKey: ["distributors"] })
      toast.success(message)
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Selling setup</Heading>
      </div>
      <div className="flex flex-col gap-y-4 px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Label>Size guide</Label>
          <Select
            value={readiness?.size_chart_id ?? NONE}
            onValueChange={(value) =>
              change(
                () => productSetupApi.setSizeChart(product.id, value === NONE ? null : value),
                "Size guide updated"
              )
            }
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value={NONE}>None</Select.Item>
              {(charts?.size_charts ?? []).map((chart) => (
                <Select.Item key={chart.id} value={chart.id}>
                  {chart.name}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
          <Text size="xsmall" className="text-ui-fg-subtle">
            <Link to="/size-charts" className="text-ui-fg-interactive">
              Manage size charts
            </Link>
          </Text>
        </div>
        <div className="flex flex-col gap-y-1">
          <Label>Made and shipped by</Label>
          <Select
            value={readiness?.distributor_id ?? NONE}
            onValueChange={(value) =>
              change(
                () => productSetupApi.setDistributor(product.id, value === NONE ? null : value),
                "Distributor updated"
              )
            }
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value={NONE}>Us (fulfill by hand)</Select.Item>
              {(distributors?.distributors ?? []).map((d) => (
                <Select.Item key={d.id} value={d.id}>
                  {d.name} ({KIND_LABELS[d.kind]})
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
          <Text size="xsmall" className="text-ui-fg-subtle">
            Paid orders for this product go to this distributor automatically.{" "}
            <Link to="/distributors" className="text-ui-fg-interactive">
              Manage distributors
            </Link>
          </Text>
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.side",
})

export default ProductSellingSetupWidget
