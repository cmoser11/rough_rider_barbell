import { Button, Input, Label, Select, Switch, Text, Textarea } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { FormEvent, useState } from "react"
import {
  AdminDistributor,
  DistributorInput,
  DistributorKind,
  distributorsApi,
  KIND_LABELS,
} from "../lib/fulfillment-api"

type Props = {
  initial?: AdminDistributor
  submitLabel: string
  onSubmit: (data: DistributorInput) => Promise<void>
}

const NONE = "__none__"

const DistributorForm = ({ initial, submitLabel, onSubmit }: Props) => {
  const [name, setName] = useState(initial?.name ?? "")
  const [kind, setKind] = useState<DistributorKind>(initial?.kind ?? "pod")
  const [adapter, setAdapter] = useState(initial?.adapter ?? "mock")
  const [enabled, setEnabled] = useState(initial?.is_enabled ?? true)
  const [locationId, setLocationId] = useState(initial?.stock_location?.id ?? NONE)
  const [settings, setSettings] = useState(
    initial?.settings ? JSON.stringify(initial.settings, null, 2) : "{}"
  )
  const [settingsError, setSettingsError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const { data: adapters } = useQuery({ queryKey: ["distributor-adapters"], queryFn: distributorsApi.adapters })
  const { data: locations } = useQuery({ queryKey: ["stock-locations-min"], queryFn: distributorsApi.stockLocations })

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    let parsed: Record<string, unknown> | null = null
    try {
      parsed = settings.trim() ? JSON.parse(settings) : null
      setSettingsError(null)
    } catch {
      setSettingsError("Settings must be valid JSON")
      return
    }
    setSaving(true)
    try {
      await onSubmit({
        name,
        kind,
        adapter,
        is_enabled: enabled,
        settings: parsed,
        stock_location_id: kind === "warehouse" && locationId !== NONE ? locationId : null,
      })
    } finally {
      setSaving(false)
    }
  }

  const adapterInfo = adapters?.adapters.find((a) => a.key === adapter)

  return (
    <form onSubmit={submit} className="flex flex-col gap-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-y-1">
          <Label htmlFor="dist-name">Name</Label>
          <Input id="dist-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Printful" />
        </div>
        <div className="flex flex-col gap-y-1">
          <Label>Type</Label>
          <Select value={kind} onValueChange={(v) => setKind(v as DistributorKind)}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="pod">{KIND_LABELS.pod} (drops, collabs)</Select.Item>
              <Select.Item value="warehouse">{KIND_LABELS.warehouse} (regular stock)</Select.Item>
            </Select.Content>
          </Select>
        </div>
        <div className="flex flex-col gap-y-1">
          <Label>Integration</Label>
          <Select value={adapter} onValueChange={setAdapter}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {(adapters?.adapters ?? []).map((a) => (
                <Select.Item key={a.key} value={a.key}>
                  {a.label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
          {adapterInfo && (
            <Text size="xsmall" className="text-ui-fg-subtle">
              {adapterInfo.description}
            </Text>
          )}
        </div>
        {kind === "warehouse" && (
          <div className="flex flex-col gap-y-1">
            <Label>Warehouse stock location</Label>
            <Select value={locationId} onValueChange={setLocationId}>
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value={NONE}>None yet</Select.Item>
                {(locations?.stock_locations ?? []).map((l) => (
                  <Select.Item key={l.id} value={l.id}>
                    {l.name}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
            <Text size="xsmall" className="text-ui-fg-subtle">
              Create a location for the warehouse in Settings, Locations & Shipping. Its stock is synced hourly.
            </Text>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-y-1">
        <Label htmlFor="dist-settings">Settings (JSON, no API keys)</Label>
        <Textarea
          id="dist-settings"
          rows={5}
          className="font-mono"
          value={settings}
          onChange={(e) => setSettings(e.target.value)}
        />
        <Text size="xsmall" className={settingsError ? "text-ui-fg-error" : "text-ui-fg-subtle"}>
          {settingsError ??
            "Integration options, e.g. for Mock: {\"ship_after_minutes\": 2, \"inventory\": {\"SKU-1\": 10}}. API keys go in the server's environment variables."}
        </Text>
      </div>
      <label className="flex items-center gap-x-3">
        <Switch checked={enabled} onCheckedChange={setEnabled} />
        <Text size="small">Enabled: send paid orders to this distributor automatically</Text>
      </label>
      <div className="flex justify-end">
        <Button type="submit" isLoading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

export default DistributorForm
