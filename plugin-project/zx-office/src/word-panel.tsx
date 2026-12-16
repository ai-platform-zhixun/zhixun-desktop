// Inserted inside the pinned Word AiPanel. Mutable run state also serves the native loop's callbacks.
  type ZxRow={id:string;workspace:string;title:string;updated?:number;lastUsed?:boolean}
  type ZxSpace={workspace:string}
  type ZxBinding={workspace:string;doc:string;path:string;session:string}
  type ZxRun=ZxBinding&{run:string;generation:number;stop:()=>void}
  const zxHost=new URL(location.href).searchParams.get('zxHost')
  const zxUnified=!!zxHost&&new URL(location.href).searchParams.get('zxSessions')==='1'
  const [zxDraft]=useState(()=>crypto.randomUUID())
  const zxBound=useRef<ZxBinding|null>(null)
  const zxJob=useRef<ZxRun|null>(null)
  const zxSeq=useRef(0)
  const zxSaving=useRef(Promise.resolve())
  const zxEdits=useRef(new Map<string,ZxBinding&{run:string}>())
  const zxProgress=useRef(0)
  const zxStream=(text:string)=>{
    const job=zxJob.current
    if(!job||performance.now()-zxProgress.current<150)return
    zxProgress.current=performance.now()
    const {session,workspace,doc,run}=job
    void zxCall({op:'progress',session,workspace,doc,run,text}).catch(()=>{})
  }
  const [zxSpace,zxSetSpace]=useState<ZxSpace>()
  const [zxRows,zxSetRows]=useState<ZxRow[]>([])
  const [zxOpen,zxShowHistory]=useState(false)
  const zxTrigger=useRef<HTMLButtonElement>(null)
  const zxMenu=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!zxOpen)return
    const outside=(event:Event)=>{
      if(event.target instanceof Node&&!zxMenu.current?.contains(event.target)&&!zxTrigger.current?.contains(event.target))zxShowHistory(false)
    }
    const escape=(event:KeyboardEvent)=>{
      if(event.key!=='Escape')return
      event.preventDefault()
      event.stopPropagation()
      zxShowHistory(false)
      zxTrigger.current?.focus()
    }
    const current=zxMenu.current?.querySelector<HTMLButtonElement>('button[aria-current="true"]')
    const focus=current??zxMenu.current?.querySelector<HTMLButtonElement>('button')??zxMenu.current
    focus?.focus({preventScroll:true})
    current?.scrollIntoView({block:'nearest'})
    document.addEventListener('pointerdown',outside,true)
    document.addEventListener('focusin',outside,true)
    document.addEventListener('keydown',escape,true)
    return ()=>{
      document.removeEventListener('pointerdown',outside,true)
      document.removeEventListener('focusin',outside,true)
      document.removeEventListener('keydown',escape,true)
    }
  },[zxOpen])
  const [zxId,zxSelect]=useState('')
  const [zxReview,zxSetReview]=useState<'continue'|'note'|''>('')
  const [zxSummary,zxSetSummary]=useState('')
  const zxTransfer=useRef<{previous:string;previousWorkspace:string;note:string}|undefined>(undefined)
  const [zxEarlier,zxSetEarlier]=useState(0)
  const [zxReady,zxEnable]=useState(false)
  const [zxIssue,zxReport]=useState('')
  const [zxLegacy,zxSetLegacy]=useState(false)
  const [zxLoadingList,zxLoadingChange]=useState(false)
  const zxError=(e:unknown)=>zxReport(e instanceof Error?e.message:'无法连接智询，请重试。')
  function zxCall<T>(input:object){
    return new Promise<T>((resolve,reject)=>{
      const id=crypto.randomUUID()
      const clear=()=>{window.removeEventListener('message',receive);clearTimeout(timer)}
      const receive=(e:MessageEvent)=>{
        if(e.source!==parent||e.origin!==zxHost||e.data?.type!=='zx-word:reply'||e.data.id!==id)return
        clear()
        if(e.data.error)reject(Error(e.data.error))
        else resolve(e.data.value)
      }
      const timer=setTimeout(()=>{clear();reject(Error('智询未响应，请重新加载会话。'))},36000)
      window.addEventListener('message',receive)
      parent.postMessage({type:'zx-word:request',id,input},zxHost!)
    })
  }
  const zxEnd=(text:string,abort=false)=>{
    const job=zxJob.current
    if(!job)return
    job.stop()
    zxJob.current=null
    const {workspace,session,run,doc}=job
    const mutated=!!lastMutation.current&&!abort
    if(mutated)zxEdits.current.set(session,{workspace,session,run,doc,path:job.path})
    zxSaving.current=zxCall({op:abort?'cancel':'finish',workspace,session,run,doc,text,mutated})
      .then(()=>{}).catch(e=>{if(!abort)zxError(e)})
  }
  async function zxBegin(instruction:string,pending:{aborted:boolean},generation:number,original:typeof editor.state.doc,range:typeof editor.state.selection){
    const bound=zxBound.current
    if(zxReview)throw Error('请先确认或取消任务摘要。')
    if(!bound)throw Error('请先选择会话。')
    await zxSaving.current
    if(pending.aborted||generation!==currentDocGeneration()||bound!==zxBound.current)return
    const name=bound.path.split(/[\\/]/).pop()||'未命名文档'
    const result=await zxCall<{run:string;session:string}>({
      op:'start',...bound,...zxTransfer.current,name,text:instruction
    })
    const {session,run}=result
    const scope={...bound,session,run}
    if(pending.aborted||pendingSendRef.current!==pending||generation!==currentDocGeneration()||bound!==zxBound.current){
      await zxCall({...scope,op:'cancel'})
      return
    }
    if(!bound.session){
      zxSetRows(prev=>[{id:session,workspace:bound.workspace,title:instruction.slice(0,48)},...prev])
      zxSelect(session)
      bound.session=session
    }
    loopRef.current?.reset()
    zxTransfer.current=undefined
    zxSetSummary('')
    window.zxWordRun=run
    const check=async()=>{
      if(zxJob.current?.run!==run||generation!==currentDocGeneration())throw Error('当前文档已切换。')
      await zxCall({...scope,op:'check'})
      const current=editorRef.current.state
      if(current.doc!==(lastMutation.current??original)||(!lastMutation.current&&!range.eq(current.selection))){
        throw Error('正文或选区已变化，本轮暂停写入。')
      }
      if(zxJob.current?.run!==run||generation!==currentDocGeneration())throw Error('本轮已停止。')
    }
    let checking=false
    const timer=setInterval(()=>{
      if(checking)return
      checking=true
      void check().catch(e=>{
        if(zxJob.current?.run!==run)return
        zxError(e)
        zxEnd('',true)
        cancel()
      }).finally(()=>{checking=false})
    },2000)
    window.zxCheckTurn=check
    zxJob.current={...scope,generation,stop:()=>{
      if(window.zxWordRun===run)delete window.zxWordRun
      clearInterval(timer)
      if(window.zxCheckTurn===check)delete window.zxCheckTurn
    }}
  }
  async function zxRead(scope:ZxBinding,seq:number,before?:number){
    const page=await zxCall<{items:ChatEntry[];earlier:number}>({...scope,op:'page',before})
    if(seq!==zxSeq.current)return
    zxSetEarlier(page.earlier)
    setHistoricChat(previous=>before?[...page.items,...previous]:page.items)
  }
  async function zxOlder(){
    const bound=zxBound.current
    if(!bound?.session||!zxEarlier||zxLoadingList)return
    const seq=zxSeq.current
    zxLoadingChange(true)
    try{await zxRead(bound,seq,zxEarlier)}
    catch(e){if(seq===zxSeq.current)zxError(e)}
    finally{if(seq===zxSeq.current)zxLoadingChange(false)}
  }
  async function zxLoad(pick?:string){
    zxShowHistory(false)
    const seq=++zxSeq.current
    const prior=zxBound.current
    zxTransfer.current=undefined
    zxSetReview('')
    zxSetSummary('')
    zxBound.current=null
    zxEnable(false)
    zxReport('')
    zxLoadingChange(true)
    zxSetEarlier(0)
    zxSetLegacy(false)
    zxSelect('')
    zxSetRows([])
    newChat()
    setInput('')
    lastAttachmentsRef.current=[]
    lastScopeRef.current=null
    lastInstructionRef.current=''
    try{
      await zxSaving.current
      if(seq!==zxSeq.current)return
      const space=await zxCall<ZxSpace>({op:'workspace'})
      if(seq!==zxSeq.current)return
      zxSetSpace(space)
      const {workspace}=space
      if(!workspace)return
      const path=filePath||''
      const doc=path?await window.desktop.zxHistory({op:'document',file:path}):zxDraft
      if(seq!==zxSeq.current)return
      const scope={workspace,doc,path,session:''}
      const first=prior&&!prior.path&&path&&prior.workspace===workspace
      if(first){
        await zxCall({...scope,op:'bind',previous:prior.doc,session:prior.session,firstSave:true})
      }
      const {rows,source}=await zxCall<{rows:ZxRow[];source?:string}>({...scope,op:'list'})
      if(seq!==zxSeq.current)return
      zxSetRows(rows)
      const selected=source??pick??(first?prior.session:rows.find(row=>row.lastUsed)?.id??rows[0]?.id??'')
      zxSelect(selected)
      if(selected==='old'){
        zxSetLegacy(true)
        if(!path)throw Error('暂无可读取的旧记录。')
        const items=await window.desktop.zxHistory({op:'legacy',file:path})
        if(seq!==zxSeq.current)return
        setHistoricChat(items)
        if(!items.length)zxReport('此路径没有旧版记录。')
        return
      }
      scope.session=selected
      if(selected){
        const row=rows.find(item=>item.id===selected)
        if(!row)throw Error('这条会话已不可用，请重新选择。')
        scope.workspace=row.workspace
        await zxRead(scope,seq)
        if(seq!==zxSeq.current)return
      }
      zxBound.current=scope
      zxEnable(true)
    }catch(e){if(seq===zxSeq.current)zxError(e)}
    finally{if(seq===zxSeq.current)zxLoadingChange(false)}
  }
  useEffect(()=>{
    if(!zxUnified)return
    const refresh=(e:MessageEvent)=>{
      if(e.origin!==zxHost||e.source!==parent||e.data?.type!=='zx-word:refresh')return
      zxEnd('',true)
      void zxLoad()
    }
    const saved=(e:Event)=>{
      const path=(e as CustomEvent<string>).detail
      if(!path)return
      const name=path.split(/[\\/]/).pop()
      for(const [session,edit] of zxEdits.current){
        if(edit.path&&edit.path!==path)continue
        zxEdits.current.delete(session)
        zxSaving.current=zxSaving.current.then(async()=>{
          await zxCall({...edit,op:'saved',name})
        }).catch(()=>zxReport('文档已保存，会话回执未同步。'))
      }
    }
    window.addEventListener('zx-word:saved',saved)
    window.addEventListener('message',refresh)
    void zxLoad()
    return ()=>{
      zxSeq.current++
      zxEnd('',true)
      window.removeEventListener('message',refresh)
      window.removeEventListener('zx-word:saved',saved)
    }
  },[filePath])
  const zxHistoryChoice=async(id:string)=>{
    zxShowHistory(false)
    if(id===zxId){zxTrigger.current?.focus();return}
    const bound=zxBound.current
    if(id!=='continue'&&id!=='note')return zxLoad(id)
    if(!bound?.session)return
    zxLoadingChange(true)
    const seq=zxSeq.current
    try{
      await zxSaving.current
      const note=await zxCall<string>({...bound,op:'summary'})
      if(seq!==zxSeq.current)return
      zxSetSummary(note)
      zxSetReview(id)
      zxReport('')
    }catch(e){if(seq===zxSeq.current)zxError(e)}
    finally{if(seq===zxSeq.current)zxLoadingChange(false)}
  }
  const zxConfirm=async()=>{
    const previous=zxBound.current?.session
    const previousWorkspace=zxBound.current?.workspace
    if(!previous||!previousWorkspace||!zxSummary.trim())return
    const note=zxSummary.trim()
    if(zxReview==='continue'){
      const seq=zxSeq.current+1
      await zxLoad('')
      if(seq!==zxSeq.current||!zxBound.current||zxBound.current.session)return
    }
    zxTransfer.current={previous,previousWorkspace,note}
    zxSetSummary(note)
    zxSetReview('')
    zxReport('')
  }
  const zxHistoryButton=()=> <button type="button" className="ai-header-btn" ref={zxTrigger}
    aria-label="历史会话" data-tip="历史会话" aria-expanded={zxOpen} aria-haspopup="dialog"
    disabled={busy||zxLoadingList||!zxSpace?.workspace} onClick={()=>zxShowHistory(open=>!open)}>
    <IconClock size={17}/>
  </button>
  const zxControls=()=> <>
    {zxOpen&&<div ref={zxMenu} role="dialog" aria-label="本文历史" tabIndex={-1} className="zx-word-history">
      <strong>本文历史</strong>
      <div className="zx-word-list">
        {!zxRows.length&&<p>暂无会话</p>}
        {zxRows.map(row=><button type="button" key={row.id} data-session={row.id} title={row.title}
          aria-current={row.id===zxId} onClick={()=>void zxHistoryChoice(row.id)}>
          <span>{row.title}</span>
          {row.updated!=null&&<time>{new Date(row.updated).toLocaleDateString()}</time>}
          <span className="zx-check" aria-hidden="true">{row.id===zxId?'✓':''}</span>
        </button>)}
      </div>
      {(filePath||zxReady&&zxId)&&<div className="zx-word-actions">
        {zxReady&&zxId&&<>
          <button type="button" onClick={()=>void zxHistoryChoice('continue')}>接续对话</button>
          <button type="button" onClick={()=>void zxHistoryChoice('note')}>确认任务摘要</button>
        </>}
        {filePath&&<button type="button" aria-current={zxLegacy} onClick={()=>void zxHistoryChoice('old')}>旧版记录（只读）</button>}
      </div>}
    </div>}
    <div className="zx-word-sessions" aria-label="本文会话">
    {zxEarlier>0&&<button type="button" disabled={busy||zxLoadingList} onClick={()=>void zxOlder()}>查看更早消息</button>}
    {zxReview&&<section>
      <label>{zxReview==='continue'?'接续对话':'确认任务摘要'} · 核对后随下次提问保存
        <textarea aria-label="任务摘要" maxLength={1600} rows={5} value={zxSummary}
          onChange={e=>zxSetSummary(e.target.value)} onKeyDown={e=>e.stopPropagation()}/>
      </label>
      <div>
        <button type="button" onClick={()=>{zxSetReview('');zxSetSummary('');zxTransfer.current=undefined;zxReport('')}}>取消</button>
        <button type="button" disabled={!zxSummary.trim()||busy} onClick={()=>void zxConfirm()}>
          {zxReview==='continue'?'带入新对话':'使用摘要'}
        </button>
      </div>
    </section>}
    {!zxReview&&zxTransfer.current&&<small>下次提问将附上已确认的摘要
      <button type="button" onClick={()=>{zxTransfer.current=undefined;zxSetSummary('')}}>移除</button></small>}
    {zxLegacy&&<small>旧记录仅供查看，继续提问请切换会话。</small>}
    {zxIssue&&<small role="alert">{zxIssue} <button disabled={busy} onClick={()=>void zxLoad()}>重新加载</button></small>}
    </div>
  </>
