import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactElement } from 'react'
import { BOARD_LAYOUTS, GROUP_LAYOUTS, compactStudioData, composeStudioPlans, emptyStudioSlot, layoutPlan, mergeStudioSource, placeStudioWork, setStudioBlocks } from '../../shared/studioComposition'
import type { Block, DataSource, ProjectMeta, StudioKind, StudioPlan, WorkbenchDoc } from '../../shared/types'
import type { BlockPosition } from '../../shared/canvasGeometry'
import { queryBlock } from '../../shared/datasetQuery'
import { api } from '../api'
import { makeT, type Lang } from '../i18n'
import { registry } from '../registry/index'
import { WorkbenchPage } from '../runtime/WorkbenchPage'
import { GalleryDetails } from './GalleryDetails'
import { studioBindingBlock, sourceColumns, StudioData, suggestedStudioMapping, type StudioComponent } from './StudioData'
import { StudioAssistant } from './StudioAssistant'
import { STUDIO_PALETTES, starterStudioComponents, StudioLibrary, studioCatalog, type StudioCardPreview } from './StudioLibrary'
import { SchemaForm } from './SchemaForm'
import { StudioStage } from './StudioStage'
import { blankWorkbench } from './workbenchDocument'
import { STUDIO_CSS } from './studio.css'

const LABELS = {
  zh:{chart:'制图',group:'制作图组',board:'制作看板'},en:{chart:'Chart Studio',group:'Chart group',board:'Dashboard'},
}
const AREA = 'aaaaaa'
const MAX_SLOTS = 32
const reusableBindings = new Set(['chart.bar','chart.pie','dsh-context.donut','chart.line','dsh-context.timeline',
  'ui.metric-card','ui.table','ui.sortable-table','ui.filterable-table'])
type Dialog = {kind:'data';component:StudioComponent} | {kind:'asset'|'preview'|'save'|'size'|'link'|'compose'|'components'|'saveTemplate'|'style'|'evidence'}

const occupied = (doc: WorkbenchDoc, id: string) => doc.pages[0].blocks.some(block => block.studioSlot === id)
const sample = (source: DataSource) => source.classification === 'sample' || source.dataset?.status === 'sample'
const withPreviewTheme = (doc: WorkbenchDoc, mode: WorkbenchDoc['theme']['mode']): WorkbenchDoc =>
  doc.theme.mode === mode ? doc : {...doc,theme:{...doc.theme,mode}}

function rescale(doc: WorkbenchDoc, plan: StudioPlan, width: number, height: number): WorkbenchDoc {
  const map = (item: {x:number;y:number;width:number;height:number}) => ({
    x:Math.round(item.x * width / plan.width),y:Math.round(item.y * height / plan.height),
    width:Math.max(84,Math.round(item.width * width / plan.width)),
    height:Math.max(70,Math.round(item.height * height / plan.height)),
  })
  const blocks = doc.pages[0].blocks.map(block => ({...block,...map({x:block.x,y:block.y,width:block.width ?? 360,height:block.height ?? 200})}))
  return {...setStudioBlocks(doc,blocks),studio:{...plan,width,height,slots:plan.slots.map(slot => ({...slot,...map(slot)}))}}
}

