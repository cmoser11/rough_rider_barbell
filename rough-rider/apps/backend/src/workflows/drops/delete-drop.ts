import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { deleteDropStep } from "./steps/delete-drop"

export const deleteDropWorkflow = createWorkflow(
  "delete-drop",
  (input: { id: string }) => {
    const id = deleteDropStep(input.id)
    return new WorkflowResponse(id)
  }
)
