import { CodeMark, Icon } from './Icon.tsx'
import { useEffect, useRef, useState, useMemo } from 'react'
import {ImpactPanel} from './ImpactPanel.tsx'
import type { CodeSymbol, Depth, Direction } from '../shared/contracts.ts'
import type { Explorer, Exchange, ModuleView, Note, ProjectChoice, ProjectView, Detail, Impact, Topic, WorkbenchResponse } from '../shared/workbench.ts'
import {answerChain, buildEvidence, refersToNode} from './graph-answer.ts'
import {impactSlice, type Layout} from './graph-layout.ts'
import { BuildBoard, type Operation } from './BuildBoard.tsx'
import { Conversation, type Native } from './Conversation.tsx'
import { Wiki, Handoff } from './Knowledge.tsx'
import type { Board } from '../shared/workbench.ts'
import {RepositoryHome,NodeSearch,Files,type Picker} from './Explorer.tsx'
import {MapCanvas} from './MapCanvas.tsx'
import {networkOf,types,type Filter} from './network.ts'

type Result = Extract<WorkbenchResponse, { answer: string }>
type View = 'graph' | 'source' | 'impact' | 'wiki'
type Focus = { uid: string; direction: Direction; depth: Depth; line?:number }
type Draft = { title: string; text: string; symbol: CodeSymbol; generation: string }
type Editor = { question: string; draft?: Draft }
type Reading = { topic?: Topic; note?: Note; module?: ModuleView; submitted?: string; result?: Result }
type Props = { picker?:Picker; native?: Native; exchange: Exchange; onBack(): void; onAsk?(question: string): boolean }

const examples = {
  desktop: ['Excel 和 PPT 的文件名怎么搜索？','从对话历史找回以前做的图，在哪里校验修订号？','修改 loadSessionWorkbench 会影响哪些功能？','哪些模块之间耦合最多？', 'Word 长对话如何保留上下文？', '工作台抽屉怎么固定入口？'],
  server: ['员工配置怎么回退？', '插件审批确认走哪段代码？', 'MCP 目录从哪里读取？'],
  generic: [],
}
const scope = {
  desktop: 'apps、packages、plugin-project',
  server: 'src、packages/protocol/src',
  generic: '项目源码',
}
const initialFilters = { direction: 'both', depth: 1 } as const

