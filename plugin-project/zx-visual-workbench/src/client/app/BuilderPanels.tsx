/**
 * Builder side panels and the shared compact-dark chrome widgets: page list,
 * block properties, data binding, interaction wiring, page/theme settings, and
 * the button, field, badge, and section primitives they share.
 */

import { useState } from 'react'
import type { CSSProperties, InputHTMLAttributes, ReactElement, ReactNode, SelectHTMLAttributes } from 'react'
import type { Lang } from '../i18n'
import { registry } from '../registry'
import type { Block, DataBinding, DataSource, Page, TransformOp, WorkbenchDoc, WorkbenchTheme } from '../../shared/types'
import type { Interaction, VizEventType } from '../../shared/events'
import { VIZ_EVENT_TYPES } from '../../shared/events'
import { text } from './SchemaForm'
import { VW, kindColor } from '../runtime/BlockFrame'

const fieldBase: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  background: VW.tile,
  color: VW.ink,
  borderRadius: 6,
  padding: '5px 8px',
  fontSize: 12,
  fontFamily: 'inherit',
  fontVariantNumeric: 'tabular-nums',
  outline: 'none',
  transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
}

/** Single-line field with hover brighten and a blue focus ring. */
export function TextField(props: InputHTMLAttributes<HTMLInputElement>): ReactElement {
  const { style, onMouseEnter, onMouseLeave, onFocus, onBlur, ...rest } = props
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  return (
    <input
      {...rest}
      onMouseEnter={event => { setHover(true); onMouseEnter?.(event) }}
      onMouseLeave={event => { setHover(false); onMouseLeave?.(event) }}
      onFocus={event => { setFocus(true); onFocus?.(event) }}
      onBlur={event => { setFocus(false); onBlur?.(event) }}
      style={{
        ...fieldBase,
        ...style,
        border: `1px solid ${focus ? VW.blue : hover ? VW.borderHover : VW.border}`,
        boxShadow: focus ? VW.glow : 'none',
      }}
    />
  )
}

/** Select field with hover brighten and a blue focus ring. */
export function SelectField(props: SelectHTMLAttributes<HTMLSelectElement>): ReactElement {
  const { style, onMouseEnter, onMouseLeave, onFocus, onBlur, ...rest } = props
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  return (
    <select
      {...rest}
      onMouseEnter={event => { setHover(true); onMouseEnter?.(event) }}
      onMouseLeave={event => { setHover(false); onMouseLeave?.(event) }}
      onFocus={event => { setFocus(true); onFocus?.(event) }}
      onBlur={event => { setFocus(false); onBlur?.(event) }}
      style={{
        ...fieldBase,
        ...style,
        border: `1px solid ${focus ? VW.blue : hover ? VW.borderHover : VW.border}`,
        boxShadow: focus ? VW.glow : 'none',
      }}
    />
  )
}

export type ButtonTone = 'default' | 'primary' | 'danger'

/** Small tile button: hover brighten, pressed state, and a blue focus ring. */
export function SmallButton({ children, onClick, tone = 'default', active = false, full = false, style, title }: {
  children: ReactNode
  onClick: () => void
  tone?: ButtonTone
  /** Persistent pressed look for toggled buttons. */
  active?: boolean
  full?: boolean
  style?: CSSProperties
  title?: string
}): ReactElement {
  const [hover, setHover] = useState(false)
  const [down, setDown] = useState(false)
  const [focus, setFocus] = useState(false)
  let background: string
  let color: string
  let border: string
  if (tone === 'primary') {
    background = down ? VW.blueActive : hover ? VW.blueHover : VW.blue
    color = '#ffffff'
    border = 'transparent'
  } else if (tone === 'danger') {
    background = hover || down ? `color-mix(in srgb, ${VW.orange} 16%, ${VW.tile})` : VW.tile
    color = hover || down ? VW.orange : VW.muted
    border = hover || down ? VW.orange : VW.border
  } else {
    background = down ? VW.tileActive : active ? `color-mix(in srgb, ${VW.blue} 18%, ${VW.tile})` : hover ? VW.tileHover : VW.tile
    color = active || hover ? VW.ink : VW.muted
    border = active ? VW.blue : hover ? VW.borderHover : VW.border
  }
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => { setHover(false); setDown(false) }}
      onMouseDown={() => setDown(true)}
      onMouseUp={() => setDown(false)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
        width: full ? '100%' : undefined,
        padding: '5px 10px', borderRadius: 7, fontSize: 12, lineHeight: 1.4, cursor: 'pointer',
        fontFamily: 'inherit', fontVariantNumeric: 'tabular-nums', boxSizing: 'border-box',
        background, color, border: `1px solid ${border}`,
        outline: focus ? `2px solid ${VW.blue}` : 'none',
        outlineOffset: 1,
        transition: 'background 0.15s ease, border-color 0.15s ease, color 0.15s ease',
        ...style,
      }}
    >
      {children}
    </button>
  )
}

