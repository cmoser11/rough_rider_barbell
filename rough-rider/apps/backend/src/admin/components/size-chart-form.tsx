import { Button, IconButton, Input, Label, Select, Text, Textarea } from "@medusajs/ui"
import { Trash } from "@medusajs/icons"
import { FormEvent, useState } from "react"
import { SizeChartInput, SizeChartTable } from "../lib/fulfillment-api"

const DEFAULT_TABLE: SizeChartTable = {
  columns: ["Chest", "Length"],
  rows: ["S", "M", "L", "XL"].map((size) => ({ size, values: ["", ""] })),
}

type Props = {
  initial?: SizeChartInput
  submitLabel: string
  onSubmit: (data: SizeChartInput) => Promise<void>
}

/** Name, unit, and an editable grid: one column per measurement, one row per size. */
const SizeChartForm = ({ initial, submitLabel, onSubmit }: Props) => {
  const [name, setName] = useState(initial?.name ?? "")
  const [unit, setUnit] = useState<"in" | "cm">(initial?.unit ?? "in")
  const [notes, setNotes] = useState(initial?.notes ?? "")
  const [table, setTable] = useState<SizeChartTable>(initial?.table ?? DEFAULT_TABLE)
  const [saving, setSaving] = useState(false)

  const setColumn = (index: number, value: string) =>
    setTable((t) => ({ ...t, columns: t.columns.map((c, i) => (i === index ? value : c)) }))
  const addColumn = () =>
    setTable((t) => ({
      columns: [...t.columns, ""],
      rows: t.rows.map((r) => ({ ...r, values: [...r.values, ""] })),
    }))
  const removeColumn = (index: number) =>
    setTable((t) => ({
      columns: t.columns.filter((_, i) => i !== index),
      rows: t.rows.map((r) => ({ ...r, values: r.values.filter((_, i) => i !== index) })),
    }))
  const setSize = (row: number, value: string) =>
    setTable((t) => ({ ...t, rows: t.rows.map((r, i) => (i === row ? { ...r, size: value } : r)) }))
  const setValue = (row: number, col: number, value: string) =>
    setTable((t) => ({
      ...t,
      rows: t.rows.map((r, i) =>
        i === row ? { ...r, values: r.values.map((v, j) => (j === col ? value : v)) } : r
      ),
    }))
  const addRow = () =>
    setTable((t) => ({ ...t, rows: [...t.rows, { size: "", values: t.columns.map(() => "") }] }))
  const removeRow = (index: number) =>
    setTable((t) => ({ ...t, rows: t.rows.filter((_, i) => i !== index) }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      await onSubmit({ name, unit, notes: notes || null, table })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_160px]">
        <div className="flex flex-col gap-y-1">
          <Label htmlFor="chart-name">Name</Label>
          <Input
            id="chart-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Unisex hoodie"
          />
        </div>
        <div className="flex flex-col gap-y-1">
          <Label>Unit</Label>
          <Select value={unit} onValueChange={(v) => setUnit(v as "in" | "cm")}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="in">Inches</Select.Item>
              <Select.Item value="cm">Centimeters</Select.Item>
            </Select.Content>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-y-2">
        <Label>Measurements</Label>
        <Text size="xsmall" className="text-ui-fg-subtle">
          Size names should match the product's Size option values (S, M, L...).
        </Text>
        <div className="overflow-x-auto rounded-md border border-ui-border-base p-3">
          <table className="w-full border-separate border-spacing-1">
            <thead>
              <tr>
                <th className="text-left">
                  <Text size="xsmall" weight="plus">Size</Text>
                </th>
                {table.columns.map((column, col) => (
                  <th key={col}>
                    <div className="flex items-center gap-x-1">
                      <Input
                        size="small"
                        required
                        value={column}
                        onChange={(e) => setColumn(col, e.target.value)}
                        placeholder="Chest"
                      />
                      {table.columns.length > 1 && (
                        <IconButton size="small" variant="transparent" type="button" onClick={() => removeColumn(col)}>
                          <Trash />
                        </IconButton>
                      )}
                    </div>
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, r) => (
                <tr key={r}>
                  <td className="w-24">
                    <Input size="small" required value={row.size} onChange={(e) => setSize(r, e.target.value)} placeholder="M" />
                  </td>
                  {row.values.map((value, c) => (
                    <td key={c}>
                      <Input size="small" value={value} onChange={(e) => setValue(r, c, e.target.value)} placeholder="40" />
                    </td>
                  ))}
                  <td className="w-8">
                    {table.rows.length > 1 && (
                      <IconButton size="small" variant="transparent" type="button" onClick={() => removeRow(r)}>
                        <Trash />
                      </IconButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-2 flex gap-x-2">
            <Button size="small" variant="secondary" type="button" onClick={addRow}>
              Add size
            </Button>
            <Button size="small" variant="secondary" type="button" onClick={addColumn}>
              Add measurement
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-y-1">
        <Label htmlFor="chart-notes">Fit notes</Label>
        <Textarea
          id="chart-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Relaxed fit. Size down for a snug fit."
        />
      </div>

      <div className="flex justify-end">
        <Button type="submit" isLoading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

export default SizeChartForm
