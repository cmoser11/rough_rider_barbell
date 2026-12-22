import { defineRouteConfig } from "@medusajs/admin-sdk"
import { TruckFast } from "@medusajs/icons"
import { Badge, Button, Container, FocusModal, Heading, Table, Text, toast, usePrompt } from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import DistributorForm from "../../components/distributor-form"
import { AdminDistributor, DistributorInput, distributorsApi, KIND_LABELS } from "../../lib/fulfillment-api"

const DistributorsPage = () => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()
  const [editing, setEditing] = useState<AdminDistributor | "new" | null>(null)
  const { data, isLoading } = useQuery({ queryKey: ["distributors"], queryFn: distributorsApi.list })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["distributors"] })

  const save = async (input: DistributorInput) => {
    try {
      if (editing === "new") {
        await distributorsApi.create(input)
        toast.success("Distributor added")
      } else if (editing) {
        await distributorsApi.update(editing.id, input)
        toast.success("Distributor saved")
      }
      await refresh()
      setEditing(null)
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  const remove = async (distributor: AdminDistributor) => {
    const confirmed = await prompt({
      title: `Delete ${distributor.name}?`,
      description: `Its ${distributor.product_count} product(s) go back to manual fulfillment. Orders already sent are not affected.`,
    })
    if (!confirmed) {
      return
    }
    try {
      await distributorsApi.remove(distributor.id)
      await refresh()
      toast.success("Distributor deleted")
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  const sync = async (distributor: AdminDistributor) => {
    try {
      const result = await distributorsApi.syncInventory(distributor.id)
      toast.success(
        `Stock synced: ${result.created} new, ${result.updated} changed` +
          (result.unmatched_skus.length ? `. Unknown SKUs: ${result.unmatched_skus.join(", ")}` : "")
      )
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">Distributors</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Who makes and ships web orders. Paid orders go to each product's distributor automatically.
          </Text>
        </div>
        <Button size="small" onClick={() => setEditing("new")}>
          Add distributor
        </Button>
      </div>

      <FocusModal open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FocusModal.Content>
          <FocusModal.Header />
          <FocusModal.Body className="flex justify-center overflow-y-auto py-10">
            <div className="w-full max-w-2xl">
              <Heading level="h2" className="mb-6">
                {editing === "new" ? "New distributor" : "Edit distributor"}
              </Heading>
              {editing && (
                <DistributorForm
                  key={editing === "new" ? "new" : editing.id}
                  initial={editing === "new" ? undefined : editing}
                  submitLabel={editing === "new" ? "Add" : "Save"}
                  onSubmit={save}
                />
              )}
            </div>
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>

      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading...</Text>
      ) : !data?.distributors.length ? (
        <Text className="px-6 py-8 text-ui-fg-subtle">
          No distributors yet, so every order is fulfilled by hand. Add the Mock integration to try the automatic flow.
        </Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Name</Table.HeaderCell>
              <Table.HeaderCell>Type</Table.HeaderCell>
              <Table.HeaderCell>Integration</Table.HeaderCell>
              <Table.HeaderCell>Warehouse</Table.HeaderCell>
              <Table.HeaderCell>Products</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.distributors.map((d) => (
              <Table.Row key={d.id}>
                <Table.Cell className="font-medium">
                  <div className="flex items-center gap-x-2">
                    {d.name}
                    {!d.is_enabled && (
                      <Badge size="2xsmall" color="grey">
                        disabled
                      </Badge>
                    )}
                  </div>
                </Table.Cell>
                <Table.Cell>{KIND_LABELS[d.kind]}</Table.Cell>
                <Table.Cell>{d.adapter}</Table.Cell>
                <Table.Cell>{d.stock_location?.name ?? "-"}</Table.Cell>
                <Table.Cell>{d.product_count}</Table.Cell>
                <Table.Cell>
                  <div className="flex justify-end gap-x-2">
                    {d.kind === "warehouse" && d.stock_location && (
                      <Button size="small" variant="secondary" onClick={() => sync(d)}>
                        Sync stock
                      </Button>
                    )}
                    <Button size="small" variant="secondary" onClick={() => setEditing(d)}>
                      Edit
                    </Button>
                    <Button size="small" variant="danger" onClick={() => remove(d)}>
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
  label: "Distributors",
  icon: TruckFast,
})

export default DistributorsPage
