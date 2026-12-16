import { resolve } from 'node:path'

const sourcePath = JSON.stringify(resolve(import.meta.dirname, '../src/writing.ts').replaceAll('\\', '/'))

/** Apply only to the pinned Docs bundle. Fail the build when a hook moves. */
export function protectWriting(file, source, replace) {
  let code = source
  const change = (before, after) => { code = replace(code, before, after) }
  const append = (before, addition) => change(before, before + '\n' + addition)
  if (file.endsWith('/packages/agent-core/src/electron-transport.ts')) {
    append('          options.start({', '            zxRun: globalThis.zxWordRun,')
    // Slides has a request-scoped idle watchdog in the model bridge. Keep the
    // longer IPC watchdog for lost events, without imposing a total deadline.
    change('export interface IpcTransportOptions<S> {','export interface IpcTransportOptions<S> {\n  zxSlides?: boolean')
    change('const settle = () => {', `const deadline = options.zxSlides ? undefined : setTimeout(expire, 180_000)
      function expire() {
        if (settled) return
        fail(timeoutText())
        options.cancel(requestId)
      }
      const settle = () => {
        clearTimeout(deadline)`)
    change(`silenceTimer = setTimeout(() => {
          options.cancel(requestId)
          fail(timeoutText())
        }, IPC_STREAM_SILENCE_TIMEOUT_MS)`, 'silenceTimer = setTimeout(expire, options.zxSlides ? IPC_STREAM_SILENCE_TIMEOUT_MS : 45_000)')
    change(`if (chunk.type === 'ping') {
          armSilence()`, `if (chunk.type === 'ping') {
          if (options.zxSlides && 'zxActivity' in chunk && chunk.zxActivity === 'arguments') armSilence()
          return`)
    change(`if (chunk.type === 'delta') {
          armSilence()`, `if (chunk.type === 'delta') {
          if (chunk.text?.trim()) armSilence()`)
    change("if (chunk.type === 'reasoning') {\n          armSilence()",`if (chunk.type === 'reasoning') {
          if (options.zxSlides && chunk.text?.trim()) armSilence()`)
    change("if (chunk.type === 'usage') {\n          armSilence()", "if (chunk.type === 'usage') {")
    change('return { cancel: () => options.cancel(requestId) }', `return { cancel: () => {
        if (settled) return
        settle()
        options.cancel(requestId)
        cb.onDone()
      } }`)
    return code
  }
  if (file.endsWith('/apps/docs/src/renderer/ai/doc-writer.ts')) {
    append('export interface AiDocWriter {', `  onEdit?(conflict: boolean, whole: boolean): void`)
    change('    position: WritePosition,', `    private readonly position: WritePosition,
    private readonly onEdit?: AiDocWriter['onEdit'],`)
    change(`    this.from = transaction.mapping.map(this.from, 1)
    this.to = Math.max(this.from, transaction.mapping.map(this.to, -1))`, `    if (this.closed || this.preserveDraft) return
    // Compare the complete slice, including marks, attributes and structure.
    // Steps such as AddMark have an empty position map.
    const start = transaction.mapping.mapResult(this.from, 1)
    const end = transaction.mapping.mapResult(this.to, -1)
    const whole = this.position.kind === 'whole'
    const overlaps = this.to > this.from
      ? start.deletedAcross || end.deletedAcross || end.pos <= start.pos ||
        !transaction.before.slice(this.from, this.to).eq(transaction.doc.slice(start.pos, end.pos))
      : start.deletedAcross || start.pos !== end.pos
    if (!overlaps) {
      this.from = start.pos
      this.to = end.pos
    }
    if (whole || overlaps) {
      this.preserveDraft = overlaps
      this.conflict = true
      this.pending = null
      if (this.timer !== null) clearTimeout(this.timer)
      this.timer = null
    }
    this.onEdit?.(this.conflict, whole)`)
    append('  private closed = false', '  conflict = false\n  private preserveDraft = false')
    change('if (this.closed) return\n    this.pending', 'if (this.closed || this.conflict) return\n    this.pending')
    change('if (this.to > this.from && !this.editor.isDestroyed)', 'if (!this.preserveDraft && this.to > this.from && !this.editor.isDestroyed)')
    return code
  }
  if (file.endsWith('/apps/docs/src/renderer/ai/tools.ts')) {
    change('new DraftLanding(editor, numIds, position)', 'new DraftLanding(editor, numIds, position, writer.onEdit)')
    append('    rendered = draft.finish()\n  }', `  if (draft.conflict) return fail(summary, 'Draft edited by the user. Generation stopped.')`)
    append('  const staleSummary = staleSummaryOf(call)', `  if (staleSummary && hasProtocol(JSON.stringify(call.input))) {
    return fail(staleSummary(), 'Tool markup is not document content. Do not insert it.')
  }`)
    return code + '\nimport { hasProtocol } from ' + sourcePath + '\n'
  }
  if (!file.endsWith('/apps/docs/src/renderer/ai/AiPanel.tsx')) return
  append('  const writerEpochRef = useRef(0)', `  const writerStop = useRef<AbortController | null>(null)
  const notice = useRef('')
  const concurrentEdit = useRef(false)
  const rollbackDocs = useRef(new WeakMap<PmNode, typeof editor.state.doc>())
  const lastMutation = useRef<typeof editor.state.doc | null>(null)
  const unsafeReplay = useRef(false)`)
  append('    const epoch = writerEpochRef.current', `    const stop = new AbortController()
    writerStop.current = stop
    const requestSignal = signal ? AbortSignal.any([signal, stop.signal]) : stop.signal`)
  change('        signal,\n        maxChars: DOC_MAX_CHARS,', '        signal: requestSignal,\n        maxChars: DOC_MAX_CHARS,')
  change('extract: (raw) => ({ text: extractFragment(raw) })', 'extract: writerFragment')
  change(`    let outcome = await attempt()
    if (outcome.status === 'empty' && !signal?.aborted) outcome = await attempt()
    closed = true
    if (chipTimer !== null) clearTimeout(chipTimer)
    if (outcome.status === 'complete') return { ok: true, html: outcome.text }
    if (outcome.status === 'empty') return { ok: false, error: outcome.error }
    if (epoch !== writerEpochRef.current) return { ok: false, error: 'the chat was reset' }`, `    let outcome: Awaited<ReturnType<typeof attempt>>
    try {
      outcome = await attempt()
      if (outcome.status === 'empty' && !requestSignal.aborted &&
          (outcome.error === 'error' || retryWriter(outcome.error))) outcome = await attempt()
    } finally {
      closed = true
      if (chipTimer !== null) clearTimeout(chipTimer)
      if (writerStop.current === stop) writerStop.current = null
    }
    if (epoch !== writerEpochRef.current || signal?.aborted) return { ok: false, error: 'the chat was reset' }
    if (notice.current) return { ok: false, error: notice.current }
    if (outcome.status === 'complete') return { ok: true, html: outcome.text }
    if (outcome.status === 'empty') {
      notice.current = stop.signal.aborted ? writingNotice.stopped :
        outcome.error === 'error' ? writingNotice.invalid : writingNotice.failed
      return { ok: false, error: notice.current }
    }`)
  change('    return keep\n      ? { ok: true, html: outcome.text, truncated: true }', `    if (epoch !== writerEpochRef.current || signal?.aborted || notice.current)
      return { ok: false, error: 'draft cancelled' }
    notice.current = keep ? writingNotice.adopted : writingNotice.discarded
    return keep
      ? { ok: true, html: outcome.text, truncated: true }`)
  append('            write: (spec, onProgress, signal) => runDocWriterRef.current(spec, onProgress, signal),', `            onEdit: (conflict, whole) => {
              concurrentEdit.current = true
              unsafeReplay.current = true
              if (!conflict) return
              notice.current = whole ? writingNotice.rewrite : writingNotice.conflict
              writerStop.current?.abort()
              decidePartial(false)
            },`)
  append('        onToolStart: (call) => {', `          if (lastMutation.current && lastMutation.current !== editorRef.current.state.doc)
            concurrentEdit.current = true`)
  append('            if (!trackChangesRef.current) clearAiHighlights(true)\n          }', `          if (execution.mutated) {
            unsafeReplay.current = true
            lastMutation.current = editorRef.current.state.doc
            if (runSnapshotRef.current && !concurrentEdit.current)
              rollbackDocs.current.set(runSnapshotRef.current, lastMutation.current)
          }
          if (call.name === 'write_document') {
            if (execution.isError && (!notice.current || notice.current === writingNotice.adopted))
              notice.current = writingNotice.failed
            if (notice.current) {
              msgQueue.hold()
              loopRef.current?.cancel()
            }
          }`)
  change('          const finalText = truncated', '          const finalText = notice.current || (truncated')
  change('            : baseText\n          patchLastAssistant', '            : baseText)\n          patchLastAssistant')
  change("          window.dispatchEvent(new Event('ai-docs-run-done'))", "          if (!cancelled) window.dispatchEvent(new Event('ai-docs-run-done'))")
  change('if (!cancelled && (finalText || runToolsRef.current.length > 0))', 'if (notice.current || (!cancelled && (finalText || runToolsRef.current.length > 0)))')
  change('    loopRef.current?.cancel()\n  }', `    if (writerStop.current) writerStop.current.abort()
    else if (!partialResolverRef.current) loopRef.current?.cancel()
  }`)
  append('    runSnapshotRef.current = null', `    notice.current = ''
    concurrentEdit.current = false
    lastMutation.current = null
    unsafeReplay.current = false`)
  change('isLast && !busy && lastInstructionRef.current &&', 'isLast && !busy && !unsafeReplay.current && lastInstructionRef.current &&')
  change('                  {entry.snapshot && (', '                  {entry.snapshot && rollbackDocs.current.get(entry.snapshot) === editor.state.doc && (')
  append('  const rollback = (entryIdx: number, snapshot: PmNode) => {', '    if (rollbackDocs.current.get(snapshot) !== editor.state.doc) return')
  append('      writerEpochRef.current++', '      writerStop.current?.abort()')
  return code + '\nimport { writerFragment, retryWriter, writingNotice } from ' + sourcePath + '\n'
}