export function CreationStudio({ kind, initial, lang, theme, onChange, onDone, onAssistant, onDescribe, onSuggest, onLegacy }: {
  kind: StudioKind; initial?: WorkbenchDoc; lang: Lang; theme: 'light'|'dark'
  onChange(doc: WorkbenchDoc): void; onDone(): void; onAssistant?: () => void
  onDescribe?: (description: string) => Promise<string>
  onSuggest?: (brief: string) => Promise<string>
  onLegacy?: { label:string; run():void }[]
}): ReactElement {
  const zh = lang === 'zh'
  const title = LABELS[lang][kind]
  const t = (cn:string,en:string) => zh ? cn : en
  const [doc,setDoc] = useState(() => initial ?? {
    ...blankWorkbench(makeT(lang)),name:title,theme:{mode:theme,accent:'#146048',density:'compact' as const},
    ...(kind === 'chart' ? {studio:layoutPlan(kind,'landscape',[AREA])} : {}),
  })
  const [orientation,setOrientation] = useState<StudioPlan['orientation']>('landscape')
  const [slotId,setSlot] = useState(initial?.studio?.slots[0]?.id ?? '')
  const [mode,setMode] = useState<'quick'|'layout'>('quick')
  const [selectedBlock,setSelectedBlock] = useState('')
  const [selectedMany,setSelectedMany] = useState<readonly string[]>([])
  const [dialog,setDialog] = useState<Dialog>()
  const [pending,setPending] = useState<WorkbenchDoc>()
  const [projects,setProjects] = useState<ProjectMeta[]>([])
  const [libraryError,setLibraryError] = useState('')
  const [assetSearch,setAssetSearch] = useState('')
  const [patterns,setPatterns] = useState<number[]>([])
  const [customPatterns,setCustomPatterns] = useState<string[]>([])
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')
  const [loading,setLoading] = useState(false)
  const [summaryBusy,setSummaryBusy] = useState(false)
  const [styleProps,setStyleProps] = useState<Block['props']>()
  const request = useRef(false)
  const alive = useRef(true)
  const undo = useRef<WorkbenchDoc[]>([])
  const plan = doc.studio
  const previewDoc = withPreviewTheme(doc,theme)
  const slots = plan?.slots ?? []
  const slot = slots.find(item => item.id === slotId) ?? slots[0]
  const blocks = doc.pages[0].blocks
  const regionBlocks = blocks.filter(block => block.studioSlot === slot?.id)
  const active = regionBlocks.find(block=>block.id === selectedBlock) ?? regionBlocks[0]
  const currentBlock = blocks.find(block => block.id === selectedBlock) ?? active
  const source = doc.dataSources.find(item => item.id === active?.binding.sourceId)
  const filled = slots.filter(item => occupied(doc,item.id)).length
  const componentChoices = useMemo(()=>starterStudioComponents(lang),[lang])
  const catalog = useMemo(()=>studioCatalog(lang),[lang])
  const definition = active && registry.get(active.componentId)
  const activeComponent: StudioComponent | undefined = active && definition ? {
    key:active.componentId,definition,name:active.title ?? definition.name[lang],props:active.props,style:active.style,
  } : undefined
  const query = useMemo(()=>active ? queryBlock(doc,active,{}, {limit:30}) : undefined,[doc,active])
  const fields = useMemo(()=>sourceColumns(source),[source])
  const metric = source?.dataset?.metrics?.find(item=>item.metricId === active?.binding.mapping.value)
  const dimension = active?.binding.mapping.category ?? active?.binding.mapping.time
  const measure = metric?.label ?? active?.binding.transforms.find(step=>step.op === 'aggregate')?.valueField ?? active?.binding.mapping.value
  const businessTitle = doc.name !== title ? doc.name : dimension && measure ? t(`按${dimension}查看${measure}`,`${measure} by ${dimension}`) : source?.name
  const openStyle = () => {setStyleProps(active?.props);setDialog({kind:'style'})}

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  useEffect(() => {
    let current = true
    void api.listProjects(true).then(value => { if (current) { setProjects(value); setLibraryError('') } }, failure => {
      if (current) setLibraryError(failure instanceof Error ? failure.message : String(failure))
    })
    return () => { current = false }
  }, [doc.updatedAt])
  useEffect(() => { onChange(doc) }, [doc])

  function commit(next: WorkbenchDoc): void {
    undo.current = [...undo.current.slice(-23),doc]
    setDoc(next)
    setError('')
    setNotice('')
  }

  function choosePlan(next: StudioPlan): void {
    if (blocks.length && filled > next.slots.length) {
      setError(t('模板区域不足，先清空部分区域再换版式。','This template has too few regions for the filled content.'))
      return
    }
    const replacement = new Map(slots.map((old,index) => [old.id,next.slots[index]]))
    const updated = blocks.map(block => {
      const before = slots.find(item => item.id === block.studioSlot)
      const after = replacement.get(block.studioSlot ?? '')
      if (!before || !after) return block
      const factorX = after.width / before.width
      const factorY = after.height / before.height
      return {...block,studioSlot:after.id,x:Math.round(after.x + (block.x-before.x)*factorX),
        y:Math.round(after.y + (block.y-before.y)*factorY),width:Math.round((block.width ?? before.width)*factorX),
        height:Math.round((block.height ?? before.height)*factorY)}
    })
    commit({...setStudioBlocks(doc,updated),studio:{...next,template:undefined}})
    setSlot(next.slots[0]?.id ?? '')
    setDialog(undefined)
  }

  function addArea(): void {
    if (!plan || slots.length >= MAX_SLOTS) return
    const added = layoutPlan(kind,plan.orientation,[AREA]).slots[0]
    const height = plan.height + 300
    const newSlot = {...added,x:16,y:plan.height,width:plan.width - 32,height:270}
    commit({...doc,studio:{...plan,height,slots:[...slots,newSlot]}})
    setSlot(newSlot.id)
  }

  function withComponent(original: DataSource | undefined, block: Block): WorkbenchDoc {
    const selected = slot!
    const data = original && mergeStudioSource(doc.dataSources,original)
    const staged: Block = {...block,id:active?.id ?? block.id,studioSlot:selected.id,binding:{...block.binding,sourceId:data?.id ?? ''},
      x:active?.x ?? selected.x,y:active?.y ?? selected.y,width:active?.width ?? selected.width,height:active?.height ?? selected.height,
      groupId:active?.groupId,studioLocked:active?.studioLocked,studioViews:active?.studioViews}
    const canEmitClick = registry.get(block.componentId)?.events.some(event=>event.type === 'click')
    const nextFields = sourceColumns(data)
    const interactions = doc.interactions.filter(link=>{
      if (!active) return true
      if (link.source === active.id && (!canEmitClick || staged.binding.mapping.category !== active.binding.mapping.category)) return false
      return link.target !== active.id || link.action.kind !== 'filter' || nextFields.includes(link.action.field)
    })
    return {
      ...setStudioBlocks(doc,active ? blocks.map(item=>item.id === active.id ? staged : item) : [...blocks,staged]),
      dataSources:data ? [...doc.dataSources.filter(item => item.id !== data.id),data] : doc.dataSources,
      dependencies:{...doc.dependencies,[block.componentId]:registry.get(block.componentId)?.version ?? '1.0.0'},
      interactions,
    }
  }

  function stage(next: WorkbenchDoc): void {
    setPending(next)
    setDialog({kind:'preview'})
  }

  function compatibleComponent(component: StudioComponent): Block | undefined {
    const { definition } = component
    if (definition.dataOptional) return studioBindingBlock(component,undefined,{})
    if (!source || !active || !query || query.status !== 'ok') return
    if (definition.id !== active.componentId && !reusableBindings.has(definition.id)) return
    const required = definition.fields.filter(field=>field.required || definition.id === 'chart.bar' && field.key === 'series' &&
      ['stacked','percent-stacked','grouped'].includes(String(component.props.mode)))
    const mapping = active.binding.mapping
    const recommended = suggestedStudioMapping(component,source)
    const temporal = definition.id === 'chart.line' || definition.id === 'dsh-context.timeline'
    const axis = mapping.time ?? mapping.category
    const isTemporal = (field: string | undefined, rows: DataSource['rows']) => field &&
      (source.dataset?.fields?.some(item=>item.fieldId === field && item.role === 'time') || rows.slice(0,16).some(row=>/^\d{4}[-/年Q]/u.test(String(row[field]))))
    const isNumeric = (value:unknown) => (typeof value === 'number' || typeof value === 'string' && value.trim() !== '') && Number.isFinite(Number(value))
    const preserved = (!temporal || isTemporal(axis,query.rows)) && required.every(field=>mapping[field.key] &&
      (!['value','size','weight'].includes(field.role) || query.rows.some(row=>isNumeric(row[mapping[field.key]!]))))
    const rebound = !active.binding.transforms.length && !metric && (!temporal || isTemporal(recommended.time ?? recommended.category,source.rows)) &&
      required.every(field=>recommended[field.key])
    const metricWithoutGrouping = definition.id === 'ui.metric-card' && metric && !active.binding.transforms.some(step=>step.op === 'aggregate')
    const next = preserved ? studioBindingBlock(component,source,metricWithoutGrouping ? {...mapping,category:undefined} : mapping,active.binding.transforms)
      : rebound ? studioBindingBlock(component,source,recommended) : undefined
    if (!next) return
    if ((definition.id === 'chart.pie' || definition.id === 'dsh-context.donut') &&
      (preserved ? query.rows : source.rows).some(row=>Number(row[next.binding.mapping.value!]) < 0)) return
    return next
  }

  function cardPreview(component: StudioComponent): StudioCardPreview {
    if (!source || component.definition.dataOptional) return {}
    const block = compatibleComponent(component)
    if (block && active && query && JSON.stringify(block.binding.mapping) === JSON.stringify(active.binding.mapping)) return {data:query}
    if (block) return {}
    return {note:component.definition.id === 'chart.line' || component.definition.id === 'dsh-context.timeline'
      ? t('需要时间字段','Needs a time field') : t('需配置字段','Needs field mapping')}
  }

  function selectComponent(component: StudioComponent): void {
    if (!slot) return
    const block = compatibleComponent(component)
    if (block && (component.definition.dataOptional || queryBlock(doc,block,{}, {limit:0}).status === 'ok')) {
      const next = withComponent(component.definition.dataOptional ? undefined : source,block)
      if (kind === 'chart' || active) { commit(next);setDialog(undefined) }
      else stage(next)
      return
    }
    setDialog({kind:'data',component})
  }

  async function run<T,>(operation: () => Promise<T>, onSuccess: (value:T) => void): Promise<void> {
    if (request.current) return
    request.current = true
    setLoading(true)
    setError('')
    try {
      const value = await operation()
      if (alive.current) onSuccess(value)
    } catch (failure) {
      if (alive.current) setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      request.current = false
      if (alive.current) setLoading(false)
    }
  }

  function loadWork(id: string, template = false): void {
    void run(() => api.getProject(id), work => {
      if (template && work.studio) {
        choosePlan({...work.studio,kind,slots:work.studio.slots.map(item => ({...item,id:'slot-' + crypto.randomUUID()})),template:undefined})
        return
      }
      if (!slot || !work.pages[0]?.blocks.length) { setError(t('该作品没有可复用的图。','This work has no reusable charts.')); return }
      stage(placeStudioWork(doc,slot,work))
    })
  }

  function save(form: FormData): void {
    const name = String(form.get('name') ?? '').trim()
    const description = String(form.get('description') ?? '').trim()
    const assistantNote = String(form.get('assistantNote') ?? '').trim()
    if (!plan || !name || kind === 'chart' && !description && !assistantNote) {
      setError(t('请填写名称，单图至少保存一份说明。','Provide a name and at least one description for a chart.'))
      return
    }
    const next = compactStudioData({...doc,name,description,studio:{...plan,assistantNote:assistantNote || undefined}})
    void run(() => api.saveProject(next,t('数图制作保存','Saved from studio')), meta => {
      const saved = {...next,updatedAt:meta.updatedAt}
      setDoc(saved)
      setDialog(undefined)
      setNotice(t('已保存到「我的数图」。','Saved to My Work.'))
    })
  }

  function saveTemplate(name: string): void {
    if (!plan || !name.trim()) { setError(t('请填写模板名称。','Enter a template name.')); return }
    const geometry = plan.slots.map(slot => {
      const contents = blocks.filter(block=>block.studioSlot === slot.id)
      if (!contents.length) return slot
      const x = Math.min(...contents.map(block=>block.x))
      const y = Math.min(...contents.map(block=>block.y))
      return {...slot,x,y,width:Math.max(...contents.map(block=>block.x + (block.width ?? slot.width))) - x,
        height:Math.max(...contents.map(block=>block.y + (block.height ?? slot.height))) - y}
    })
    const next = {...blankWorkbench(makeT(lang)),name:name.trim(),
      studio:{kind,orientation:plan.orientation,width:plan.width,height:plan.height,heightMode:plan.heightMode,slots:geometry,template:true as const}}
    void run(() => api.saveProject(next,'studio layout template'), meta => {
      setProjects(current => [meta,...current])
      setDialog(undefined)
      setNotice(t('已保存为我的模板。','Saved in My Templates.'))
    })
  }

  function saveView(): void {
    if (!plan || !active) return
    const options = plan.views ?? []
    if (options.some(view => view.block.componentId === active.componentId &&
      JSON.stringify(view.block.props) === JSON.stringify(active.props) &&
      JSON.stringify(view.block.binding) === JSON.stringify(active.binding))) {
      setNotice(t('这个视图已保存。','This view is already saved.'))
      return
    }
    commit({...doc,studio:{...plan,views:[...options,{title:active.title ?? title,block:structuredClone(active)}]}})
  }

  function applyPositions(positions: readonly BlockPosition[]): void {
    commit(setStudioBlocks(doc,blocks.map(block => {
      const update = positions.find(item => item.id === block.id)
      return update && !block.studioLocked ? {...block,...update} : block
    })))
  }

  function saveLink(form: FormData): void {
    const from = blocks.find(block => block.id === String(form.get('source')))
    const to = blocks.find(block => block.id === String(form.get('target')))
    const field = from?.binding.mapping.category
    const destination = doc.dataSources.find(item => item.id === to?.binding.sourceId)
    const available = destination?.fields?.includes(field ?? '') || destination?.rows.some(row => field && Object.hasOwn(row,field))
    if (!from || !to || from.id === to.id || !field || !available) {
      setError(t('请选择两个不同的区域，且目标数据包含来源图的分类字段。','Choose different charts with a shared category field.'))
      return
    }
    const id = `studio-${from.id}-${to.id}`
    commit({...doc,interactions:[...doc.interactions.filter(link => link.id !== id),
      {id,source:from.id,target:to.id,event:'click',enabled:true,action:{kind:'filter',field,valueFrom:'category'}}]})
    setDialog(undefined)
    setNotice(t('联动已启用，点击来源图确认效果。','Link enabled. Click a category in the source chart.'))
  }

  const button = (label: string, action: () => void, disabled = false, primary = false) => <button type="button"
    className={`vw-gallery-button ${primary ? 'zx-studio-primary' : ''}`} onClick={action} disabled={loading || disabled}>{label}</button>
  const templates = projects.filter(item => item.studioTemplate && item.studioKind === kind)
  const groupTemplates = projects.filter(item => item.studioTemplate && item.studioKind === 'group')
  function openComposition(): void {
    setPatterns([])
    setCustomPatterns([])
    setDialog({kind:'compose'})
  }
  const choosePattern = (indices: number[]) => {
    const patterns = indices.map(index => GROUP_LAYOUTS[index]?.[2] ?? AREA)
    const next = layoutPlan(kind,plan?.orientation ?? orientation,patterns)
    if (next.slots.length > MAX_SLOTS) { setError(t('一个版式最多支持 32 个区域。','A layout supports up to 32 regions.')); return }
    choosePlan(next)
  }

  const askDescription = async (textarea: HTMLTextAreaElement): Promise<void> => {
    if (!onDescribe || summaryBusy) return
    setSummaryBusy(true)
    setError('')
    try {
      const chartFields = blocks.map(item => `${item.title ?? item.componentId}（${Object.values(item.binding.mapping).filter(Boolean).join('、')}）`).join('；')
      const summary = await onDescribe(`请只用一两句话撰写这份数图的说明，说明展示对象、字段和适合用途，禁止推测数据值。作品名称：${doc.name}。图表字段：${chartFields}。`)
      if (textarea.isConnected) textarea.value = summary
    } catch (failure) {
      if (alive.current) setError(failure instanceof Error ? failure.message : String(failure))
    } finally { if (alive.current) setSummaryBusy(false) }
  }

  return <section className="zx-studio" data-kind={kind} aria-label={title}>
    <style>{STUDIO_CSS}</style>
    <header className="zx-studio-heading">
      <div><h1>{title}</h1>{plan && (kind === 'chart'
        ? doc.name !== title && <p>{doc.name}</p>
        : <p>{filled}/{slots.length} {t('个区域已填充','regions filled')}</p>)}</div>
      <div className="zx-studio-actions">
        {plan && kind !== 'chart' && button(t('快速添加','Quick add'),()=>setMode('quick'))}
        {plan && kind !== 'chart' && button(t('布局编辑器','Layout editor'),()=>setMode('layout'))}
        {plan && button(t('整体预览','Preview'),()=>setDialog({kind:'preview'}))}
        {plan && button(t('保存到我的数图','Save to My Work'),()=>{setError('');setDialog({kind:'save'})},
          filled !== slots.length || blocks.some(block => block.binding.pending),true)}
        {button(t('我的数图','My Work'),onDone)}
      </div>
    </header>
    {error && !dialog && <p className="vw-gallery-error" role="alert">{error}</p>}
    {notice && <p role="status" className="zx-studio-notice">{notice}</p>}
    {!plan ? <div className="zx-studio-template-area">
      <div className="zx-studio-actions">
        {kind === 'board' && <>
          <span role="group" aria-label={t('模板方向','Orientation')}>
            {(['landscape','portrait'] as const).map(value => <button className="vw-gallery-button" type="button"
              aria-pressed={orientation === value} key={value} onClick={()=>setOrientation(value)}>
              {value === 'landscape' ? t('横版','Landscape') : t('纵版','Portrait')}
            </button>)}
          </span>
          {button(t('用图组模板快速搭建','Compose from group layouts'),openComposition)}
          {button(t('直接进入布局编辑器','Open layout editor'),()=>{choosePattern([-1]);setMode('layout')})}
        </>}
        {button(t('自定义','Custom layout'),openComposition,false,true)}
        {onLegacy?.map(item => <button className="vw-gallery-button" type="button" key={item.label} onClick={item.run}>{item.label}</button>)}
      </div>
      <div className="zx-studio-template-grid" aria-label={t('内置模板','Built-in templates')}>
        {kind === 'board' ? BOARD_LAYOUTS.filter(item => item[2] === orientation).map(([cn,en,_,ids]) =>
          <button key={cn} type="button" className="zx-studio-template" onClick={()=>choosePattern([...ids])}>
            <StudioLayoutThumb plan={layoutPlan(kind,orientation,ids.map((index:number) => GROUP_LAYOUTS[index]?.[2] ?? AREA))} />
            {t(cn,en)}
          </button>)
          : GROUP_LAYOUTS.map(([cn,en,pattern],index) => <button key={cn} type="button" className="zx-studio-template" onClick={()=>choosePattern([index])}>
            <StudioLayoutThumb plan={layoutPlan(kind,orientation,[pattern])} />{t(cn,en)}
          </button>)}
      </div>
      {templates.length > 0 && <div className="zx-studio-actions"><strong>{t('我的模板','My templates')}</strong>
        {templates.map(item => <button className="vw-gallery-button" type="button" key={item.id} disabled={loading}
          onClick={()=>loadWork(item.id,true)}>{item.name}</button>)}</div>}
    </div> : <div className={`zx-studio-body ${kind === 'chart' ? 'zx-studio-single' : ''}`}>
      {kind === 'chart' && <aside className="zx-studio-left">
        <h2>{t('数据','Data')}</h2>
        {source && <p>{source.name}{sample(source) && t(' · 示例数据',' · Sample')}</p>}
        {button(source ? t('更换数据','Change data') : t('选择数据','Choose data'),()=>{
          const component = activeComponent && !activeComponent.definition.dataOptional ? activeComponent : componentChoices[0]
          if (component) setDialog({kind:'data',component})
        })}
        {active && source && <dl className="zx-studio-source-meta">
          {dimension && <><dt>{t('分组字段','Group by')}</dt><dd>{dimension}</dd></>}
          {measure && <><dt>{t('指标','Measure')}</dt><dd>{measure}</dd></>}
        </dl>}
        <StudioAssistant lang={lang} choices={componentChoices} fields={fields} onUse={selectComponent} onConversation={onAssistant} onSuggest={onSuggest} />
      </aside>}
      <div className="zx-studio-work">
        {kind !== 'chart' && <div className="zx-studio-actions zx-studio-region-tools">
            {button(t('从我的数图选图或图组','Reuse a chart or group'),()=>{setAssetSearch('');setDialog({kind:'asset'})})}
            {button(t('添加区域','Add region'),addArea,slots.length >= MAX_SLOTS)}
            {button(t('调整版式','Change layout'),openComposition)}
            {button(t('数据联动','Data links'),()=>setDialog({kind:'link'}),blocks.length < 2)}
            {button(t('另存为我的模板','Save as my template'),()=>setDialog({kind:'saveTemplate'}))}
          {button(t('尺寸','Dimensions'),()=>setDialog({kind:'size'}))}
          {activeComponent && button(t('组件设置','Component settings'),openStyle)}
          {regionBlocks.length > 1 && <label>{t('当前组件','Active component')}
            <select value={active?.id} onChange={event=>setSelectedBlock(event.target.value)}>
              {regionBlocks.map((block,index)=><option key={block.id} value={block.id}>{index+1}. {block.title ?? block.componentId}</option>)}
            </select></label>}
          {activeComponent && !activeComponent.definition.dataOptional && button(t('更换数据','Change data'),()=>{
            setDialog({kind:'data',component:activeComponent})
          })}
          {active && button(t('清空当前区域','Clear region'),()=>commit(emptyStudioSlot(doc,slot!.id)))}
          {active?.studioViews?.length ? <label>{t('切换视图','Switch view')}
            <select value="" onChange={event=>{
              if (event.target.value === '') return
              const view = active.studioViews?.[Number(event.target.value)]
              if (!view) return
              const {title:label,...configuration} = view
              const next = {...active,...configuration,title:label}
              const data = doc.dataSources.find(item=>item.id === next.binding.sourceId)
              const links = doc.interactions.filter(link => {
                if (link.action.kind !== 'filter') return true
                if (link.source === active.id && next.binding.mapping.category !== active.binding.mapping.category) return false
                if (link.target !== active.id) return true
                const field = link.action.field
                return Boolean(data?.fields?.includes(field) || data?.rows.some(row=>Object.hasOwn(row,field)))
              })
              commit({...setStudioBlocks(doc,blocks.map(block=>block.id === active.id ? next : block)),interactions:links})
            }}>
              <option value="">{t('选择已保存的视图','Choose a saved view')}</option>
              {active.studioViews.map((view,index)=><option key={index} value={index}>{view.title}</option>)}
            </select></label> : null}
        </div>}
        {mode === 'quick' && <>
          <div className="zx-studio-library">
            <div className="zx-studio-section-heading">
              <h2>{t('组件库','Components')}{kind !== 'chart' && slot ? ` · ${t('区域','Region')} ${slots.indexOf(slot)+1}` : ''}</h2>
              {button(t('全部组件','All components'),()=>setDialog({kind:'components'}))}
            </div>
            <StudioLibrary lang={lang} components={componentChoices} selected={activeComponent} preview={cardPreview} onSelect={selectComponent} />
          </div>
          {kind === 'chart' && <div className="zx-studio-chart-caption">
            <div><h2>{businessTitle ?? t('图表预览','Chart preview')}</h2>
              {metric && <p>{metric.label} · {metric.filters?.map(filter=>`${filter.field} = ${filter.equals}`).join(' · ')}
                {metric.operation === 'countDistinct' && ` · ${t('按','Distinct ')}${metric.field}${t('去重','')}`}</p>}</div>
            <div className="zx-studio-actions">
              {button(t('尺寸','Dimensions'),()=>setDialog({kind:'size'}))}
              {active && button(t('样式','Style'),openStyle)}
              {active && button(t('导出','Export'),()=>setDialog({kind:'preview'}))}
            </div>
          </div>}
          <StudioStage doc={previewDoc} plan={plan} selected={slot?.id} lang={lang} fitChart={kind === 'chart'} onSlot={kind === 'chart' ? undefined : setSlot}
            onReuse={kind === 'chart' ? undefined : id=>{setSlot(id);setAssetSearch('');setDialog({kind:'asset'})}} />
        </>}
        {mode === 'layout' && <div className="zx-studio-layout">
          <div className="zx-studio-infinite"><WorkbenchPage doc={previewDoc} page={previewDoc.pages[0]} lang={lang} infinite editing
            selectedBlockId={currentBlock?.id} selectedBlockIds={selectedMany.length ? selectedMany : undefined}
            onSelectBlock={id=>{setSelectedMany([]);setSelectedBlock(id);setSlot(blocks.find(block=>block.id===id)?.studioSlot ?? '')}}
            onSelectBlocks={ids=>{setSelectedMany(ids);setSelectedBlock(ids[0] ?? '')}}
            onBlockPositionsChange={applyPositions} /></div>
          <aside className="zx-studio-properties">
            <h2>{t('位置与尺寸','Position and size')}</h2>
            {selectedMany.length > 1 && <span role="status">{t(`已选中 ${selectedMany.length} 个组件`,`${selectedMany.length} components selected`)}</span>}
            {currentBlock?.groupId && button(t('选中整个图组','Select entire group'),()=>{
              setSelectedMany(blocks.filter(block=>block.groupId === currentBlock.groupId).map(block=>block.id))
            })}
            {currentBlock && button(currentBlock.studioLocked ? t('解锁组件','Unlock component') : t('锁定组件','Lock component'),()=>{
              commit(setStudioBlocks(doc,blocks.map(block=>block.id === currentBlock.id
                ? {...block,studioLocked:block.studioLocked ? undefined : true} : block)))
            })}
            {currentBlock ? <form key={JSON.stringify([currentBlock.id,currentBlock.x,currentBlock.y,currentBlock.width,currentBlock.height])}
              onSubmit={event=>{
                event.preventDefault()
                const fields = new FormData(event.currentTarget)
                applyPositions([{id:currentBlock.id,x:Number(fields.get('x')),y:Number(fields.get('y')),
                  width:Number(fields.get('width')),height:Number(fields.get('height'))}])
              }}>
              {([['x',t('横向位置','X'),currentBlock.x],['y',t('纵向位置','Y'),currentBlock.y],
                ['width',t('宽度','Width'),currentBlock.width ?? 360],['height',t('高度','Height'),currentBlock.height ?? 200]] as const).map(([key,label,value]) =>
                <label key={key}>{label}<input type="number" name={key} defaultValue={value} required disabled={currentBlock.studioLocked} min={key === 'width' ? 84 : key === 'height' ? 70 : -10000} max={10000} /></label>)}
              <button type="submit" className="vw-gallery-button" disabled={currentBlock.studioLocked}>{t('应用尺寸','Apply dimensions')}</button>
            </form> : <p>{t('先在快速添加中填入组件。','Add components in Quick add first.')}</p>}
            {button(t('撤销','Undo'),()=>{
              const previous = undo.current.pop()
              if (previous) setDoc(previous)
            },undo.current.length === 0)}
          </aside>
        </div>}
        {kind === 'chart' && active && <div className="zx-studio-actions zx-studio-view-actions">
          <strong>{t('备选视图','Saved views')}</strong>
          {button(t('保存当前视图','Save current view'),saveView)}
          {plan.views?.map((view,index) => <button className="vw-gallery-button" type="button" key={index} onClick={()=>{
            commit(setStudioBlocks(doc,[{...structuredClone(view.block),studioSlot:slot!.id}]))
          }}>{view.title}</button>)}
          {source && <span className="zx-studio-data-origin">{source.name}{sample(source) && t(' · 示例数据',' · Sample')}</span>}
          {source && button(t('查看数据依据','Inspect source data'),()=>setDialog({kind:'evidence'}))}
        </div>}
      </div>
    </div>}
    {dialog && <GalleryDetails key={dialog.kind} title={dialog.kind === 'data' ? t('选择数据','Choose data') :
      dialog.kind === 'asset' ? t('我的数图','My Work') : dialog.kind === 'preview' ? t('整体预览','Whole preview') :
      dialog.kind === 'save' ? t('保存数图','Save work') : dialog.kind === 'size' ? t('尺寸','Dimensions') :
      dialog.kind === 'link' ? t('数据联动','Data links') : dialog.kind === 'components' ? t('组件库','Components') :
      dialog.kind === 'style' ? t('图表样式','Chart style') : dialog.kind === 'evidence' ? t('数据依据','Data evidence') :
      dialog.kind === 'saveTemplate' ? t('另存为我的模板','Save as my template') : t('组合图组版式','Compose group layouts')}
      description="" closeDisabled={loading || summaryBusy} closeLabel={t('关闭','Close')}
      onClose={()=>{setDialog(undefined);setPending(undefined);setError('')}}>
      {dialog.kind === 'data' && <StudioData doc={doc} component={dialog.component} projectList={projects}
        initial={active} lang={lang} single={kind === 'chart'}
        onApply={(data,block)=>{
          try {
            const next = withComponent(data,block)
            if (kind === 'chart') {commit(next);setDialog(undefined)}
            else stage(next)
          }
          catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)) }
        }} />}
      {dialog.kind === 'asset' && <>
        <input type="search" aria-label={t('搜索作品','Search works')} value={assetSearch} onChange={event=>setAssetSearch(event.target.value)} />
        <div className="zx-studio-asset-list">{projects.filter(item => item.id !== doc.id && !item.studioTemplate &&
          (item.studioKind === 'chart' || kind === 'board' && item.studioKind === 'group' || !item.studioKind) &&
          [item.name,item.description,item.assistantNote].join(' ').toLowerCase().includes(assetSearch.trim().toLowerCase()))
          .map(item => <button type="button" className="vw-gallery-button" key={item.id} disabled={loading} onClick={()=>loadWork(item.id)}>{item.name}</button>)}</div>
        {libraryError && <p role="alert">{libraryError}</p>}
        {!projects.length && !libraryError && <p>{t('保存图或图组后，就能在这里选用。','Saved charts and groups will appear here.')}</p>}
      </>}
      {dialog.kind === 'components' && <StudioLibrary lang={lang} components={catalog} selected={activeComponent} preview={cardPreview}
        onSelect={selectComponent} expanded />}
      {dialog.kind === 'style' && active && <form className="zx-studio-form" onSubmit={event=>{
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const palette = STUDIO_PALETTES[String(form.get('palette')) as keyof typeof STUDIO_PALETTES] ?? STUDIO_PALETTES.insight
        const props = {...(styleProps ?? active.props)}
        if (active.componentId === 'chart.line') props.area = form.has('area')
        if (active.componentId === 'chart.pie') props.showPercent = form.has('percentage')
        commit(setStudioBlocks(doc,blocks.map(block=>block.id === active.id
          ? {...block,props,style:{...block.style,palette,accent:palette[0]}} : block)))
        setDialog(undefined)
      }}>
        <label>{t('配色','Palette')}<select name="palette" defaultValue={Object.keys(STUDIO_PALETTES).find(key=>
          JSON.stringify(STUDIO_PALETTES[key as keyof typeof STUDIO_PALETTES]) === JSON.stringify(active.style.palette)) ?? 'insight'}>
          <option value="insight">{t('洞察蓝','Insight blue')}</option><option value="jade">{t('青绿','Jade')}</option><option value="gray">{t('中性灰','Slate')}</option>
        </select></label>
        {active.componentId === 'chart.line' && <label><input type="checkbox" name="area" defaultChecked={active.props.area===true} />{t('填充折线下方','Fill beneath line')}</label>}
        {active.componentId === 'chart.pie' && <label><input type="checkbox" name="percentage" defaultChecked={active.props.showPercent!==false} />{t('显示百分比','Show percentages')}</label>}
        {definition && <details open={definition.dataOptional} className="zx-studio-config">
          <summary>{t('组件属性','Component properties')}</summary>
          <SchemaForm schema={definition.propsSchema} value={styleProps ?? active.props} lang={lang} onChange={setStyleProps} />
        </details>}
        <button type="submit" className="vw-gallery-button zx-studio-primary">{t('应用样式','Apply style')}</button>
      </form>}
      {dialog.kind === 'evidence' && query && <>
        <p>{query.snapshot.name} · {query.total} {t('条参与记录','source records')}</p>
        <p>{Object.values(active?.binding.mapping ?? {}).filter(Boolean).join('、')}</p>
        {query.snapshot.transforms.map((step,index)=>step.op === 'filter' ? <p key={index}>{step.field} = {step.equals}</p> : null)}
        {query.details.length > 0 && <table className="zx-studio-evidence-table"><thead><tr>{fields.map(field=><th key={field}>{field}</th>)}</tr></thead>
          <tbody>{query.details.map((row,index)=><tr key={index}>{fields.map(field=><td key={field}>{String(row[field] ?? '')}</td>)}</tr>)}</tbody></table>}
      </>}
      {dialog.kind === 'preview' && plan && <>
        <StudioStage doc={pending ? withPreviewTheme(pending,theme) : previewDoc} plan={plan} lang={lang} />
        <div className="zx-studio-actions">
          {pending && button(t('确认添加','Add to work'),()=>{
            const next = pending
            commit(next);setPending(undefined);setDialog(undefined)
            setSlot(slots.find(item => !occupied(next,item.id))?.id ?? slot?.id ?? '')
          },false,true)}
          {button(t('打印或保存 PDF','Print or save PDF'),()=>window.print(),Boolean(pending))}
        </div>
      </>}
      {dialog.kind === 'save' && <form className="zx-studio-form" onSubmit={(event:FormEvent<HTMLFormElement>)=>{
        event.preventDefault();save(new FormData(event.currentTarget))
      }}>
        <label>{t('名称','Name')}<input name="name" defaultValue={doc.name} required maxLength={128} /></label>
        <label>{t('我的说明','My description')}<textarea name="description" defaultValue={doc.description} rows={3} maxLength={1200} /></label>
        <label>{t('AI 说明','AI description')}<textarea id="zx-studio-assistant-note" name="assistantNote"
          defaultValue={plan?.assistantNote} rows={3} maxLength={1200} /></label>
        {onDescribe && button(summaryBusy ? t('正在生成','Generating') : t('生成 AI 说明','Generate AI description'),()=>{
          const area = document.querySelector<HTMLTextAreaElement>('#zx-studio-assistant-note')
          if (area) void askDescription(area)
        },summaryBusy)}
        <button type="submit" className="vw-gallery-button zx-studio-primary" disabled={loading || summaryBusy}>{t('确认保存','Confirm save')}</button>
      </form>}
      {dialog.kind === 'saveTemplate' && <form className="zx-studio-form" onSubmit={event=>{
        event.preventDefault()
        saveTemplate(String(new FormData(event.currentTarget).get('name') ?? ''))
      }}>
        <label>{t('模板名称','Template name')}<input name="name" defaultValue={doc.name + t(' · 模板',' · Template')} required maxLength={128} /></label>
        <button type="submit" className="vw-gallery-button zx-studio-primary" disabled={loading}>{t('保存模板','Save template')}</button>
      </form>}
      {dialog.kind === 'size' && plan && <form className="zx-studio-form" onSubmit={event=>{
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const next = rescale(doc,plan,Number(form.get('width')),Number(form.get('height')))
        if (next.studio) commit({...next,studio:{...next.studio,heightMode:form.get('heightMode') === 'fixed' ? 'fixed' : 'auto'}})
        setDialog(undefined)
      }}>
        <label>{t('宽度（px）','Width (px)')}<input type="number" name="width" min={360} max={4000} defaultValue={plan.width} required /></label>
        <label>{t('高度（px）','Height (px)')}<input type="number" name="height" min={200} max={4000} defaultValue={plan.height} required /></label>
        <label>{t('高度规则','Height mode')}<select name="heightMode" defaultValue={plan.heightMode ?? 'auto'}>
          <option value="auto">{t('随内容向下扩展','Expand to fit content')}</option>
          <option value="fixed">{t('固定画布高度','Fixed canvas height')}</option>
        </select></label>
        <button type="submit" className="vw-gallery-button zx-studio-primary">{t('应用尺寸','Apply dimensions')}</button>
      </form>}
      {dialog.kind === 'link' && <>
        <form className="zx-studio-form" onSubmit={event=>{event.preventDefault();saveLink(new FormData(event.currentTarget))}}>
          <label>{t('来源图','Source chart')}<select name="source" required defaultValue="">
            <option value="">{t('选择来源','Select source')}</option>
            {blocks.filter(block => block.binding.mapping.category).map(block => <option value={block.id} key={block.id}>{block.title}</option>)}
          </select></label>
          <label>{t('目标图','Target chart')}<select name="target" required defaultValue="">
            <option value="">{t('选择目标','Select target')}</option>
            {blocks.map(block => <option value={block.id} key={block.id}>{block.title}</option>)}
          </select></label>
          <button type="submit" className="vw-gallery-button zx-studio-primary">{t('启用联动','Enable data link')}</button>
        </form>
        {doc.interactions.filter(link => link.id.startsWith('studio-')).map(link => <p key={link.id}>
          {blocks.find(block => block.id === link.source)?.title} → {blocks.find(block => block.id === link.target)?.title} {' '}
          {button(t('移除','Remove'),()=>commit({...doc,interactions:doc.interactions.filter(item => item.id !== link.id)}))}
        </p>)}
      </>}
      {dialog.kind === 'compose' && <>
        <div className="zx-studio-form">{GROUP_LAYOUTS.map(([cn,en],index)=><label key={cn} className="zx-studio-pattern">
          <input type="checkbox" checked={patterns.includes(index)} onChange={event=>setPatterns(current =>
            event.target.checked ? [...current,index] : current.filter(value=>value!==index))} />{t(cn,en)}
        </label>)}</div>
        {groupTemplates.length > 0 && <div className="zx-studio-form">
          <h3>{t('我的图组模板','My group templates')}</h3>
          {groupTemplates.map(item => <label key={item.id} className="zx-studio-pattern">
            <input type="checkbox" checked={customPatterns.includes(item.id)} onChange={event=>setCustomPatterns(previous =>
              event.target.checked ? [...previous,item.id] : previous.filter(id=>id !== item.id))} />{item.name}</label>)}
        </div>}
        <div className="zx-studio-actions">{button(t('应用布局','Apply layout'),()=>{
          if (!customPatterns.length) { choosePattern(patterns); return }
          const direction = plan?.orientation ?? orientation
          void run(()=>Promise.all(customPatterns.map(id=>api.getProject(id))),works=>{
            const own = works.flatMap(work=>work.studio?.slots.length ? [work.studio] : [])
            const defaults = patterns.map(index=>layoutPlan('group',direction,[GROUP_LAYOUTS[index]?.[2] ?? AREA]))
            const next = composeStudioPlans(kind,direction,[...defaults,...own])
            if (!next.slots.length || next.slots.length > MAX_SLOTS) setError(t('请使用包含 1 至 32 个区域的版式。','Use a layout with 1–32 regions.'))
            else choosePlan(next)
          })
        },!patterns.length && !customPatterns.length,true)}</div>
      </>}
      {error && <p className="vw-gallery-error" role="alert">{error}</p>}
    </GalleryDetails>}
  </section>
}

function StudioLayoutThumb({plan}: {plan:StudioPlan}): ReactElement {
  return <svg viewBox={`0 0 ${plan.width} ${plan.height}`} aria-hidden="true">
    {plan.slots.map(slot => <rect key={slot.id} x={slot.x} y={slot.y} width={slot.width} height={slot.height} rx={18} />)}
  </svg>
}
