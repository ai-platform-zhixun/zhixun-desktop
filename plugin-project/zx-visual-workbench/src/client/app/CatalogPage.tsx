import { useMemo, useState } from 'react'
import type { ReactElement } from 'react'
import type { DataSource } from '../../shared/types'
import { allowsWorkbenchComponent } from '../../shared/workbenchScope'
import type { Lang } from '../i18n'
import { registry } from '../registry'
import { ComponentTabs } from './ComponentTabs'
import { curatedComponents, LIBRARY_GROUPS, searchLibrary } from './componentCategories'
import type { ComponentCategory, LibraryComponent, LibraryGroup } from './componentCategories'
import { COMPONENT_LIBRARY_CSS } from './componentLibrary.css'
import { recommendComponentBinding } from './componentRecommendations'
import type { ComponentBindingRecommendation } from './componentRecommendations'
import type { ComponentDefinition } from '../registry/types'
import { compactClass } from '../runtime/compactStyle'
import { ComponentSample } from './ComponentSample'

export interface CatalogPageProps {
  lang: Lang
  t: (key: string) => string
  onOpen: (componentId: string) => void
  onAdd: (componentId: string, binding?: ComponentBindingRecommendation) => void
  sources?: readonly DataSource[]
  preferredSourceId?: string
}

const COMPONENTS = curatedComponents(registry.all().filter(component => allowsWorkbenchComponent(component.id)))
const EMPTY_SOURCES: readonly DataSource[] = []

function LibraryPreview({ definition }: { definition: ComponentDefinition<unknown> }): ReactElement {
  return (
    <div className="vw-library-preview" aria-hidden={true} ref={node => { if (node) node.inert = true }}>
      <div className={`vw-library-preview-content ${compactClass('dark')}`}>
        <ComponentSample definition={definition} width={200} height={136} />
      </div>
    </div>
  )
}

/** Semantic tone class per category: chart=blue, ui=teal, process=amber, widget=purple. */
export function kindTone(kind: string): string {
  switch (kind) {
    case 'chart':
      return 'vw-tone-blue'
    case 'ui':
      return 'vw-tone-teal'
    case 'process':
      return 'vw-tone-amber'
    case 'widget':
      return 'vw-tone-purple'
    case 'external':
      return 'vw-tone-trend'
    default:
      return 'vw-tone-slate'
  }
}

const ICON_KEYWORDS: [string, string][] = [
  ['sunburst', 'vw-icon-donut'], ['gauge', 'vw-icon-donut'], ['pie', 'vw-icon-donut'],
  ['radar', 'vw-icon-radar'], ['heatmap', 'vw-icon-heat'],
  ['river', 'vw-icon-line'], ['lines', 'vw-icon-line'], ['trend', 'vw-icon-line'],
  ['boxplot', 'vw-icon-bar'], ['candlestick', 'vw-icon-bar'], ['parallel', 'vw-icon-bar'],
  ['pictorial', 'vw-icon-bar'], ['bar', 'vw-icon-bar'], ['funnel', 'vw-icon-capacity'],
  ['sankey', 'vw-icon-capacity'], ['swimlane', 'vw-icon-stacked'], ['progress', 'vw-icon-progress'],
  ['scatter', 'vw-icon-status'], ['treemap', 'vw-icon-table'], ['map', 'vw-icon-table'],
  ['table', 'vw-icon-table'], ['grid', 'vw-icon-table'], ['columns', 'vw-icon-table'],
  ['list', 'vw-icon-list'], ['legend', 'vw-icon-list'], ['select', 'vw-icon-list'],
  ['search', 'vw-icon-list'], ['pagination', 'vw-icon-list'], ['tabs', 'vw-icon-list'],
  ['collapse', 'vw-icon-list'], ['popup', 'vw-icon-list'], ['sort', 'vw-icon-list'],
  ['tag', 'vw-icon-tags'], ['avatar', 'vw-icon-tags'], ['radio', 'vw-icon-tags'], ['tooltip', 'vw-icon-tags'],
  ['metric', 'vw-icon-metric'], ['number', 'vw-icon-metric'], ['summary', 'vw-icon-metric'],
  ['rating', 'vw-icon-metric'], ['label', 'vw-icon-facts'], ['detail', 'vw-icon-facts'],
  ['compare', 'vw-icon-facts'], ['info', 'vw-icon-facts'], ['evidence', 'vw-icon-facts'],
  ['attachment', 'vw-icon-facts'], ['container', 'vw-icon-facts'], ['source', 'vw-icon-facts'],
  ['status', 'vw-icon-status'], ['loading', 'vw-icon-status'], ['error', 'vw-icon-status'],
  ['empty', 'vw-icon-status'], ['updated', 'vw-icon-status'], ['icon', 'vw-icon-status'],
  ['network', 'vw-icon-network'], ['graph', 'vw-icon-network'], ['lineage', 'vw-icon-network'],
  ['relation', 'vw-icon-network'], ['collaboration', 'vw-icon-network'], ['dependency', 'vw-icon-network'],
  ['link', 'vw-icon-network'], ['org', 'vw-icon-network'], ['tree', 'vw-icon-network'], ['flow', 'vw-icon-network'],
  ['timeline', 'vw-icon-timing'], ['gantt', 'vw-icon-timeline'], ['date', 'vw-icon-timing'],
  ['time', 'vw-icon-timing'], ['drill', 'vw-icon-line'], ['chart', 'vw-icon-chart'], ['custom', 'vw-icon-chart'],
]

