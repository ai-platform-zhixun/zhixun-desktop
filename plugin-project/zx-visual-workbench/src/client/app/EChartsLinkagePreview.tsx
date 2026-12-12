import { useCallback, useState, useSyncExternalStore } from 'react'
import type { Interaction, VizEventType } from '../../shared/events'
import type { Lang } from '../i18n'
import { COMPACT_CSS } from '../runtime/compactStyle'
import { FilterStore, routeEvent } from '../runtime/eventBus'
import { GalleryComponentPreview } from './GalleryComponentDirectory'
import { registry } from '../registry'

const charts = ['chart.line', 'chart.pie'].flatMap(id => {
  const definition = registry.get(id)
  return definition ? [{ id, name: definition.name, definition }] : []
})
const sample = {
  mapping: { category: 'month', value: 'sales' },
  rows: [48, 57, 51, 76, 70, 84].map((sales, index) => ({ month: `${index + 1}月`, sales })),
}
const lineConfig = { rangeZoom: true, mode: 'single' }
const pieConfig = { mode: 'donut' }
const interactions = charts.flatMap(source => charts.flatMap(target => source === target ? [] :
  (['hover', 'selection'] as const).map((event): Interaction => ({
    id: `${source.id}:${event}:${target.id}`, source: source.id, target: target.id, event, enabled: true,
    action: { kind: 'selection', valueFrom: 'category' },
  }))))

export function EChartsLinkagePreview({ lang, theme }: { lang: Lang; theme: 'light' | 'dark' }) {
  const [store] = useState(() => new FilterStore())
  useSyncExternalStore(useCallback(listener => store.subscribe(listener), [store]), () => store.version())
  const clear = () => store.clearAll()
  const selected = charts.map(chart => store.of(chart.id)['__selection']).find(value => typeof value === 'string')

  function route(sourceId: string, type: VizEventType, payload: Record<string, unknown>) {
    if (type === 'selection') {
      // A new click replaces the previous selection, including one from the peer chart.
      clear()
      store.setSelection(sourceId, typeof payload['category'] === 'string' ? payload['category'] : null)
    }
    store.apply(routeEvent({ sourceId, type, payload }, interactions))
  }

  return <div className="vw-gallery-linkage">
    <style>{COMPACT_CSS}</style>
    <div className="vw-gallery-linkage-toolbar">
      <p>{lang === 'zh' ? '悬停或点击任意月份，两张图会同步高亮。' : 'Hover over or click a month to highlight it in both charts.'}</p>
      <button type="button" className="vw-gallery-button" disabled={selected === undefined} onClick={clear}>
        {lang === 'zh' ? '清除选中' : 'Clear selection'}
      </button>
      <span role="status">{typeof selected === 'string' ? (lang === 'zh' ? `已选 ${selected}` : `Selected ${selected}`) : ''}</span>
    </div>
    <div className="vw-gallery-chart-pair">
      {charts.map(entry => {
        const filters = store.of(entry.id)
        const selection = filters['__hoverSelection'] ?? filters['__selection'] ?? store.selectionOf(entry.id)
        return <section key={entry.id} aria-label={entry.name[lang]} data-linked-category={typeof selection === 'string' ? selection : undefined}>
          <h3>{entry.name[lang]}</h3>
          <GalleryComponentPreview definition={entry.definition} theme={theme} sample={sample}
            previewConfig={entry.id === 'chart.line' ? lineConfig : pieConfig}
            interaction={{ emit: (type, payload) => route(entry.id, type, payload), filter: {}, clearFilter: clear,
              selection: typeof selection === 'string' ? selection : null }} />
        </section>
      })}
    </div>
  </div>
}
