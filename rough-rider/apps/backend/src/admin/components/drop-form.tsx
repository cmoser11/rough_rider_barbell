import { Button, Checkbox, Input, Label, Select, Text, Textarea } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { FormEvent, useState } from "react"
import { DropInput, DropStatus, dropsApi, slugify, toLocalInput } from "../lib/drops-api"

type DropFormProps = {
  initial?: Partial<DropInput>
  submitLabel: string
  onSubmit: (data: DropInput) => Promise<void>
}

const DropForm = ({ initial, submitLabel, onSubmit }: DropFormProps) => {
  const [title, setTitle] = useState(initial?.title ?? "")
  const [handle, setHandle] = useState(initial?.handle ?? "")
  const [handleTouched, setHandleTouched] = useState(Boolean(initial?.handle))
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [heroImage, setHeroImage] = useState(initial?.hero_image ?? "")
  const [launchesAt, setLaunchesAt] = useState(
    initial?.launches_at
      ? toLocalInput(initial.launches_at)
      : toLocalInput(new Date(Date.now() + 7 * 86400000).toISOString())
  )
  const [status, setStatus] = useState<DropStatus>(initial?.status ?? "upcoming")
  const [productIds, setProductIds] = useState<string[]>(initial?.product_ids ?? [])
  const [saving, setSaving] = useState(false)

  const { data: productData } = useQuery({
    queryKey: ["drop-form-products"],
    queryFn: dropsApi.products,
  })

  const toggleProduct = (id: string) =>
    setProductIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      await onSubmit({
        title,
        handle: handle || slugify(title),
        subtitle: subtitle || null,
        description: description || null,
        hero_image: heroImage || null,
        launches_at: new Date(launchesAt).toISOString(),
        status,
        product_ids: productIds,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-y-1">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            required
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
              if (!handleTouched) {
                setHandle(slugify(e.target.value))
              }
            }}
            placeholder="Winter Rodeo Drop"
          />
        </div>
        <div className="flex flex-col gap-y-1">
          <Label htmlFor="handle">URL handle</Label>
          <Input
            id="handle"
            required
            value={handle}
            onChange={(e) => {
              setHandleTouched(true)
              setHandle(slugify(e.target.value))
            }}
            placeholder="winter-rodeo"
          />
        </div>
        <div className="flex flex-col gap-y-1">
          <Label htmlFor="launches_at">Launch date and time</Label>
          <Input
            id="launches_at"
            type="datetime-local"
            required
            value={launchesAt}
            onChange={(e) => setLaunchesAt(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-y-1">
          <Label>Status</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as DropStatus)}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="draft">Draft (hidden)</Select.Item>
              <Select.Item value="upcoming">Upcoming (countdown + signups)</Select.Item>
              <Select.Item value="live">Live</Select.Item>
              <Select.Item value="ended">Ended</Select.Item>
            </Select.Content>
          </Select>
        </div>
      </div>
      <div className="flex flex-col gap-y-1">
        <Label htmlFor="subtitle">Subtitle</Label>
        <Input
          id="subtitle"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Limited run. Once it's gone, it's gone."
        />
      </div>
      <div className="flex flex-col gap-y-1">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-y-1">
        <Label htmlFor="hero_image">Hero image URL</Label>
        <Input
          id="hero_image"
          type="url"
          value={heroImage}
          onChange={(e) => setHeroImage(e.target.value)}
          placeholder="https://..."
        />
        <Text size="xsmall" className="text-ui-fg-subtle">
          Tip: upload the image to a product first and copy its URL, or leave empty to use the first product's image.
        </Text>
      </div>
      <div className="flex flex-col gap-y-2">
        <Label>Products in this drop</Label>
        <Text size="xsmall" className="text-ui-fg-subtle">
          Keep drop products as Draft in Products. They are published automatically at launch, and shown as a teaser until then.
        </Text>
        <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto rounded-md border border-ui-border-base p-3 md:grid-cols-2">
          {(productData?.products ?? []).map((product) => (
            <label key={product.id} className="flex cursor-pointer items-center gap-x-3">
              <Checkbox
                checked={productIds.includes(product.id)}
                onCheckedChange={() => toggleProduct(product.id)}
              />
              {product.thumbnail && (
                <img src={product.thumbnail} alt="" className="h-8 w-8 rounded object-cover" />
              )}
              <Text size="small">{product.title}</Text>
              <Text size="xsmall" className="text-ui-fg-muted">
                {product.status}
              </Text>
            </label>
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <Button type="submit" isLoading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

export default DropForm
