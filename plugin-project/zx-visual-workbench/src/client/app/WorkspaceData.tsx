import { useState, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import type { Block, DataSource } from '../../shared/types'
import type { FilterStore } from '../runtime/eventBus'
import { bindRows } from '../../shared/transforms'

export function WorkspaceData({ sources, selected, filters, t, onImport }: {
  sources: DataSource[]
  selected?: Block
  filters: FilterStore
  t: (key: string) => string
  onImport: (file: File) => Promise<void>
}): ReactElement {
  const [sourceId, setSourceId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const source = sources.find(item => item.id === sourceId)
    ?? sources.find(item => item.id === selected?.binding.sourceId) ?? sources[0]
  const filter = useSyncExternalStore(
    listener => filters.subscribe(listener),
    () => filters.of(selected?.id ?? '*'),
    () => filters.of(selected?.id ?? '*'),
  )
  const fields = source?.fields ?? Array.from(new Set(source?.rows.flatMap(row => Object.keys(row))))
  const binding = source?.id === selected?.binding.sourceId ? selected?.binding : undefined
  const rowFilter = Object.fromEntries(Object.entries(filter).flatMap(([key, value]) => {
    if (key.startsWith('__')) return []
    const field = fields.includes(key) ? key : binding?.mapping[key]
    return field === undefined ? [] : [[field, value]]
  }))
  const rows = bindRows(source?.rows ?? [], {}, [], rowFilter).rows
  return (
    <div className="vw-dataset vw-col">
      <div className="vw-dataset-tools">
        {source && <select className="vw-select" aria-label={t('builder.dataSource')} value={source.id}
          onChange={event => setSourceId(event.target.value)}>
          {sources.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>}
        <label className="vw-btn vw-btn-ghost vw-dataset-import">
          {t(busy ? 'workspace.importing' : 'workspace.import')}
          <input type="file" accept=".csv,.xlsx,.json" disabled={busy} aria-label={t('workspace.import')} onChange={event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file === undefined) return
            setBusy(true)
            setError(undefined)
            void onImport(file).then(() => setSourceId(''), cause => {
              setError(cause instanceof Error ? cause.message : String(cause))
            }).finally(() => setBusy(false))
          }} />
        </label>
      </div>
      {error && <div role="alert" className="vw-alert">{error}</div>}
      {source ? <>
        <div className="vw-dataset-count">{rows.length} / {source.rows.length} {t('workspace.records')}{rows.length > 200 && ` · ${t('workspace.firstRecords')}`}</div>
        <div className="vw-dataset-grid" tabIndex={0} aria-label={source.name}>
          <table>
            <thead><tr>{fields.map(field => <th key={field}>{field}</th>)}</tr></thead>
            <tbody>{rows.slice(0, 200).map((row, index) => <tr key={index}>
              {fields.map(field => <td key={field} title={String(row[field] ?? '')}>{String(row[field] ?? '—')}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </> : <p className="vw-dataset-count">{t('workspace.noData')}</p>}
    </div>
  )
}
