import { Module } from "@medusajs/framework/utils"
import DropsModuleService from "./service"

export const DROPS_MODULE = "drops"

export default Module(DROPS_MODULE, { service: DropsModuleService })
