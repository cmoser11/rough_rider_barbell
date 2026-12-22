import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { CheckCircleSolid, ExclamationCircleSolid } from "@medusajs/icons"
import { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { productSetupApi } from "../lib/fulfillment-api"

/** What the product still needs to show up right on the site. */
const ProductReadinessWidget = ({ data: product }: DetailWidgetProps<AdminProduct>) => {
  const { data, isLoading } = useQuery({
    queryKey: ["product-readiness", product.id],
    queryFn: () => productSetupApi.readiness(product.id),
  })

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h2">Ready to sell</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            What the shop needs to list this in the right category and price range.
          </Text>
        </div>
        {data && (
          <Badge color={data.ready ? "green" : "orange"} size="small">
            {data.ready ? "Ready" : "Needs work"}
          </Badge>
        )}
      </div>
      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Checking...</Text>
      ) : (
        <ul className="flex flex-col gap-y-3 px-6 py-4">
          {(data?.checks ?? []).map((check) => (
            <li key={check.key} className="flex items-start gap-x-3">
              <span className="mt-0.5">
                {check.ok ? (
                  <CheckCircleSolid className="text-ui-tag-green-icon" />
                ) : (
                  <ExclamationCircleSolid
                    className={check.key === "distributor" ? "text-ui-fg-muted" : "text-ui-tag-orange-icon"}
                  />
                )}
              </span>
              <div>
                <Text size="small" weight="plus">
                  {check.label}
                </Text>
                {check.detail && (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    {check.detail}
                  </Text>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details",
})

export default ProductReadinessWidget
