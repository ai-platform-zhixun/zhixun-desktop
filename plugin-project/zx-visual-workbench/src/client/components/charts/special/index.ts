/**
 * Aggregation for the special chart batch: specialty charts
 * (`chart.lines`, `chart.candlestick`, `chart.theme-river`,
 * `chart.pictorial-bars`, `chart.custom`, `chart.map`).
 */

import type { ComponentDefinition } from '../../../registry/types'
import { linesChart } from './lines'
import { candlestickChart } from './candlestick'
import { themeRiverChart } from './themeRiver'
import { pictorialBarsChart } from './pictorialBars'
import { customChart } from './custom'
import { mapChart } from './mapReal'

export const chartsSpecialBatch: ComponentDefinition[] = [
  linesChart,
  candlestickChart,
  themeRiverChart,
  pictorialBarsChart,
  customChart,
  mapChart,
]