/** Badge-shaped action button from the reference (.context-badge scale). */
export function MiniButton({ label, onClick, tone = 'default' }: {
  label: ReactNode
  onClick: () => void | Promise<void>
  tone?: ButtonTone
}): ReactElement {
  const [hover, setHover] = useState(false)
  const [down, setDown] = useState(false)
  const [focus, setFocus] = useState(false)
  const danger = tone === 'danger'
  const lit = hover || down
  return (
    <button
      type="button"
      onClick={() => void onClick()}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => { setHover(false); setDown(false) }}
      onMouseDown={() => setDown(true)}
      onMouseUp={() => setDown(false)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4,
        border: `1px solid ${danger && lit ? VW.orange : lit ? VW.blue : VW.border}`,
        background: down ? VW.tileActive : lit ? `color-mix(in srgb, ${danger ? VW.orange : VW.blue} 14%, ${VW.tile})` : VW.tile,
        color: danger && lit ? VW.orange : lit ? VW.blue : VW.muted,
        borderRadius: 5, padding: '3px 8px', fontSize: 11, lineHeight: 1.4, cursor: 'pointer',
        fontFamily: 'inherit', fontVariantNumeric: 'tabular-nums',
        outline: focus ? `2px solid ${VW.blue}` : 'none',
        outlineOffset: 1,
        transition: 'background 0.15s ease, border-color 0.15s ease, color 0.15s ease',
      }}
    >
      {label}
    </button>
  )
}

function Segment({ label, selected, onClick }: {
  label: ReactNode
  selected: boolean
  onClick: () => void
}): ReactElement {
  const [hover, setHover] = useState(false)
  const [down, setDown] = useState(false)
  const [focus, setFocus] = useState(false)
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => { setHover(false); setDown(false) }}
      onMouseDown={() => setDown(true)}
      onMouseUp={() => setDown(false)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={{
        border: '1px solid transparent', borderRadius: 6, padding: '4px 12px', fontSize: 12, lineHeight: 1.4,
        cursor: 'pointer', fontFamily: 'inherit',
        background: selected ? (down ? VW.blueActive : hover ? VW.blueHover : VW.blue) : down ? VW.tileActive : hover ? VW.tileHover : 'transparent',
        color: selected ? '#ffffff' : hover ? VW.ink : VW.muted,
        outline: focus ? `2px solid ${VW.blue}` : 'none',
        outlineOffset: 1,
        transition: 'background 0.15s ease, color 0.15s ease',
      }}
    >
      {label}
    </button>
  )
}

/** Segmented control in the reference lc-gran-btn style: selected blue on white. */
export function Segmented<T extends string>({ options, value, onChange, style }: {
  options: readonly { value: T; label: ReactNode }[]
  value: T
  onChange: (value: T) => void
  style?: CSSProperties
}): ReactElement {
  return (
    <div
      style={{
        display: 'inline-flex', gap: 2, padding: 2,
        background: VW.tile, border: `1px solid ${VW.border}`, borderRadius: 8,
        ...style,
      }}
    >
      {options.map(option => (
        <Segment key={option.value} label={option.label} selected={option.value === value} onClick={() => onChange(option.value)} />
      ))}
    </div>
  )
}

