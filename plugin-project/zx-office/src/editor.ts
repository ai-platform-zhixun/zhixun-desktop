// Added to the pinned GenOffice renderer at build time for the local zx-office preview.
import { isDocDirty as zxDirty } from './doc-dirty'
import { selectionForHost } from './host-bridge'

export function installZxOffice(deps: McpBridgeDeps): () => void {
  const origin = new URL(location.href).searchParams.get('host')
  if (!origin || (origin !== 'dsh-app://app' && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)) || parent === window) return () => {}
  let previous = ''
  let chain = Promise.resolve()
  let disposed = false
  let snapshot: { editor: Editor; doc: unknown; key: string; index: number } | undefined
  function publish(message: object) {
    if (!disposed) parent.postMessage({ type: 'zx-office', ...message }, origin!)
  }
  function status() {
    const ctx = deps.getCtx()
    if (!ctx.editor || !ctx.doc) return
    const state = { name: ctx.doc.fileName, dirty: zxDirty(ctx), ready: true }
    const next = JSON.stringify(state)
    if (next !== previous) { previous = next; publish({ state }) }
  }
  async function command(data: Record<string, unknown>) {
    const ctx = deps.getCtx()
    if (!ctx.editor || !ctx.doc || disposed) throw Error('文档尚未就绪')
    const editor = ctx.editor
    const invoke = (tool: string, input: object, track = false) => {
      const payload = { name: tool, input, track, author: '智询' }
      return withCommandAuthor(payload, () => runAgentCommand('run_tool', payload, editor, numIdsFor(ctx), deps.getAccess?.() ?? null))
    }
    switch (data.op) {
      case 'open':
      case 'new': {
        const win = window as Window & { __genofficeWebDispatch?: (name: string,args: string[]) => void }
        win.__genofficeWebDispatch?.('menu:command',[data.op])
        return true
      }
      case 'read': {
        const selection = selectionForHost(editor)
        const index = Number(data.index ?? selection.startBlockIndex)
        if (!Number.isSafeInteger(index) || index < 0 || index >= editor.state.doc.childCount) throw Error('段落位置已变化')
        const doc = editor.state.doc
        const block = doc.child(index)
        const result = await invoke('read_blocks', { startBlockIndex: index, endBlockIndex: index })
        if (editor.state.doc !== doc) throw Error('文档已变化，请重新读取')
        snapshot = { editor, doc, key: crypto.randomUUID(), index }
        return { key: snapshot.key, text: block.textContent, selection, result }
      }
      case 'revise': {
        const prior = snapshot
        snapshot = undefined
        if (!prior || prior.key !== data.key || prior.editor !== editor || prior.doc !== editor.state.doc) {
          throw Error('文档已变化，请重新选取后再修订')
        }
        const { find, replace } = data
        const text = editor.state.doc.child(prior.index).textContent
        if (typeof find !== 'string' || !find || typeof replace !== 'string' || replace === find ||
            find.length > 4000 || replace.length > 8000 || text.split(find).length !== 2) {
          throw Error('请在同一段中选择唯一的原文，并输入不同的替换内容')
        }
        return invoke('apply_ops', { ops: [{ op: 'findReplace', find, replace, matchCase: true,
          target: { blockIndexes: [prior.index] } }] }, true)
      }
      case 'revisions': return invoke('read_revisions', {})
      case 'save': return save(ctx, data.as === true || !ctx.doc.filePath)
      default: throw Error('不支持的编辑请求')
    }
  }
  const receive = (e: MessageEvent) => {
    if (e.origin !== origin || e.source !== parent || e.data?.type !== 'zx-office:request' || typeof e.data.id !== 'string') return
    chain = chain.then(async () => {
      try { publish({ id: e.data.id, value: await command(e.data) }) }
      catch (err) { publish({ id: e.data.id, error: err instanceof Error ? err.message : '编辑失败' }) }
      status()
    })
  }
  const timer = setInterval(status, 250)
  window.addEventListener('message', receive)
  return () => { disposed = true; clearInterval(timer); window.removeEventListener('message', receive) }
}
