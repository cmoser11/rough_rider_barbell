import { MedusaError } from "@medusajs/framework/utils"

/**
 * Email templates, keyed by the `template` name passed to the Notification
 * Module. Kept as plain HTML strings so they render in every mail client.
 */

type TemplateData = Record<string, unknown>
type RenderedEmail = { subject: string; html: string }

const escape = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")

const layout = (heading: string, body: string, cta?: { label: string; url: string }) => `
<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#F5F1E8;font-family:Helvetica,Arial,sans-serif;color:#0B0B0B;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px;">
      <tr><td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:2px solid #0B0B0B;">
          <tr><td style="background:#0B0B0B;color:#F5F1E8;padding:16px 24px;font-size:20px;font-weight:bold;letter-spacing:1px;">
            ROUGH RIDER BARBELL CLUB
          </td></tr>
          <tr><td style="padding:28px 24px;">
            <h1 style="margin:0 0 16px;font-size:24px;text-transform:uppercase;">${heading}</h1>
            ${body}
            ${
              cta
                ? `<p style="margin:28px 0 0;"><a href="${escape(cta.url)}" style="display:inline-block;background:#6B3A1F;color:#F5F1E8;padding:14px 24px;text-decoration:none;font-weight:bold;text-transform:uppercase;letter-spacing:1px;">${escape(cta.label)}</a></p>`
                : ""
            }
          </td></tr>
          <tr><td style="padding:16px 24px;border-top:1px solid #e5e5e5;font-size:12px;color:#666;">
            You are getting this because you signed up at the Rough Rider shop.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`

const templates: Record<string, (data: TemplateData) => RenderedEmail> = {
  "drop-interest-confirmed": (data) => ({
    subject: `You're on the list: ${data.drop_title}`,
    html: layout(
      "You're on the list",
      `<p style="font-size:16px;line-height:1.5;">We'll email you the moment <strong>${escape(
        data.drop_title
      )}</strong> goes live on ${escape(data.launches_at_label)}.</p>`,
      { label: "View the drop", url: String(data.drop_url) }
    ),
  }),
  "drop-launched": (data) => ({
    subject: `${data.drop_title} is live`,
    html: layout(
      `${escape(data.drop_title)} is live`,
      `<p style="font-size:16px;line-height:1.5;">The drop you signed up for just went live. Quantities are limited, so grab your size before it's gone.</p>`,
      { label: "Shop the drop", url: String(data.drop_url) }
    ),
  }),
  "order-placed": (data) => ({
    subject: `Order #${data.display_id} confirmed`,
    html: layout(
      "Thanks for your order",
      `<p style="font-size:16px;line-height:1.5;">Order <strong>#${escape(
        data.display_id
      )}</strong> is confirmed. We'll email you again when it ships.</p>
      <p style="font-size:14px;color:#444;">Total: ${escape(data.total_label)}</p>`
    ),
  }),
  "order-shipped": (data) => ({
    subject: `Order #${data.display_id} has shipped`,
    html: layout(
      "Your order is on the way",
      `<p style="font-size:16px;line-height:1.5;">Order <strong>#${escape(
        data.display_id
      )}</strong> left the gym.${
        data.tracking_number
          ? ` Tracking number: <strong>${escape(data.tracking_number)}</strong>.`
          : ""
      }</p>`,
      data.tracking_url
        ? { label: "Track package", url: String(data.tracking_url) }
        : undefined
    ),
  }),
  "distributor-order-failed": (data) => ({
    subject: `Order #${data.display_id ?? "?"}: ${data.distributor} needs attention`,
    html: layout(
      "A distributor order needs attention",
      `<p style="font-size:16px;line-height:1.5;">${escape(data.distributor)} didn't take order <strong>#${escape(
        data.display_id ?? "?"
      )}</strong>.</p>
      <p style="font-size:14px;color:#444;">${escape(data.error)}</p>
      <p style="font-size:14px;color:#444;">${
        data.giving_up
          ? "It won't be retried. Open the order in the admin to retry or fulfill it by hand."
          : `Attempt ${escape(data.attempts)}. It will be retried automatically.`
      }</p>`
    ),
  }),
  "low-stock": (data) => {
    const items = (data.items as { product: string; variant: string; sku: string | null; available: number }[]) ?? []
    const rows = items
      .map(
        (item) =>
          `<tr><td style="padding:4px 8px;">${escape(item.product)}</td><td style="padding:4px 8px;">${escape(
            item.variant
          )}</td><td style="padding:4px 8px;">${escape(item.sku ?? "")}</td><td style="padding:4px 8px;text-align:right;">${escape(
            item.available
          )}</td></tr>`
      )
      .join("")
    return {
      subject: `Low stock: ${items.length} item${items.length === 1 ? "" : "s"}`,
      html: layout(
        "Running low",
        `<p style="font-size:16px;line-height:1.5;">These have ${escape(
          data.threshold
        )} or fewer left to sell.</p>
        <table style="font-size:14px;border-collapse:collapse;width:100%;">
          <tr style="text-align:left;"><th style="padding:4px 8px;">Product</th><th style="padding:4px 8px;">Size</th><th style="padding:4px 8px;">SKU</th><th style="padding:4px 8px;text-align:right;">Left</th></tr>
          ${rows}
        </table>`
      ),
    }
  },
}

export function renderTemplate(name: string, data: TemplateData): RenderedEmail {
  const render = templates[name]
  if (!render) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unknown email template: ${name}`
    )
  }
  return render(data)
}