const KIND_DEFAULT_ICON: Record<string, string> = {
  chart: 'vw-icon-bar',
  ui: 'vw-icon-list',
  process: 'vw-icon-network',
  widget: 'vw-icon-metric',
}

/** Mini gradient icon class matching the component id, with a kind-level default. */
export function iconShapeOf(id: string, kind: string): string {
  for (const [keyword, shape] of ICON_KEYWORDS) {
    if (id.includes(keyword)) return shape
  }
  return KIND_DEFAULT_ICON[kind] ?? 'vw-icon-chart'
}

export function CatalogPage({ lang, t, onOpen, onAdd, sources = EMPTY_SOURCES, preferredSourceId }: CatalogPageProps): ReactElement {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ComponentCategory>('charts')
  const visible = useMemo(() => searchLibrary(COMPONENTS, query), [query])
  const groups = new Map<LibraryGroup, LibraryComponent[]>()
  for (const entry of visible) {
    if (entry.category !== category) continue
    const group = groups.get(entry.group)
    if (group) group.push(entry)
    else groups.set(entry.group, [entry])
  }
  const matches = useMemo(() => {
    const inCategory = visible.filter(entry => entry.category === category)
    return new Map(inCategory.map(entry => [
      entry.definition.id, recommendComponentBinding(entry.definition, sources, preferredSourceId),
    ]))
  }, [visible, category, sources, preferredSourceId])

  return (
    <div className="vw-library">
      <style>{COMPONENT_LIBRARY_CSS}</style>
      <div className="vw-library-search">
        <input
          value={query}
          onChange={event => {
            const nextQuery = event.target.value
            setQuery(nextQuery)
            const matches = searchLibrary(COMPONENTS, nextQuery)
            if (matches.length > 0 && !matches.some(entry => entry.category === category)) setCategory(matches[0].category)
          }}
          placeholder={t('catalog.search')}
          aria-label={t('catalog.search')}
          type="search"
          className="vw-input"
        />
      </div>
      <ComponentTabs t={t} value={category} onChange={setCategory}>
        {() => groups.size === 0
          ? <div className="vw-empty" role="status">{t('catalog.noResults')}</div>
          : (
            <div className="vw-library-groups">
              {[...groups].map(([name, entries]) => (
                <section className="vw-library-group" key={name} aria-label={LIBRARY_GROUPS[name][lang]}>
                  <h3>{LIBRARY_GROUPS[name][lang]}</h3>
                  <ul>
                    {(query.trim() ? entries : [...entries].sort((left, right) =>
                      Number(Boolean(matches.get(right.definition.id))) - Number(Boolean(matches.get(left.definition.id))))).map(entry => {
                      const { definition } = entry
                      const binding = matches.get(definition.id)
                      const source = sources.find(item => item.id === binding?.sourceId)
                      const displayName = definition.name[lang]
                      const useSource = source && (lang === 'zh' ? `可用数据：${source.name}` : `Available data: ${source.name}`)
                      return (
                        <li key={definition.id} className={`vw-library-row ${kindTone(definition.kind)}`}>
                          <LibraryPreview definition={definition} />
                          <button
                            type="button"
                            className="vw-library-open"
                            aria-label={`${t('catalog.detail')} · ${displayName}`}
                            onClick={() => onOpen(definition.id)}
                          >
                            <span className="vw-library-copy">
                              <span className="vw-library-name" title={displayName}>{displayName}</span>
                              <span className="vw-library-purpose" title={entry.purpose[lang]}>{entry.purpose[lang]}</span>
                              {useSource && <span className="vw-library-source" title={useSource}>{useSource}</span>}
                            </span>
                          </button>
                          <button type="button" className="vw-btn vw-btn-primary vw-library-add"
                            aria-label={`${t('catalog.addToCanvas')} · ${displayName}`} title={t('catalog.addToCanvas')}
                            onClick={() => onAdd(definition.id, binding)}>
                            <span aria-hidden="true">+</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
      </ComponentTabs>
    </div>
  )
}
