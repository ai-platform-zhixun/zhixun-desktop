/** Add on-screen insertion balloons without serialising comments or changing print output. */
export function withRevisionDetails(file,source,replace) {
  if(!file.includes('/apps/docs/src/renderer/')) return source
  if(file.endsWith('/editor/revision-view.ts')){
    return replace(source,"DEFAULT_BALLOON_MODE: BalloonMode = 'comments'","DEFAULT_BALLOON_MODE: BalloonMode = 'revisions'")
  }
  if(file.endsWith('/App.tsx')){
    source=replace(source,'revisionRanges.some((r) => {',`filterRevisions(revisionRanges, revisionFilter).some((r) => {
        if (r.kind === 'ins') return balloonMode === 'revisions'`)
    source=replace(source,'    revisionRanges,\n    commentsUi.cards,','    revisionRanges,\n    revisionFilter,\n    commentsUi.cards,')
    source=replace(source,'[commentFocus?.id, commentPopup])','[commentFocus?.id, commentPopup, revisionFilter, revisionRanges])')
    return replace(source,'  marginHandlersRef.current = {',`  marginHandlersRef.current = {
    revisionFilter,
    revisionsOfDoc,
    onInsertion: (from, to) => {
      if (!editor || to > editor.state.doc.content.size || from >= to) return
      editor.chain().focus().setTextSelection({ from, to }).run()
    },`)
  }
  if(!file.endsWith('/editor/margin-annotations.ts'))return source
  source=replace(source,'export interface MarginHandlers {',`import type { RevisionFilter } from './revision-filters'
export interface MarginHandlers {
  revisionFilter?: RevisionFilter
  revisionsOfDoc?: typeof collectRevisions
  onInsertion?: (from: number, to: number) => void`)
  source=replace(source,'function makeRevBubble(item: RevItem): HTMLElement {',`type MarginItem = RevItem | (Omit<RevItem, 'kind'> & { kind: 'ins' })
function makeRevBubble(item: MarginItem, handlers?: MarginHandlers): HTMLElement {`)
  source=replace(source,"t(item.moved ? 'editorRevMoved'", "t(kind === 'ins' ? 'appRevKindIns' : item.moved ? 'editorRevMoved'")
  source=replace(source,'  bubble.append(head, line)',`  bubble.title = [author.textContent, absoluteDate(item.date), label.textContent + text].filter(Boolean).join('\\n')
  if (kind === 'ins') {
    bubble.addEventListener('click', () => handlers?.onInsertion?.(item.from, item.to))
  }
  bubble.append(head, line)`)
  // Use the same merged ranges as the review pane. Do not split on styling or keyboard runs.
  source=replace(source,'    for (const g of revGroupsOf(view.state.doc)) {',`    const groups: MarginItem[] = revGroupsOf(view.state.doc)
    const filter = handlers?.revisionFilter
    if (!simple && balloons === 'revisions' && filter?.insDel !== false) {
      const doc = view.state.doc
      for (const r of (handlers?.revisionsOfDoc ?? collectRevisions)(doc)) {
        if (r.kind !== 'ins') continue
        groups.push({ kind: 'ins', from: r.from, to: r.to, author: r.author,
          date: r.date ?? null, text: doc.textBetween(r.from, r.to, '\\n') })
      }
    }
    for (const g of groups) {
      if (filter && (filter.hiddenAuthors.includes(g.author) ||
          !(g.kind === 'fmt' ? filter.format : filter.insDel))) continue
      const inMargin = g.kind === 'ins' || revKinds.has(g.kind)`)
  source=replace(source,'if (!hiddenDel && !revKinds.has(g.kind))','if (!hiddenDel && !inMargin)')
  source=replace(source,'if (simple || !revKinds.has(g.kind))','if (simple || !inMargin)')
  // Start the leader at the outside edge of the first marked line so it never crosses that line of text.
  source=replace(source,'      if (simple || !inMargin) continue',`      if (simple || !inMargin) continue
      let ink = ''
      if (g.kind === 'ins') {
        const node = view.domAtPos(g.from, 1).node
        const mark = (node instanceof Element ? node : node.parentElement)?.closest('.doc-ins')
        const edge = mark?.getClientRects()[0]
        if (mark && edge) {
          ink = getComputedStyle(mark).color
          p.left = opts.balloonMargin === 'left' ? edge.left : edge.right
        }
      }`)
  source=replace(source,'make: () => makeRevBubble(g),',`make: () => {
          const bubble = makeRevBubble(g, handlers)
          if (ink) bubble.style.setProperty('--insertion-ink', ink)
          return bubble
        },`)
  return replace(source,"    path.setAttribute('d', d)",`    path.setAttribute('d', d)
    const ink = bubble.style.getPropertyValue('--insertion-ink')
    if (ink) path.style.stroke = ink`)
}
