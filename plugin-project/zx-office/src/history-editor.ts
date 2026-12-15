// Bundled in mcp-bridge.ts. All interactions below stay on the local editor IPC.
import { buildDocBytes as zxBytes, currentDocGeneration as zxGeneration, loadFile as zxLoad } from './file-actions'
import { isPhasedContentPending as zxLoading } from './phased-content'

function zxInstallHistory(deps: McpBridgeDeps) {
  let generation = zxGeneration()
  let session = crypto.randomUUID()
  let lastDoc: object | null = null
  let dirtySince = 0
  let changedAt = 0
  let capturedAt = 0
  let failure = ''
  let disposed = false
  let pending = false
  let retryAt = 0
  let autoId = ''
  let hasRecovery = false
  let sequence: Promise<unknown> = Promise.resolve()
  const current = () => {
    if (generation !== zxGeneration()) {
      generation = zxGeneration()
      session = crypto.randomUUID()
      lastDoc = null
      dirtySince = changedAt = capturedAt = 0
      if (autoId) hasRecovery=true
      retryAt=0
      failure = autoId = ''
    }
    return deps.getCtx()
  }
  const invoke = (op:string, extra:object={}) => {
    const ctx = current()
    return window.desktop.zxHistory({op,file:ctx.doc?.filePath ?? null,session,...extra})
  }
  function enqueue<T>(fn:()=>Promise<T>) {
    const next = sequence.then(fn,fn)
    sequence = next.catch(()=>{})
    return next
  }
  const errorText = (error:unknown) => {
    const message = error instanceof Error ? error.message : ''
    return message.includes('32 MB') ? '文档超过 32 MB，请手动另存。'
      : message.includes('空间已满') ? '版本空间已满，请删除不需要的记录。'
      : message.includes('密码文档') ? '密码文档请手动保存。'
      : '无法保存恢复副本，请手动另存。'
  }
  async function list() {
    const rows = await invoke('list')
    hasRecovery = rows.some((row:{kind:string;active:number}) => row.kind==='draft' && !row.active)
    return rows
  }
  void list().catch(()=>{failure='版本历史暂不可用，请手动保存。'})

  function capture(kind:'before'|'draft'|'manual') {
    const ctx = current()
    const owner = session
    const editor = ctx.editor
    const doc = ctx.doc
    const original = editor?.state.doc
    return enqueue(async()=>{
      if (disposed || !editor || !doc || !original || editor.isDestroyed || zxLoading() ||
          owner!==session || generation!==zxGeneration() || editor.state.doc!==original ||
          editor.view.composing || ctx.saveInFlightRef.current) throw Error('文档尚未就绪，请稍后重试。')
      if (doc.encrypted) throw Error('密码文档请手动保存。')
      const bytes = await zxBytes(ctx,original.toJSON())
      if (!bytes || disposed || generation!==zxGeneration() || owner!==session || editor.isDestroyed ||
          current().doc?.filePath!==doc.filePath || ctx.saveInFlightRef.current) throw Error('文档已切换。')
      const text = original.textBetween(0,original.content.size,'\n').slice(0,100_000)
      const id = await invoke('put',{kind,name:doc.fileName,text,
        data:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)})
      if (disposed || owner!==session || generation!==zxGeneration()) return
      failure = ''
      retryAt=0
      if (kind==='draft') {
        autoId=id
        capturedAt=Date.now()
        if (editor.state.doc===original) dirtySince=0
      }
    }).catch(error=>{
      if (owner===session && !disposed) failure=errorText(error)
      throw error
    })
  }
  const unbind = bindHistory(deps.getCtx().editor!,()=>capture('before'))
  function tick() {
    const ctx = current()
    const editor = ctx.editor
    const now = Date.now()
    if (!editor || !ctx.doc || disposed) return {}
    if (!zxDirty(ctx)) {
      dirtySince = changedAt = capturedAt = retryAt = 0
      lastDoc = null
      if (autoId && !pending) {
        const owner=session
        pending=true
        void invoke('saved').then(()=>{if(session===owner) autoId=''}).catch(()=>{failure='上次恢复副本仍保留。'})
          .finally(()=>{pending=false})
      }
    } else if (!ctx.doc.encrypted) {
      if (lastDoc!==editor.state.doc) {
        lastDoc=editor.state.doc
        changedAt=now
        dirtySince ||= now
      }
      if (!pending && now>=retryAt && !editor.view.composing && !zxLoading() && !ctx.saveInFlightRef.current &&
          !document.documentElement.hasAttribute('data-zx-writing') &&
          ((dirtySince && (now-changedAt>=1200 || now-dirtySince>=8000)) || now-capturedAt>=30_000 && !!capturedAt)) {
        pending=true
        const owner=session
        void capture('draft').catch(()=>{
          if (owner===session) retryAt=Date.now()+30_000
        }).finally(()=>{pending=false})
      }
    }
    return {hasRecovery,protectedAt:dirtySince ? 0 : capturedAt, historyError:failure}
  }
  async function command(op:string,id:unknown) {
    const ctx=current()
    if (op==='history') return list()
    if (op==='checkpoint') {await capture('manual');return list()}
    if (typeof id!=='string') throw Error('请重新选择版本。')
    if (op==='remove-version') {
      if (id===autoId) throw Error('当前恢复副本将在保存后自动清除。')
      await invoke('remove',{id})
      return list()
    }
    if (op==='preview-version') {
      const doc=ctx.editor!.state.doc
      const text=await invoke('preview',{id})
      return {text,current:doc.textBetween(0,doc.content.size,'\n').slice(0,100_000)}
    }
    if (op==='restore-version') {
      const original=ctx.editor!.state.doc
      const owner=session
      const result=await invoke('restore',{id})
      const retained=zxDirty(ctx)
      if (retained) await capture('manual')
      if (owner!==session || generation!==zxGeneration() || original!==ctx.editor!.state.doc ||
          ctx.saveInFlightRef.current || document.documentElement.hasAttribute('data-zx-writing'))
        throw Error('当前文档已变化，请重新核对后再打开。')
      if (await zxLoad(ctx,result)!=='ok') throw Error('无法打开副本，原文档已保留。')
      if (retained) {
        // The outgoing document is already in the manual history. Retire only its draft.
        await window.desktop.zxHistory({op:'saved',file:null,session:owner}).catch(()=>{})
        await list().catch(()=>{})
      }
      return true
    }
    throw Error('不支持的版本操作。')
  }
  return {tick,command,capture,close(){disposed=true;unbind()}}
}