/** Full-width list row with hover brighten, pressed state, and optional dot. */
export function ListButton({ children, onClick, selected = false, dot, title, right }: {
  children: ReactNode
  onClick: () => void
  selected?: boolean
  dot?: string
  title?: string
  right?: ReactNode
}): ReactElement {
  const [hover, setHover] = useState(false)
  const [down, setDown] = useState(false)
  const [focus, setFocus] = useState(false)
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => { setHover(false); setDown(false) }}
      onMouseDown={() => setDown(true)}
      onMouseUp={() => setDown(false)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={{
        display: 'flex', width: '100%', alignItems: 'center', gap: 6, textAlign: 'left',
        padding: '5px 8px', borderRadius: 7, fontSize: 12, lineHeight: 1.4, cursor: 'pointer',
        fontFamily: 'inherit', fontVariantNumeric: 'tabular-nums', boxSizing: 'border-box',
        background: selected ? `color-mix(in srgb, ${VW.blue} 15%, ${VW.tile})` : down ? VW.tileActive : hover ? VW.tileHover : 'transparent',
        border: `1px solid ${selected ? VW.blue : hover || down ? VW.borderHover : VW.border}`,
        color: selected || hover ? VW.ink : VW.muted,
        outline: focus ? `2px solid ${VW.blue}` : 'none',
        outlineOffset: 1,
        transition: 'background 0.15s ease, border-color 0.15s ease, color 0.15s ease',
      }}
    >
      {dot !== undefined && <span aria-hidden style={{ width: 6, height: 6, flex: 'none', borderRadius: '50%', background: dot }} />}
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{children}</span>
      {right}
    </button>
  )
}

/** Compact badge from the reference (.context-badge): tile fill, tinted border. */
export function Badge({ color, children, style }: {
  color?: string
  children: ReactNode
  style?: CSSProperties
}): ReactElement {
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4,
        color: color ?? VW.dim,
        padding: '1px 6px', fontSize: 11, lineHeight: 1.4,
        border: `1px solid ${color === undefined ? VW.border : `color-mix(in srgb, ${color} 40%, ${VW.border})`}`,
        borderRadius: 5, background: VW.tile,
        fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {children}
    </span>
  )
}

type MiniIconPattern = 'bars' | 'rows' | 'ring' | 'dot' | 'grid'

function MiniIcon({ color, pattern }: { color: string; pattern: MiniIconPattern }): ReactElement {
  const backgrounds: Record<MiniIconPattern, string> = {
    bars: `linear-gradient(${color},${color}) 2px 6px/1px 4px no-repeat, linear-gradient(${color},${color}) 5px 4px/1px 6px no-repeat, linear-gradient(${color},${color}) 8px 2px/1px 8px no-repeat`,
    rows: `repeating-linear-gradient(${color} 0 1px, transparent 1px 3px) center/6px 7px no-repeat`,
    ring: 'none',
    dot: `radial-gradient(circle, ${color} 0 2px, transparent 2px)`,
    grid: `linear-gradient(${color},${color}) center/1px 100% no-repeat, repeating-linear-gradient(${color} 0 1px, transparent 1px 4px)`,
  }
  return (
    <span
      aria-hidden
      style={{
        width: 12, height: 12, flex: 'none',
        border: `1px solid ${color}`,
        borderRadius: pattern === 'ring' ? '50%' : 3,
        background: backgrounds[pattern],
      }}
    />
  )
}

/** Panel section heading: color dot, mini icon, and reference title type. */
export function SectionTitle({ color, icon = 'bars', children, hint }: {
  color: string
  icon?: MiniIconPattern
  children: ReactNode
  hint?: ReactNode
}): ReactElement {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      <span aria-hidden style={{ width: 6, height: 6, flex: 'none', borderRadius: '50%', background: color }} />
      <MiniIcon color={color} pattern={icon} />
      <span style={{ color: VW.ink, fontSize: 14, fontWeight: 650 }}>{children}</span>
      {hint !== undefined && <span style={{ color: VW.dim, fontSize: 11, marginLeft: 'auto' }}>{hint}</span>}
    </div>
  )
}

export function PagesPanel({ t, pages, current, onSelect, onAdd }: {
  t: (key: string) => string
  pages: Page[]
  current: number
  onSelect: (index: number) => void
  onAdd: () => void
}): ReactElement {
  return (
    <div style={{ background: VW.surface, border: `1px solid ${VW.border}`, borderRadius: 10, padding: '7px 8px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <SectionTitle color={VW.teal} icon="grid">{t('builder.pages')}</SectionTitle>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {pages.map((page, index) => (
          <ListButton
            key={page.id}
            selected={current === index}
            onClick={() => onSelect(index)}
          >
            {page.name}
          </ListButton>
        ))}
      </div>
      <SmallButton onClick={onAdd} full>{t('builder.addPage')}</SmallButton>
    </div>
  )
}

