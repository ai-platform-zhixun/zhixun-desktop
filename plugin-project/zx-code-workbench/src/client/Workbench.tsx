import { useEffect, useRef, useState, useMemo } from 'react'
import {ImpactPanel} from './ImpactPanel.tsx'
import type { CodeSymbol, Depth, Direction } from '../shared/contracts.ts'
import type { Exchange, ModuleView, Note, ProjectChoice, ProjectView, Detail, Impact, Topic, WorkbenchResponse } from '../shared/workbench.ts'
import {answerChain, buildEvidence, refersToNode} from './graph-answer.ts'
import {impactSlice, type Layout} from './graph-layout.ts'
import { Graph } from './Graph.tsx'

type Result = Extract<WorkbenchResponse, { answer: string }>
type View = 'graph' | 'source' | 'impact'
type Focus = { uid: string; direction: Direction; depth: Depth; line?:number }
type Draft = { title: string; text: string; symbol: CodeSymbol; generation: string }
type Editor = { question: string; draft?: Draft }
type Reading = { topic?: Topic; note?: Note; module?: ModuleView; submitted?: string; result?: Result }
type Props = { exchange: Exchange; onBack(): void; onAsk?(question: string): boolean }

const examples = {
  desktop: ['从对话历史找回以前做的图，在哪里校验修订号？','修改 loadSessionWorkbench 会影响哪些功能？','哪些模块之间耦合最多？', 'Word 长对话如何保留上下文？', '工作台抽屉怎么固定入口？'],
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

function failureMessage(error: unknown) {
  return error instanceof Error ? error.message : '操作失败，请重试。'
}

/** The host owns panel lifetime. Unsaved edits stay in memory, keyed by the authorized project ID. */
export function Workbench(props: Props) {
  const [choices, setChoices] = useState<ProjectChoice[]>([])
  const [id, setId] = useState('')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [editors, setEditors] = useState(new Map<string, Editor>())
  const pendingDrafts = Array.from(editors.values()).some(editor => editor.draft)
  useEffect(() => {
    const request = new AbortController()
    const { signal } = request
    void props.exchange<{ projects: ProjectChoice[] }>({ action: 'projects' }, signal).then(({ projects }) => {
      if (signal.aborted) return
      if (!projects.length) setError('没有可用项目，请联系管理员授权源码目录。')
      else {
        setChoices(projects)
        setId(projects[0].id)
      }
    }).catch(reason => { if (!signal.aborted) setError(failureMessage(reason)) })
    return () => request.abort()
  }, [props.exchange, attempt])

  function leave() {
    if (!pendingDrafts || window.confirm('仍有未保存的知识草稿。确定放弃并返回会话？')) props.onBack()
  }

  return <main className="ck-app" lang="zh-CN">
    {id ? <Workspace {...props} key={id} projectId={id} choices={choices} selectProject={setId}
      onBack={leave} pendingDrafts={pendingDrafts}
      editor={editors.get(id) ?? { question: '' }}
      edit={value => setEditors(previous => new Map(previous).set(id, value))} />
      : <>
        <header className="ck-header">
          <button type="button" className="ck-back" onClick={leave} aria-label="返回智询会话">←</button>
          <h1>代码知识工作台</h1>
        </header>
        {error ? <p role="alert" className="ck-error">{error}
          <button type="button" onClick={() => { setError(''); setAttempt(attempt + 1) }}>重试</button>
        </p> : <p role="status" className="ck-status">正在读取项目列表</p>}
      </>}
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

function Workspace({ exchange, onBack, onAsk, projectId, choices, selectProject, editor, edit, pendingDrafts }: WorkspaceProps) {
  const [project, setProject] = useState<ProjectView>()
  const [reading, setReading] = useState<Reading>({})
  const [detail, setDetail] = useState<Detail>()
  const [caller,chooseCaller]=useState('')
  const [impact, setImpact] = useState<Impact>()
  const [graphMode,setGraphMode]=useState<Layout>('cluster')
  const [impactMode,setImpactMode]=useState<Layout>('ripple')
  const [tab, setTab] = useState<View>('graph')
  const [focus, setFocus] = useState<Focus>()
  const [history, setHistory] = useState<Focus[]>([])
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const active = useRef<AbortController>()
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
    setFocus(next)
    setImpact(undefined)
    setDetail(data)
    setTab(target)
    evidence.current?.scrollTo(0, 0)
  }

  async function showImpact(uid:string, generation:string,signal:AbortSignal) {
    const report=await exchange<Impact>({action:'impact',projectId,generation,uid},signal)
    signal.throwIfAborted()
    setImpact(report)
    chooseCaller(report.callers.find(c=>c.depth===2)?.symbol.uid??report.callers[0]?.symbol.uid??'')
    setTab('impact')
    evidence.current?.scrollTo(0,0)
  }

  function impactView(){
    if(!project || !focus)return
    void perform('正在核对全部上游调用',signal=>showImpact(focus.uid,project.generation,signal))
  }

  function load(refresh = false) {
    void perform(refresh ? '正在更新索引' : '正在读取本地源码，首次建立索引可能需要几分钟。', async signal => {
      const next = await exchange<ProjectView>({ action: refresh ? 'refresh' : 'project', projectId }, signal)
      signal.throwIfAborted()
      setProject(next)
      reset({})
      const entry = next.topics[0]?.evidence[0] ?? next.modules[0]?.entry
      if (entry) await lookup(signal, next.generation, { uid: entry.uid, ...initialFilters })
    })
  }

  useEffect(() => {
    load()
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
        else setGraphMode(next.view)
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
  const starters = project && examples[project.kind]
  return <>
    <header className="ck-header">
      <button type="button" className="ck-back" onClick={onBack} aria-label="返回智询会话">←</button>
      <h1>代码知识工作台</h1>
      <select aria-label="选择项目" value={projectId} onChange={event => selectProject(event.target.value)}>
        {choices.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      {project && <details className="ck-index-stats">
        <summary>{project.files.toLocaleString()} 个文件 · {project.symbols.toLocaleString()} 个符号 · {project.calls.toLocaleString()} 条静态调用</summary>
        <div>
          <p>CodeGraph {project.engine.version} 已分析 {project.engine.files} 个文件，TypeScript 复核调用。SDK 提取 {project.engine.calls} 条调用记录，已匹配 {project.engine.matched} 处，补充 {project.engine.added} 处。</p>
          <p>建库方式　{project.cached?'已核对源码并复用快照':'本次重新分析'}</p>
          <p>源码范围　{scope[project.kind]}</p>
          <p>索引版本　{project.generation}</p>
          <p>知识目录　{project.knowledgeDir}</p>
        </div>
      </details>}
      <button type="button" className="ck-refresh" disabled={busy} onClick={() => load(Boolean(project))}>
        {project ? '更新索引' : '重新读取'}
      </button>
    </header>
    {pending && <p role="status" className="ck-status">{pending}</p>}
    {error && <p role="alert" className="ck-error">{error}</p>}
    {project && <div className="ck-areas" aria-busy={busy}>
      <section ref={main} className="ck-main" aria-label="查找和阅读项目知识">
        {project.unreadableNotes > 0 && <p className="ck-error">有 {project.unreadableNotes} 条笔记无法读取，原文件已保留。</p>}
        <form className="ck-search" onSubmit={event => { event.preventDefault(); search(question) }}>
          <label htmlFor="ck-question">项目问答</label>
          {module && <div className="ck-scope">
            <span>仅搜 <strong>{module.name}</strong></span>
            <button type="button" disabled={busy} aria-label="清除模块范围" onClick={() => setReading({})}>全项目</button>
          </div>}
          <div><input id="ck-question" aria-label="搜索代码" value={question} placeholder={module ? '输入模块内的函数名或文件名' : '输入中文问题、函数名或文件名'} maxLength={400}
            onChange={event => edit({ ...editor, question: event.target.value })} />
            <button type="submit" className="ck-primary" disabled={busy || !question.trim()}>检索</button></div>
        </form>
        {!selection && starters && starters.length > 0 && <div className="ck-starters" aria-label="试试这些问题">
          {starters.map(item => <button type="button" key={item} disabled={busy} onClick={() => search(item)}>{item}</button>)}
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
          {onAsk && submitted && <div>
            {context && <details className="ck-context"><summary>查看随问题附带的图谱依据</summary><p>{context}</p></details>}
            <button type="button" disabled={busy} onClick={() => {
            if (pendingDrafts && !window.confirm('仍有未保存的知识草稿。确定放弃并返回会话？')) return
            if (!onAsk(context ? followUp : submitted)) setError('没有可用的会话，或原会话已有草稿。请先打开会话并保留草稿。')
          }}>在智询会话中追问</button></div>}
        </article>}
      </section>
      <aside ref={evidence} className="ck-evidence" aria-label="证据与调用图谱">
        <div className="ck-evidence-title">
          <div className="ck-tabs" aria-label="证据视图">
            <button type="button" aria-pressed={tab === 'graph'} onClick={() => setTab('graph')}>调用图谱</button>
            <button type="button" disabled={!detail||busy} aria-pressed={tab==='impact'} onClick={impactView}>修改影响</button>
            <button type="button" disabled={!detail} aria-pressed={tab === 'source'} onClick={() => setTab('source')}>源码</button>
          </div>
          {symbol && !draft && <button type="button" disabled={busy} onClick={() => edit({ ...editor, draft: {
            title: (refs[0]?.uid === symbol.uid && (topic ?? result?.topic)?.title) || symbol.name,
            text: [matched?submitted:undefined,summary?.slice(0,2100),context].filter(Boolean).join('\n\n').slice(0,6000),
            symbol, generation: project.generation,
          } })}>保存知识</button>}
        </div>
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
        {!detail && !pending && <p className="ck-evidence-empty">暂无可显示的源码依据。可检索其他符号或选择模块。</p>}
        {detail && focus && symbol && <>
          <div className="ck-focus">
            <strong>{symbol.name}</strong>
            <small>{symbol.relativePath}:{symbol.startLine}–{symbol.endLine}</small>
          </div>
          <div className="ck-follow" role="group" aria-label="追问此节点">
            <span>追问此节点</span>
            <button disabled={busy} onClick={()=>search('这个函数如何实现？',symbol)}>解释功能</button>
            <button disabled={busy} onClick={()=>search('修改它会影响哪些功能？',symbol)}>分析影响</button>
            <button disabled={busy} onClick={()=>search('这个节点有哪些跨文件依赖？',symbol)}>跨文件依赖</button>
          </div>
          {tab==='impact' && impact && selectedImpact ? <ImpactPanel selected={selectedImpact} current={caller} choose={chooseCaller} mode={impactMode} changeMode={setImpactMode} data={impact} detail={detail} project={project.name} generation={project.generation}
            open={(id,line)=>inspect(id,'source',focus.direction,focus.depth,false,line)}/> : tab === 'graph' ? <>
            <div className="ck-filters">
              <label>方向 <select disabled={busy} value={focus.direction}
                onChange={event => inspect(focus.uid, 'graph', event.target.value as Direction)}>
                <option value="both">上下游</option><option value="upstream">仅调用方</option><option value="downstream">仅被调用方</option>
              </select></label>
              <label>深度 <select disabled={busy} value={focus.depth}
                onChange={event => inspect(focus.uid, 'graph', focus.direction, Number(event.target.value) as Depth)}>
                <option value="1">1 层</option><option value="2">2 层</option><option value="3">3 层</option>
              </select></label>
              <button type="button" disabled={!previous || busy}
                onClick={() => previous && inspect(previous.uid, 'graph', previous.direction, previous.depth, true)}>返回上个焦点</button>
            </div>
            <Graph path={chain.map(node=>node.uid)} mode={graphMode} changeMode={setGraphMode} key={JSON.stringify(focus)} graph={detail.graph} background={detail.background} onFocus={uid => {
              if (busy) return
              if (uid === focus.uid) setTab('source')
              else inspect(uid, 'graph')
            }} />
            <div className="ck-under">
              <button disabled={busy} onClick={impactView}>查看影响 · {detail.direct} 直接 · {detail.indirect} 间接 · {detail.pending} 待复核</button>
              <p>{detail.summary}</p>
            </div>
          </> : <>
            {previous&&<button className="ck-return" onClick={()=>inspect(previous.uid,'graph',previous.direction,previous.depth,true)}>返回上个焦点</button>}
            <pre className="ck-snippet" key={symbol.uid}><code>{detail.source.text.split('\n').map((line, i) => (
              <span key={i} className={focus.line===detail.source.startLine+i?"ck-line-hit":undefined}><i>{detail.source.startLine + i}</i>{line + '\n'}</span>))}</code></pre>
            {detail.source.endLine < symbol.endLine && <small>当前仅显示到第 {detail.source.endLine} 行。</small>}
          </>}
        </>}
      </aside>
      <nav className="ck-library" aria-label="项目知识">
        {project.notes.length > 0 && <section>
          <h3>已保存</h3>
          {project.notes.map(item => <button type="button" disabled={busy} aria-current={note?.id === item.id}
            className="ck-library-item" onClick={() => open({ note: item })} key={item.id}>{item.title}</button>)}
        </section>}
        {project.topics.length > 0 && <section>
          <h3>项目专题</h3>
          {project.topics.map(item => <button type="button" disabled={busy} aria-current={(topic ?? result?.topic)?.id === item.id}
            className="ck-library-item" key={item.id} onClick={() => open({ topic: item })}>{item.title}</button>)}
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
            <span>{item.name}</span><small>{item.files} 个文件 · {item.symbols} 个符号</small>
          </button>)}
        </section>
      </nav>
    </div>}
  </>
}
