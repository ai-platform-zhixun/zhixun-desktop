import { isRecord, schemaMerge, type SchemaNode } from '../../shared/schema'
import type { DraftGeometry } from '../../shared/draftComponentGuidance'
import type { Lang } from '../i18n'
import type { ComponentDefinition } from '../registry/types'

type Setting = { key: string; label: string; node: Exclude<SchemaNode, { type: 'object' }>; value: unknown }

function settingsFor(node: SchemaNode, values: unknown, lang: Lang, prefix = '', parentLabels: string[] = []): Setting[] {
  if (node.type !== 'object') {
    return [{ key: prefix, label: [...parentLabels, node.title[lang]].join(' / '), node, value: values }]
  }
  const source = isRecord(values) ? values : {}
  const labels = node.title ? [...parentLabels, node.title[lang]] : parentLabels
  return Object.entries(node.properties).flatMap(([key, child]) =>
    settingsFor(child, source[key], lang, prefix ? `${prefix}.${key}` : key, labels))
}

function settingValue(setting: Setting, lang: Lang): string {
  const { node, value } = setting
  if (value === undefined) return lang === 'zh' ? '未设置' : 'Unset'
  if (node.type === 'enum') return node.options.find(option => option.value === value)?.label[lang] ?? String(value)
  if (typeof value === 'boolean') return node.type === 'boolean' && node.labels
    ? node.labels[value ? 'true' : 'false'][lang] : value ? (lang === 'zh' ? '开启' : 'On') : (lang === 'zh' ? '关闭' : 'Off')
  if (Array.isArray(value)) return value.length ? value.join(lang === 'zh' ? '、' : ', ') : (lang === 'zh' ? '空' : 'Empty')
  if (value === '') return lang === 'zh' ? '空' : 'Empty'
  if (node.type === 'color' && String(value).startsWith('var(')) return lang === 'zh' ? '随主题' : 'Theme color'
  return String(value)
}

const typeNames = {
  string: { zh: '文本', en: 'Text' }, number: { zh: '数值', en: 'Number' }, boolean: { zh: '开关', en: 'Toggle' },
  enum: { zh: '选项', en: 'Option' }, color: { zh: '颜色', en: 'Color' },
  colors: { zh: '配色', en: 'Palette' }, 'string-list': { zh: '文本列表', en: 'Text list' },
}

function settingRule({ node }: Setting, lang: Lang): string {
  if (node.type === 'enum') return node.options.map(option => option.label[lang]).join(lang === 'zh' ? '、' : ', ')
  if (node.type === 'number') {
    const bounds = [node.min === undefined ? '' : `≥ ${node.min}`, node.max === undefined ? '' : `≤ ${node.max}`].filter(Boolean)
    return [...bounds, node.unit ?? ''].filter(Boolean).join(' · ')
  }
  if (node.type === 'string' && node.maxLength !== undefined) return lang === 'zh'
    ? `最多 ${node.maxLength} 字符` : `Up to ${node.maxLength} characters`
  return ''
}

export function activePresetSettings(definition: ComponentDefinition<unknown>, props: Record<string, unknown>, lang: Lang): string[] {
  const defaults = settingsFor(definition.propsSchema, schemaMerge(definition.propsSchema, {}), lang)
  const active = settingsFor(definition.propsSchema, schemaMerge(definition.propsSchema, props), lang)
  return active.filter((setting, index) => JSON.stringify(setting.value) !== JSON.stringify(defaults[index]?.value))
    .map(setting => `${setting.label} · ${settingValue(setting, lang)}`)
}

function SettingsTable({ title, rows, lang }: { title: string; rows: Setting[]; lang: Lang }) {
  if (!rows.length) return null
  return <table className="vw-gallery-settings-table">
    <caption>{title}</caption>
    <thead><tr><th scope="col">{lang === 'zh' ? '设置' : 'Setting'}</th>
      <th scope="col">{lang === 'zh' ? '当前预设值' : 'Preset value'}</th>
      <th scope="col">{lang === 'zh' ? '类型与约束' : 'Type and constraints'}</th></tr></thead>
    <tbody>{rows.map(setting => <tr key={setting.key}>
      <th scope="row">{setting.label}</th>
      <td>{settingValue(setting, lang)}</td>
      <td>{[typeNames[setting.node.type][lang], settingRule(setting, lang), setting.node.description?.[lang]]
        .filter(Boolean).join(' · ')}</td>
    </tr>)}</tbody>
  </table>
}

export function GalleryComponentReference({ definition, props, geometry, lang }: {
  definition: ComponentDefinition<unknown>
  props: Record<string, unknown>
  geometry: DraftGeometry
  lang: Lang
}) {
  const configuration = settingsFor(definition.propsSchema, schemaMerge(definition.propsSchema, props), lang)
  const appearance = settingsFor(definition.styleSchema, schemaMerge(definition.styleSchema, {}), lang)
  const { minColumns, minRows, preferredColumns, preferredRows } = geometry
  return <details className="vw-gallery-component-reference">
    <summary>{lang === 'zh' ? '配置、尺寸与联动' : 'Settings, size, and linkage'}</summary>
    <p>{lang === 'zh' ? `建议 ${preferredColumns} 列 × ${preferredRows} 行，最小 ${minColumns} 列 × ${minRows} 行。`
      : `Recommended ${preferredColumns} columns × ${preferredRows} rows. Minimum ${minColumns} columns × ${minRows} rows.`}</p>
    <SettingsTable title={lang === 'zh' ? '属性' : 'Properties'} rows={configuration} lang={lang} />
    <SettingsTable title={lang === 'zh' ? '样式' : 'Appearance'} rows={appearance} lang={lang} />
    {definition.events.length > 0 && <table className="vw-gallery-settings-table">
      <caption>{lang === 'zh' ? '可用联动事件' : 'Linkage events'}</caption>
      <thead><tr><th scope="col">{lang === 'zh' ? '动作' : 'Action'}</th>
        <th scope="col">{lang === 'zh' ? '传出字段' : 'Emitted fields'}</th></tr></thead>
      <tbody>{definition.events.map(event => <tr key={event.type}><th scope="row">{event.label[lang]}</th>
        <td><code>{event.payload}</code></td></tr>)}</tbody>
    </table>}
  </details>
}
