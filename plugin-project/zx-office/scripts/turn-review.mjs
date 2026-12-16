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
    change('    setContentPhased(\n      phasedHostFor(ctx),\n      blocksToPmDoc(parsed.blocks, readSections(parsed), pmDocOptions(parsed)),\n    )', `    const incoming = blocksToPmDoc(parsed.blocks, readSections(parsed), pmDocOptions(parsed))
    const withTurns = result.path && !result.encrypted
      ? await zxLoadTurns(ctx.editor, incoming, result.path, result.hash) : incoming
    if (generation !== openGeneration) return 'superseded'
    setContentPhased(phasedHostFor(ctx), withTurns)`)
    change('    ctx.setDocCss(docStyleCss(reparsed))', `    if (savedPath && !doc.encrypted) zxRememberTurns(savedPath, editor.state.doc)
    ctx.setDocCss(docStyleCss(reparsed))`)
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
    // A model can rewrite its own draft several times within one reply.
    // Keep only the final insertion, never consume another turn or reviewer.
    change("if (editor.state.doc.textBetween(from, to, '\\n').trim() === '') {",
      "if (zxOwnDraft(editor.state.doc, from, to, track) || editor.state.doc.textBetween(from, to, '\\n').trim() === '') {")
    change(`    tr.insert(to, nodes)
    if (inserted > 0) tr.addMark(to, to + inserted, ins.create({ author: track.author, date, zxTurn: track.zxTurn ?? null }))
    tr.addMark(from, to, del.create({ author: track.author, date, zxTurn: track.zxTurn ?? null }))
    tr.setSelection(TextSelection.create(tr.doc, to, to + inserted))`, `    const own = zxOwnDraft(tr.doc, from, to, track)
    const at = own ? from : to
    tr.replaceWith(at, to, nodes)
    if (inserted > 0) tr.addMark(at, at + inserted, ins.create({ author: track.author, date, zxTurn: track.zxTurn ?? null }))
    if (!own) tr.addMark(from, to, del.create({ author: track.author, date, zxTurn: track.zxTurn ?? null }))
    tr.setSelection(TextSelection.create(tr.doc, at, at + inserted))`)
    return code + `
function zxOwnDraft(doc: ProseMirrorNode, from: number, to: number, track: AiTrack) {
  if (!track.zxTurn || to <= from) return false
  let valid = true, found = false
  doc.nodesBetween(from, to, node => {
    if (!valid) return false
    if (node.isText) {
      found = true
      valid = node.marks.some(m => m.type.name === 'ins' && m.attrs.zxTurn === track.zxTurn &&
        m.attrs.author === track.author) &&
        !node.marks.some(m => ['del', 'comment', 'rprChange'].includes(m.type.name))
    } else if (!TRACKABLE_TYPES.has(node.type.name) || !node.content.size ||
        node.attrs.blockRevision || node.attrs.pPrChange || node.attrs.paraMarkDel ||
        node.attrs.numberingChange || node.attrs.sectPrChange) valid = false
    return valid
  })
  return valid && found
}`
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
    code = code.replaceAll('m.type === insType && m.attrs.author === author',
      'm.type === insType && m.attrs.author === author && (m.attrs.zxTurn ?? null) === zxTurn')
    after('export interface RevisionRange {', '  zxTurn?: string')
    change('export function collectRevisions(doc: PmNode)', 'export function collectRevisions(doc: PmNode, byTurn = false)')
    after("      const author = String(src.attrs.author ?? '')", '      const zxTurn = byTurn ? src.attrs.zxTurn ?? undefined : undefined')
    after('            r.kind === kind &&', '            r.zxTurn === zxTurn &&')
    after('          ...(src.attrs.date ? { date: String(src.attrs.date) } : {}),','          ...(zxTurn ? { zxTurn } : {}),')
  }
  if (file.endsWith('/editor/margin-annotations.ts')) {
    // The explicit "revisions" setting also creates a legacy deletion balloon.
    // Retain its change bar and structural/format balloons, skip duplicate text.
    after('      if (simple || !revKinds.has(g.kind)) continue', `      if (g.kind === 'del' && !g.moved && view.state.doc.nodeAt(g.from)?.isText &&
          wrap.closest('.app')?.querySelector('.zx-review-margin')) continue`)
  }
  if (file.endsWith('/styles.css')) return code + '\n' + css
  if (file.endsWith('/ai/AiPanel.tsx')) {
    after("  const instructionRef = useRef('')", "  const zxTurn = useRef('')")
    after('    runToolsRef.current = []', '    zxTurn.current = crypto.randomUUID()')
    change('trackChangesRef.current ? { author: aiRevisionAuthor() } : undefined',
      'trackChangesRef.current ? { author: aiRevisionAuthor(), zxTurn: zxTurn.current } : undefined')
  }
  if (file.endsWith('/App.tsx')) {
    // The editor owns revision controls. Keep chat free of duplicate whole-document decisions.
    change('              revisionCount={revisionCount}', '              revisionCount={0}')
    change('            {doc && commentsUi.panel && (', `            {doc && !readMode && !showReviewPane && !commentsUi.panel &&
              revisionDisplay === 'all' && balloonMode !== 'inline' &&
              <ZxReviewMargin key={aiPanelKey} editor={editor} filter={revisionFilter}
                authors={reviewAuthors} refresh={revisionRanges} zoom={zoom}
                locked={isProtected || trackChangesForced} select={showRevision}
                scroller={scrollContainerRef} selection={selectionHead}
                simple={() => setRevisionDisplay('simple')} />}
            {doc && commentsUi.panel && (`)
    return code + '\n' + panel
  }
  return code
}
