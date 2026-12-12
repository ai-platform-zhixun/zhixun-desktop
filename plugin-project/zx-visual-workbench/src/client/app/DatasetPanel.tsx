import { useState, useSyncExternalStore, type ReactElement } from 'react'
import type { Block, DataBinding, DataSource, Page, TransformOp, WorkbenchDoc } from '../../shared/types'
import { datasetSnapshot, sourceSnapshot } from '../../shared/datasetSnapshot'
import { previewDatasetChange } from '../../shared/datasetBinding'
import { validateCanvasLink } from '../../shared/canvasOperations'
import { registry } from '../registry'
import type { FilterStore } from '../runtime/eventBus'
import type { Lang } from '../i18n'
import { recommendComponentBinding } from './componentRecommendations'

function suggest(block: Block, source: DataSource): DataBinding {
  const definition = registry.get(block.componentId)
  const old = block.binding
  const pick = definition && (old.pending || !Object.values(old.mapping).some(Boolean))
    ? recommendComponentBinding(definition, [source], source.id) : undefined
  return { sourceId: source.id, mapping: pick?.mapping ?? old.mapping, transforms: old.transforms }
}

const labels = {
  sort: '排序', filter: '筛选', limit: '限制条数', aggregate: '分组汇总', ratio: '占比', ratioOfSums: '合计之比',
  dateBucket: '日期分组', timeRange: '时间范围', fill: '缺失值', format: '显示格式',
}

