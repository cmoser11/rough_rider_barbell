import { MedusaService } from "@medusajs/framework/utils"
import Drop from "./models/drop"
import DropInterest from "./models/drop-interest"

class DropsModuleService extends MedusaService({ Drop, DropInterest }) {}

export default DropsModuleService
