/** One durable recovery point before the first editing tool of a model run. */
type DocumentEditor = { state: { doc: object }; isDestroyed: boolean }
type Call = { name:string; id:string; input:Record<string,unknown> }
type Result = { summary:string; output:string; mutated?:boolean; isError?:boolean }
type Run = {
  baseline?: Promise<void>
  requests: Map<string,{signature:string; result:Promise<Result>}>
  mutations: Map<string,Promise<Result>>
}
const runs = new WeakMap<AbortSignal,Run>()
const readers = new Set(['get_document_context','read_blocks','read_revisions','read_comments',
  'read_notes','list_styles','web_search','image_search','analyze_media','generate_mindmap','create_document'])
const guards = new WeakMap<DocumentEditor,()=>Promise<void>>()

/** @param editor Active editor. @param save Serialize the live document. @returns Teardown for this registration. */
export function bindHistory(editor:DocumentEditor,save:()=>Promise<void>) {
  guards.set(editor,save)
  return () => { if (guards.get(editor)===save) guards.delete(editor) }
}

function refused(message:string): Result {
  return {isError:true,summary:message,output:message}
}

/** @param editor Current document. @param call Model tool request. @param signal Per-run cancellation.
 * @param execute Native editor tool. @returns The first execution or an acknowledgement of a duplicate. */
export async function guardDocumentTool(editor:DocumentEditor,call:Call,signal:AbortSignal|undefined,
  execute:()=>Result|Promise<Result>):Promise<Result> {
  if (signal?.aborted || editor.isDestroyed) return refused('写入已取消。')
  if (readers.has(call.name) || call.input.dryRun === true && call.name === 'apply_ops') return execute()
  const guard = guards.get(editor)
  if (!guard) return refused('版本保护尚未就绪，请稍后重试。')
  const run:Run = signal && runs.get(signal) || {requests:new Map(),mutations:new Map()}
  if (signal) runs.set(signal,run)
  const signature = JSON.stringify([call.name,call.input])
  const previous = run.requests.get(call.id)
  if (previous) {
    if (previous.signature!==signature) return refused('请求编号已使用，未重复写入。')
    const first = await previous.result
    return {...first,mutated:false}
  }
  const before = editor.state.doc
  const result = (async () => {
    try {
      await (run.baseline ??= guard())
    } catch {
      return refused('无法保存修改前的版本，本次未写入。请先手动保存并检查版本历史。')
    }
    if (signal?.aborted || editor.isDestroyed || guards.get(editor)!==guard || editor.state.doc!==before)
      return refused('文档已变化，请重新读取后再修改。')
    const inFlight = run.mutations.get(signature)
    if (inFlight) {
      const first = await inFlight
      return {...first,mutated:false}
    }
    const operation = Promise.resolve(execute())
    run.mutations.set(signature,operation)
    // A rejected call may have written a partial result. Keep it to prevent a replay.
    const response = await operation
    if (!response.mutated) run.mutations.delete(signature)
    return response
  })()
  run.requests.set(call.id,{signature,result})
  return result
}
