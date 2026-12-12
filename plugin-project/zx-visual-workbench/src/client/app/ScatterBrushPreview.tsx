import { memo, useCallback, useState } from 'react'
import type { VizEventType } from '../../shared/events'
import { bindRows } from '../../shared/transforms'
import { scatterChart } from '../components/charts/basic/scatter'
import type { Lang } from '../i18n'
import { registry } from '../registry'
import type { ComponentDefinition } from '../registry/types'
import { GalleryComponentPreview } from './GalleryComponentDirectory'

const sourceSample = scatterChart.sample()
const bar = registry.get('chart.bar')
const linkedMapping = { category: sourceSample.mapping.label, value: sourceSample.mapping.y }
const linkedConfig = { orientation: 'horizontal' }
const ignore = () => {}

interface Props {
  definition: ComponentDefinition<unknown>
  previewConfig: Record<string, unknown>
  theme: 'light' | 'dark'
  lang: Lang
}

const BrushSource = memo(function BrushSource({ definition, theme, previewConfig, emit }: Omit<Props, 'lang'> & {
  emit(type: VizEventType, payload: Record<string, unknown>): void
}) {
  return <GalleryComponentPreview definition={definition} theme={theme} sample={sourceSample}
    previewConfig={previewConfig} interaction={{ emit, filter: {}, clearFilter: ignore }} />
})

export function ScatterBrushPreview({ definition, previewConfig, theme, lang }: Props) {
  const [selection, setSelection] = useState<{ labels: string[]; active: boolean }>({ labels: [], active: false })
  const emit = useCallback((type: VizEventType, payload: Record<string, unknown>) => {
    if (type !== 'filter' || !Array.isArray(payload.categories)) return
    const labels = payload.categories.filter((value): value is string => typeof value === 'string')
    setSelection({ labels, active: payload.active === true })
  }, [])
  const { labels, active } = selection
  const rows = active && labels.length === 0 ? [] : bindRows(sourceSample.rows, linkedMapping, [], {
    [sourceSample.mapping.label]: labels,
  }).rows
  const zh = lang === 'zh'
  return <div className="vw-gallery-linkage">
    <div className="vw-gallery-linkage-toolbar">
      <p>{zh ? '在散点图上拖动框选，柱状图会显示所选团队。' : 'Drag a box over the scatter plot to filter the columns.'}</p>
      <span role="status">{zh ? `已选 ${labels.length} 个团队` : `${labels.length} teams selected`}</span>
    </div>
    <div className="vw-gallery-chart-pair">
      <section aria-label={zh ? '框选散点图' : 'Scatter plot with brush'}>
        <BrushSource definition={definition} previewConfig={previewConfig} theme={theme} emit={emit} />
      </section>
      {bar && <section aria-label={zh ? '联动柱状图' : 'Linked bar chart'} data-linked-count={rows.length}>
        <GalleryComponentPreview definition={bar} theme={theme} sample={{ rows, mapping: linkedMapping }} previewConfig={linkedConfig} />
      </section>}
    </div>
  </div>
}
