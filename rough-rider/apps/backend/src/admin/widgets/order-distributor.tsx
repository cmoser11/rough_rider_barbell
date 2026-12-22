import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DISTRIBUTOR_ORDER_COLORS, distributorsApi } from "../lib/fulfillment-api"

/** Where each part of the order is with its distributor, with a retry for failures. */
const OrderDistributorWidget = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const queryClient = useQueryClient()
  const key = ["distributor-orders", order.id]
  const { data } = useQuery({ queryKey: key, queryFn: () => distributorsApi.orders(order.id) })
  const records = data?.distributor_orders ?? []

  if (!records.length) {
    return null
  }

  const retry = async (id: string) => {
    try {
      const result = await distributorsApi.retry(id)
      if (result.status === "failed") {
        toast.error(result.error ?? "The distributor rejected it again")
      } else {
        toast.success("Sent to distributor")
      }
      await queryClient.invalidateQueries({ queryKey: key })
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Distributors</Heading>
      </div>
      {records.map((record) => (
        <div key={record.id} className="flex flex-col gap-y-2 px-6 py-4">
          <div className="flex items-center justify-between">
            <Text size="small" weight="plus">
              {record.distributor?.name ?? "Distributor"}
            </Text>
            <Badge size="2xsmall" color={DISTRIBUTOR_ORDER_COLORS[record.status]}>
              {record.status}
            </Badge>
          </div>
          <Text size="xsmall" className="text-ui-fg-subtle">
            {record.items.lines.map((l) => `${l.quantity} x ${l.title}${l.variant_title ? ` (${l.variant_title})` : ""}`).join(", ")}
          </Text>
          {record.external_id && (
            <Text size="xsmall" className="text-ui-fg-subtle">
              Their order: {record.external_id}
            </Text>
          )}
          {record.tracking && (
            <Text size="xsmall">
              Tracking:{" "}
              {record.tracking.url ? (
                <a href={record.tracking.url} target="_blank" rel="noreferrer" className="text-ui-fg-interactive">
                  {record.tracking.number}
                </a>
              ) : (
                record.tracking.number
              )}
              {record.tracking.carrier ? ` (${record.tracking.carrier})` : ""}
            </Text>
          )}
          {record.last_error && (
            <Text size="xsmall" className="text-ui-fg-error">
              {record.last_error}
            </Text>
          )}
          {record.status === "failed" && (
            <div className="flex items-center justify-between">
              <Text size="xsmall" className="text-ui-fg-muted">
                {record.next_attempt_at
                  ? `Retrying automatically at ${new Date(record.next_attempt_at).toLocaleString()}`
                  : `Gave up after ${record.attempts} attempts`}
              </Text>
              <Button size="small" variant="secondary" onClick={() => retry(record.id)}>
                Retry now
              </Button>
            </div>
          )}
        </div>
      ))}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.side",
})

export default OrderDistributorWidget
