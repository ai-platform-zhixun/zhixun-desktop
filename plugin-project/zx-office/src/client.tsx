import { useEffect, useRef, useState } from 'react'
import { Home, type Recent } from './home'
import styles from './office.css'

export const name = 'zx-office'
export const inject = ['slots','layout','sessions']
type PanelProps = {
  useSessions: (select:(state:{byId:Record<string,{id:string;retainedBy:{mainView?:number}}>})=>string|undefined)=>string|undefined
}
type Context = {
  sessions:{binding(id:string):unknown}
  get(key:'conversation'):{input?:{requestDraftInitialization:(binding:unknown,options:{prompt:string;whenDraftExists:'keep'})=>string}}|undefined
  layout: { selectPanel(panel: string | null): void }
  slots: {
    inject(name: string, register: () => () => void): () => void
    register(options: { name: string; key: string }, panel: (props:PanelProps) => React.JSX.Element): () => void
  }
  effect(effect: () => () => void, label: string): void
}
type State = { name: string; dirty: boolean; ready: boolean }
type Read = { key: string; text: string; selection: { text:string; startBlockIndex:number; endBlockIndex:number } }
type Edit = { key:string; find:string; replace:string }
type Answer = { resolve(value: unknown): void; reject(error: Error): void; timer: number }

