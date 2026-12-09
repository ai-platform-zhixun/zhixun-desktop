import type { ComponentDefinition } from '../../registry/types'
import { dshContextDonut } from './donut'
import { dshContextStackedBar } from './stackedBar'
import { dshContextTimeline } from './timelineChart'
import { dshContextAgentGraph } from './agentGraph'

export const dshContextBatch: ComponentDefinition[] = [
  dshContextDonut,
  dshContextStackedBar,
  dshContextTimeline,
  dshContextAgentGraph,
]
