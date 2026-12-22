/**
 * Process/relationship component batch: event timeline, organization tree,
 * relation network, collaboration graph, flow chart, swimlane, gantt chart,
 * dependency graph, and data lineage.
 */

import type { ComponentDefinition } from '../../../registry/types'
import { eventTimeline } from './eventTimeline'
import { orgTree } from './orgTree'
import { relationNetwork } from './relationNetwork'
import { collaborationGraph } from './collaborationGraph'
import { flowChart } from './flowChart'
import { swimlane } from './swimlane'
import { gantt } from './gantt'
import { dependencyGraph } from './dependencyGraph'
import { dataLineage } from './dataLineage'

export const processRelationBatch: ComponentDefinition[] = [
  eventTimeline,
  orgTree,
  relationNetwork,
  collaborationGraph,
  flowChart,
  swimlane,
  gantt,
  dependencyGraph,
  dataLineage,
]
