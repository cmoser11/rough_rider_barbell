import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { registerDropInterestWorkflow } from "../../../../../workflows/drops/register-drop-interest"
import { StoreDropInterestType } from "../../validators"

/** "Notify me" signup. Signing up again with the same email is a no-op. */
export async function POST(
  req: MedusaRequest<StoreDropInterestType>,
  res: MedusaResponse
) {
  const { result } = await registerDropInterestWorkflow(req.scope).run({
    input: { handle: req.params.handle, ...req.validatedBody },
  })

  res.status(result.created ? 201 : 200).json({
    subscribed: true,
    already_subscribed: !result.created,
  })
}
