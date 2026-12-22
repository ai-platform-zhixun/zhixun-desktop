/**
 * Interactive UI component batch: stateful filter, selection, navigation and
 * linkage controls. Every component keeps real local state, emits events, and
 * echoes routed filter state; see docs/COMPONENT-SPEC.md for the contract.
 */

import type { ComponentDefinition } from '../../../registry/types'
import { searchBox } from './searchBox'
import { select } from './select'
import { multiSelect } from './multiSelect'
import { dateRange } from './dateRange'
import { radioToggle } from './radioToggle'
import { sortControl } from './sortControl'
import { pagination } from './pagination'
import { tooltipHint } from './tooltipHint'
import { drillDown } from './drillDown'
import { chartLink } from './chartLink'
import { filterStatus, numberRange } from './filterBlocks'

export const uiInteractiveBatch: ComponentDefinition[] = [
  searchBox,
  select,
  multiSelect,
  dateRange,
  radioToggle,
  sortControl,
  pagination,
  tooltipHint,
  drillDown,
  chartLink,
  numberRange,
  filterStatus,
]
