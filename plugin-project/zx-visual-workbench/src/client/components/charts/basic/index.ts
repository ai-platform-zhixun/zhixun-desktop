import type { ComponentDefinition } from '../../../registry/types'
import { comboChart } from './combo'
import { waterfallChart } from './waterfall'
import { lineChart } from './line'
import { pieChart } from './pie'
import { scatterChart } from './scatter'
import { effectScatterChart } from './effectScatter'
import { radarChart } from './radar'

/** Basic statistical chart batch registered into the component library. */
export const chartsBasicBatch: ComponentDefinition[] = [
  comboChart,
  waterfallChart,
  lineChart,
  pieChart,
  scatterChart,
  effectScatterChart,
  radarChart,
]
