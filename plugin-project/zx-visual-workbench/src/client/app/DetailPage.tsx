import { useMemo, useState } from 'react'
import type { ReactElement } from 'react'
import type { Lang } from '../i18n'
import { registry } from '../registry'
import { THEME } from '../registry/toolkit'
import { BlockFrame } from '../runtime/BlockFrame'
import { FilterStore } from '../runtime/eventBus'
import { SchemaForm, text } from './SchemaForm'
import { iconShapeOf, kindTone } from './CatalogPage'
import { schemaDefault } from '../../shared/schema'
import type { WorkbenchDoc, FieldMapping, TransformOp } from '../../shared/types'
import type { VizEventType } from '../../shared/events'
import { distinctValues } from '../../shared/transforms'

export interface DetailPageProps {
  lang: Lang
  t: (key: string) => string
  componentId: string
  onAdd: (componentId: string, settings?: ComponentSettings) => void
}

export interface ComponentSettings {
  props: Record<string, unknown>
  style: Record<string, unknown>
  mapping: FieldMapping
  transforms: TransformOp[]
}

type PanelKey = 'props' | 'data' | 'style' | 'events'

const TABS: [PanelKey, string, string][] = [
  ['props', 'detail.config', 'vw-tone-blue'],
  ['data', 'detail.data', 'vw-tone-teal'],
  ['style', 'detail.style', 'vw-tone-purple'],
  ['events', 'detail.events', 'vw-tone-amber'],
]

const EVENT_TONES: Partial<Record<VizEventType, string>> = {
  click: 'vw-tone-blue',
  hover: 'vw-tone-slate',
  selection: 'vw-tone-teal',
  filter: 'vw-tone-green',
  drilldown: 'vw-tone-purple',
  expand: 'vw-tone-amber',
  collapse: 'vw-tone-orange',
  navigate: 'vw-tone-trend',
  update: 'vw-tone-pink',
}

const OP_TONES: Partial<Record<TransformOp['op'], string>> = {
  sort: 'vw-tone-blue',
  filter: 'vw-tone-teal',
  limit: 'vw-tone-amber',
  aggregate: 'vw-tone-purple',
}

const CHIP_TONES = [
  'vw-tone-trend', 'vw-tone-teal', 'vw-tone-amber', 'vw-tone-purple',
  'vw-tone-slate', 'vw-tone-pink', 'vw-tone-orange', 'vw-tone-green',
]

