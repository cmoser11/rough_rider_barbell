import {
  Badge,
  Button,
  Container,
  Heading,
  Table,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate, useParams } from "react-router-dom"
import DropForm from "../../../components/drop-form"
import { dropsApi, STATUS_COLORS } from "../../../lib/drops-api"

const DropDetailPage = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const prompt = usePrompt()
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["drop", id],
    queryFn: () => dropsApi.get(id!),
    enabled: Boolean(id),
  })
  const { data: interestData } = useQuery({
    queryKey: ["drop-interests", id],
    queryFn: () => dropsApi.interests(id!),
    enabled: Boolean(id),
  })

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["drop", id] }),
      queryClient.invalidateQueries({ queryKey: ["drop-interests", id] }),
      queryClient.invalidateQueries({ queryKey: ["drops"] }),
    ])

  if (isLoading || !data) {
    return <Text className="text-ui-fg-subtle">Loading...</Text>
  }
  const drop = data.drop
  const canLaunch = drop.status === "draft" || drop.status === "upcoming"

  const launch = async () => {
    const confirmed = await prompt({
      title: "Launch this drop now?",
      description: `Its ${drop.products.length} product(s) will be published and ${drop.interest_count} subscriber(s) will be emailed.`,
      confirmText: "Launch",
    })
    if (!confirmed) {
      return
    }
    try {
      const { notified } = await dropsApi.launch(drop.id)
      toast.success(`Drop is live. Emailed ${notified} subscriber(s).`)
      await refresh()
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  const remove = async () => {
    const confirmed = await prompt({
      title: "Delete this drop?",
      description: "The drop page and its signup list will be removed. Products are not deleted.",
    })
    if (!confirmed) {
      return
    }
    await dropsApi.remove(drop.id)
    await queryClient.invalidateQueries({ queryKey: ["drops"] })
    toast.success("Drop deleted")
    navigate("/drops")
  }

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-x-3">
          <Heading level="h1">{drop.title}</Heading>
          <Badge color={STATUS_COLORS[drop.status]} size="2xsmall">
            {drop.status}
          </Badge>
        </div>
        <div className="flex gap-x-2">
          <Button size="small" variant="danger" onClick={remove}>
            Delete
          </Button>
          {canLaunch && (
            <Button size="small" onClick={launch}>
              Launch now
            </Button>
          )}
        </div>
      </Container>

      <Container className="px-6 py-6">
        <DropForm
          key={drop.id + drop.status}
          submitLabel="Save changes"
          initial={{
            ...drop,
            product_ids: drop.products.map((p) => p.id),
          }}
          onSubmit={async (input) => {
            try {
              await dropsApi.update(drop.id, input)
              toast.success("Drop saved")
              await refresh()
            } catch (error) {
              toast.error((error as Error).message)
            }
          }}
        />
      </Container>

      <Container className="divide-y p-0">
        <div className="flex items-center justify-between px-6 py-4">
          <div>
            <Heading level="h2">Signups ({interestData?.count ?? 0})</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Fans who asked to be notified when this drop goes live.
            </Text>
          </div>
          <a href={`/admin/drops/${drop.id}/interests?format=csv`} download>
            <Button size="small" variant="secondary">
              Export CSV
            </Button>
          </a>
        </div>
        {interestData?.interests.length ? (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Email</Table.HeaderCell>
                <Table.HeaderCell>Phone</Table.HeaderCell>
                <Table.HeaderCell>Signed up</Table.HeaderCell>
                <Table.HeaderCell>Emailed at launch</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {interestData.interests.slice(0, 200).map((i) => (
                <Table.Row key={i.id}>
                  <Table.Cell>{i.email}</Table.Cell>
                  <Table.Cell>
                    {i.phone ? `${i.phone}${i.sms_opt_in ? " (SMS ok)" : ""}` : "-"}
                  </Table.Cell>
                  <Table.Cell>{new Date(i.created_at).toLocaleString()}</Table.Cell>
                  <Table.Cell>
                    {i.notified_at ? new Date(i.notified_at).toLocaleString() : "-"}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        ) : (
          <Text className="px-6 py-6 text-ui-fg-subtle">No signups yet.</Text>
        )}
      </Container>
    </div>
  )
}

export const handle = {
  breadcrumb: () => "Drop",
}

export default DropDetailPage