export function BlockPropsPanel({ t, lang, block, onUpdate }: {
  t: (key: string) => string
  lang: Lang
  block: Block
  onUpdate: (patch: Partial<Block>) => void
}): ReactElement {
  const definition = registry.get(block.componentId)
  const kind = definition?.kind ?? block.componentId.split('.')[0] ?? ''
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <SectionTitle color={VW.blue} icon="bars">{t('builder.props')}</SectionTitle>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ color: VW.muted, fontSize: 11 }}>{t('builder.title')}</span>
        <TextField value={block.title ?? ''} onChange={event => onUpdate({ title: event.target.value })} />
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <Badge color={kindColor(kind)}>{definition === undefined ? block.componentId : text(definition.name, lang)}</Badge>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ color: VW.muted, fontSize: 11 }}>{t('builder.width')} (1-12)</span>
          <TextField type="number" min={1} max={12} value={block.w} onChange={event => onUpdate({ w: Number(event.target.value) })} />
        </label>
        <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ color: VW.muted, fontSize: 11 }}>{t('builder.height')}</span>
          <TextField type="number" min={1} max={24} value={block.h} onChange={event => onUpdate({ h: Number(event.target.value) })} />
        </label>
      </div>
    </div>
  )
}

export function DataBindingPanel({ lang, t, block, sources, onUpdate }: {
  lang: Lang
  t: (key: string) => string
  block: Block
  sources: DataSource[]
  onUpdate: (binding: DataBinding) => void
}): ReactElement {
  const source = sources.find(entry => entry.id === block.binding.sourceId)
  const fields = [...new Set([...(source?.fields ?? []), ...(source?.rows.flatMap(row => Object.keys(row)) ?? [])])]
  const definition = registry.get(block.componentId)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <SectionTitle color={VW.amber} icon="rows">{t('builder.dataSource')}</SectionTitle>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <SelectField
          aria-label={t('builder.dataSource')}
          value={block.binding.sourceId}
          onChange={event => onUpdate({ ...block.binding, sourceId: event.target.value })}
        >
          {sources.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </SelectField>
      </label>
      {definition?.fields.map(role => (
        <label key={role.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ color: VW.muted, fontSize: 11 }}>{text(role.label, lang)}{role.required ? ' *' : ''}</span>
          <SelectField
            value={block.binding.mapping[role.key] ?? ''}
            onChange={event => onUpdate({ ...block.binding, mapping: { ...block.binding.mapping, [role.key]: event.target.value === '' ? undefined : event.target.value } })}
          >
            <option value="">—</option>
            {block.binding.mapping[role.key] && !fields.includes(block.binding.mapping[role.key]!) &&
              <option value={block.binding.mapping[role.key]}>{block.binding.mapping[role.key]}</option>}
            {fields.map(field => <option key={field} value={field}>{field}</option>)}
          </SelectField>
        </label>
      ))}
      <SectionTitle color={VW.amber} icon="grid">数据处理</SectionTitle>
      {block.binding.transforms.map((step, index) => (
        <div key={index} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <code style={{ color: VW.dim, fontSize: 10, flex: 1, overflowWrap: 'anywhere' }}>{JSON.stringify(step)}</code>
          <MiniButton tone="danger" label="✕" onClick={() => onUpdate({ ...block.binding, transforms: block.binding.transforms.filter((_, i) => i !== index) })} />
        </div>
      ))}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(['sort', 'filter', 'limit', 'aggregate', 'ratio'] as const).map(op => (
          <MiniButton
            key={op}
            label={`+ ${op}`}
            onClick={() => onUpdate({ ...block.binding, transforms: [...block.binding.transforms, transformFor(op, fields[0] ?? 'value')] })}
          />
        ))}
      </div>
    </div>
  )
}

function transformFor(op: 'sort' | 'filter' | 'limit' | 'aggregate' | 'ratio', field: string): TransformOp {
  switch (op) {
    case 'sort':
      return { op: 'sort', field, order: 'desc' }
    case 'filter':
      return { op: 'filter', field, equals: '' }
    case 'limit':
      return { op: 'limit', count: 10 }
    case 'aggregate':
      return { op: 'aggregate', groupField: field, valueField: field, fn: 'sum' }
    case 'ratio':
      return { op: 'ratio', field, as: 'ratio' }
  }
}

