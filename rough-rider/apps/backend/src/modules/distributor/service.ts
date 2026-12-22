import { MedusaService } from "@medusajs/framework/utils"
import Distributor from "./models/distributor"
import DistributorOrder from "./models/distributor-order"

class DistributorModuleService extends MedusaService({ Distributor, DistributorOrder }) {}

export default DistributorModuleService
