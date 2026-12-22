/**
 * Generic schema-driven form used by the config, style, and event panels.
 * Renders SchemaNode declarations into dark-theme controls and reports values.
 */

import type { ReactElement } from 'react'
import type { LocalText, SchemaNode } from '../../shared/schema'
import { schemaDefault, schemaMerge } from '../../shared/schema'

export interface SchemaFormProps {
  schema: SchemaNode
  value: Record<string, unknown>
  lang: 'zh' | 'en'
  onChange: (value: Record<string, unknown>) => void
}

export function SchemaForm({ schema, value, lang, onChange }: SchemaFormProps): ReactElement {
  if (schema.type !== 'object') return <span />
  return (
    <div className="vw-form">
      {Object.entries(schema.properties).map(([key, node]) => (
        <Field key={key} label={node.title === undefined ? key : text(node.title, lang)} hint={node.description === undefined ? undefined : text(node.description, lang)}>
          <NodeInput
            node={node}
            value={value[key] ?? schemaDefault(node)}
            lang={lang}
            onChange={next => {
              const merged = { ...value, [key]: next }
              onChange(schemaMerge(schema, merged) as Record<string, unknown>)
            }}
          />
        </Field>
      ))}
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactElement }): ReactElement {
  return (
    <label className="vw-field">
      <span title={hint}>{label}</span>
      {children}
    </label>
  )
}

function NodeInput(props: {
  node: SchemaNode
  value: unknown
  lang: 'zh' | 'en'
  onChange: (value: unknown) => void
}): ReactElement {
  const { node, value, lang } = props
  switch (node.type) {
    case 'string':
      return node.multiline === true
        ? <textarea className="vw-input vw-textarea" value={String(value ?? '')} onChange={event => props.onChange(event.target.value)} />
        : <input className="vw-input" value={String(value ?? '')} placeholder={node.placeholder === undefined ? undefined : text(node.placeholder, lang)} onChange={event => props.onChange(event.target.value)} />
    case 'number':
      return <input className="vw-input" type="number" value={typeof value === 'number' ? value : ''} min={node.min} max={node.max} step={node.step} onChange={event => props.onChange(event.target.value === '' ? undefined : Number(event.target.value))} />
    case 'boolean':
      if (node.labels !== undefined) {
        return (
          <select className="vw-select" value={String(value === true)} onChange={event => props.onChange(event.target.value === 'true')}>
            <option value="false">{text(node.labels.false, lang)}</option>
            <option value="true">{text(node.labels.true, lang)}</option>
          </select>
        )
      }
      return (
        <input
          type="checkbox"
          checked={value === true}
          className="vw-check"
          onChange={event => props.onChange(event.target.checked)}
        />
      )
    case 'enum':
      return (
        <select className="vw-select" value={String(value ?? node.default ?? '')} onChange={event => props.onChange(event.target.value)}>
          {node.options.map(option => <option key={option.value} value={option.value}>{text(option.label, lang)}</option>)}
        </select>
      )
    case 'color': {
      const color = String(value ?? node.default ?? '')
      const fallback = color.match(/,\s*(#[\da-f]{6})\s*\)$/i)?.[1]
      const pickerColor = /^#[\da-f]{6}$/i.test(color) ? color : fallback ?? '#2879ef'
      return (
        <div className="vw-row">
          <input type="color" className="vw-input vw-input-color" value={pickerColor} onChange={event => props.onChange(event.target.value)} />
          <input className="vw-input" value={color} onChange={event => props.onChange(event.target.value)} />
        </div>
      )
    }
    case 'colors':
    case 'string-list':
      return (
        <input
          className="vw-input"
          value={Array.isArray(value) ? (value as string[]).join(', ') : ''}
          placeholder="a, b, c"
          onChange={event => props.onChange(event.target.value.split(/[,，]/u).map(item => item.trim()).filter(item => item !== ''))}
        />
      )
    case 'object':
      return (
        <div className="vw-sub">
          <SchemaForm schema={node} value={(value ?? {}) as Record<string, unknown>} lang={lang} onChange={props.onChange} />
        </div>
      )
  }
}

export function text(local: LocalText, lang: 'zh' | 'en'): string {
  return lang === 'zh' ? local.zh : local.en
}