function TransformEditor({ step, fields, change, remove }: {
  step: TransformOp; fields: string[]; change: (value: TransformOp) => void; remove: () => void
}): ReactElement {
  const field = (label: string, key: string, value?: string, optional = false) => (
    <label className="vw-col">{label}
      <select className="vw-select" value={value ?? ''} onChange={event => change({ ...step, [key]: event.target.value || undefined })}>
        {optional && <option value="">全部记录</option>}
        {[...new Set([...(value ? [value] : []), ...fields])].map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
  )
  return <div className="vw-col" style={{ borderTop: '1px solid var(--vw-border)', paddingTop: 8 }}>
    <div className="vw-dataset-tools"><strong>{labels[step.op]}</strong>
      <button type="button" className="vw-btn vw-btn-ghost" onClick={remove}>移除</button>
    </div>
    {'field' in step && field('字段', 'field', step.field)}
    {step.op === 'sort' && <select className="vw-select" aria-label="排序方向" value={step.order}
      onChange={event => change({ ...step, order: event.target.value === 'asc' ? 'asc' : 'desc' })}>
      <option value="desc">从高到低</option><option value="asc">从低到高</option>
    </select>}
    {step.op === 'filter' && <input className="vw-input" aria-label="等于" value={step.equals}
      onChange={event => change({ ...step, equals: event.target.value })} />}
    {step.op === 'limit' && <input type="number" min={1} aria-label="条数" className="vw-input" value={step.count}
      onChange={event => change({ ...step, count: Math.max(1, Math.floor(Number(event.target.value))) })} />}
    {step.op === 'aggregate' && <>
      {field('分组', 'groupField', step.groupField)}
      {field('数值', 'valueField', step.valueField)}
      <select className="vw-select" aria-label="汇总方式" value={step.fn} onChange={event => change({ ...step, fn: event.target.value as typeof step.fn })}>
        <option value="sum">求和</option><option value="avg">平均</option><option value="count">计数</option>
        <option value="countDistinct">去重计数</option><option value="min">最小值</option><option value="max">最大值</option>
      </select>
    </>}
    {step.op === 'ratioOfSums' && <>
      {field('分组', 'groupField', step.groupField, true)}
      {field('分子合计', 'numerator', step.numerator)}
      {field('分母合计', 'denominator', step.denominator)}
    </>}
    {step.op === 'timeRange' && <span>{step.from} 至 {step.to}</span>}
    {step.op === 'dateBucket' && <span>{step.unit}</span>}
    {step.op === 'fill' && <span>{step.value}</span>}
    {step.op === 'format' && <span>{step.pattern}</span>}
    {'as' in step && step.as && <span>结果字段 · {step.as}</span>}
  </div>
}

interface PanelProps {
  doc: WorkbenchDoc
  page: Page
  block: Block
  selected: Set<string>
  filters: FilterStore
  initialSource?: string
  lang: Lang
  onApply: (bindings: Map<string, DataBinding>) => void
  onInspect: () => void
}

export function DataBindingPanel({ doc, page, block, selected, filters, initialSource, lang, onApply, onInspect }: PanelProps): ReactElement {
  const [scope, setScope] = useState(selected.size > 1 ? 'selection' : 'single')
  const [draft, setDraft] = useState<{ base: WorkbenchDoc; binding: DataBinding } | undefined>(() => {
    const source = doc.dataSources.find(item => item.id === initialSource)
    return source ? { base: doc, binding: suggest(block, source) } : undefined
  })
  useSyncExternalStore(listener => filters.subscribe(listener), () => filters.version(), () => 0)
  const binding = draft?.binding ?? block.binding
  const source = doc.dataSources.find(item => item.id === binding.sourceId)
  const current = datasetSnapshot(doc, block)
  const snapshot = source && sourceSnapshot(doc, source)
  const definition = registry.get(block.componentId)
  const update = (value: DataBinding) => setDraft({ base: draft?.base ?? doc, binding: value })
  const targets = scope === 'single' ? [block] : page.blocks.filter(item => (scope === 'page' || selected.has(item.id))
    && !registry.get(item.componentId)?.dataOptional)
  const overrides = new Map(targets.map(item => [item.id, item === block ? binding : source ? suggest(item, source) : item.binding]))
  const trial = draft && source ? previewDatasetChange(doc, targets, source, { overrides, filters: id => filters.of(id) }) : []
  for (const item of trial) {
    const meta = registry.get(item.block.componentId)
    if (!meta) item.issues.push('组件不可用')
    for (const role of meta?.fields ?? []) {
      if (role.required && !item.binding.mapping[role.key]) item.issues.push('缺少' + role.label[lang])
    }
  }
  // Removing one incompatible binding may invalidate another edge of the same chain.
  let valid = trial.filter(item => !item.issues.length)
  while (valid.length) {
    const changes = new Map(valid.map(entry => [entry.block.id, entry]))
    const proposed = { ...doc, pages: doc.pages.map(item => item !== page ? item : { ...item, blocks: item.blocks.map(card => {
      const changed = changes.get(card.id)
      return changed ? { ...card, binding: changed.binding } : card
    }) }) }
    for (const link of doc.interactions) {
      if (!link.enabled || !(changes.has(link.source) || changes.has(link.target))) continue
      const issue = validateCanvasLink(proposed, link, registry.all())
      if (issue) {
        changes.get(link.source)?.issues.push(issue)
        changes.get(link.target)?.issues.push(issue)
      }
    }
    valid = valid.filter(item => !item.issues.length)
    if (valid.length === changes.size) break
  }
  const fields = snapshot?.fields.map(field => field.fieldId) ?? []
  const outputs = [...new Set([...fields, ...binding.transforms.flatMap(step => 'as' in step && step.as ? [step.as] : [])])]
  const add = (op: 'sort' | 'filter' | 'limit' | 'ratioOfSums' | 'ratio' | 'aggregate') => {
    const category = binding.mapping.category ?? fields[0]
    const numbers = snapshot?.fields.filter(field => field.type === 'number').map(field => field.fieldId) ?? []
    const value = binding.mapping.value ?? numbers[0] ?? fields[0]
    const transforms = [...binding.transforms]
    if (op === 'sort') transforms.push({ op, field: value, order: 'desc' })
    if (op === 'filter') transforms.unshift({ op, field: category, equals: '' })
    if (op === 'limit') transforms.push({ op, count: 10 })
    if (op === 'aggregate') transforms.push({ op, groupField: category, valueField: value, fn: 'sum' })
    if (op === 'ratio' || op === 'ratioOfSums') {
      let as = labels[op]
      while (outputs.includes(as)) as += '值'
      const step: TransformOp = op === 'ratio' ? { op, field: value, as }
        : { op, groupField: binding.mapping.category, numerator: numbers[0] ?? value, denominator: numbers[1] ?? value, as }
      const order = transforms.findIndex(entry => entry.op === 'sort' || entry.op === 'limit')
      transforms.splice(order < 0 ? transforms.length : order, 0, step)
      update({ ...binding, mapping: { ...binding.mapping, value: as }, transforms })
      return
    }
    update({ ...binding, transforms })
  }
  return <div className="vw-col" style={{ overflowWrap: 'anywhere', lineHeight: 1.6 }}>
    <div className="vw-dataset-tools">
      <strong>{current.status === 'sample' ? '效果示意' : current.name}</strong>
      <button type="button" className="vw-btn vw-btn-ghost" onClick={onInspect}>查看依据</button>
    </div>
    <label className="vw-col">应用范围
      <select className="vw-select" value={scope} onChange={event => { setScope(event.target.value); update(binding) }}>
        <option value="single">当前组件</option>
        {selected.size > 1 && <option value="selection">已选组件</option>}
        <option value="page">本页数据组件</option>
      </select>
    </label>
    <label className="vw-col">数据集
      <select className="vw-select" value={binding.sourceId} onChange={event => {
        const next = doc.dataSources.find(item => item.id === event.target.value)
        if (next) update(suggest(block, next))
      }}>
        {doc.dataSources.map(item => <option key={item.id} value={item.id} disabled={item.classification === 'pending'}>
          {item.name}{item.dataset && ' · ' + item.dataset.version}{item.classification === 'sample' && ' · 示意'}
        </option>)}
      </select>
    </label>
    {snapshot && <span className="vw-dataset-count">{snapshot.version} · {snapshot.rows.length} 条 · {snapshot.grain}</span>}
    {draft && <div className="vw-col" role="status">
      <strong>试算 · {trial.length} 个组件</strong>
      {trial.map(item => <div key={item.block.id}>{item.block.title || item.block.componentId} · {item.issues.length
        ? item.issues.join('、') : item.before + ' → ' + item.after + ' · ' + item.binding.transforms.length + ' 条规则'}</div>)}
      {draft.base !== doc && <span>画布已更改，请取消后重新试算。</span>}
      <div className="vw-dataset-tools">
        <button type="button" className="vw-btn vw-btn-primary" disabled={valid.length === 0 || draft.base !== doc || trial.length > 24}
          onClick={() => { onApply(new Map(valid.map(item => [item.block.id, item.binding]))); setDraft(undefined) }}>
          {valid.length === trial.length ? '应用绑定' : '仅应用兼容的 ' + valid.length + ' 项'}
        </button>
        <button type="button" className="vw-btn vw-btn-ghost" onClick={() => setDraft(undefined)}>取消</button>
      </div>
      {trial.length > 24 && <span>一次最多调整 24 个组件，请缩小范围。</span>}
    </div>}
    {scope === 'single' && <>
      {definition?.fields.map(role => {
        const value = binding.mapping[role.key] ?? ''
        const choices = [...new Set([...(value ? [value] : []), ...outputs, ...(role.key === 'value' ? snapshot?.metrics.map(item => item.metricId) ?? [] : [])])]
        return <label className="vw-col" key={role.key}>{role.label[lang]}{role.required && ' *'}
          <select className="vw-select" value={value} onChange={event => update({ ...binding, mapping: {
            ...binding.mapping, [role.key]: event.target.value || undefined,
          } })}>
            <option value="">—</option>
            {choices.map(key => <option key={key} value={key}>{snapshot?.metrics.find(item => item.metricId === key)?.label
              ?? snapshot?.fields.find(field => field.fieldId === key)?.label ?? key}</option>)}
          </select>
        </label>
      })}
      {binding.transforms.map((step, index) => <TransformEditor key={index} step={step} fields={outputs}
        change={next => update({ ...binding, transforms: binding.transforms.map((entry, i) => i === index ? next : entry) })}
        remove={() => update({ ...binding, transforms: binding.transforms.filter((_, i) => i !== index) })} />)}
      {fields.length > 0 && <div className="vw-dataset-tools">
        {(['sort', 'filter', 'limit', 'aggregate', 'ratio', 'ratioOfSums'] as const).map(op =>
          <button type="button" className="vw-btn vw-btn-ghost" key={op} onClick={() => add(op)}>+ {labels[op]}</button>)}
      </div>}
    </>}
  </div>
}
