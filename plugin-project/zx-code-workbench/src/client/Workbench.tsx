import { useEffect, useRef, useState } from 'react'
import type { CallGraph, CodeSymbol, Depth, Direction } from '../shared/contracts.ts'
import type { Exchange, Note, ProjectView, SourceExcerpt, Topic } from '../shared/workbench.ts'
import { Graph } from './Graph.tsx'

type Result = { candidates: CodeSymbol[]; generation: string; expanded: boolean; topic?: Topic }
type Detail = { graph: CallGraph; source: SourceExcerpt }
const starters = ['插件审批确认走哪段代码？', '员工配置怎么回退？', 'MCP 目录从哪里读取？']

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

/** The code knowledge workbench inside the host's main panel. */
export function Workbench({ exchange, onBack, onAsk }: { exchange: Exchange; onBack(): void; onAsk?(question: string): boolean }) {
  const [project, setProject] = useState<ProjectView>()
  const [question, setQuestion] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [result, setResult] = useState<Result>()
  const [detail, setDetail] = useState<Detail>()
  const [topic, setTopic] = useState<Topic>()
  const [note, setNote] = useState<Note>()
  const [tab, setTab] = useState<'source' | 'graph'>('graph')
  const [depth, setDepth] = useState<Depth>(1)
  const [direction, setDirection] = useState<Direction>('both')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<{ title: string; text: string }>()
  const active = useRef<AbortController | undefined>(undefined)
  const answer = useRef<HTMLElement>(null)

  async function perform(label: string, work: (signal: AbortSignal) => Promise<void>) {
    active.current?.abort()
    const request = new AbortController()
    active.current = request
    setPending(label)
    setError('')
    try { await work(request.signal) }
    catch (failure) {
      if (!request.signal.aborted) setError(failure instanceof Error ? failure.message : '操作失败，请重试。')
    } finally {
      if (active.current === request) {
        active.current = undefined
        setPending('')
      }
    }
  }
  async function load(refresh = false) {
    await perform(refresh ? '正在更新索引' : '正在读取项目', async signal => {
      const next = await exchange<ProjectView>({ action: refresh ? 'refresh' : 'project' }, signal)
      signal.throwIfAborted()
      setProject(next)
      setTopic(undefined)
      setNote(undefined)
      setDetail(undefined)
      setResult(undefined)
      setDraft(undefined)
      setSubmitted('')
    })
  }
  useEffect(() => {
    void load()
    return () => active.current?.abort()
  }, [exchange])

  async function lookup(uid: string, generation: string, signal: AbortSignal, side = direction, levels = depth) {
    const next = await exchange<Detail>({ action: 'inspect', uid, generation, direction: side, depth: levels }, signal)
    signal.throwIfAborted()
    setDetail(next)
  }
  const inspect = (uid: string, target?: typeof tab, side = direction, levels = depth) => {
    if (!project) return
    setDraft(undefined)
    if (target) setTab(target)
    return perform('正在读取调用关系', signal => lookup(uid, project.generation, signal, side, levels))
  }
  function search(text: string) {
    if (!project || !text.trim()) return
    setQuestion(text)
    setSubmitted(text)
    setTopic(undefined)
    setNote(undefined)
    setResult(undefined)
    setDetail(undefined)
    setDraft(undefined)
    void perform('正在检索源码', async signal => {
      const next = await exchange<Result>({ action: 'search', question: text }, signal)
      signal.throwIfAborted()
      setResult(next)
      if (next.candidates[0]) await lookup(next.candidates[0].uid, next.generation, signal)
      answer.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    })
  }
  function showTopic(next: Topic) {
    active.current?.abort()
    setTopic(next)
    setNote(undefined)
    setSubmitted('')
    setResult(undefined)
    setDetail(undefined)
    if (next.evidence[0]) void inspect(next.evidence[0].uid, 'graph')
  }
  function showNote(next: Note) {
    active.current?.abort()
    setNote(next)
    setTopic(undefined)
    setSubmitted('')
    setResult(undefined)
    setDetail(undefined)
    setDraft(undefined)
    if (next.generation === project?.generation) void inspect(next.symbol.uid, 'source')
  }
  function save() {
    if (!project || !detail || !draft) return
    void perform('正在保存知识', async signal => {
      const saved = await exchange<{ note: Note }>({
        action: 'save', generation: project.generation,
        uid: detail.source.symbol.uid, title: draft.title, text: draft.text,
      }, signal)
      signal.throwIfAborted()
      setProject(previous => previous ? { ...previous, notes: [saved.note, ...previous.notes] } : previous)
      setDraft(undefined)
      showNote(saved.note)
    })
  }
  const refs = result?.candidates ?? topic?.evidence ?? []
  const summary = (topic ?? result?.topic)?.summary

  function citation(symbol: CodeSymbol) {
    return <button type="button" className="ck-citation" aria-pressed={detail?.source.symbol.uid === symbol.uid}
      key={symbol.uid} onClick={() => inspect(symbol.uid, 'source')}>
      <span>{symbol.name}</span><small>{symbol.relativePath}:{symbol.startLine}</small>
    </button>
  }

  return <main className="ck-app">
    <header className="ck-header">
      <button type="button" className="ck-back" onClick={onBack} aria-label="返回智询会话">←</button>
      <h1>代码知识工作台</h1>
      <span className="ck-workspace-label">智询服务端</span>
      <button type="button" className="ck-refresh" disabled={Boolean(pending)} onClick={() => load(true)}>更新索引</button>
    </header>
    <div className="ck-areas">
      <nav className="ck-library" aria-label="项目知识">
        <div className="ck-project">
          <span className="ck-glyph" aria-hidden="true">&lt;/&gt;</span>
          <div><h2>智询服务端</h2><small>{project ? project.files + ' 个源码文件' : '本地源码'}</small></div>
        </div>
        <h3>项目知识</h3>
        {(project?.topics ?? []).map(item => <button type="button" aria-current={(topic ?? result?.topic)?.id === item.id}
          className="ck-library-item" key={item.id} onClick={() => showTopic(item)}>{item.title}</button>)}
        <h3>已保存</h3>
        {project?.notes.length === 0 && <p className="ck-muted ck-library-empty">保存带有源码依据的笔记</p>}
        {project?.notes.map(item => <button type="button" aria-current={note?.id === item.id} className="ck-library-item"
          onClick={() => showNote(item)} key={item.id}>{item.title}</button>)}
      </nav>
      <section className="ck-main" aria-label="查找和阅读项目知识">
        <div className="ck-main-inner">
          <h2>查找源码与项目知识</h2>
          <form className="ck-search" onSubmit={event => { event.preventDefault(); search(question) }}>
            <label htmlFor="ck-question">搜索代码</label>
            <div><input id="ck-question" value={question} placeholder="输入中文问题、函数名或文件名" maxLength={400}
              onChange={event => setQuestion(event.target.value)} /><button type="submit" disabled={!project || !question.trim()}>检索</button></div>
          </form>
          {!submitted && !topic && !note && project && <div className="ck-starters" aria-label="试试这些问题">
            {starters.map(item => <button type="button" key={item} onClick={() => search(item)}>{item}</button>)}
          </div>}
          {pending && <p role="status" className="ck-status">{pending}</p>}
          {error && <p role="alert" className="ck-error">{error}</p>}
          {(submitted || topic || note) && <article className="ck-answer" ref={answer}>
            <h3>{topic?.title ?? note?.title ?? submitted}</h3>
            {summary && <p>{summary}</p>}
            {note && <>
              <p className="ck-note-text">{note.text}</p>
              {note.generation !== project?.generation && <p className="ck-muted">索引版本已变化，保存的引用需要复核。</p>}
              <small>{note.symbol.relativePath}:{note.symbol.startLine}</small>
              <div><button type="button" onClick={() => downloadNote(note)}>导出 Markdown</button></div>
            </>}
            {refs.length > 0 && <div className="ck-citations"><h4>源码依据</h4>{refs.map(citation)}</div>}
            {result && refs.length === 0 && <p className="ck-muted">当前索引未找到相关候选。可尝试具体文件名或符号名称。</p>}
            {onAsk && submitted && <div><button type="button" onClick={() => {
              if (!onAsk(submitted)) setError('没有可用的会话，或原会话已有草稿。请先打开会话并保留草稿。')
            }}>在智询会话中追问</button></div>}
          </article>}
          {!submitted && !topic && !note && project && <div className="ck-index-stats">
            <span><strong>{project.symbols}</strong> 个源码符号</span>
            <span><strong>{project.calls}</strong> 条静态调用</span>
            <span title={project.generation}>索引 {project.generation.slice(0, 8)}</span>
          </div>}
        </div>
      </section>
      <aside className="ck-evidence" aria-label="证据与调用图谱">
        <div className="ck-evidence-title">
          <div className="ck-tabs" aria-label="证据视图">
            <button type="button" aria-pressed={tab === 'graph'} onClick={() => setTab('graph')}>调用图谱</button>
            <button type="button" aria-pressed={tab === 'source'} onClick={() => setTab('source')}>源码</button>
          </div>
          {detail && <button type="button" onClick={() => setDraft({
            title: (topic ?? result?.topic)?.title ?? detail.source.symbol.name,
            text: summary ?? '',
          })}>保存知识</button>}
        </div>
        {!detail && <div className="ck-evidence-empty"><p>选择一条源码依据，查看实现和上下游。</p></div>}
        {detail && <>
          <div className="ck-focus"><strong>{detail.source.symbol.name}</strong><small>{detail.source.symbol.relativePath}:{detail.source.symbol.startLine}</small></div>
          {tab === 'graph' ? <>
            <div className="ck-filters">
              <label>方向 <select value={direction} onChange={event => {
                const side = event.target.value as Direction
                setDirection(side)
                void inspect(detail.graph.focusUid, 'graph', side)
              }}><option value="both">上下游</option><option value="upstream">仅调用方</option><option value="downstream">仅被调用方</option></select></label>
              <label>深度 <select value={depth} onChange={event => {
                const levels = Number(event.target.value) as Depth
                setDepth(levels)
                void inspect(detail.graph.focusUid, 'graph', direction, levels)
              }}><option value="1">1 层</option><option value="2">2 层</option><option value="3">3 层</option></select></label>
            </div>
            <Graph graph={detail.graph} onFocus={uid => inspect(uid, 'graph')} />
            <p className="ck-muted ck-graph-foot">箭头从调用者指向被调用者。仅显示当前源码可解析的静态调用。</p>
          </> : <pre className="ck-snippet"><code>{detail.source.text.split('\n').map((line, i) => (
            <span key={i}><i>{detail.source.symbol.startLine + i}</i>{line + '\n'}</span>))}</code></pre>}
        </>}
        {draft && <form className="ck-save" onSubmit={event => { event.preventDefault(); save() }}>
          <label>标题<input value={draft.title} required maxLength={120} onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
          <label>知识正文<textarea value={draft.text} rows={5} required maxLength={6000}
            placeholder="记录结论、适用条件或待验证项" onChange={event => setDraft({ ...draft, text: event.target.value })} /></label>
          <div><button type="button" onClick={() => setDraft(undefined)}>取消</button><button className="ck-primary" type="submit" disabled={Boolean(pending)}>保存</button></div>
        </form>}
      </aside>
    </div>
  </main>
}