export function DetailPage({ lang, t, componentId, onAdd }: DetailPageProps): ReactElement {
  const definition = registry.get(componentId)
  const [panel, setPanel] = useState<PanelKey>('props')
  const [props, setProps] = useState<Record<string, unknown>>({})
  const [style, setStyle] = useState<Record<string, unknown>>({})
  const [mapping, setMapping] = useState<FieldMapping>({})
  const [transforms, setTransforms] = useState<TransformOp[]>([])
  const sample = useMemo(() => definition?.sample() ?? { rows: [], mapping: {} }, [definition])
  const store = useMemo(() => new FilterStore(), [])
  const doc = useMemo<WorkbenchDoc>(() => ({
    id: 'detail-preview', name: 'preview', description: '', version: '0',
    theme: { mode: 'dark', accent: THEME.accent, density: 'comfortable' },
    pages: [], interactions: [], dependencies: {}, updatedAt: '',
    dataSources: [{ id: 'sample', name: 'sample', kind: 'inline', rows: sample.rows }],
  }), [sample.rows])
  const block = useMemo(() => ({
    id: 'detail-block',
    componentId,
    x: 0, y: 0, w: 12, h: 8,
    props: { ...(schemaDefault(definition?.propsSchema ?? { type: 'object', properties: {} }) as Record<string, unknown>), ...props },
    style: { ...(schemaDefault(definition?.styleSchema ?? { type: 'object', properties: {} }) as Record<string, unknown>), ...style },
    binding: { sourceId: 'sample', mapping: { ...sample.mapping, ...mapping }, transforms },
  }), [componentId, definition, props, style, mapping, transforms, sample.mapping])
  if (definition === undefined) {
    return <div className="vw-empty">{t('catalog.noResults')}</div>
  }
  const tone = kindTone(definition.kind)
  return (
    <div className="vw-row" style={{ alignItems: 'flex-start' }}>
      <div className="vw-col" style={{ flex: '1 1 420px', minWidth: 'min(320px, 100%)' }}>
        <div className={`vw-card ${tone}`}>
          <div className="vw-band">
            <i className={`vw-icon ${iconShapeOf(definition.id, definition.kind)} ${tone}`} aria-hidden="true" />
            <h1 className="vw-h1">{text(definition.name, lang)}</h1>
            <button
              onClick={() => onAdd(definition.id, { props: block.props, style: block.style, mapping: block.binding.mapping, transforms })}
              className="vw-btn vw-btn-primary"
              style={{ marginLeft: 'auto' }}
            >
              {t('catalog.addToCanvas')}
            </button>
          </div>
          <div className="vw-lede">{text(definition.description, lang)}</div>
          <div className="vw-chips">
            {definition.variants.map(variant => (
              <span key={variant.zh} className={`vw-tag ${tone}`}>{text(variant, lang)}</span>
            ))}
          </div>
        </div>
        <div className="vw-card">
          <div className="vw-band vw-tone-trend">
            <i className="vw-icon vw-icon-line vw-tone-trend" aria-hidden="true" />
            <span className="vw-section-title">{t('catalog.preview')}</span>
          </div>
          <div className="vw-preview" style={{ height: 340 }}>
            <BlockFrame doc={doc} block={block} definition={definition} filterStore={store} onEvent={() => {}} />
          </div>
        </div>
      </div>
      <div className="vw-card vw-card-flush" style={{ flex: '1 1 360px', minWidth: 'min(300px, 100%)' }}>
        <div className="vw-tabs">
          {TABS.map(([key, label, tabTone]) => (
            <button
              key={key}
              onClick={() => setPanel(key)}
              className={`vw-tab ${tabTone} ${panel === key ? 'vw-on' : ''}`}
            >
              {t(label)}
            </button>
          ))}
        </div>
        <div className="vw-panel" style={{ maxHeight: 620, overflowY: 'auto' }}>
          {panel === 'props' && <SchemaForm schema={definition.propsSchema} value={block.props} lang={lang} onChange={setProps} />}
          {panel === 'style' && <SchemaForm schema={definition.styleSchema} value={block.style} lang={lang} onChange={setStyle} />}
          {panel === 'data' && (
            <DataPanel
              lang={lang}
              t={t}
              fields={sample.rows.length > 0 ? Object.keys(sample.rows[0]) : []}
              rows={sample.rows}
              declared={definition.fields}
              mapping={block.binding.mapping}
              onMapping={setMapping}
              transforms={transforms}
              onTransforms={setTransforms}
            />
          )}
          {panel === 'events' && (
            <div className="vw-events">
              {definition.events.map(event => (
                <div key={event.type + event.label.zh} className={`vw-event ${EVENT_TONES[event.type] ?? 'vw-tone-slate'}`}>
                  <div className="vw-row" style={{ alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                    <span className="vw-section-title">{text(event.label, lang)}</span>
                  </div>
                </div>
              ))}
              {definition.events.length === 0 && <div className="vw-empty">{t('common.empty')}</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function DataPanel(props: {
  lang: Lang
  t: (key: string) => string
  fields: string[]
  rows: Record<string, unknown>[]
  declared: { key: string; label: { zh: string; en: string }; required: boolean; role: string }[]
  mapping: FieldMapping
  onMapping: (mapping: FieldMapping) => void
  transforms: TransformOp[]
  onTransforms: (transforms: TransformOp[]) => void
}): ReactElement {
  const { lang, t, fields, declared } = props
  const options = (field: string | undefined): ReactElement[] => [
    <option key="" value="">—</option>,
    ...fields.map(name => <option key={name} value={name} selected={name === field}>{name}</option>),
  ]
  return (
    <div className="vw-col">
      <div className="vw-band vw-tone-teal">
        <i className="vw-icon vw-icon-list vw-tone-teal" aria-hidden="true" />
        <span className="vw-section-title">{t('detail.mapping')}</span>
      </div>
      {declared.map(role => (
        <label key={role.key} className="vw-map-row">
          <span className="vw-map-label">{text(role.label, lang)}{role.required ? ' *' : ''}</span>
          <select
            value={props.mapping[role.key] ?? ''}
            onChange={event => props.onMapping({ ...props.mapping, [role.key]: event.target.value === '' ? undefined : event.target.value })}
            className="vw-select"
            style={{ flex: 1 }}
          >
            {options(props.mapping[role.key])}
          </select>
        </label>
      ))}
      <div className="vw-band vw-tone-purple">
        <i className="vw-icon vw-icon-capacity vw-tone-purple" aria-hidden="true" />
        <span className="vw-section-title">{t('detail.data')} · {t('detail.transforms')}</span>
      </div>
      {props.transforms.map((step, index) => (
        <div key={index} className="vw-transform">
          <code className="vw-code-chip">{JSON.stringify(step)}</code>
          <button
            onClick={() => props.onTransforms(props.transforms.filter((_, i) => i !== index))}
            className="vw-btn vw-btn-sm vw-btn-danger"
          >
            ✕
          </button>
        </div>
      ))}
      <div className="vw-chips">
        {(['sort', 'filter', 'limit', 'aggregate'] as const).map(op => (
          <button
            key={op}
            onClick={() => props.onTransforms([...props.transforms, sampleTransform(op, fields[0] ?? '')])}
            className={`vw-btn vw-btn-sm ${OP_TONES[op] ?? 'vw-tone-slate'}`}
          >
            + {op}
          </button>
        ))}
      </div>
      <div>
        <div className="vw-band vw-tone-trend" style={{ marginBottom: 6 }}>
          <i className="vw-icon vw-icon-facts vw-tone-trend" aria-hidden="true" />
          <span className="vw-section-title">{t('detail.sampleValues')}</span>
        </div>
        <div className="vw-chips">
          {distinctValues(props.rows, fields[0] ?? '').slice(0, 8).map((value, index) => (
            <span key={value} className={`vw-tag ${CHIP_TONES[index % CHIP_TONES.length]}`}>{value}</span>
          ))}
        </div>
      </div>
    </div>
  )
}

function sampleTransform(op: 'sort' | 'filter' | 'limit' | 'aggregate', field: string): TransformOp {
  switch (op) {
    case 'sort':
      return { op: 'sort', field, order: 'desc' }
    case 'filter':
      return { op: 'filter', field, equals: '' }
    case 'limit':
      return { op: 'limit', count: 10 }
    case 'aggregate':
      return { op: 'aggregate', groupField: field, valueField: field, fn: 'sum' }
  }
}
