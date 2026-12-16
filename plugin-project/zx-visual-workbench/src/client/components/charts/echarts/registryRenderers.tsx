import type { ComponentDefinition, ComponentRenderProps } from '../../../registry/types'
import { THEME } from '../../../registry/toolkit'
import { barChart } from '../bar'
import { comboChart } from '../basic/combo'
import { effectScatterChart } from '../basic/effectScatter'
import { lineChart } from '../basic/line'
import { pieChart } from '../basic/pie'
import { radarChart } from '../basic/radar'
import { scatterChart } from '../basic/scatter'
import { waterfallChart } from '../basic/waterfall'
import { ZoomableLine } from '../basic/zoomableLine'
import { graphChart } from '../hierarchy/graph'
import { sankeyChart } from '../hierarchy/sankey'
import { sunburstChart } from '../hierarchy/sunburst'
import { treeChart } from '../hierarchy/tree'
import { treemapChart } from '../hierarchy/treemap'
import { candlestickChart } from '../special/candlestick'
import { customChart } from '../special/custom'
import { linesChart } from '../special/lines'
import { mapChart } from '../special/mapReal'
import { pictorialBarsChart } from '../special/pictorialBars'
import { themeRiverChart } from '../special/themeRiver'
import { boxplotChart } from '../stats/boxplot'
import { funnelChart } from '../stats/funnel'
import { gaugeChart } from '../stats/gauge'
import { heatmapChart } from '../stats/heatmap'
import { histogramChart } from '../stats/histogram'
import { parallelChart } from '../stats/parallel'
import { dshContextDonut } from '../../dshcontext/donut'
import { dshContextStackedBar } from '../../dshcontext/stackedBar'
import { dshContextAgentGraph } from '../../dshcontext/agentGraph'
import { dshContextTimeline } from '../../dshcontext/timelineChart'
import { timelineChart } from '../../process/timeline'
import { collaborationGraph } from '../../process/relation/collaborationGraph'
import { dataLineage } from '../../process/relation/dataLineage'
import { dependencyGraph } from '../../process/relation/dependencyGraph'
import { eventTimeline } from '../../process/relation/eventTimeline'
import { flowChart } from '../../process/relation/flowChart'
import { gantt } from '../../process/relation/gantt'
import { orgTree } from '../../process/relation/orgTree'
import { relationNetwork } from '../../process/relation/relationNetwork'
import { swimlane } from '../../process/relation/swimlane'
import { EChartsFrame } from './EChartsFrame'
import { barOptions, cartesianOptions, contextStackedOptions, scatterOptions } from './cartesianOptions'
import { graphOptions, sankeyOptions, sunburstOptions, treeOptions, treemapOptions } from './hierarchyOptions'
import { candlestickOptions, customOptions, linesOptions, mapOptions, pictorialOptions, riverOptions } from './specialOptions'
import { boxplotOptions, funnelOptions, gaugeOptions, heatmapOptions, parallelOptions, radarOptions } from './statisticalOptions'
import { agentGraphOptions, collaborationOptions, contextTimelineOptions, dependencyOptions, eventOptions, experienceOptions,
  flowOptions, ganttOptions, lineageOptions, orgOptions, relationOptions, swimlaneOptions } from './processOptions'
import type { ChartOptions } from './optionTypes'

type Definition = ComponentDefinition<unknown>
const renderers = new Map<string, Definition['render']>()

function register<D>(definition: ComponentDefinition<D>, options: ChartOptions<D>): void {
  renderers.set(definition.id, props => <EChartsFrame label={definition.name.zh} props={props as ComponentRenderProps<D>} options={options} />)
}

register(barChart, barOptions)
register(comboChart, cartesianOptions)
register(waterfallChart, cartesianOptions)
register(histogramChart, cartesianOptions)
register(scatterChart, scatterOptions(false))
register(effectScatterChart, scatterOptions(true))
register(radarChart, radarOptions)
register(heatmapChart, heatmapOptions)
register(boxplotChart, boxplotOptions)
register(gaugeChart, gaugeOptions)
register(funnelChart, funnelOptions)
register(parallelChart, parallelOptions)
register(treeChart, treeOptions)
register(treemapChart, treemapOptions)
register(sunburstChart, sunburstOptions)
register(graphChart, graphOptions)
register(sankeyChart, sankeyOptions)
register(linesChart, linesOptions)
register(candlestickChart, candlestickOptions)
register(themeRiverChart, riverOptions)
register(pictorialBarsChart, pictorialOptions)
register(customChart, customOptions)
register(mapChart, mapOptions)
renderers.set(dshContextDonut.id, dshContextDonut.render as Definition['render'])
register(dshContextStackedBar, contextStackedOptions)
register(dshContextAgentGraph, agentGraphOptions)
register(dshContextTimeline, contextTimelineOptions)
register(timelineChart, experienceOptions)
register(eventTimeline, eventOptions)
register(orgTree, orgOptions)
register(relationNetwork, relationOptions)
register(collaborationGraph, collaborationOptions)
register(flowChart, flowOptions)
register(swimlane, swimlaneOptions)
register(gantt, ganttOptions)
register(dependencyGraph, dependencyOptions)
register(dataLineage, lineageOptions)

renderers.set(lineChart.id, props => {
  const typed = props as ComponentRenderProps<ReturnType<typeof lineChart.prepare>>
  if (!typed.data.categories.length || !typed.data.series.length) return <div data-chart-engine="echarts"
    style={{ display: 'grid', placeItems: 'center', height: props.height, color: THEME.textDim }}>暂无数据</div>
  return <ZoomableLine {...typed} />
})
renderers.set(pieChart.id, props => pieChart.render({
  ...(props as ComponentRenderProps<ReturnType<typeof pieChart.prepare>>),
  thumbnail: false, config: { ...props.config, renderer: 'echarts' },
}))

export function useEChartsRenderer(definition: Definition): Definition {
  if (definition.kind !== 'chart' && definition.kind !== 'process') return definition
  const render = renderers.get(definition.id)
  if (!render) throw new Error(`No ECharts renderer for ${definition.id}`)
  const propsSchema = definition.propsSchema
  if (propsSchema.type === 'object' && definition.id === pieChart.id) {
    const { renderer: _previousRenderer, ...properties } = propsSchema.properties
    return { ...definition, render, propsSchema: { ...propsSchema, properties } }
  }
  if (propsSchema.type === 'object' && definition.id === lineChart.id) {
    const properties = { ...propsSchema.properties, rangeZoom: {
      type: 'boolean' as const, title: { zh: '启用时间范围缩放', en: 'Zoom time range' }, default: false,
    }, stacked: {
      type: 'boolean' as const, title: { zh: '堆叠系列', en: 'Stack series' }, default: false,
      labels: { true: { zh: '堆叠', en: 'Stacked' }, false: { zh: '平铺', en: 'Separate' } },
    }, intervalBand: {
      type: 'boolean' as const, title: { zh: '显示区间带', en: 'Show interval band' }, default: false,
      labels: { true: { zh: '显示', en: 'Show' }, false: { zh: '隐藏', en: 'Hide' } },
    }, step: {
      type: 'enum' as const, title: { zh: '阶梯连接', en: 'Step alignment' }, default: 'off',
      options: [
        { value: 'off', label: { zh: '关闭', en: 'Off' } },
        { value: 'start', label: { zh: '起点', en: 'Start' } },
        { value: 'middle', label: { zh: '中点', en: 'Middle' } },
        { value: 'end', label: { zh: '终点', en: 'End' } },
      ],
    } }
    return { ...definition, render, propsSchema: { ...propsSchema, properties } }
  }
  return { ...definition, render }
}
