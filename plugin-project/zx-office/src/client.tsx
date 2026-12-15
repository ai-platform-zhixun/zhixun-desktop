import { useEffect, useRef, useState } from 'react'
import { Home, Icon, type Recent } from './home'
import styles from './office.css'
import {VersionHistory} from './history'
import historyStyles from './history.css'
import { FilePanel } from './sheets'

export const name = 'zx-office'
export const inject = ['slots','layout']
type Context = {
  layout: { selectPanel(panel: string | null): void }
  slots: {
    inject(name: string, register: () => () => void): () => void
    register(options: { name: string; key: string }, panel: () => React.JSX.Element): () => void
  }
  effect(effect: () => () => void, label: string): void
}
type State = { name: string; dirty: boolean; ready: boolean; writing?: boolean; protectedAt?:number; hasRecovery?:boolean; historyError?:string;hasFile?:boolean;scope?:string;sheet?:string }
type Answer = { resolve(value: unknown): void; reject(error: Error): void; timer: number }

// Keep one live browsing context across workbench switches. Moving or removing
// the iframe on unmount would silently lose edits in the renderer.
export class OfficeView {
  readonly frame = document.createElement('iframe')
  readonly pending = new Map<string, Answer>()
  state: State = { name:'文档工作台', dirty:false, ready:false }
  url = ''
  loading = false
  problem = ''
  active?: HTMLElement
  onChange?: () => void
  constructor(readonly kind:'docs'|'sheets'|'slides'='docs') {
    this.frame.title = kind==='docs'?'Word 文档编辑器':kind==='slides'?'PPT 演示文稿编辑器':'Excel 表格编辑器'
    this.frame.className = kind==='docs'?'zx-office-frame':'zx-office-frame zx-'+kind+'-frame'
    this.frame.allow = 'clipboard-read; clipboard-write; local-fonts'
    this.frame.referrerPolicy = 'no-referrer'
    this.frame.hidden = true
    window.addEventListener('message', this.receive)
  }
  private receive = (e: MessageEvent) => {
    if (!this.url || e.source !== this.frame.contentWindow || e.origin !== new URL(this.url).origin) return
    const data = e.data
    if (data?.type === 'genoffice:disconnected') {
      this.problem = this.kind==='docs'?'编辑器已断开。先复制尚未备份的文字，重连后可在版本历史找回草稿。':this.kind==='slides'?'演示文稿已断开。重连前请核对未保存的内容。':'表格连接已断开，请先复制未保存的数据。重连后可从最近记录检查恢复副本。'
      for(const entry of this.pending.values()){clearTimeout(entry.timer);entry.reject(Error('连接已断开，请先核对文档状态。'))}
      this.pending.clear()
      this.onChange?.()
    }
    if (data?.type !== 'zx-office') return
    if (data.state) { this.state = data.state; this.onChange?.() }
    const request = this.pending.get(data.id)
    if (!request) return
    this.pending.delete(data.id)
    clearTimeout(request.timer)
    if (data.error) request.reject(Error(data.error))
    else request.resolve(data.value)
  }
  async start() {
    if (this.loading) return
    this.loading = true
    this.problem = ''
    this.onChange?.()
    try {
      const response = await fetch('api/zx-office',{ method:'POST', headers:{'content-type':'application/json'},
        body: JSON.stringify({ origin:location.origin }), signal:AbortSignal.timeout(35000) })
      const result = await response.json()
      if (!response.ok) throw Error(result.error)
      const url = new URL(result.url)
      if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.pathname !== '/docs/') throw Error('编辑器地址无效')
      url.pathname='/'+this.kind+'/'
      this.url = url.href
      this.state.ready = false
      this.frame.src = this.url
      if (!this.frame.isConnected) document.body.appendChild(this.frame)
      if (this.active) this.place()
    } catch (e) { this.problem = e instanceof Error ? e.message : '无法启动文档编辑器' }
    finally { this.loading = false; this.onChange?.() }
  }
  place = () => {
    const bounds = this.active?.getBoundingClientRect()
    this.frame.hidden = !bounds || !bounds.width || !bounds.height || !this.active?.getClientRects().length
    if (bounds) Object.assign(this.frame.style,{ left:bounds.x+'px', top:bounds.y+'px',
      width:bounds.width+'px', height:bounds.height+'px' })
  }
  request<T>(op:string, args:object = {}) {
    return new Promise<T>((resolve,reject) => {
      if (!this.frame.contentWindow || !this.state.ready || this.problem) return reject(Error('请等待文档就绪'))
      const id = crypto.randomUUID()
      const timer = window.setTimeout(() => {
        this.pending.delete(id)
        reject(Error('未收到编辑结果，请先核对文档当前状态'))
      }, ['save','save-as','open','new','recent','restore-version','checkpoint'].includes(op) ? 300000 : 15000)
      this.pending.set(id,{resolve: value => resolve(value as T),reject,timer})
      this.frame.contentWindow.postMessage({ type:'zx-office:request', id, op, ...args },new URL(this.url).origin)
    })
  }
  close() {
    window.removeEventListener('message', this.receive)
    for (const req of this.pending.values()) { clearTimeout(req.timer); req.reject(Error('编辑器已关闭')) }
    this.pending.clear()
    this.frame.remove()
  }
}
export function apply(ctx: Context) {
  const view = new OfficeView()
  const sheets = new OfficeView('sheets')
  const slides = new OfficeView('slides')
  const request:typeof view.request=view.request.bind(view)
  ctx.effect(() => {
    const style = document.createElement('style')
    style.textContent = styles + historyStyles
    document.head.append(style)
    return () => { view.close(); sheets.close(); slides.close(); style.remove() }
  },'文档工作台编辑器')
  let current=false
  let showHome=true
  function Panel() {
    const [historyOpen,setHistoryOpen]=useState(false)
    const [home,setHome]=useState(showHome)
    const [files,setFiles]=useState<Recent[]>([])
    const [issue,setIssue]=useState('')
    const [attempt,refresh]=useState(0)
    function switchPage(next:boolean){showHome=next;setHome(next);setNotice('');setIssue('')}
    function enter(action:'new'|'open'|'resume'|'recent'|'ask',key?:string){
      void perform(async()=>{
        if(action==='ask')await view.request('ask')
        else if(action!=='resume'){
          const ok=await view.request<boolean>(action,{key})
          if(!ok)return
        }
        current=true
        switchPage(false)
      })
    }
    const ref = useRef<HTMLDivElement>(null)
    const [,render] = useState(0)
    const [notice,setNotice] = useState('')
    const [busy,setBusy] = useState(false)
    async function perform(run: () => Promise<void>) {
      setBusy(true)
      setNotice('')
      try { await run() }
      catch (e) { setNotice(e instanceof Error ? e.message : '操作失败') }
      finally { setBusy(false) }
    }
    useEffect(() => {
      view.active = home?undefined:ref.current!
      let wasDirty=view.state.dirty
      view.onChange = () => {
        if(view.state.dirty&&!wasDirty)setNotice(old=>old==='已保存'?'':old)
        if(view.problem)setHistoryOpen(false)
        wasDirty=view.state.dirty
        render(n=>n+1)
      }
      const observer = new ResizeObserver(view.place)
      const afterTransition = () => requestAnimationFrame(view.place)
      document.addEventListener('transitionend',afterTransition)
      if(view.active)observer.observe(view.active)
      window.addEventListener('resize',view.place)
      if (!view.url&&!view.problem) void view.start()
      view.place()
      return () => {
        observer.disconnect()
        document.removeEventListener('transitionend',afterTransition)
        window.removeEventListener('resize',view.place)
        view.active = undefined
        view.onChange = undefined
        view.frame.hidden = true
      }
    },[home])
    useEffect(()=>{
      if(!home||!view.state.ready||view.problem)return
      let live=true
      void view.request<Recent[]>('list').then(items=>{if(live)setFiles(items)},()=>{if(live)setIssue('读取最近文档失败')})
      return ()=>{live=false}
    },[home,view.state.ready,attempt])
    function save(as: boolean) {
      void perform(async () => {
        const saved = await view.request<boolean>('save',{as})
        setNotice(saved ? '已保存' : '未保存，请查看编辑器提示。')
      })
    }
    return <section className="zx-office" aria-label="文档工作台">
      <header>
        <button onClick={()=>ctx.layout.selectPanel(null)} title="返回智询，保留当前文档" aria-label="返回智询"><Icon id="back" size={17}/></button>
        <button disabled={busy} className="zx-tab" aria-label="文档首页" aria-pressed={home} onClick={()=>switchPage(true)}><img src="/icon.png" width="18" height="18" alt="" draggable={false}/>智询</button>
        {current&&<button className="zx-tab zx-current" aria-pressed={!home} disabled={busy} onClick={()=>switchPage(false)} title={view.state.name}>
          <strong>{view.state.name}</strong>{view.state.dirty&&<span>未保存</span>}{view.state.writing&&<span>写作中</span>}
        </button>}
        <button disabled={busy||!view.state.ready||!!view.problem} onClick={()=>enter('new')} aria-label="新建" title="新建 Word 文档">＋</button>
        <div className="zx-gap"/>
        {!home && !!view.state.protectedAt&&<small className="zx-snapshot" title={new Date(view.state.protectedAt).toLocaleTimeString()}>草稿已保留</small>}
        <button aria-label="版本历史" disabled={busy||!view.state.ready||!!view.problem} onClick={()=>setHistoryOpen(true)}>
          版本历史{view.state.hasRecovery&&<span className="zx-draft">有待恢复草稿</span>}
        </button>
        {!home&&<fieldset disabled={busy||!view.state.ready||!!view.problem}>
          <button onClick={()=>enter('open')}>打开</button>
          <button onClick={()=>save(false)}>保存</button>
          <button onClick={()=>save(true)}>另存为</button>
        </fieldset>}
      </header>
      {historyOpen&&!view.problem&&<VersionHistory request={request} current={current} dirty={view.state.dirty}
        writing={!!view.state.writing} close={()=>setHistoryOpen(false)}
        open={()=>{current=true;switchPage(false);setHistoryOpen(false)}}/>}
      {view.state.historyError&&<div role="alert">{view.state.historyError}</div>}
      {home?<Home recent={files} ready={view.state.ready&&!view.problem} busy={busy}
        current={current?view.state:undefined} enter={enter} error={view.problem||issue||notice}
        reload={()=>{setNotice('');setIssue('');if(view.problem)void view.start();else refresh(v=>v+1)}}/>:<>
      {notice && <div role="status">{notice}<button aria-label="关闭提示" onClick={()=>setNotice('')}>×</button></div>}
      {view.problem && <div role="alert">{view.problem}<button onClick={()=>void view.start()}>重新连接</button></div>}
      <div className="zx-host" ref={ref}>{!view.state.ready && !view.problem && '正在打开 Word…'}</div>
      </>}
    </section>
  }
  function Slides(){return <FilePanel view={slides} back={()=>ctx.layout.selectPanel(null)}/>}
  ctx.effect(()=>ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:'zx-slides'},Slides)),'PPT 工作台主面板')
  function Excel(){return <FilePanel view={sheets} back={()=>ctx.layout.selectPanel(null)}/>}
  ctx.effect(()=>ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:'zx-sheets'},Excel)),'表格工作台主面板')
  ctx.effect(()=>ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:name},Panel)),'文档工作台主面板')
}
