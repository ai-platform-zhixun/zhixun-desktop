/**
 * Data display component batch (`ui.data`): tables, lists, legends, key-value
 * label pairs and comparison panels, aggregated for the component registry.
 */

import type { ComponentDefinition } from '../../../registry/types'
import { table } from './table'
import { sortableTable } from './sortableTable'
import { filterableTable } from './filterableTable'
import { detailList } from './detailList'
import { rankList } from './rankList'
import { categoryList } from './categoryList'
import { legend } from './legend'
import { dataLabel } from './dataLabel'
import { comparePanel } from './comparePanel'
import { pivotTable } from './pivotTable'

/** Table, comparison and data-display components. */
export const uiDataBatch: ComponentDefinition[] = [
  table,
  sortableTable,
  filterableTable,
  detailList,
  rankList,
  categoryList,
  legend,
  dataLabel,
  comparePanel,
  pivotTable,
]
