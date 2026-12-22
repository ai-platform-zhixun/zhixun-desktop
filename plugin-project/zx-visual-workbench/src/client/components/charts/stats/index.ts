/**
 * Statistics chart batch: heatmap, box plot, gauge, funnel, and parallel
 * coordinates. The registry aggregate imports `chartsStatsBatch` to register
 * the whole group.
 */

import type { ComponentDefinition } from '../../../registry/types'
import { heatmapChart } from './heatmap'
import { boxplotChart } from './boxplot'
import { gaugeChart } from './gauge'
import { funnelChart } from './funnel'
import { parallelChart } from './parallel'
import { histogramChart } from './histogram'

export const chartsStatsBatch: ComponentDefinition[] = [
  heatmapChart,
  boxplotChart,
  gaugeChart,
  funnelChart,
  parallelChart,
  histogramChart,
]
