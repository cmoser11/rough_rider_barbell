import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DROPS_MODULE } from "../../../../../modules/drops"
import DropsModuleService from "../../../../../modules/drops/service"

const csvCell = (value: unknown) => {
  const text = value == null ? "" : String(value)
  // Prefix formula-like values so spreadsheet apps don't execute them.
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

/** Interest list for a drop. Add ?format=csv to download it as a spreadsheet. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const dropsService: DropsModuleService = req.scope.resolve(DROPS_MODULE)

  const interests = await dropsService.listDropInterests(
    { drop_id: req.params.id },
    { order: { created_at: "ASC" } }
  )

  if (req.query.format === "csv") {
    const header = ["email", "phone", "sms_opt_in", "signed_up_at", "notified_at"]
    const rows = interests.map((i) =>
      [i.email, i.phone, i.sms_opt_in, i.created_at, i.notified_at]
        .map(csvCell)
        .join(",")
    )
    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="drop-${req.params.id}-interest.csv"`
    )
    res.send([header.join(","), ...rows].join("\n"))
    return
  }

  res.json({ interests, count: interests.length })
}
