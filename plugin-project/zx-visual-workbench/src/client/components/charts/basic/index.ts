import type { ComponentDefinition } from '../../../registry/types'
import { lineChart } from './line'
import { pieChart } from './pie'
import { scatterChart } from './scatter'
import { effectScatterChart } from './effectScatter'
import { radarChart } from './radar'

/** Basic statistical chart batch registered into the component library. */
export const chartsBasicBatch: ComponentDefinition[] = [
  lineChart,
  pieChart,
  scatterChart,
  effectScatterChart,
  radarChart,
]
