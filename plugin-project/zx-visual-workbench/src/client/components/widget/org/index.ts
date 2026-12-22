/**
 * Organization profile widget batch: the six org-visual widgets composed from
 * base charts and UI components, aggregated for the component registry.
 */

import type { ComponentDefinition } from '../../../registry/types'
import { orgStructure } from './orgStructure'
import { orgComposition } from './orgComposition'
import { orgTalent } from './orgTalent'
import { orgCadre } from './orgCadre'
import { orgEfficiency } from './orgEfficiency'
import { orgRisk } from './orgRisk'

export const widgetOrgBatch: ComponentDefinition[] = [
  orgStructure,
  orgComposition,
  orgTalent,
  orgCadre,
  orgEfficiency,
  orgRisk,
]
