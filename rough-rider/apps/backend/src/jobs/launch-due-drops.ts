import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { DROPS_MODULE } from "../modules/drops"
import DropsModuleService from "../modules/drops/service"
import { launchDropWorkflow } from "../workflows/drops/launch-drop"

/** Every minute, take any upcoming drop whose launch time has passed live. */
export default async function launchDueDrops(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const service: DropsModuleService = container.resolve(DROPS_MODULE)

  const due = await service.listDrops({
    status: "upcoming",
    launches_at: { $lte: new Date() },
  })

  for (const drop of due) {
    try {
      const { result } = await launchDropWorkflow(container).run({
        input: { id: drop.id },
      })
      logger.info(
        `Drop "${drop.title}" is live; emailed ${result.notified.length} subscriber(s)`
      )
    } catch (error) {
      logger.error(`Failed to launch drop "${drop.title}": ${error}`)
    }
  }
}

export const config = {
  name: "launch-due-drops",
  schedule: "* * * * *",
}
