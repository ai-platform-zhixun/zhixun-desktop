import type { ComponentDefinition } from '../../../registry/types'
import { employeeBasic } from './employeeBasic'
import { employeeTimeline } from './employeeTimeline'
import { employeeAbility } from './employeeAbility'
import { employeePerformance } from './employeePerformance'
import { employeeEngagement } from './employeeEngagement'
import { employeeEvidence } from './employeeEvidence'

/**
 * Employee profile business widget batch: six composite widgets built from the
 * base ui / charts / process components. Registered by the component registry
 * aggregate as `widgetEmployeeBatch`.
 */
export const widgetEmployeeBatch: ComponentDefinition[] = [
  employeeBasic,
  employeeTimeline,
  employeeAbility,
  employeePerformance,
  employeeEngagement,
  employeeEvidence,
]
