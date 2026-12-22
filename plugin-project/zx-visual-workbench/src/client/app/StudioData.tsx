import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { api } from '../api'
import type { Lang } from '../i18n'
import type { ComponentDefinition } from '../registry/types'
import { createSampleDataset, sampleDatasetCatalog } from '../../shared/sampleDatasets'
import { queryBlock } from '../../shared/datasetQuery'
import type { TableSummary } from '../../shared/dataCenter'
import type { Aggregation, Block, DataSource, FieldMapping, ProjectMeta, TransformOp, WorkbenchDoc } from '../../shared/types'
import { recommendComponentBinding } from './componentRecommendations'

export interface StudioComponent {
  key: string
  definition: ComponentDefinition
  name: string
  props: Record<string, unknown>
  style: Record<string, unknown>
}

export function studioBindingBlock(component: StudioComponent, source: DataSource | undefined, mapping: FieldMapping, transforms: TransformOp[] = []): Block {
  return {
    id:'block-' + crypto.randomUUID(), componentId:component.definition.id, title:component.name,
    x:0,y:0,w:8,h:8, props:component.props,style:component.style,
    binding:{ sourceId:source?.id ?? '',mapping,transforms,...(source?.dataset ? {datasetId:source.dataset.datasetId,version:source.dataset.version} : {}) },
  }
}

export function sourceColumns(source: DataSource | undefined): string[] {
  if (!source) return []
  if (source.fields?.length) return [...new Set(source.fields)]
  const columns = new Set<string>()
  for (const row of source.rows) for (const field of Object.keys(row)) columns.add(field)
  return [...columns]
}

export function suggestedStudioMapping(component: StudioComponent, source: DataSource): FieldMapping {
  const { definition } = component
  const fields = recommendComponentBinding(definition,[source],source.id)?.mapping ?? {}
  if (source.dataset?.datasetId === 'example-employees' && ['chart.bar','chart.pie','dsh-context.donut','ui.metric-card'].includes(definition.id) &&
    !['stacked','grouped','percent-stacked'].includes(String(component.props.mode))) {
    return { ...(definition.fields.some(field=>field.key === 'category') ? {category:'部门'} : {}),value:'在职人数' }
  }
  return fields
}

