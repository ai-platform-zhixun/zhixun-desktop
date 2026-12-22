/**
 * Component registry: aggregates every visualization component definition and
 * the external (DSH native / dsh-context) catalog entries.
 */

import type { ComponentDefinition, ComponentKind } from './types'
import { barChart } from '../components/charts/bar'
import { metricCard } from '../components/ui/metricCard'
import { timelineChart } from '../components/process/timeline'
import { employeeInfo } from '../components/widget/employeeInfo'
import { chartsBasicBatch } from '../components/charts/basic'
import { chartsStatsBatch } from '../components/charts/stats'
import { chartsHierarchyBatch } from '../components/charts/hierarchy'
import { chartsSpecialBatch } from '../components/charts/special'
import { uiInfoBatch } from '../components/ui/info'
import { uiDataBatch } from '../components/ui/data'
import { uiLayoutBatch } from '../components/ui/layout'
import { uiInteractiveBatch } from '../components/ui/interactive'
import { uiStatusBatch } from '../components/ui/status'
import { processRelationBatch } from '../components/process/relation'
import { widgetEmployeeBatch } from '../components/widget/employee'
import { widgetOrgBatch } from '../components/widget/org'
import { dshContextBatch } from '../components/dshcontext'
import { useEChartsRenderer } from '../components/charts/echarts/registryRenderers'
import { advancedEChartsDefinitions } from '../components/charts/echarts/advancedDefinitions'
import { scatterMatrixChart } from '../components/charts/echarts/scatterMatrix'
import { linkedRankingTrend, linkedStatusDetails } from '../components/charts/echarts/linkedCompositions'
import { sectionHeading, statusMarker } from '../components/ui/info/pageMaterials'
import { officialExampleComponent } from '../officialExamples/component'

const DEFINITIONS: ComponentDefinition<unknown>[] = [
  barChart, metricCard, timelineChart, employeeInfo,
  ...chartsBasicBatch,
  ...chartsStatsBatch,
  ...chartsHierarchyBatch,
  ...chartsSpecialBatch,
  ...uiInfoBatch,
  ...uiDataBatch,
  ...uiLayoutBatch,
  ...uiInteractiveBatch,
  ...uiStatusBatch,
  ...processRelationBatch,
  ...widgetEmployeeBatch,
  ...widgetOrgBatch,
  ...dshContextBatch,
  sectionHeading, statusMarker,
]

export interface ExternalCatalogEntry {
  id: string
  name: { zh: string; en: string }
  origin: 'native' | 'dsh-context'
  location: string
  description: { zh: string; en: string }
}

/** Non-self components observed in the runtime, listed for reference. The
 * dsh-context visual components are real registered definitions
 * (`dsh-context.*`, ported from zx-context source) and render live previews. */
export const EXTERNAL_CATALOG: ExternalCatalogEntry[] = [
  {
    id: 'native.ui-primitives',
    name: { zh: 'DSH UI 基础组件', en: 'DSH UI primitives' },
    origin: 'native',
    location: '@deepseek-ai/dsh-client-ui-primitives',
    description: { zh: '平台按钮、输入、面板等原生 UI 基础件。', en: 'Platform buttons, inputs and panels.' },
  },
  {
    id: 'native.slots',
    name: { zh: 'DSH 界面槽位系统', en: 'DSH slot system' },
    origin: 'native',
    location: '@deepseek-ai/dsh-client-ui-layout (slots)',
    description: { zh: '主面板、侧栏、设置等界面扩展位置。', en: 'Main panel, sidebar and settings extension slots.' },
  },
]

class Registry {
  private readonly byId = new Map<string, ComponentDefinition<unknown>>()

  constructor(definitions: ComponentDefinition<unknown>[]) {
    for (const definition of definitions) {
      if (this.byId.has(definition.id)) throw new Error(`duplicate component id: ${definition.id}`)
      this.byId.set(definition.id, definition)
    }
  }

  get(id: string): ComponentDefinition<unknown> | undefined {
    return this.byId.get(id)
  }

  all(): ComponentDefinition<unknown>[] {
    return [...this.byId.values()]
  }

  byKind(kind: ComponentKind): ComponentDefinition<unknown>[] {
    return this.all().filter(definition => definition.kind === kind)
  }

  search(query: string): ComponentDefinition<unknown>[] {
    const needle = query.trim().toLowerCase()
    if (needle === '') return this.all()
    return this.all().filter(definition =>
      definition.id.includes(needle)
      || definition.name.zh.toLowerCase().includes(needle)
      || definition.name.en.toLowerCase().includes(needle)
      || definition.keywords.some(keyword => keyword.toLowerCase().includes(needle)))
  }

  count(): number {
    return this.byId.size
  }
}

export const registry = new Registry([...DEFINITIONS.map(useEChartsRenderer), ...advancedEChartsDefinitions, scatterMatrixChart,
  linkedRankingTrend, linkedStatusDetails, officialExampleComponent])
