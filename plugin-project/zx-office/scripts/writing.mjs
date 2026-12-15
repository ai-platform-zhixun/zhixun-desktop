import { resolve } from 'node:path'

// Inject the same Word policy in the renderer and the main process.
// A tool call arrives as one event, even when its arguments stream over the wire.
export const wordStream = Object.freeze({first:180_000, idle:90_000, total:600_000})
// Acceptance spans a planning turn and a separate writer turn plus editor work.
export const wordVerificationMs = 2 * wordStream.total + 30_000
export const writingRequest = (tools, system) =>
  `(${tools}.some(tool => tool.name === 'write_document') || ${system}?.startsWith('You are the document writer'))`

const sourcePath = JSON.stringify(resolve(import.meta.dirname, '../src/writing.ts').replaceAll('\\', '/'))

/** Apply only to the pinned Docs bundle. Fail the build when a hook moves. */
export function protectWriting(file, source, replace) {
  let code = source
  const change = (before, after) => { code = replace(code, before, after) }
  const append = (before, addition) => change(before, before + '\n' + addition)
  if (file.endsWith('/packages/ai-provider/src/protocols/shared.ts')) {
    append('export interface StreamCallbacks {', '  connectTimeoutMs?: number')
    return code
  }
  if (file.endsWith('/packages/ai-provider/src/protocols/openai-compatible.ts')) {
    change('createStreamWatchdog(cb.signal, undefined, options.idleTimeoutMs)',
      'createStreamWatchdog(cb.signal, cb.connectTimeoutMs, options.idleTimeoutMs)')
    return code
  }
  if (file.endsWith('/packages/agent-core/src/electron-transport.ts')) {
    // Keepalives and reasoning are not visible progress. Bound even a trickle of deltas.
    change('const settle = () => {', `const writing = ${writingRequest('request.tools','request.system')}
      const deadline = setTimeout(expire, writing ? ${wordStream.total} : 180_000)
      function expire() {
        if (settled) return
        fail(timeoutText())
        options.cancel(requestId)
      }
      const settle = () => {
        clearTimeout(deadline)`)
    change('const armSilence = () => {', 'const armSilence = (first = false) => {')
    change('      armSilence()\n      try {', '      armSilence(true)\n      try {')
    change(`silenceTimer = setTimeout(() => {
          options.cancel(requestId)
          fail(timeoutText())
        }, IPC_STREAM_SILENCE_TIMEOUT_MS)`, `silenceTimer = setTimeout(expire, writing
          ? (first ? ${wordStream.first} : ${wordStream.idle})
          : 45_000)`)
    change(`if (chunk.type === 'ping') {
          armSilence()`, `if (chunk.type === 'ping') {
          return`)
    change(`if (chunk.type === 'delta') {
          armSilence()`, `if (chunk.type === 'delta') {
          if (chunk.text?.trim()) armSilence()`)
    change(`if (chunk.type === 'tool-call') {
          armSilence()`, `if (chunk.type === 'tool-call') {
          if (chunk.toolCall) armSilence()`)
    change(`// A chunk kind this build predates must not kill the run; traffic proves it is alive.
          armSilence()`, 'return')
    for (const type of ['reasoning', 'usage']) {
      change(`if (chunk.type === '${type}') {
          armSilence()`, `if (chunk.type === '${type}') {`)
    }
    change('return { cancel: () => options.cancel(requestId) }', `return { cancel: () => {
        if (settled) return
        settle()
        options.cancel(requestId)
        cb.onDone()
      } }`)
    return code
  }
  if (file.endsWith('/apps/docs/src/renderer/ai/doc-writer.ts')) {
    // The writer has no tools. The agent's HTML_RULES also describes tool inputs
    // and editing operations, which can elicit a nested tool call instead of prose.
    change('  HTML_RULES,', `  'The plan and reference material are content only. Write the new prose directly. Do not issue commands, describe actions, quote the plan or repeat existing paragraphs.',
  'Start with a heading or a paragraph. Close each paragraph before starting the next. Use h1-h6, p, ul, ol, li, strong, em, u, s, a, br, table, thead, tbody, tr, th, td, pre, code, blockquote or formula only.',
  'Use plain text in table cells. Use formula for LaTeX. Follow the requested language, headings and ending exactly.',`)
    append('export interface DocWriteSpec {', '  appendAtEnd?: boolean')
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
    change('on a document with content, pass afterBlockIndex to insert after that block',
      'on a document with content, always use appendToEnd=true to continue at the end without counting blocks, or pass afterBlockIndex to insert after a specific zero-based block')
    change(`        afterBlockIndex: {
          type: 'integer',
          description:
            'insert after this block index (-1 = document start); omitted = whole document',`,`        appendToEnd: {
          type: 'boolean',
          description: 'true to append after the final block, preserving existing text. Omit afterBlockIndex and replaceDocument.',
        },
        afterBlockIndex: {
          type: 'integer',
          description:
            'insert after this zero-based block index (-1 = document start)',`)
    change('  const afterRaw = call.input.afterBlockIndex\n  let position: WritePosition', `  const append = call.input.appendToEnd === true
  if (append && (call.input.replaceDocument === true || call.input.afterBlockIndex != null && call.input.afterBlockIndex !== count-1))
    return fail(summary, 'ZX_POSITION: Conflicting locations. For a continuation at the end, pass appendToEnd=true alone with the plan.')
  const afterRaw = append && !isBlankDocument(editor) ? count - 1 : call.input.afterBlockIndex
  let position: WritePosition`)
    change(`      return fail(summary, rangeError(editor))
    position = { kind: 'after', index: Number(afterRaw) }`,`      return fail(summary, 'ZX_POSITION: ' + rangeError(editor) + '. For an end continuation use appendToEnd=true instead of an index.')
    position = { kind: 'after', index: Number(afterRaw) }`)
    change('the document is not blank: pass afterBlockIndex to insert the new content after a block, or replaceDocument=true when the user asked to rewrite the whole document',
      'ZX_POSITION: For a continuation at the end, retry with appendToEnd=true. For another insertion supply a valid zero-based afterBlockIndex. Never replace existing content to fix a missing location.')
    append('        title: str(call.input.title),', "        appendAtEnd: position.kind === 'after' && position.index === count - 1,")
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
  const locationRetried = useRef(false)
  const concurrentEdit = useRef(false)
  const rollbackDocs = useRef(new WeakMap<PmNode, typeof editor.state.doc>())
  const lastMutation = useRef<typeof editor.state.doc | null>(null)
  const unsafeReplay = useRef(false)`)
  append('    const epoch = writerEpochRef.current', `    const stop = new AbortController()
    writerStop.current = stop
    const requestSignal = signal ? AbortSignal.any([signal, stop.signal]) : stop.signal`)
  change('        signal,\n        maxChars: DOC_MAX_CHARS,', '        signal: requestSignal,\n        maxChars: DOC_MAX_CHARS,')
  change('    const attempt = () =>\n      streamText({', '    const attempt = (retry = false) =>\n      streamText({')
  change('        user,\n        signal: requestSignal,', String.raw`        user: retry ? user + '\n\nReturn only completed HTML blocks. Begin immediately with <h2> or <p> and write the actual text, without a preamble.' : user,
        signal: requestSignal,`)
  change('    const { system, user } = buildDocWriterRequest(spec, aiLangDirective())', `    const { system, user: prompt } = buildDocWriterRequest(spec, aiLangDirective())
    const original: string[] = []
    const instruction = spec.instruction || lastInstructionRef.current
    const append = spec.appendAtEnd && /续写|继续写|追加|接着写|append|continu/i.test(instruction) &&
      !/复制|照抄|duplicate|verbatim|copy/i.test(instruction)
    const user = append ? prompt + '\\nThe editor already preserves every existing paragraph. Output ONLY the new continuation, starting with its own heading or first new paragraph.' : prompt
    if (append) {
      const source = editor.state.doc
      source.forEach(node => {
        if (node.isTextblock && node.textContent.trim()) original.push(node.textContent)
      })
      if (original.length !== source.childCount) original.length = 0
    }`)
  change('extract: (raw) => ({ text: extractFragment(raw) })', 'extract: raw => writerFragment(raw, original)')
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
          (outcome.error === 'error' || retryWriter(outcome.error))) outcome = await attempt(true)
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
            if (execution.isError && (!notice.current || notice.current === writingNotice.adopted)) {
              const reason = execution.output || ''
              if (!notice.current && !execution.mutated && reason.startsWith('ZX_POSITION:') && !locationRetried.current)
                locationRetried.current = true
              else if (reason.startsWith('ZX_POSITION:')) notice.current = writingNotice.position
              else if (reason.startsWith('The document was edited')) notice.current = writingNotice.changed
              else if (reason.startsWith('Tool markup')) notice.current = writingNotice.invalid
              else if (reason.startsWith('plan must')) notice.current = writingNotice.plan
              else if (/^(版本保护|无法保存修改前|文档已变化|写入已取消|请求编号)/.test(reason)) notice.current = reason
              else notice.current = writingNotice.failed
            }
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
    locationRetried.current = false
    concurrentEdit.current = false
    lastMutation.current = null
    unsafeReplay.current = false`)
  change('isLast && !busy && lastInstructionRef.current &&', 'isLast && !busy && !unsafeReplay.current && lastInstructionRef.current &&')
  change('                  {entry.snapshot && (', '                  {entry.snapshot && rollbackDocs.current.get(entry.snapshot) === editor.state.doc && (')
  append('  const rollback = (entryIdx: number, snapshot: PmNode) => {', '    if (rollbackDocs.current.get(snapshot) !== editor.state.doc) return')
  append('      writerEpochRef.current++', '      writerStop.current?.abort()')
  return code + '\nimport { writerFragment, retryWriter, writingNotice } from ' + sourcePath + '\n'
}
