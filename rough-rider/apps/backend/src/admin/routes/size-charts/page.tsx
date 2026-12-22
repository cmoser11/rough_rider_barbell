import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Swatch } from "@medusajs/icons"
import { Button, Container, FocusModal, Heading, Table, Text, toast, usePrompt } from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import SizeChartForm from "../../components/size-chart-form"
import { AdminSizeChart, SizeChartInput, sizeChartsApi } from "../../lib/fulfillment-api"

const SizeChartsPage = () => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()
  const [editing, setEditing] = useState<AdminSizeChart | "new" | null>(null)
  const { data, isLoading } = useQuery({ queryKey: ["size-charts"], queryFn: sizeChartsApi.list })

  const save = async (input: SizeChartInput) => {
    try {
      if (editing === "new") {
        await sizeChartsApi.create(input)
        toast.success("Size chart created")
      } else if (editing) {
        await sizeChartsApi.update(editing.id, input)
        toast.success("Size chart saved")
      }
      await queryClient.invalidateQueries({ queryKey: ["size-charts"] })
      setEditing(null)
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  const remove = async (chart: AdminSizeChart) => {
    const confirmed = await prompt({
      title: `Delete "${chart.name}"?`,
      description: `It will be removed from ${chart.product_count ?? 0} product(s).`,
    })
    if (!confirmed) {
      return
    }
    try {
      await sizeChartsApi.remove(chart.id)
      await queryClient.invalidateQueries({ queryKey: ["size-charts"] })
      toast.success("Size chart deleted")
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">Size charts</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Measurements shown as the size guide on product pages. One chart can serve many products.
          </Text>
        </div>
        <Button size="small" onClick={() => setEditing("new")}>
          Create size chart
        </Button>
      </div>

      <FocusModal open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FocusModal.Content>
          <FocusModal.Header />
          <FocusModal.Body className="flex justify-center overflow-y-auto py-10">
            <div className="w-full max-w-3xl">
              <Heading level="h2" className="mb-6">
                {editing === "new" ? "New size chart" : "Edit size chart"}
              </Heading>
              {editing && (
                <SizeChartForm
                  key={editing === "new" ? "new" : editing.id}
                  initial={editing === "new" ? undefined : editing}
                  submitLabel={editing === "new" ? "Create" : "Save"}
                  onSubmit={save}
                />
              )}
            </div>
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>

      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading...</Text>
      ) : !data?.size_charts.length ? (
        <Text className="px-6 py-8 text-ui-fg-subtle">
          No size charts yet. Create one, then pick it on each product's page under Selling setup.
        </Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Name</Table.HeaderCell>
              <Table.HeaderCell>Sizes</Table.HeaderCell>
              <Table.HeaderCell>Measurements</Table.HeaderCell>
              <Table.HeaderCell>Products</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.size_charts.map((chart) => (
              <Table.Row key={chart.id}>
                <Table.Cell className="font-medium">{chart.name}</Table.Cell>
                <Table.Cell>{chart.table.rows.map((r) => r.size).join(", ")}</Table.Cell>
                <Table.Cell>
                  {chart.table.columns.join(", ")} ({chart.unit})
                </Table.Cell>
                <Table.Cell>{chart.product_count ?? 0}</Table.Cell>
                <Table.Cell className="text-right">
                  <div className="flex justify-end gap-x-2">
                    <Button size="small" variant="secondary" onClick={() => setEditing(chart)}>
                      Edit
                    </Button>
                    <Button size="small" variant="danger" onClick={() => remove(chart)}>
                      Delete
                    </Button>
                  </div>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Size charts",
  icon: Swatch,
})

export default SizeChartsPage