/** Action-kind accent used to tint interaction cards. */
export function actionColor(kind: string): string {
  switch (kind) {
    case 'filter':
      return VW.blue
    case 'selection':
      return VW.teal
    case 'drilldown':
      return VW.amber
    case 'refresh':
      return VW.green
    case 'navigate':
      return VW.purple
    default:
      return VW.dim
  }
}

export function InteractionsPanel({ t, doc, page, onUpdate }: {
  t: (key: string) => string
  doc: WorkbenchDoc
  page: Page | undefined
  onUpdate: (interactions: Interaction[]) => void
}): ReactElement {
  const blocks = page?.blocks ?? []
  const add = (): void => {
    if (blocks.length < 2) return
    onUpdate([...doc.interactions, {
      id: `i-${Date.now().toString(36)}`,
      source: blocks[0].id,
      event: 'selection',
      target: blocks[1].id,
      enabled: true,
      action: { kind: 'filter', field: 'category', valueFrom: 'category' },
    }])
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <SectionTitle color={VW.purple} icon="dot">{t('builder.interactions')}</SectionTitle>
      <div style={{ color: VW.muted, fontSize: 11, lineHeight: 1.6 }}>
        源组件事件 → 目标组件动作。支持 selection / filter / drilldown / navigate 等事件。
      </div>
      {doc.interactions.map(link => {
        const accent = actionColor(link.action.kind)
        return (
          <div
            key={link.id}
            style={{
              border: `1px solid color-mix(in srgb, ${accent} 30%, ${VW.border})`,
              background: `color-mix(in srgb, ${accent} 10%, ${VW.tile})`,
              borderRadius: 8, padding: 8, display: 'flex', flexDirection: 'column', gap: 6,
              transition: 'border-color 0.15s ease, background 0.15s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span aria-hidden style={{ width: 6, height: 6, flex: 'none', borderRadius: '50%', background: accent }} />
              <Badge color={accent}>{link.action.kind}</Badge>
              <span style={{ color: VW.dim, fontSize: 11 }}>{link.event}</span>
              <label style={{ display: 'flex', alignItems: 'center', gap: 4, color: VW.muted, fontSize: 10.5, marginLeft: 'auto', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={link.enabled}
                  style={{ accentColor: VW.blue }}
                  onChange={event => onUpdate(doc.interactions.map(i => (i.id === link.id ? { ...i, enabled: event.target.checked } : i)))}
                />
                on
              </label>
              <MiniButton tone="danger" label="✕" onClick={() => onUpdate(doc.interactions.filter(i => i.id !== link.id))} />
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <SelectField style={{ flex: 1 }} value={link.source} onChange={event => onUpdate(doc.interactions.map(i => (i.id === link.id ? { ...i, source: event.target.value } : i)))}>
                {blocks.map(block => <option key={block.id} value={block.id}>{block.title ?? block.componentId}</option>)}
              </SelectField>
              <SelectField style={{ width: 96, flex: 'none' }} value={link.event} onChange={event => onUpdate(doc.interactions.map(i => (i.id === link.id ? { ...i, event: event.target.value as VizEventType } : i)))}>
                {VIZ_EVENT_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
              </SelectField>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span style={{ color: VW.dim, fontSize: 11 }}>→</span>
              <SelectField style={{ flex: 1 }} value={link.target} onChange={event => onUpdate(doc.interactions.map(i => (i.id === link.id ? { ...i, target: event.target.value } : i)))}>
                {blocks.map(block => <option key={block.id} value={block.id}>{block.title ?? block.componentId}</option>)}
              </SelectField>
              <SelectField style={{ width: 90, flex: 'none' }} value={link.action.kind} onChange={event => {
                const kind = event.target.value
                onUpdate(doc.interactions.map(i => (i.id === link.id
                  ? { ...i, action: kind === 'filter' ? { kind: 'filter', field: 'category', valueFrom: 'category' } : kind === 'drilldown' ? { kind: 'drilldown', dimensionFrom: 'category' } : kind === 'selection' ? { kind: 'selection', valueFrom: 'category' } : kind === 'navigate' ? { kind: 'navigate', pageFrom: 'page' } : { kind: 'refresh' } }
                  : i)))
              }}>
                {['filter', 'selection', 'drilldown', 'refresh', 'navigate'].map(kind => <option key={kind} value={kind}>{kind}</option>)}
              </SelectField>
            </div>
            {link.action.kind === 'filter' && (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <TextField style={{ flex: 1 }} placeholder="field" value={link.action.field} onChange={event => onUpdate(doc.interactions.map(i => (i.id === link.id && i.action.kind === 'filter' ? { ...i, action: { ...i.action, field: event.target.value } } : i)))} />
                <TextField style={{ flex: 1 }} placeholder="valueFrom" value={link.action.valueFrom} onChange={event => onUpdate(doc.interactions.map(i => (i.id === link.id && i.action.kind === 'filter' ? { ...i, action: { ...i.action, valueFrom: event.target.value } } : i)))} />
              </div>
            )}
          </div>
        )
      })}
      <SmallButton onClick={add} full>+ 添加联动</SmallButton>
    </div>
  )
}

function Swatch({ color, selected, onSelect }: {
  color: string
  selected: boolean
  onSelect: () => void
}): ReactElement {
  const [hover, setHover] = useState(false)
  return (
    <button
      type="button"
      aria-label={color}
      onClick={onSelect}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        width: 24, height: 24, borderRadius: 6, cursor: 'pointer', padding: 0,
        border: selected ? `2px solid ${VW.ink}` : hover ? `1px solid ${VW.borderHover}` : `1px solid ${VW.border}`,
        background: color,
        transform: hover ? 'translateY(-1px)' : 'none',
        transition: 'border-color 0.15s ease, transform 0.15s ease',
      }}
    />
  )
}

export function PageSettingsPanel({ t, doc, page, onPage, onTheme }: {
  t: (key: string) => string
  doc: WorkbenchDoc
  page: Page | undefined
  onPage: (mutate: (draft: Page) => Page) => void
  onTheme: (theme: WorkbenchTheme) => void
}): ReactElement {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {page !== undefined && (
        <>
          <SectionTitle color={VW.teal} icon="grid">页面</SectionTitle>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ color: VW.muted, fontSize: 11 }}>页面名称</span>
            <TextField value={page.name} onChange={event => onPage(draft => ({ ...draft, name: event.target.value }))} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ color: VW.muted, fontSize: 11 }}>布局</span>
            <SelectField value={page.layout} onChange={event => onPage(draft => ({ ...draft, layout: event.target.value as 'grid' | 'rows' }))}>
              <option value="grid">网格（12 列）</option>
              <option value="rows">纵向单列</option>
            </SelectField>
          </label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <SectionTitle color={VW.pink} icon="rows">{t('builder.filters')}</SectionTitle>
            {page.filters.map((filter, index) => (
              <div key={filter.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <TextField style={{ flex: 1 }} value={filter.label} onChange={event => onPage(draft => ({ ...draft, filters: draft.filters.map((f, i) => (i === index ? { ...f, label: event.target.value } : f)) }))} />
                <TextField style={{ flex: 1 }} placeholder="field" value={filter.field} onChange={event => onPage(draft => ({ ...draft, filters: draft.filters.map((f, i) => (i === index ? { ...f, field: event.target.value } : f)) }))} />
                <MiniButton tone="danger" label="✕" onClick={() => onPage(draft => ({ ...draft, filters: draft.filters.filter((_, i) => i !== index) }))} />
              </div>
            ))}
            <SmallButton
              full
              onClick={() => onPage(draft => ({ ...draft, filters: [...draft.filters, { id: `f-${Date.now().toString(36)}`, label: '筛选', field: 'category', options: [] }] }))}
            >+ 添加筛选</SmallButton>
          </div>
        </>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <SectionTitle color={VW.green} icon="ring">{t('builder.theme')}</SectionTitle>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <SelectField style={{ flex: 1 }} value={doc.theme.mode} onChange={event => onTheme({ ...doc.theme, mode: event.target.value as 'dark' | 'light' })}>
            <option value="dark">深色</option>
            <option value="light">浅色</option>
          </SelectField>
          <TextField
            type="color"
            value={doc.theme.accent}
            onChange={event => onTheme({ ...doc.theme, accent: event.target.value })}
            style={{ width: 42, height: 30, flex: 'none', padding: 2 }}
          />
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[VW.blue, VW.teal, VW.green, VW.amber, VW.orange, VW.purple].map(color => (
            <Swatch key={color} color={color} selected={doc.theme.accent === color} onSelect={() => onTheme({ ...doc.theme, accent: color })} />
          ))}
        </div>
      </div>
    </div>
  )
}
