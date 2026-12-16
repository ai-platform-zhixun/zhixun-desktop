import { useMemo, useState, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import type { Block, WorkbenchDoc } from '../../shared/types'
import type { FilterStore } from '../runtime/eventBus'
import { queryBlock } from '../../shared/datasetQuery'
import { sampleDatasetCatalog } from '../../shared/sampleDatasets'
import { stringify } from '../../shared/transforms'

export interface EvidenceRequest {
  blockId: string
  category?: string
  requestId?: string
}

export function WorkspaceData({ doc, selected, filters, t, onImport, category, onAddSampleDataset }: {
  doc: WorkbenchDoc
  selected?: Block
  filters: FilterStore
  t: (key: string) => string
  onImport: (file: File) => Promise<void>
  onAddSampleDataset?: (id: string) => string
  category?: string
}): ReactElement {
  const [sourceId, setSourceId] = useState('')
  const [sampleId, setSampleId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [limit, setLimit] = useState(50)
  const [offset, setOffset] = useState(0)
  const [group, setGroup] = useState(category)
  const sources = doc.dataSources
  const source = sources.find(item => item.id === sourceId)
    ?? sources.find(item => item.id === selected?.binding.sourceId) ?? sources[0]
  const active = source?.id === selected?.binding.sourceId ? selected : undefined
  const filter = useSyncExternalStore(
    listener => filters.subscribe(listener),
    () => filters.of(active?.id ?? '*'),
    () => filters.of(active?.id ?? '*'),
  )
  const result = useMemo(() => {
    if (!source) return
    const block: Block = active ?? {
      id: '*', componentId: 'ui.table', binding: { sourceId: source.id, mapping: {}, transforms: [] },
      x: 0, y: 0, w: 1, h: 1, props: {}, style: {},
    }
    const query = (start: number) => queryBlock(doc, block, filter, { category: group, offset: start, limit })
    const page = query(offset)
    return offset && page.total <= offset ? query(0) : page
  }, [doc, active, source, filter, group, offset, limit])
  const snapshot = result?.snapshot
  const start = result && offset < result.total ? offset : 0
  const fields = snapshot?.fields ?? []
  const groupField = result?.mapping.category
  const categories = groupField ? [...new Set(result?.rows.map(row => stringify(row[groupField])))] : []
  const formula = snapshot?.transforms.find(step => step.op === 'ratioOfSums' || step.op === 'ratio')
  const scope = snapshot?.transforms.flatMap(step => step.op === 'filter' ? [step.field + '=' + step.equals]
    : step.op === 'timeRange' ? [step.field + ' ' + (step.from || '') + ' 至 ' + (step.to || '')] : []) ?? []
  for (const [field, value] of Object.entries(result?.filters ?? {})) {
    if (value != null && value !== '') scope.push(field + '=' + (typeof value === 'object' ? JSON.stringify(value) : String(value)))
  }
  return (
    <div className="vw-dataset vw-col">
      <div className="vw-dataset-tools">
        {source && <select className="vw-select" aria-label={t('builder.dataSource')} value={source.id} style={{ maxWidth: '100%' }}
          onChange={event => { setSourceId(event.target.value); setGroup(undefined); setOffset(0) }}>
          {sources.map(item => <option key={item.id} value={item.id}>{item.id === source.id && active && snapshot?.status === 'sample'
            ? snapshot.name + ' · 效果示意' : item.name}</option>)}
        </select>}
        {groupField && (categories.length > 0 || group) && <select className="vw-select" value={group ?? ''} aria-label="查看分组明细"
          onChange={event => { setGroup(event.target.value || undefined); setOffset(0) }}>
          <option value="">全部分组</option>
          {[...new Set([...categories, ...(group ? [group] : [])])].filter(Boolean).map(name => <option key={name}>{name}</option>)}
        </select>}
        <label className="vw-btn vw-btn-ghost vw-dataset-import">
          {t(busy ? 'workspace.importing' : 'workspace.import')}
          <input type="file" accept=".csv,.xlsx,.json" disabled={busy} aria-label={t('workspace.import')} onChange={event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file === undefined) return
            setBusy(true)
            setError(undefined)
            void onImport(file).then(() => { setSourceId(''); setOffset(0); setGroup(undefined) }, cause => {
              setError(cause instanceof Error ? cause.message : String(cause))
            }).finally(() => setBusy(false))
          }} />
        </label>
      </div>
      {onAddSampleDataset && <div className="vw-dataset-tools">
        <select className="vw-select" aria-label={t('workspace.sampleDatasets')} value={sampleId}
          onChange={event => setSampleId(event.target.value)}>
          <option value="">{t('workspace.sampleDatasets')}</option>
          {sampleDatasetCatalog.map(item => <option key={item.id} value={item.id}>{item.name} · {item.grain}</option>)}
        </select>
        <button type="button" className="vw-btn vw-btn-ghost" disabled={!sampleId} onClick={() => {
          try {
            setSourceId(onAddSampleDataset(sampleId))
            setGroup(undefined)
            setOffset(0)
            setError(undefined)
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : String(cause))
          }
        }}>{t('workspace.addSampleDataset')}</button>
      </div>}
      {error && <div role="alert" className="vw-alert">{error}</div>}
      {result && snapshot ? <>
        <div className="vw-dataset-count" style={{ overflowWrap: 'anywhere' }}>
          {snapshot.name} · {snapshot.version} · {snapshot.grain}
          {snapshot.status === 'sample' && ' · 效果示意，仅供排版'}
          {scope.length > 0 && ' · ' + scope.join('、')}
        </div>
        {result.diagnostics.length > 0 && <div role="status">{result.diagnostics.join('、')}</div>}
        {formula && result.evidence.length > 0 && <div className="vw-dataset-evidence vw-dataset-tools" style={{ fontVariantNumeric: 'tabular-nums' }}>
          <span>{formula.as} · {formula.op === 'ratioOfSums' ? formula.numerator + '合计 / ' + formula.denominator + '合计' : formula.field + '占比'}</span>
          {result.evidence.map((item, index) => <button className="vw-btn vw-btn-ghost" type="button" key={index}
            onClick={() => { setGroup(item.category); setOffset(0) }}>
            {item.category} {item.value === null ? '不可计算' : item.numerator + ' / ' + item.denominator + ' = ' + (item.value * 100).toFixed(2) + '%'}
          </button>)}
        </div>}
        <div className="vw-dataset-tools">
          <span className="vw-dataset-count">{result.details.length} / {result.total} {t('workspace.records')} · 数据集共 {snapshot.rows.length} 条</span>
          <select className="vw-select" aria-label="每页记录数" value={limit} onChange={event => { setLimit(Number(event.target.value)); setOffset(0) }}>
            {[1, 10, 50, 200].map(size => <option key={size} value={size}>{size} 条/页</option>)}
          </select>
          {result.truncated && <>
            <button className="vw-btn vw-btn-ghost" type="button" disabled={!start} onClick={() => setOffset(Math.max(0, start - limit))}>上一页</button>
            <span>{1 + Math.floor(start / limit)} / {Math.ceil(result.total / limit)}</span>
            <button className="vw-btn vw-btn-ghost" type="button" disabled={start + limit >= result.total} onClick={() => setOffset(start + limit)}>下一页</button>
          </>}
        </div>
        <div className="vw-dataset-grid" tabIndex={0} aria-label={snapshot.name}>
          <table>
            <thead><tr>{fields.map(field => <th key={field.fieldId}>{field.label}{field.unit && '（' + field.unit + '）'}</th>)}</tr></thead>
            <tbody>{result.details.map((row, index) => <tr key={index}>
              {fields.map(({ fieldId }) => <td key={fieldId} title={String(row[fieldId] ?? '')}>{String(row[fieldId] ?? '—')}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </> : <p className="vw-dataset-count">{t('workspace.noData')}</p>}
    </div>
  )
}
