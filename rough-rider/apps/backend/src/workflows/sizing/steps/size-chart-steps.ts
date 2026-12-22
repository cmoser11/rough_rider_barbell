import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SIZING_MODULE } from "../../../modules/sizing"
import SizingModuleService from "../../../modules/sizing/service"
import { SizeChartTable, SizeChartUnit } from "../../../modules/sizing/models/size-chart"

export type SizeChartData = {
  name: string
  unit?: SizeChartUnit
  table: SizeChartTable
  notes?: string | null
}

export const createSizeChartStep = createStep(
  "create-size-chart",
  async (input: SizeChartData, { container }) => {
    const service: SizingModuleService = container.resolve(SIZING_MODULE)
    const chart = await service.createSizeCharts(input)
    return new StepResponse(chart, chart.id)
  },
  async (id, { container }) => {
    if (!id) {
      return
    }
    const service: SizingModuleService = container.resolve(SIZING_MODULE)
    await service.deleteSizeCharts(id)
  }
)

export const updateSizeChartStep = createStep(
  "update-size-chart",
  async (input: Partial<SizeChartData> & { id: string }, { container }) => {
    const service: SizingModuleService = container.resolve(SIZING_MODULE)
    const previous = await service.retrieveSizeChart(input.id)
    // JSON columns merge on update; replace the table so removed sizes go away.
    if (input.table !== undefined) {
      await service.updateSizeCharts({ id: input.id, table: {} })
    }
    const chart = await service.updateSizeCharts(input)
    return new StepResponse(chart, previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }
    const service: SizingModuleService = container.resolve(SIZING_MODULE)
    await service.updateSizeCharts({ id: previous.id, table: {} })
    await service.updateSizeCharts({
      id: previous.id,
      name: previous.name,
      unit: previous.unit,
      table: previous.table,
      notes: previous.notes,
    })
  }
)

export const deleteSizeChartStep = createStep(
  "delete-size-chart",
  async (id: string, { container }) => {
    const service: SizingModuleService = container.resolve(SIZING_MODULE)
    await service.softDeleteSizeCharts(id)
    return new StepResponse(id, id)
  },
  async (id, { container }) => {
    if (!id) {
      return
    }
    const service: SizingModuleService = container.resolve(SIZING_MODULE)
    await service.restoreSizeCharts(id)
  }
)
