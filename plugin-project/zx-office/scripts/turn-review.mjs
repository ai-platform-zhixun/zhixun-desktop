import { readFileSync } from 'node:fs'

const panel = readFileSync(new URL('../src/turn-review.tsx', import.meta.url), 'utf8')
const css = readFileSync(new URL('../src/turn-review.css', import.meta.url), 'utf8')

// The token is local to this editor. It never goes into an author name, HTML or DOCX.
export function withTurnReview(file, code, replace) {
  if (!file.includes('/apps/docs/src/renderer/')) return code
  const change = (from, to) => { code = replace(code, from, to) }
  const after = (from, extra) => change(from, from + '\n' + extra)
  if (file.endsWith('/file-actions.ts')) {
    // Creating a blank file must never record the old document as a deletion.
    change(`    ctx.editor.commands.setContent(
      blocksToPmDoc(parsed.blocks, readSections(parsed), pmDocOptions(parsed)) as never,
    )`, `    ctx.editor.chain().setMeta(TRACK_IGNORE, true).setMeta('addToHistory', false)
      .setContent(blocksToPmDoc(parsed.blocks, readSections(parsed), pmDocOptions(parsed)) as never).run()`)
    change('    const rebasedPm = blocksToPmDoc(', '    let rebasedPm = blocksToPmDoc(')
    change('      unchanged = editor.state.doc.eq(editor.schema.nodeFromJSON(rebasedPm))', `      const restored = zxRebaseTurns(docSnapshot, editor.schema.nodeFromJSON(rebasedPm))
      unchanged = editor.state.doc.eq(restored)
      if (!unchanged) rebasedPm = restored.toJSON()`)
    return code + '\n' + readFileSync(new URL('../src/turn-save.ts', import.meta.url), 'utf8')
  }
  if (file.endsWith('/editor/marks.ts')) {
    for (const name of ['ins','del']) {
      after(`  name: '${name}',
  inclusive: false,
  addAttributes() {
    return {`, '      zxTurn: { default: null, rendered: false, parseHTML: () => null },')
    }
  }
  if (file.endsWith('/ai/protocol.ts')) {
    after('export interface AiTrack {', '  zxTurn?: string')
    const mark = '.create({ author: track.author, date })'
    if (code.split(mark).length !== 7) throw Error('Tracked AI text hooks changed')
    code = code.replaceAll(mark, '.create({ author: track.author, date, zxTurn: track.zxTurn ?? null })')
  }
  if (file.endsWith('/ai/ops.ts')) {
    change('track?: { author: string } | null', 'track?: { author: string; zxTurn?: string } | null')
    after('      storage.author = ctx.track.author', "      if (ctx.track.zxTurn) tr.setMeta('zxTurn', ctx.track.zxTurn)")
  }
  if (file.endsWith('/editor/revisions.ts')) {
    // apply_ops uses the editor's own TrackChanges transaction. A simultaneous
    // keyboard transaction has no token even if the author names coincide.
    change('const insMark = insType.create({ author, date: now, move: moveId })',
      `const zxTurn = tracked.find(t => t.getMeta('zxTurn'))?.getMeta('zxTurn') ?? null
          const insMark = insType.create({ author, date: now, move: moveId, zxTurn })`)
    after('          const delMark = delType.create({', '            zxTurn,')
    after('export interface RevisionRange {', '  zxTurn?: string')
    change('export function collectRevisions(doc: PmNode)', 'export function collectRevisions(doc: PmNode, byTurn = false)')
    after("      const author = String(src.attrs.author ?? '')", '      const zxTurn = byTurn ? src.attrs.zxTurn ?? undefined : undefined')
    after('            r.kind === kind &&', '            r.zxTurn === zxTurn &&')
    after('          ...(src.attrs.date ? { date: String(src.attrs.date) } : {}),','          ...(zxTurn ? { zxTurn } : {}),')
  }
  if (file.endsWith('/styles.css')) return code + '\n' + css
  if (!file.endsWith('/ai/AiPanel.tsx')) return code
  after('interface ChatEntry {','  zxTurn?: string')
  after("  const instructionRef = useRef('')", `  const zxTurn = useRef('')
  const zxGroups = useMemo(() => zxReviewGroups(editor), [editor, editor.state.doc, reviewEntries])`)
  after('    runToolsRef.current = []', '    zxTurn.current = crypto.randomUUID()')
  change('trackChangesRef.current ? { author: aiRevisionAuthor() } : undefined',
    'trackChangesRef.current ? { author: aiRevisionAuthor(), zxTurn: zxTurn.current } : undefined')
  // Capture the ID before React queues an update or a queued follow-up starts.
  for (const hook of ['onDone: ({ text, cancelled, turnLimit, truncated }) => {','onError: (error) => {']) {
    after('        '+hook, '          const completedTurn = zxTurn.current')
  }
  const snapshot = 'snapshot: runSnapshotRef.current ?? undefined,'
  if (code.split(snapshot).length !== 3) throw Error('Assistant completion hooks changed')
  code = code.replaceAll(snapshot, snapshot+' zxTurn: completedTurn,')
  change('            !entry.tools?.length', '            !entry.tools?.length && !zxGroups.has(entry.zxTurn ?? "")')
  change('              {entry.mindmap && (', `              {entry.zxTurn && <ZxTurnReview key={entry.zxTurn} turn={entry.zxTurn}
                editor={editor} group={zxGroups.get(entry.zxTurn)}
                disabled={busy || trackChangesLocked} select={onRevisionSelect} />}
              {entry.mindmap && (`)
  change('entry.snapshot && rollbackDocs.current.get(entry.snapshot)', 'entry.snapshot && !zxGroups.has(entry.zxTurn ?? "") && rollbackDocs.current.get(entry.snapshot)')
  // Leave the full list and individual actions available. Global bulk actions
  // belong in the native Review tab, away from the message-scoped buttons.
  change("{t('aiRevisionCount', { count: revisionCount })}", '全文修订 · {revisionCount} 处')
  const start=code.indexOf('            <button',code.indexOf('全文修订 ·'))
  const end=code.indexOf('            {revisionListOpen &&',start)
  if(start<0 || end<start || !code.slice(start,end).includes("onRevisions?.('accept')")) throw Error('Revision bar changed')
  return code.slice(0,start)+code.slice(end)+'\n'+panel
}
