import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Bolt } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  FocusModal,
  Heading,
  Table,
  Text,
  toast,
} from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import DropForm from "../../components/drop-form"
import { dropsApi, STATUS_COLORS } from "../../lib/drops-api"

const DropsPage = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [creating, setCreating] = useState(false)
  const { data, isLoading } = useQuery({ queryKey: ["drops"], queryFn: dropsApi.list })

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">Drops</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Schedule releases, collect "notify me" signups and launch automatically.
          </Text>
        </div>
        <FocusModal open={creating} onOpenChange={setCreating}>
          <FocusModal.Trigger asChild>
            <Button size="small">Create drop</Button>
          </FocusModal.Trigger>
          <FocusModal.Content>
            <FocusModal.Header />
            <FocusModal.Body className="flex justify-center overflow-y-auto py-10">
              <div className="w-full max-w-2xl">
                <Heading level="h2" className="mb-6">
                  New drop
                </Heading>
                <DropForm
                  submitLabel="Create drop"
                  onSubmit={async (input) => {
                    try {
                      const { drop } = await dropsApi.create(input)
                      await queryClient.invalidateQueries({ queryKey: ["drops"] })
                      toast.success("Drop created")
                      setCreating(false)
                      navigate(`/drops/${drop.id}`)
                    } catch (error) {
                      toast.error((error as Error).message)
                    }
                  }}
                />
              </div>
            </FocusModal.Body>
          </FocusModal.Content>
        </FocusModal>
      </div>

      {isLoading ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">Loading...</Text>
      ) : !data?.drops.length ? (
        <Text className="px-6 py-8 text-ui-fg-subtle">
          No drops yet. Create one to start collecting signups.
        </Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Drop</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Launches</Table.HeaderCell>
              <Table.HeaderCell>Products</Table.HeaderCell>
              <Table.HeaderCell>Signups</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.drops.map((drop) => (
              <Table.Row
                key={drop.id}
                className="cursor-pointer"
                onClick={() => navigate(`/drops/${drop.id}`)}
              >
                <Table.Cell>
                  <Link to={`/drops/${drop.id}`} className="font-medium">
                    {drop.title}
                  </Link>
                </Table.Cell>
                <Table.Cell>
                  <Badge color={STATUS_COLORS[drop.status]} size="2xsmall">
                    {drop.status}
                  </Badge>
                </Table.Cell>
                <Table.Cell>{new Date(drop.launches_at).toLocaleString()}</Table.Cell>
                <Table.Cell>{drop.products?.length ?? 0}</Table.Cell>
                <Table.Cell>{drop.interest_count}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Drops",
  icon: Bolt,
})

export default DropsPage