function downloadNote(note: Note) {
  const source = note.symbol.relativePath + ':' + note.symbol.startLine + '–' + note.symbol.endLine
  const data = new Blob(['# ' + note.title + '\n\n' + note.text + '\n\n依据 ' + source + '\n\n索引 ' + note.generation + '\n'], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = note.title.replace(/[<>:"/\\|?*]/g, '-') + '.md'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function renderLine(line:string) {
  // Restrict styling to individual tokens. React escapes the source as text.
  const tokens=line.split(/(\/\/.*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:export|async|await|const|let|return|function|class|type|interface|new|if|else|throw|try|catch|import|from|true|false|undefined|null)\b)/g)
  return tokens.map((text,i)=>i%2===0?text:
    <em key={i} className={text.startsWith('//')?'cx-comment':/^["']/.test(text)?'cx-string':'cx-keyword'}>{text}</em>)
}

function failureMessage(error: unknown) {
  return error instanceof Error ? error.message : '操作失败，请重试。'
}

/** The host owns panel lifetime. Unsaved edits stay in memory, keyed by the authorized project ID. */
export function Workbench(props: Props) {
  const [loaded,ready]=useState(false)
  const [connect,canConnect]=useState(false)
  const [choices, setChoices] = useState<ProjectChoice[]>([])
  const [id, setId] = useState('')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [editors, setEditors] = useState(new Map<string, Editor>())
  const pendingDrafts = Array.from(editors.values()).some(editor => editor.draft)
  useEffect(() => {
    const request = new AbortController()
    const { signal } = request
    void props.exchange<{ projects: ProjectChoice[];canConnect?:boolean }>({ action: 'projects' }, signal).then(({ projects,canConnect:allowed }) => {
      if (signal.aborted) return
      if (!projects.length&&!allowed) setError('没有可用项目，请联系管理员授权源码目录。')
      canConnect(Boolean(allowed))
      setChoices(projects)
      ready(true)
    }).catch(reason => { if (!signal.aborted) setError(failureMessage(reason)) })
    return () => request.abort()
  }, [props.exchange, attempt])

  function leave() {
    if (!pendingDrafts || window.confirm('仍有未保存的知识草稿。确定放弃并返回会话？')) props.onBack()
  }

  return <main className="ck-app" lang="zh-CN">
    {id ? <Workspace {...props} key={id} projectId={id} choices={choices} selectProject={next=>{setId(next);if(!next){ready(false);setChoices([]);setAttempt(attempt+1)}}}
      onBack={leave} pendingDrafts={pendingDrafts}
      editor={editors.get(id) ?? { question: '' }}
      edit={value => setEditors(previous => new Map(previous).set(id, value))} />
      : <RepositoryHome projects={choices} connect={connect} picker={props.picker} back={leave} exchange={props.exchange} loaded={loaded}
          error={error} retry={()=>{setError('');setAttempt(attempt+1)}} select={(id,options)=>{setChoices(options);setId(id)}}/>}
  </main>
}

type WorkspaceProps = Props & {
  projectId: string
  choices: ProjectChoice[]
  selectProject(id: string): void
  editor: Editor
  edit(next: Editor): void
  pendingDrafts: boolean
}

function Workspace({ native, exchange, onBack, onAsk, projectId, choices, selectProject, editor, edit, pendingDrafts }: WorkspaceProps) {
  const [mode,setMode]=useState<'build'|'use'>('build')
  const [board,setBoard]=useState<Board>()
  const [chat,setChat]=useState(Boolean(native))
  const [collapsed,collapse]=useState(true)
  const [opened,setOpened]=useState(false)
  const [flows,setFlows]=useState(false)
  const [menu,setMenu]=useState<'help'|'settings'>()
  const [rail,fold]=useState(false)
  const [filters,filtering]=useState(false)
  const [files,setFiles]=useState<string[]>([])
  const [hidden,hide]=useState<Filter[]>([])
  const [localOnly,localize]=useState(false)
  const [inspector,reveal]=useState(Boolean(editor.draft))
  const [selected,select]=useState(false)
  const [right,setRight]=useState(()=>{
    try {return localStorage.getItem('zx-code-workbench.dock')!=='left'}
    catch {return true}
  })
  const dockAction=right?'侧栏移到左侧':'侧栏移到右侧'
  function moveDock(){
    setRight(!right)
    try {localStorage.setItem('zx-code-workbench.dock',right?'left':'right')}
    catch { /* The desktop policy may disable storage. Keep the current layout in memory. */ }
  }
  function showResults(){
    setOpened(true)
    setFlows(false)
    collapse(false)
    setChat(false)
  }
  const [handoff,setHandoff]=useState('')
  const [project, setProject] = useState<ProjectView>()
  const [reading, setReading] = useState<Reading>({})
  const [detail, setDetail] = useState<Detail>()
  const [caller,chooseCaller]=useState('')
  const [impact, setImpact] = useState<Impact>()
  const net=useMemo(()=>detail?networkOf(localOnly?detail.graph:detail.background,hidden):undefined,[detail,localOnly,hidden])
  useEffect(()=>{
    if(!project?.generation)return
    const req=new AbortController()
    setFiles([])
    void exchange<Explorer>({action:'explore',projectId,generation:project.generation},req.signal)
      .then(data=>{if(!req.signal.aborted)setFiles(data.files)})
      .catch(err=>{if(!req.signal.aborted)setError(failureMessage(err))})
    return ()=>req.abort()
  },[project?.generation,projectId,exchange])
  const [impactMode,setImpactMode]=useState<Layout>('ripple')
  const [tab, setTab] = useState<View>('graph')
  const [focus, setFocus] = useState<Focus>()
  const [history, setHistory] = useState<Focus[]>([])
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const active = useRef<AbortController | undefined>(undefined)
  const [filter, setFilter] = useState('')
  const { draft, question } = editor
  const { topic, module, note, submitted, result } = reading
  const busy = Boolean(pending)
  const answer = result?.answer ?? topic?.summary
  const refs = result?.candidates ?? topic?.evidence ?? (module ? [module.entry] : [])
  const evidence = useRef<HTMLElement>(null)
  const main = useRef<HTMLElement>(null)

  async function perform(label: string, work: (signal: AbortSignal) => Promise<void>) {
    active.current?.abort()
    const request = new AbortController()
    active.current = request
    setPending(label)
    setError('')
    try { await work(request.signal) }
    catch (failure) {
      if (!request.signal.aborted) setError(failureMessage(failure))
    } finally {
      if (active.current === request) {
        active.current = undefined
        setPending('')
      }
    }
  }

  function reset(next: Reading) {
    select(false);reveal(false)
    setHandoff('')
    setReading(next)
    setDetail(undefined)
    setImpact(undefined)
    chooseCaller('')
    setFocus(undefined)
    setHistory([])
    setTab('graph')
    main.current?.scrollTo(0, 0)
  }

  async function lookup(signal: AbortSignal, generation: string, next: Focus, target: View = 'graph', path?:string[]) {
    const data = await exchange<Detail>({ action: 'inspect', projectId, generation, ...next,edge:path?.length===2?path:undefined }, signal)
    signal.throwIfAborted()
    setHandoff('')
    setFocus(next)
    setImpact(undefined)
    setDetail(data)
    setTab(target)
    reveal(target!=='graph')
    select(true)
    evidence.current?.scrollTo(0, 0)
  }

  async function showImpact(uid:string, generation:string,signal:AbortSignal) {
    const report=await exchange<Impact>({action:'impact',projectId,generation,uid},signal)
    signal.throwIfAborted()
    setImpact(report)
    chooseCaller(report.callers.find(c=>c.depth===2)?.symbol.uid??report.callers[0]?.symbol.uid??'')
    setTab('impact')
    reveal(true)
    evidence.current?.scrollTo(0,0)
  }

  function impactView(){
    if(!project || !focus)return
    void perform('正在核对全部上游调用',signal=>showImpact(focus.uid,project.generation,signal))
  }

  function manage(action:Operation,initial=false) {
    const labels={status:'正在核对项目版本',prepare:'正在生成候选，首次分析可能需要几分钟',verify:'正在验证源码引用与调用关系',activate:'正在复核源码并启用'}
    void perform(labels[action], async signal=>{
      let next:Board
      try {
        next=await exchange<Board>({action,projectId,candidateId:board?.candidate?.id ?? ''},signal)
        if (action==='prepare' && next.candidate) {
          signal.throwIfAborted()
          setBoard(next)
          setPending(labels.verify)
          next=await exchange<Board>({action:'verify',projectId,candidateId:next.candidate.id},signal)
        }
      } catch (error) {
        if (action==='activate' && !signal.aborted) {
          const current=await exchange<Board>({action:'status',projectId},signal)
          signal.throwIfAborted()
          setBoard(current)
        }
        throw error
      }
      signal.throwIfAborted()
      setBoard(next)
      if (next.stale) setHandoff('')
      if (initial && next.project && !next.candidate && !next.stale) setMode('use')
      if (next.project?.generation===project?.generation) return
      setProject(next.project)
      reset({})
      if (!next.project) {setMode('build');return}
      const entry=next.project.topics[0]?.evidence[0] ?? next.project.modules[0]?.entry
      if (entry){await lookup(signal,next.project.generation,{uid:entry.uid,...initialFilters});select(false)}
      if(editor.draft){reveal(true);setTab('source')}
    })
  }

  useEffect(() => {
    manage('status',true)
    return () => active.current?.abort()
  }, [exchange, projectId])

  function inspect(uid: string, target: View, direction = focus?.direction ?? 'both', depth = focus?.depth ?? 1, back = false, line?:number) {
    if (!project) return
    void perform('正在读取调用关系', async signal => {
      await lookup(signal, project.generation, { uid, direction, depth, line }, target)
      signal.throwIfAborted()
      if (back) setHistory(history.slice(0, -1))
      else if (focus && uid !== focus.uid) setHistory([...history, focus])
      if (target === 'source') evidence.current?.scrollIntoView({ block: 'nearest' })
    })
  }

  function search(text: string, anchor?: CodeSymbol) {
    const trimmed = text.trim()
    if (!project || !trimmed) return
    const node=anchor??(refersToNode(trimmed)?detail?.source.symbol:undefined)
    edit({ ...editor, question: trimmed })
    showResults()
    reset({ submitted: trimmed, module })
    void perform('正在检索源码', async signal => {
      const next = await exchange<Result>({
        action: 'search', question: trimmed, projectId, ...(node?{uid:node.uid,generation:project.generation}:{}), ...(module ? { module: module.name } : {}),
      }, signal)
      signal.throwIfAborted()
      if (next.generation !== project.generation) throw new Error('索引版本已变化。请更新索引后重新检索。')
      setReading({ submitted: trimmed, module, result: next })
      if (next.candidates.length && next.view) {
        if(next.view==='ripple')setImpactMode('ripple')
        localize(next.view==='chord')
        const uid=next.candidates[0].uid
        await lookup(signal, next.generation, { uid, ...initialFilters },'graph',next.path)
        if(next.view==='ripple') await showImpact(uid,next.generation,signal)
      }
    })
  }

  function open(next: Reading) {
    if (!project) return
    reset(next)
    main.current?.scrollIntoView({ block: 'start' })
    const entry = next.topic?.evidence[0] ?? next.module?.entry ?? next.note?.symbol
    if (entry && (!next.note || next.note.generation === project.generation)) {
      void perform('正在读取源码', signal =>
        lookup(signal, project.generation, { uid: entry.uid, ...initialFilters }, next.note ? 'source' : 'graph'))
    }
  }

  function save() {
    if (!project || !draft || draft.generation !== project.generation) return
    void perform('正在保存知识', async signal => {
      const saved = await exchange<{ note: Note }>({
        action: 'save', generation: draft.generation, projectId,
        uid: draft.symbol.uid, title: draft.title, text: draft.text,
      }, signal)
      signal.throwIfAborted()
      setProject({ ...project, notes: [saved.note, ...project.notes] })
      edit({ question })
      showResults()
      reset({ note: saved.note })
      await lookup(signal, project.generation, { uid: saved.note.symbol.uid, ...initialFilters }, 'source')
    })
  }

  const previous = history.at(-1)
  const modules = project?.modules.filter(item => item.name.toLowerCase().includes(filter.trim().toLowerCase())) ?? []
  const symbol = detail?.source.symbol
  const selectedImpact=useMemo(()=>symbol && impact?impactSlice(symbol,impact.callers,caller):undefined,[symbol,impact,caller])
  const matched=symbol && result?.candidates[0]?.uid===symbol.uid && result.view
  const chain=useMemo(()=>{
    if(!detail)return []
    if(tab==='impact'&&selectedImpact)return answerChain(selectedImpact.graph,selectedImpact.path)
    return matched?answerChain(detail.graph,result?.path):[]
  },[detail,tab,selectedImpact,matched,result])
  const context=project && detail && symbol ? buildEvidence({
    project:project.name,generation:project.generation,focus:symbol,chain,pending:detail.pending,
    checks:tab==='impact'?impact?.checks??[]:[],
  }):''
  const summary=(matched || (topic && topic.evidence[0]?.uid===symbol?.uid))?answer:detail?.summary
  const followUp=[submitted,summary?.slice(0,1600),context,'请按源码复核以上依据，区分已确认的调用和待验证的影响。'].filter(Boolean).join('\n\n')
  const selection = submitted ?? topic?.title ?? note?.title ?? (module && '模块概览')
  const buildPrompt=[
    '请帮我复核 '+choices.find(c=>c.id===projectId)?.name+' 的知识建设。仅根据以下统计指出缺失证据和下一步人工抽查项，不要改动文件。',
    ...(board?.candidate?.tasks.map(t=>t.label+' · '+t.evidence) ?? [project ? '请给出已启用索引的抽查清单。' : '尚未生成候选，请给出建设前的检查清单。']),
    ...(board?.candidate?.checks ?? []),
    project && '已启用索引 '+project.generation,
  ].filter(Boolean).join('\n')
  const prompt=mode==='build'?buildPrompt:board?.stale?'当前版本已过期，请先核实源码。\n'+followUp:followUp
  const isBuild=mode==='build'
  const showChat=isBuild||chat
  const name=choices.find(c=>c.id===projectId)?.name ?? ''
  const subject=isBuild ? (board?.candidate?'候选版本复核':project?'已启用版本复核':'建设前检查') : symbol?.name ?? '当前检索'
  const assistant=<div className="ck-chat" hidden={!showChat||flows}>
    {native ? <Conversation key={mode} native={native} exchange={exchange} projectId={projectId}
      mode={mode} prompt={prompt} subject={subject}
      source={isBuild ? name : symbol ? symbol.relativePath.split('/').pop()+':'+symbol.startLine : submitted}/>
      : <div className="ck-offline">
        <Icon name="terminal" size={28}/>
        <h3>本地建设</h3><p>生成并验证索引后，即可使用项目问答、图谱和 Wiki。嵌入式对话需在智询中打开。</p>
        <details className="ck-context"><summary>查看将提供给 AI 的依据</summary><p>{prompt}</p></details>
        {onAsk && <button disabled={pendingDrafts} onClick={()=>{if(!onAsk(prompt))setError('无法填入当前会话，请先处理已有草稿。')}}>在智询会话中复核</button>}
      </div>}
  </div>
  function enhance() {
    setMode('use')
    reveal(true)
    setTab('source')
    if (symbol && project && !draft) edit({...editor,draft:{symbol,generation:project.generation,title:symbol.name,text:''}})
  }
  function transfer() {
    if (!detail || !project || !symbol) return
    setHandoff('')
    void perform('正在整理影响范围',async signal=>{
      const data=await exchange<Impact>({action:'handoff',projectId,uid:symbol.uid,generation:project.generation},signal)
      signal.throwIfAborted()
      const callers=data.callers.slice(0,12).map(c=>'- '+c.depth+' 层 · '+c.symbol.name+' '+c.symbol.relativePath+':'+c.symbol.startLine)
      reveal(true)
      if(tab==='graph')setTab('source')
      setHandoff([
        '任务目标 '+(submitted ?? '复核 '+symbol.name+' 的实现及变更风险'),
        '项目 ID '+projectId,context,
        project.topics.find(t=>t.evidence.some(s=>s.uid===symbol.uid))?.summary,
        '直接调用方 '+data.direct+' · 间接 '+(data.callers.length-data.direct)+' · 上游文件 '+data.files,
        ...callers,data.callers.length>12?'仅列前 12 个调用方，请复查完整影响范围。':'',
        ...data.review.slice(0,5).map(s=>'待复核 '+s.relativePath+':'+s.line),
        '回归建议 '+data.checks.join(' '),
        '请先核对项目和索引与当前工作区是否匹配。确认修改范围和不应改变的行为，给出最小变更与验证方案，未授权前不要写文件。'
      ].filter(Boolean).join('\n'))
    })
  }
  const starters = project && examples[project.kind]
  const pick=(uid:string)=>{if(!busy)inspect(uid,'source')}
  const counts=<><span>{net?.nodes.length??0} 个节点</span><span>{net?.edges.length??0} 条边</span></>
  function navigate(uid:string){
    pick(uid)
    if((main.current?.closest('.ck-app')?.clientWidth??window.innerWidth)<=940)collapse(true)
  }
  const hideInspector=()=>{reveal(false);setTab('graph');setHandoff('')}
  const title=project?'检查更新':'重新读取'
  return <>
    <header className="cx-header">
      <button className="cx-logo" title="返回智询会话" aria-label="返回智询会话" onClick={onBack}><CodeMark size={28}/><b>智询代码</b></button>
      <div className="cx-project"><i/><select aria-label="选择项目" value={projectId} onChange={e=>selectProject(e.target.value)}>
        {choices.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}<option value="">选择仓库</option>
      </select></div>
      <NodeSearch projectId={projectId} exchange={exchange} generation={isBuild?undefined:project?.generation} select={pick}/>
      {!isBuild&&<button className="cx-agent" disabled={busy||!symbol||board?.stale} onClick={transfer}><Icon name="code"/>交给 Coding Agent<Icon name="ai"/></button>}
      {!isBuild&&<div className="cx-counts" title="当前采样画布">{counts}</div>}
      <button className="cx-mode" disabled={isBuild&&!project} onClick={()=>{setFlows(false);setMode(isBuild?'use':'build')}}><Icon name={isBuild?'network':'stack'}/>{isBuild?'使用':'建设'}<Icon name="next" size={12}/></button>
      <button title="设置" aria-label="设置" onClick={()=>setMenu(menu==='settings'?undefined:'settings')}><Icon name="gear" size={18}/></button>
      <button title="帮助" aria-label="帮助" onClick={()=>setMenu(menu==='help'?undefined:'help')}><Icon name="help" size={18}/></button>
      <button className="cx-ai" aria-expanded={!collapsed} onClick={()=>{setOpened(true);collapse(!collapsed);setFlows(false);setChat(Boolean(native))}}><Icon name="ai"/>智询 AI</button>
      {menu&&<><button className="cx-dismiss" aria-label="关闭菜单" onClick={()=>setMenu(undefined)}/>
        <div className="cx-menu">{menu==='settings'?<>
          <button disabled={busy} onClick={()=>{manage('status',!board);setMenu(undefined)}}><Icon name="refresh"/>{title}</button>
          <button onClick={()=>{moveDock();setMenu(undefined)}}><Icon name={right?'left':'right'}/>{dockAction}</button>
          <button onClick={()=>selectProject('')}><Icon name="folder"/>选择仓库</button>
          <button onClick={onBack}><Icon name="back"/>返回智询会话</button>
        </>:<>按 Ctrl K 搜索节点，点击文件或函数打开代码检查器。通过智询 AI 查看流程与项目问答。<br/>过滤器和查询只影响画布。项目检索与修改影响按已启用索引计算。外观跟随智询。</>}</div></>}
    </header>
    {pending&&<p role="status" className="ck-status">{pending}</p>}
    {error&&<p role="alert" className="ck-error">{error} <button disabled={busy} onClick={()=>manage('status',!board)}>{title}</button></p>}
    {board?.stale&&project&&<div className="ck-status">正在阅读已启用的旧版，源码已变化。请到建设页更新，交接前重新核对。</div>}
    {board&&<div className="cx-body" data-right={right} aria-busy={busy}>
      {!isBuild&&project&&<aside className="cx-rail" data-fold={rail}>
        <nav>
          {!rail&&<><button aria-pressed={!filters} onClick={()=>filtering(false)}>浏览器</button>
          <button aria-pressed={filters} onClick={()=>filtering(true)}>过滤器</button></>}
          <button aria-label={rail?'展开浏览器':'收起浏览器'} onClick={()=>fold(!rail)}><Icon name={rail?'right':'left'}/></button>
        </nav>
        <section hidden={filters||rail} className="cx-browser"><Files files={files} active={selected?symbol?.relativePath:undefined} select={pick}/></section>
        <section hidden={!filters||rail} className="cx-filters">
          {['节点类型','边类型'].map((caption,i)=><section key={caption}>
            <strong>{caption}</strong><p>切换图中{caption}的可见性</p>
            {types.slice(i*2,i*2+2).map(t=><button key={t} aria-pressed={!hidden.includes(t)} onClick={()=>hide(hidden.includes(t)?hidden.filter(v=>v!==t):[...hidden,t])}>
              <Icon name={t==='File'?'file':t==='Function'?'code':t==='Calls'?'branch':'link'}/>{t}<i/></button>)}</section>)}
          <section><strong>调用范围</strong>
            <button aria-pressed={localOnly} onClick={()=>localize(!localOnly)}>仅显示焦点调用<i/></button>
            {focus&&<div className="ck-filters">
              <label>方向 <select disabled={busy} value={focus.direction}
                onChange={event => {localize(true);inspect(focus.uid, 'graph', event.target.value as Direction)}}>
                <option value="both">上下游</option><option value="upstream">仅调用方</option><option value="downstream">仅被调用方</option>
              </select></label>
              <label>深度 <select disabled={busy} value={focus.depth}
                onChange={event => {localize(true);inspect(focus.uid, 'graph', focus.direction, Number(event.target.value) as Depth)}}>
                <option value="1">1 层</option><option value="2">2 层</option><option value="3">3 层</option>
              </select></label>
              <button type="button" disabled={!previous || busy} title="返回上个焦点" aria-label="返回上个焦点"
                onClick={() => previous && inspect(previous.uid, 'graph', previous.direction, previous.depth, true)}><Icon name="back"/></button>
            </div>}
          </section>
        </section>
        {!rail&&<footer>{counts}</footer>}
      </aside>}
      {isBuild?<BuildBoard board={{...board,project}} name={name} busy={busy} run={manage} enhance={enhance}/>:project&&
      <div className="cx-stage">
        {net?<MapCanvas net={net} selected={selected?symbol?.uid:undefined} path={chain.map(n=>n.uid)} pick={pick}/>:
          !busy&&<p className="cx-empty">请搜索节点或选择文件</p>}
        {inspector&&<aside ref={evidence} className="ck-evidence cx-inspect" data-view={tab} aria-label="代码检查器">
          <header><Icon name="code"/><strong>代码检查器</strong>
            <button aria-pressed={tab==='source'} onClick={()=>setTab('source')}>源码</button>
            <button aria-pressed={tab==='wiki'} onClick={()=>setTab('wiki')}>Wiki</button>
            <button disabled={!detail||busy} aria-pressed={tab==='impact'} onClick={impactView}>修改影响</button>
            <button className="cx-small-transfer" disabled={busy||board.stale||!symbol} onClick={transfer}>交给 Coding Agent</button>
            {symbol && !draft && <button type="button" disabled={busy} onClick={() => edit({ ...editor, draft: {
            title: (refs[0]?.uid === symbol.uid && (topic ?? result?.topic)?.title) || symbol.name,
            text: [matched?submitted:undefined,summary?.slice(0,2100),context].filter(Boolean).join('\n\n').slice(0,6000),
            symbol, generation: project.generation,
          } })}><Icon name="save"/>保存知识</button>}
            <button aria-label="收起检查器" onClick={hideInspector}><Icon name="left"/></button>
          </header>
          {symbol&&<div className="cx-pathbar"><b>已选择</b><Icon name="file"/><span title={symbol.relativePath}>{symbol.relativePath}:{symbol.startLine}</span><button aria-label="清除选择" onClick={()=>{hideInspector();select(false)}}><Icon name="close"/></button></div>}
          {handoff && <Handoff initial={handoff} close={()=>setHandoff('')}/>}
        {draft && <form className="ck-save" onSubmit={event => { event.preventDefault(); save() }}>
          <small>引用 {draft.symbol.name} · {draft.symbol.relativePath}:{draft.symbol.startLine}</small>
          <label>标题<input value={draft.title} required disabled={busy} maxLength={120}
            onChange={event => edit({ ...editor, draft: { ...draft, title: event.target.value } })} /></label>
          <label>知识正文<textarea value={draft.text} rows={4} required disabled={busy} maxLength={6000}
            placeholder="记录结论、适用条件或待验证项" onChange={event => edit({ ...editor, draft: { ...draft, text: event.target.value } })} /></label>
          {draft.generation !== project.generation && <p className="ck-muted">引用的索引版本已变化。请复制草稿，复核源码后重新保存。</p>}
          <div><button type="button" disabled={busy} onClick={() => edit({ question })}>取消</button>
            <button className="ck-primary" type="submit"
              disabled={busy || draft.generation !== project.generation || !draft.text.trim() || !draft.title.trim()}>保存</button></div>
        </form>}
          {detail&&focus&&symbol&&<>
          {tab==='wiki' ? <Wiki project={project} symbol={symbol} inspect={uid=>inspect(uid,'source')}/> : tab==='impact' && impact && selectedImpact ? <ImpactPanel selected={selectedImpact} current={caller} choose={chooseCaller} mode={impactMode} changeMode={setImpactMode} data={impact} detail={detail} project={project.name} generation={project.generation}
            open={(id,line)=>inspect(id,'source',focus.direction,focus.depth,false,line)}/> : <>
            {previous&&<button className="ck-return" onClick={()=>inspect(previous.uid,'graph',previous.direction,previous.depth,true)}>返回上个焦点</button>}
            <pre className="ck-snippet" key={symbol.uid}><code>{detail.source.text.split('\n').map((line, i) => (
              <span key={i} className={focus.line===detail.source.startLine+i?"ck-line-hit":undefined}><i>{detail.source.startLine + i}</i>{renderLine(line)}{'\n'}</span>))}</code></pre>
            {detail.source.endLine < symbol.endLine && <small>当前仅显示到第 {detail.source.endLine} 行。</small>}
          </>}
          <div className="ck-follow" role="group" aria-label="追问此节点">
            <button disabled={busy} onClick={()=>search('这个函数如何实现？',symbol)}>解释功能</button>
            <button disabled={busy} onClick={()=>search('修改它会影响哪些功能？',symbol)}>分析影响</button>
            <button disabled={busy} onClick={()=>search('这个节点有哪些跨文件依赖？',symbol)}>跨文件依赖</button>
          </div>
          </>}
        </aside>}
      </div>}
      <aside className="ck-assistant" hidden={collapsed} aria-label="项目侧栏">
        <nav className="cx-assist-tabs">
          {(native||isBuild)&&<button aria-pressed={!flows&&showChat} onClick={()=>{setChat(true);setFlows(false)}}><Icon name="ai"/>智询 AI</button>}
          {!isBuild&&<>
            <button aria-pressed={!flows&&!chat} onClick={showResults}><Icon name="search"/>项目问答</button>
            <button aria-pressed={flows} onClick={()=>setFlows(true)}><Icon name="branch"/>流程</button>
          </>}
          <button aria-label="收起侧栏" onClick={()=>collapse(true)}><Icon name={right?'right':'left'}/></button>
        </nav>
        {flows&&detail&&<section className="cx-flows"><h3>调用流程</h3>
          {chain.length>1&&<p>{chain.map(s=>s.name).join(' → ')}</p>}
          {!detail.graph.edges.length&&<p>当前焦点没有可确认的调用。</p>}
          {detail.graph.edges.map((e,i)=><button key={i} onClick={()=>navigate(e.targetUid)}>
            {detail.graph.nodes.find(n=>n.uid===e.sourceUid)?.name} → {detail.graph.nodes.find(n=>n.uid===e.targetUid)?.name}</button>)}</section>}
        {opened&&assistant}
        {!isBuild&&project&&<div className="ck-local" hidden={showChat||flows}>
          <section ref={main} className="ck-main" aria-label="查找和阅读项目知识">
        {project.unreadableNotes > 0 && <p className="ck-error">有 {project.unreadableNotes} 条笔记无法读取，原文件已保留。</p>}
        <form className="ck-search" onSubmit={event => { event.preventDefault(); search(question) }}>
          {module && <div className="ck-scope">
            <span>仅搜 <strong>{module.name}</strong></span>
            <button type="button" disabled={busy} aria-label="清除模块范围" onClick={() => setReading({})}>全项目</button>
          </div>}
          <div className="ck-query"><Icon name="search"/><input id="ck-question" aria-label="搜索代码" value={question} placeholder={module ? '输入模块内的函数名或文件名' : '问题、函数名或文件名'} maxLength={400}
            onChange={event => edit({ ...editor, question: event.target.value })} />
            <button type="submit" className="ck-primary" disabled={busy || !question.trim()}>检索</button></div>
        </form>
        {!selection && starters && starters.length > 0 && <div className="ck-starters" aria-label="试试这些问题">
          <h3>试试这些问题</h3>
          {starters.map(item => <button type="button" key={item} disabled={busy} onClick={() => search(item)}><Icon name="panel" size={15}/><span>{item}</span></button>)}
        </div>}
        {selection && <article className="ck-answer">
          <button className="ck-close" type="button" disabled={busy}
            onClick={() => module && submitted ? open({ module }) : setReading({})}>收起</button>
          <h3>{selection}</h3>
          {answer && <p className="ck-answer-text">{answer}</p>}
          {matched && chain.length>1 && <div className="ck-answer-chain" aria-label="当前调用路径">
            <small>当前调用路径</small>
            <div>{chain.map((s,i)=><span key={s.uid}>{i>0?' → ':''}<button type="button" disabled={busy}
              title={s.relativePath+':'+s.startLine} onClick={()=>inspect(s.uid,'source')}>{s.name}</button></span>)}</div>
          </div>}
          {module && !submitted && <p>{module.files} 个文件，{module.symbols} 个符号</p>}
          {note && <>
            <p className="ck-note-text">{note.text}</p>
            {note.generation !== project.generation && <p className="ck-muted">索引版本已变化，保存的引用需要复核。</p>}
            <small>{note.symbol.relativePath}:{note.symbol.startLine}</small>
            <div><button type="button" onClick={() => downloadNote(note)}>导出 Markdown</button></div>
          </>}
          {refs.length > 0 && <div className="ck-citations">
            <h4>{module && !submitted ? '代表符号' : '源码依据'}</h4>
            {refs.map(item => <button type="button" className="ck-citation" disabled={busy} aria-pressed={symbol?.uid === item.uid}
              key={item.uid} onClick={() => inspect(item.uid, 'source')}>
              <span>{item.name}</span><small>{item.relativePath}:{item.startLine}</small>
            </button>)}
          </div>}
          {onAsk && !native && submitted && <div>
            {context && <details className="ck-context"><summary>查看随问题附带的图谱依据</summary><p>{context}</p></details>}
            <button type="button" disabled={busy} onClick={() => {
            if (pendingDrafts && !window.confirm('仍有未保存的知识草稿。确定放弃并返回会话？')) return
            if (!onAsk(context ? followUp : submitted)) setError('没有可用的会话，或原会话已有草稿。请先打开会话并保留草稿。')
          }}>在智询会话中追问</button></div>}
        </article>}
      <nav className="ck-library" aria-label="项目知识">
        {project.notes.length > 0 && <section>
          <h3>已保存</h3>
          {project.notes.map(item => <button type="button" disabled={busy} aria-current={note?.id === item.id}
            className="ck-library-item" onClick={() => open({ note: item })} key={item.id}><Icon name="wiki" size={15}/>{item.title}</button>)}
        </section>}
        {project.topics.length > 0 && <section>
          <h3>项目专题</h3>
          {project.topics.map(item => <button type="button" disabled={busy} aria-current={(topic ?? result?.topic)?.id === item.id}
            className="ck-library-item" key={item.id} onClick={() => open({ topic: item })}><Icon name="wiki" size={15}/>{item.title}</button>)}
        </section>}
        <section>
          <div className="ck-module-filter">
            <h3>源码模块 <small>{project.modules.length}</small></h3>
            {project.modules.length > 6 && <input type="search" aria-label="筛选模块" placeholder="筛选模块"
              value={filter} onChange={event => setFilter(event.target.value)} />}
          </div>
          {modules.length === 0 && <p className="ck-muted">{filter ? '未找到匹配的模块。' : '没有可解析的模块。'}</p>}
          {modules.map(item => <button type="button" disabled={busy} className="ck-library-item ck-module" key={item.name}
            aria-current={module?.name === item.name} onClick={() => open({ module: item })}>
            <span><Icon name="folder" size={15}/>{item.name}</span><small>{item.files} 个文件 · {item.symbols} 个符号</small>
          </button>)}
        </section>
      </nav>
      </section>
        </div>}
      </aside>
    </div>}
    {board && <footer className="ck-foot">
      <span data-ready={!!project&&!board.stale}><i/>{board.stale?'源码已变化':project?'就绪':'尚未启用'}</span>
      {project && <details className="ck-index-stats">
        <summary>{project.files.toLocaleString()} 个文件 · {project.symbols.toLocaleString()} 个符号 · {project.calls.toLocaleString()} 条静态调用</summary>
        <div>
          <p>{project.engine.name} {project.engine.version} 已分析 {project.engine.files} 个文件，TypeScript 复核调用。SDK 提取 {project.engine.calls} 条调用记录，已匹配 {project.engine.matched} 处，补充 {project.engine.added} 处。</p>
          <p>建库方式　{project.cached?'已核对源码并复用快照':'本次重新分析'}</p>
          <p>源码范围　{scope[project.kind]}</p>
          <p>索引版本　{project.generation}</p>
          <p>知识目录　{project.knowledgeDir}</p>
        </div>
      </details>}
      {!isBuild&&<div className="cx-counts">采样 · {counts}</div>}

    </footer>}
  </>
}
