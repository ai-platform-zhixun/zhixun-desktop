/**
 * Layout and container component batch: card, columns, grid, group,
 * collapse panel, tabs and popup detail panel.
 */

import type { ComponentDefinition } from '../../../registry/types'
import { cardContainer } from './cardContainer'
import { columnsContainer } from './columnsContainer'
import { gridContainer } from './gridContainer'
import { groupContainer } from './groupContainer'
import { collapsePanel } from './collapsePanel'
import { tabsContainer } from './tabsContainer'
import { popupPanel } from './popupPanel'

/** The layout/容器 components this batch registers with the workbench. */
export const uiLayoutBatch: ComponentDefinition[] = [
  cardContainer,
  columnsContainer,
  gridContainer,
  groupContainer,
  collapsePanel,
  tabsContainer,
  popupPanel,
]