export function StudioData({ doc, component, projectList, lang, initial, single, onApply, onPicked, fieldsOnly }: {
  doc: WorkbenchDoc; component: StudioComponent; projectList: ProjectMeta[]; lang: Lang; initial?: Block; single?: boolean
  onPicked?: (source:DataSource)=>void
  fieldsOnly?: boolean
  onApply: (source: DataSource, block: Block) => void
}): ReactElement {
  const zh = lang === 'zh'
  const [origin,setOrigin] = useState('')
  const [projectSources,setProjectSources] = useState<DataSource[]>([])
  const [localSources,setLocalSources] = useState<DataSource[]>([])
  const [catalog,setCatalog] = useState<TableSummary[]>()
  const [removing,setRemoving] = useState<string>()
  const [notice,setNotice] = useState('')
  const [showOther,setShowOther] = useState(false)
  const savedSource = doc.dataSources.find(item => item.id === initial?.binding.sourceId) ?? (fieldsOnly ? doc.dataSources[0] : undefined)
  const sameType = initial?.componentId === component.definition.id
  const aggregationRule = sameType ? initial?.binding.transforms.find(step=>step.op === 'aggregate' && step.as === '__studio_metric') : undefined
  const savedFilter = sameType ? initial?.binding.transforms.find(step=>step.op === 'filter') : undefined
  const [source,setSource] = useState(savedSource)
  const [mapping,setMapping] = useState<FieldMapping>(() => {
    if (!savedSource) return {}
    if (!sameType) return suggestedStudioMapping(component,savedSource)
    return {...initial?.binding.mapping,...(aggregationRule?.op === 'aggregate' ? {value:aggregationRule.valueField} : {})}
  })
  const [aggregation,setAggregation] = useState<Aggregation|''>(aggregationRule?.op === 'aggregate' ? aggregationRule.fn : '')
  const [condition,setCondition] = useState(savedFilter?.op === 'filter' ? {field:savedFilter.field,value:savedFilter.equals} : {field:'',value:''})
  const [multiFields,setMultiFields] = useState(()=>new Set(Object.entries(mapping).filter(([,value])=>value?.includes(',')).map(([key])=>key)))
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const definition = component.definition
  const columns = sourceColumns(source)
  const isTable = ['ui.table','ui.sortable-table','ui.filterable-table'].includes(definition.id)
  const metrics = source?.dataset?.metrics ?? []
  const pendingFilter = condition.field && condition.value.trim()

  useEffect(() => {
    if (!origin) return
    let current = true
    void api.getProject(origin).then(value => {
      if (current) setProjectSources(value.dataSources.filter(item => item.rows.length > 0))
    }, reason => { if (current) setError(String(reason instanceof Error ? reason.message : reason)) })
    return () => { current = false }
  }, [origin])

  function choose(next: DataSource): void {
    onPicked?.(next)
    setShowOther(false)
    setNotice('')
    setCatalog(undefined)
    setRemoving(undefined)
    setSource(next)
    setMapping(suggestedStudioMapping(component,next))
    setMultiFields(new Set())
    setAggregation('')
    setCondition({field:'',value:''})
    setError('')
  }

  async function runTableAction(task: () => Promise<void>): Promise<void> {
    setBusy(true)
    setError('')
    setNotice('')
    try { await task() }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setBusy(false) }
  }

  function upload(file: File): Promise<void> {
    return runTableAction(async () => {
      const {rows,fields} = await api.importData(file)
      if (!rows.length) {
        setError(zh ? '文件里没有可绘制的记录。' : 'This file has no rows to visualize.')
        return
      }
      const next: DataSource = {id:'data-' + crypto.randomUUID(),name:file.name,kind:'inline',classification:'internal',rows,fields}
      setLocalSources(previous => [...previous,next])
      choose(next)
    })
  }

  function keep(uploaded: DataSource): void {
    void runTableAction(async () => {
      const {datasetId,version} = await api.keepLocalTable(uploaded.name,uploaded.rows)
      const next: DataSource = {...uploaded,dataset:{datasetId,version,status:'ready'}}
      setSource(next)
      setLocalSources(previous=>previous.map(item=>item.id === next.id ? next : item))
      setNotice(zh ? '已保留到「我的数据」，仅限本机。' : 'Saved in My data on this device.')
    })
  }

  function selectTable(entry: TableSummary): void {
    void runTableAction(async () => {
      const {name,rows,fields,datasetId,version} = await api.localTable(entry)
      choose({id:'data-' + crypto.randomUUID(),name,kind:'inline',classification:'internal',
        rows,fields,dataset:{datasetId,version,status:'ready'}})
    })
  }

  function remove(entry: TableSummary): void {
    void runTableAction(async () => {
      await api.removeLocalTable(entry)
      setCatalog(items=>items?.filter(item=>item.datasetId !== entry.datasetId))
      setRemoving(undefined)
      setNotice(zh ? '已从本机目录移除，图中的副本保留。' : 'Removed locally. Chart copies are unchanged.')
    })
  }

  function apply(): void {
    if (!source || busy) return
    const stacked = definition.id === 'chart.bar' && ['stacked','grouped','percent-stacked'].includes(String(component.props.mode))
    const missing = definition.fields.find(field => (field.required || stacked && field.key === 'series') && !mapping[field.key])
    if (missing) { setError((zh ? '请选择字段 · ' : 'Choose a field · ') + missing.label[lang]); return }
    if (condition.field && !pendingFilter) { setError(zh ? '请填写筛选值。' : 'Enter a filter value.'); return }
    const invalid = definition.fields.find(field => {
      if (!['value','size','weight'].includes(field.role) || field.key === 'value' &&
        (aggregation === 'countDistinct' || aggregation === 'count' || metrics.some(metric=>metric.metricId === mapping.value))) return false
      const names = mapping[field.key]?.split(',') ?? []
      return names.some(key=>!source.rows.some(row=>row[key] != null && String(row[key]).trim() !== '' && Number.isFinite(Number(row[key]))))
    })
    if (invalid) { setError(tNumeric(zh) + invalid.label[lang]); return }
    const sameMapping = initial && Object.entries(mapping).every(([key,value])=>
      key === 'value' && aggregationRule?.op === 'aggregate' ? value === aggregationRule.valueField : value === initial.binding.mapping[key])
    const retained = sameType && savedSource?.id === source.id && sameMapping
      ? initial.binding.transforms.filter(step=>step !== savedFilter && step !== aggregationRule) : []
    const transforms: TransformOp[] = retained.filter(step=>step.op==='filter')
    const after = retained.filter(step=>step.op!=='filter')
    if (pendingFilter) transforms.push({ op:'filter',field:condition.field,equals:condition.value.trim() })
    if (aggregation && mapping.value) {
      if (mapping.value.includes(',')) {setError(zh ? '先选一个数值字段，再设置汇总方式。' : 'Choose one value field to apply an aggregation.');return}
      // Preserve the source itself; the component consumes only this query result.
      const as = '__studio_metric'
      transforms.push({ op:'aggregate',groupField:mapping.category ?? '',valueField:mapping.value,fn:aggregation,as })
      const result = { ...mapping, value:as }
      if (result.series) {
        setError(zh ? '按分类汇总时，请先清除系列字段。' : 'Clear the series field before aggregating by category.')
        return
      }
      validate(source,result,[...transforms,...after])
      return
    }
    validate(source,mapping,[...transforms,...after.filter(step=>step.op!=='sort'||step.field!=='__studio_metric')])
  }

  function validate(selected: DataSource, fields: FieldMapping, steps: TransformOp[]): void {
    const block = studioBindingBlock(component,selected,fields,steps)
    const result = queryBlock({ ...doc,dataSources:[...doc.dataSources.filter(item => item.id !== selected.id),selected] },block)
    if (result.status !== 'ok') {
      setError(result.diagnostics.join(' · '))
      return
    }
    onApply(selected,block)
  }

  const local = [...doc.dataSources,...localSources]
  const uploadControl = <label className={single ? 'vw-gallery-button' : 'zx-studio-upload'}>
    <span>{zh ? '上传表格' : 'Upload table'}</span>
    <input className={single ? 'zx-table-input' : undefined} type="file" accept=".csv,.xlsx,.json"
      aria-label={zh ? '上传表格' : 'Upload table'} onChange={event=>{
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (file) void upload(file)
      }} />
  </label>
  return <div className="zx-studio-data-form">
    {!fieldsOnly && <fieldset className="zx-studio-data-tabs" disabled={busy} aria-busy={busy}>
      {single ? <div className="zx-table-tools">
        {uploadControl}
        <button type="button" className="vw-gallery-button" aria-expanded={Boolean(catalog)} onClick={()=>{
          setRemoving(undefined)
          setShowOther(false)
          if (catalog) setCatalog(undefined)
          else void runTableAction(async()=>setCatalog(await api.localTables()))
        }}>{zh ? '我的数据' : 'My data'}</button>
        <button type="button" className="zx-studio-text-action" aria-expanded={showOther} onClick={()=>{
          setCatalog(undefined)
          setShowOther(!showOther)
        }}>{zh ? '其他来源' : 'More sources'}</button>
      </div> : uploadControl}
      {catalog && <div className="zx-table-list">
        {!catalog.length && <p>{zh ? '本机还没有保留的表格。上传后可选择「保留到本机」。' : 'No tables yet. Upload a file and select Keep locally.'}</p>}
        {catalog.map(entry=><div key={entry.datasetId} className="zx-table-row">
          <button type="button" onClick={()=>selectTable(entry)} disabled={Boolean(removing)}>
            {entry.name}
            <small>{entry.rowCount} {zh ? '行' : 'rows'} · {new Date(entry.savedAt).toLocaleString(zh ? 'zh-CN' : 'en')} · {entry.version.slice(0,6)}</small>
          </button>
          <button type="button" className="zx-studio-text-action" onClick={()=>setRemoving(removing===entry.datasetId ? undefined : entry.datasetId)}>
            {removing===entry.datasetId ? (zh ? '取消' : 'Cancel') : (zh ? '移除' : 'Remove')}
          </button>
          {removing===entry.datasetId && <div>{zh ? '仅移除本机目录中的表格，图中的副本保留。' : 'Chart copies will be kept. '}
            <button type="button" className="zx-studio-text-action" onClick={()=>remove(entry)}>{zh ? '确认移除' : 'Confirm removal'}</button>
          </div>}
        </div>)}
      </div>}
      {(!single || showOther) && <>
      {(!single || local.some(item=>item.id !== source?.id)) && <label>{zh ? '工作中已有数据' : 'Current datasets'}
        <select value={local.some(item => item.id === source?.id) ? source?.id : ''} onChange={event => {
          const next = local.find(item => item.id === event.target.value)
          if (next) choose(next)
        }}>
          <option value="">{zh ? '选择数据集' : 'Select dataset'}</option>
          {local.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
      {(!single || projectList.some(item=>item.id !== doc.id && !item.studioTemplate)) && <label>{zh ? '从已有作品取数据' : 'Use data from a saved work'}
        <select value={origin} onChange={event => {
          setProjectSources([])
          setError('')
          setOrigin(event.target.value)
        }}>
          <option value="">{zh ? '选择作品' : 'Select work'}</option>
          {projectList.filter(item => item.id !== doc.id && !item.studioTemplate).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
      {origin && <label>{zh ? '作品的数据集' : 'Datasets in selected work'}
        <select defaultValue="" key={origin} onChange={event => {
          const next = projectSources.find(item => item.id === event.target.value)
          if (next) choose({ ...next,id:'data-' + crypto.randomUUID(), provenance:{kind:'project',projectId:origin,sourceId:next.id} })
        }}>
          <option value="">{zh ? '选择数据集' : 'Select dataset'}</option>
          {projectSources.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
      </label>}
      <label>{zh ? '通用样例' : 'Sample datasets'}
        <select value={source?.classification === 'sample' ? source.dataset?.datasetId ?? '' : ''} onChange={event => {
          const next = createSampleDataset(event.target.value)
          if (next) choose(next)
        }}>
          <option value="">{zh ? '试用样例数据' : 'Try a sample'}</option>
          {sampleDatasetCatalog.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      </>}
    </fieldset>}
    {single && busy && <span role="status">{zh ? '正在处理表格' : 'Working on table'}</span>}
    {notice && <span role="status">{notice}</span>}
    {source && !onPicked && <>
      <p className="zx-studio-data-source"><strong>{source.name}</strong> · {source.rows.length} {zh ? '条记录' : 'rows'}
        {source.dataset?.grain && ` · ${source.dataset.grain}`}{source.classification === 'sample' && (zh ? ' · 示例数据' : ' · Sample')}</p>
      {single && !source.dataset && source.kind === 'inline' && source.classification === 'internal' && !source.provenance && <button type="button" disabled={busy}
        className="zx-studio-text-action zx-table-keep" onClick={()=>keep(source)}>{zh ? '保留到本机' : 'Keep locally'}</button>}
      <div className="zx-studio-data-grid">
        {(isTable ? definition.fields.filter(field => field.required || field.multiple) : definition.fields).map(field => {
          const multiple = Boolean(field.multiple && multiFields.has(field.key))
          const value = mapping[field.key] ?? ''
          return <div key={field.key} className="zx-studio-field">
            <label>{field.label[lang]}{field.required && ' *'}
              <select multiple={multiple} size={multiple ? Math.min(Math.max(columns.length,3),6) : undefined}
                value={multiple ? value.split(',').filter(Boolean) : value} onChange={event=>{
                  const selected = multiple ? Array.from(event.currentTarget.selectedOptions,option=>option.value).join(',') : event.currentTarget.value
                  setMapping(current=>({...current,[field.key]:selected || undefined}))
                  if (field.key === 'value' && metrics.some(metric=>metric.metricId === selected)) setAggregation('')
                }}>
                {!multiple && <option value="">{zh ? '选择字段' : 'Select field'}</option>}
                {columns.map(name => <option key={name} value={name}>{name}</option>)}
                {!multiple && field.key === 'value' && metrics.map(metric=><option key={metric.metricId} value={metric.metricId}>{metric.label} · {zh ? '统计指标' : 'Metric'}</option>)}
              </select>
            </label>
            {field.multiple && <button type="button" className="zx-studio-text-action" onClick={()=>{
              setMultiFields(previous=>{
                const next = new Set(previous)
                if (multiple) next.delete(field.key)
                else next.add(field.key)
                return next
              })
              if (multiple || metrics.some(metric=>metric.metricId === value)) setMapping(previous=>({...previous,
                [field.key]:multiple ? value.split(',')[0] || undefined : undefined}))
            }}>{multiple ? (zh ? '改为单选' : 'Choose one field') : (zh ? '选择多列' : 'Choose multiple fields')}</button>}
          </div>
        })}
        {!isTable && definition.fields.some(field => field.key === 'value') && !metrics.some(metric=>metric.metricId === mapping.value) && <label>{zh ? '统计方式' : 'Aggregation'}
          <select value={aggregation} onChange={event => setAggregation(event.target.value as typeof aggregation)}>
            <option value="">{zh ? '逐条记录' : 'Individual records'}</option>
            <option value="sum">{zh ? '求和' : 'Sum'}</option>
            <option value="avg">{zh ? '平均值' : 'Average'}</option>
            <option value="max">{zh ? '最大值' : 'Maximum'}</option>
            <option value="min">{zh ? '最小值' : 'Minimum'}</option>
            <option value="count">{zh ? '计数' : 'Count'}</option>
            <option value="countDistinct">{zh ? '去重计数' : 'Distinct count'}</option>
          </select></label>}
        <label>{zh ? '筛选字段' : 'Filter field'}
          <select value={condition.field} onChange={event => setCondition({field:event.target.value,value:''})}>
            <option value="">{zh ? '全部记录' : 'All records'}</option>
            {columns.map(name => <option key={name} value={name}>{name}</option>)}
          </select></label>
        {condition.field && <label>{zh ? '等于' : 'Equals'}
          <input value={condition.value} onChange={event => setCondition(current => ({...current,value:event.target.value}))} />
        </label>}
      </div>
    </>}
    {(!single || source && !onPicked || error) && <div className="zx-studio-actions">
      {error && <p className="vw-gallery-error" role="alert">{error}</p>}
      {(!single || source && !onPicked) &&
      <button type="button" className="vw-gallery-button zx-studio-primary" onClick={apply} disabled={!source || busy}>
        {single ? (zh ? '应用到图表' : 'Apply to chart') : (zh ? '试算并预览' : 'Calculate and preview')}
      </button>}
    </div>}
  </div>
}

const tNumeric = (zh: boolean): string => zh ? '该角色需要数值字段 · ' : 'A numeric field is required · '