// Keep one live browsing context across workbench switches. Moving or removing
// the iframe on unmount would silently lose edits in the renderer.
class WordView {
  readonly frame = document.createElement('iframe')
  readonly pending = new Map<string, Answer>()
  state: State = { name:'文档工作台', dirty:false, ready:false }
  url = ''
  loading = false
  problem = ''
  active?: HTMLElement
  onChange?: () => void
  onQuote?: (quote: string, index:number) => void
  constructor() {
    this.frame.title = 'Word 文档编辑器'
    this.frame.className = 'zx-office-frame'
    this.frame.allow = 'clipboard-read; clipboard-write; local-fonts'
    this.frame.referrerPolicy = 'no-referrer'
    this.frame.hidden = true
    window.addEventListener('message', this.receive)
  }
  private receive = (e: MessageEvent) => {
    if (!this.url || e.source !== this.frame.contentWindow || e.origin !== new URL(this.url).origin) return
    const data = e.data
    if (data?.type === 'genoffice:disconnected') {
      this.problem = '编辑器连接已中断。重新连接会打开空白文档，请先保留尚未保存的文字。'
      this.onChange?.()
    }
    if (data?.type === 'genoffice:ai-edit' && data.selection) {
      this.onQuote?.(data.selection.text, data.selection.startBlockIndex)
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
      }, ['save','open','new','recent'].includes(op) ? 300000 : 15000)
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
  const view = new WordView()
  ctx.effect(() => {
    const style = document.createElement('style')
    style.textContent = styles
    document.head.append(style)
    return () => { view.close(); style.remove() }
  },'文档工作台编辑器')
  let current=false
  let showHome=true
  let writing=''
  function Panel({useSessions}:PanelProps) {
    const session=useSessions(state=>Object.values(state.byId).find(item=>item.retainedBy.mainView)?.id)
    const [home,setHome]=useState(showHome)
    const [draft,setDraft]=useState(writing)
    const [files,setFiles]=useState<Recent[]>([])
    const [issue,setIssue]=useState('')
    const [attempt,refresh]=useState(0)
    function update(text:string){writing=text;setDraft(text)}
    function startDraft(text:string){
      const prompt=text.trim()
      if(!prompt)return
      try {
        const binding=session&&ctx.sessions.binding(session)
        if(!binding)throw Error('会话尚未就绪。请打开智询对话后再试。')
        const result=ctx.get('conversation')?.input?.requestDraftInitialization(binding,{prompt,whenDraftExists:'keep'})
        if(result!=='applied')throw Error(result==='preserved'?'主对话里已有草稿。请先处理原草稿，这里的写作要求会保留。':'当前对话暂时无法接收草稿，请稍后重试。')
        update('')
        ctx.layout.selectPanel(null)
      }catch(err){setIssue(err instanceof Error?err.message:'无法打开主对话')}
    }
    function switchPage(next:boolean){showHome=next;setHome(next);setNotice('');setIssue('');setEdit(undefined)}
    function enter(action:'new'|'open'|'resume'|'recent',key?:string){
      void perform(async()=>{
        if(action!=='resume'){
          const ok=await view.request<boolean>(action,{key})
          if(!ok)return
        }
        current=true
        switchPage(false)
      })
    }
    const ref = useRef<HTMLDivElement>(null)
    const [,render] = useState(0)
    const [edit,setEdit] = useState<Edit>()
    const [notice,setNotice] = useState('')
    const [busy,setBusy] = useState(false)
    async function perform(run: () => Promise<void>) {
      setBusy(true)
      setNotice('')
      try { await run() }
      catch (e) { setNotice(e instanceof Error ? e.message : '操作失败') }
      finally { setBusy(false) }
    }
    function select(quote?:string,index?:number) {
      void perform(async () => {
        const read = await view.request<Read>('read',{index})
        const find = quote || read.selection.text
        if (!find || read.selection.startBlockIndex !== read.selection.endBlockIndex || read.text.split(find).length !== 2)
          throw Error('请在同一段内选中一处唯一的文字，再点「修订替换」。')
        setEdit({key:read.key,find,replace:find})
      })
    }
    useEffect(() => {
      view.active = home?undefined:ref.current!
      view.onChange = () => { setNotice(''); render(n=>n+1) }
      view.onQuote = select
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
        view.onChange = view.onQuote = undefined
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
        setNotice(saved ? '已保存' : '未保存')
      })
    }
    return <section className="zx-office" aria-label="文档工作台">
      {home?<Home recent={files} ready={view.state.ready&&!view.problem} busy={busy}
        current={current?view.state:undefined} draft={draft} update={update} start={startDraft}
        enter={enter} back={()=>ctx.layout.selectPanel(null)} error={view.problem||issue||notice}
        reload={()=>{setNotice('');setIssue('');if(view.problem)void view.start();else refresh(v=>v+1)}}/>:<>
      <header>
        <button onClick={()=>ctx.layout.selectPanel(null)} title="回到智询，保留当前文档">← 返回</button>
        <button disabled={busy} onClick={()=>switchPage(true)}>文档首页</button>
        <strong title={view.state.name}>{view.state.name}</strong>
        {view.state.dirty && <span>未保存</span>}
        <div className="zx-gap" />
        <fieldset disabled={busy || !view.state.ready || !!view.problem}>
          <button onClick={()=>void perform(async()=>{ await view.request('new') })}>新建</button>
          <button onClick={()=>void perform(async()=>{ await view.request('open') })}>打开</button>
          <button onClick={()=>save(false)}>保存</button>
          <button onClick={()=>save(true)}>另存为</button>
          <button className="zx-revise" onClick={()=>select()}>修订替换</button>
        </fieldset>
      </header>
      {edit && <form onSubmit={e=>{e.preventDefault(); void perform(async()=>{
        const result = await view.request<{mutated:boolean}>('revise',edit)
        if (!result.mutated) throw Error('没有找到匹配的文字，请重新选取。')
        setEdit(undefined);setNotice('已添加修订，可在「审阅」中接受或拒绝。')
      })}}>
        <span title={edit.find}>{edit.find}</span>
        <label htmlFor="zx-replace">改为</label>
        <input id="zx-replace" autoFocus value={edit.replace} maxLength={8000}
          onChange={e=>setEdit({...edit,replace:e.target.value})}/>
        <button disabled={busy || edit.replace === edit.find}>应用修订</button>
        <button type="button" onClick={()=>setEdit(undefined)}>取消</button>
      </form>}
      {notice && <div role="status">{notice}<button aria-label="关闭提示" onClick={()=>setNotice('')}>×</button></div>}
      {view.problem && <div role="alert">{view.problem}<button onClick={()=>void view.start()}>重新连接</button></div>}
      <div className="zx-host" ref={ref}>{!view.state.ready && !view.problem && '正在打开 Word…'}</div>
      </>}
    </section>
  }
  ctx.effect(()=>ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:name},Panel)),'文档工作台主面板')
}
