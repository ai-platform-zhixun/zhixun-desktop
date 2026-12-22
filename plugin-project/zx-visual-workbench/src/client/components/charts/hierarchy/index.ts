/**
 * Hierarchy chart group registration: tree, treemap, sunburst, graph, and
 * sankey definitions for the workbench component catalog.
 */

import type { ComponentDefinition } from '../../../registry/types'
import { treeChart } from './tree'
import { treemapChart } from './treemap'
import { sunburstChart } from './sunburst'
import { graphChart } from './graph'
import { sankeyChart } from './sankey'

export const chartsHierarchyBatch: ComponentDefinition[] = [
  treeChart as ComponentDefinition,
  treemapChart as ComponentDefinition,
  sunburstChart as ComponentDefinition,
  graphChart as ComponentDefinition,
  sankeyChart as ComponentDefinition,
]
