// Appended to the pinned Docs App. Never infer a turn from a name or timestamp.
import { applyRevisions as zxApply } from './editor/revisions'
import { closeHistory as zxCloseHistory } from '@tiptap/pm/history'
import { revWhen as zxWhen } from './editor/margin-annotations'
import { absoluteDate as zxDate } from './editor/comment-card'

type ZxGroup = { id: string; ranges: RevisionRange[]; conflict: boolean }

function zxReviewGroups(editor: Editor, filter: RevisionFilter) {
  const groups = new Map<string, ZxGroup>()
  if (editor.isDestroyed || !filter.insDel) return groups
  const doc = editor.state.doc
  for (const r of filterRevisions(collectRevisions(doc, true), filter)) {
    if (r.kind !== 'ins' && r.kind !== 'del') continue
    const id = r.zxTurn ?? [r.kind, r.from, r.author].join(':')
    let g = groups.get(id)
    if (!g) {
      g = { id, ranges: [], conflict: false }
      groups.set(id, g)
    }
    g.ranges.push(r)
    // A destructive decision could otherwise remove a later reviewer's mark.
    if (r.overlapped) g.conflict = true
    doc.nodesBetween(r.from, r.to, node => {
      if (node.marks.some(m => m.type.name === 'rprChange' || m.type.name === 'comment')) g!.conflict = true
    })
  }
  return groups
}

type ZxMarginProps = {
  editor: Editor
  scroller: { current: HTMLElement | null }
  authors: string[]
  filter: RevisionFilter
  refresh: RevisionRange[]
  zoom: number
  selection: number
  locked: boolean
  select: (range: RevisionRange) => void
  simple: () => void
}

// Pin a balloon to the first change in its group, then pack collisions in
// document order. Dense pages can scroll their list independently.
function ZxReviewMargin({editor, scroller, authors, filter, refresh, zoom, selection, locked, select, simple}: ZxMarginProps) {
  const rail = useRef<HTMLElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState('')
  const [writing, setWriting] = useState(false)
  const doc = editor.state.doc
  const groups = useMemo(() => Array.from(zxReviewGroups(editor, filter).values()), [doc, editor, filter, refresh])
  const active = groups.findIndex(g => g.ranges.some(r => r.from <= selection && selection <= r.to))
  useEffect(() => {
    const root = document.documentElement
    const update = () => setWriting(root.hasAttribute('data-zx-writing'))
    const observer = new MutationObserver(update)
    observer.observe(root, { attributes: true, attributeFilter: ['data-zx-writing'] })
    update()
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const root = rail.current, stack = list.current, scroll = scroller.current
    if (!root || !stack || !scroll || !groups.length) return
    const cards = Array.from(stack.querySelectorAll<HTMLElement>('.zx-turn'))
    let frame = 0
    const layout = () => {
      if (editor.isDestroyed || editor.state.doc !== doc) return
      const rect = stack.getBoundingClientRect()
      const heights = cards.map(c => c.offsetHeight)
      const gap = 12
      const total = heights.reduce((s,h) => s + h + gap, gap)
      let free = Math.max(0, rect.height - total)
      let top = gap
      const anchors = groups.map(g => {
        try {
          const range = g.ranges[0]
          const start = editor.view.coordsAtPos(range.from, 1)
          const end = editor.view.coordsAtPos(range.to, -1)
          const tail = doc.resolve(range.to)
          const terminal = tail.parentOffset === tail.parent.content.size
          return { x: terminal ? end.right + 3 : rect.left - 80, y: (terminal ? end.bottom : start.bottom) - rect.top }
        } catch { return null }
      })
      const lines = root.querySelectorAll<SVGPathElement>('path[data-link]')
      const scrollRect = scroll.getBoundingClientRect()
      cards.forEach((card,i) => {
        const anchor = anchors[i]
        const pad = Math.min(free, Math.max(0, (anchor?.y ?? 0) - 24 - top))
        free -= pad
        top += pad
        card.style.top = top + 'px'
        const y = top + 22 - stack.scrollTop
        const path = lines[i]
        if (anchor && anchor.y > 0 && anchor.y < rect.height && y > 0 && y < rect.height) {
          const from = Math.max(scrollRect.left, anchor.x) - rect.left
          path.setAttribute('d', 'M ' + Math.min(-26,from) + ' ' + anchor.y + ' H -20 L 4 ' + y + ' H 14')
        } else path.removeAttribute('d')
        top += heights[i] + gap
      })
    }
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(layout) }
    const observer = new ResizeObserver(schedule)
    for (const el of [stack, scroll, editor.view.dom, ...cards]) observer.observe(el)
    scroll.addEventListener('scroll', schedule)
    stack.addEventListener('scroll', schedule)
    layout()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      scroll.removeEventListener('scroll', schedule)
      stack.removeEventListener('scroll', schedule)
    }
  }, [editor, scroller, doc, groups, zoom, open])
  useEffect(() => {
    const stack = list.current
    if (stack && active >= 0 && stack.scrollHeight > stack.clientHeight)
      stack.children[active]?.scrollIntoView({ block:'nearest' })
  }, [active])
  if (!groups.length) return null
  const decide = (id: string, action: 'accept' | 'reject') => {
    if (locked || editor.isDestroyed || !editor.isEditable || editor.state.doc !== doc ||
        document.documentElement.hasAttribute('data-zx-writing')) return
    const live = zxReviewGroups(editor, filter).get(id)
    if (!live || live.conflict) return
    editor.view.dispatch(zxCloseHistory(editor.state.tr))
    zxApply(editor, live.ranges, action)
    editor.view.dispatch(zxCloseHistory(editor.state.tr))
    setOpen('')
  }
  const ink = (author:string) => {
    const index = authorInkIndex(authors, author)
    return 'var(--docs-paper-rev-ink' + (index ? '-' + index : '') + ',var(--accent))'
  }
  return <aside ref={rail} className="zx-review-margin" aria-label="正文修订">
    <header><strong>修订</strong><span>{groups.length} 组</span>
      <button type="button" onClick={simple} title="切换至简单标记">简单标记</button>
    </header>
    <div className="zx-review-body">
      <svg className="zx-leaders" aria-hidden="true">
        {groups.map(g => <path key={g.id} data-link="" stroke={ink(g.ranges[0].author)} />)}
      </svg>
      <div className="zx-review-list" ref={list}>
        {groups.map((g,i) => {
          const r = g.ranges[0]
          const rows = g.ranges.map(rev => ({rev, text:doc.textBetween(rev.from,rev.to,' ')}))
          const added = rows.filter(row => row.rev.kind === 'ins')
          const deleted = rows.length - added.length
          const count = added.reduce((n,row) => n + (row.text.match(/\p{Script=Han}/gu)?.length ?? 0), 0)
          const n = new Set(added.map(row => doc.resolve(row.rev.from).start())).size
          const title = deleted && added.length ? '插入 ' + added.length + ' 处 · 删除 ' + deleted + ' 处'
            : deleted ? '删除' : added.length > 1 ? '新增 ' + n + ' 段' + (count ? ' · ' + count + ' 个汉字' : '') : '插入'
          const old = rows.find(row => row.rev.kind === 'del')
          const pair = old && deleted === 1 && added.length === 1 && !g.conflict &&
            rows[0].rev.to === rows[1].rev.from
          const isOpen = g.id === open
          const jump = (target: RevisionRange) => {
            if (!editor.isDestroyed && editor.state.doc === doc) select(target)
          }
          return <article key={g.id} data-turn={r.zxTurn ? 'ai' : 'single'} data-active={active === i}
            className="zx-turn" style={{'--zx-ink':ink(r.author)} as React.CSSProperties}>
            <button type="button" className="zx-anchor" title="定位到正文" onClick={() => jump(r)}>
              <b>{r.author || '未知作者'}</b>
              {r.date && <time dateTime={r.date} title={zxDate(r.date)}>{zxWhen(r.date)}</time>}
            </button>
            <button type="button" className="zx-preview" onClick={() => jump(r)}
              title={pair ? old.text + ' → ' + added[0].text : rows[0].text}>
              <span>{pair ? '替换' : title}</span>
              {pair ? <span><del>{old.text}</del> → {added[0].text}</span> :
                <span className={r.kind === 'del' ? 'zx-strike' : ''}>{rows[0].text}</span>}
            </button>
            {g.conflict ? <div className="zx-overlap">含重叠修订或批注，请在审阅窗格逐项处理。</div> :
              <div className="zx-turn-actions" onMouseDown={event => {
                // Keep the editor selection stable between mouse down and click.
                if (event.button === 0) event.preventDefault()
              }}>
                {rows.length > 1 && <button type="button" className="zx-turn-toggle" aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? '' : g.id)}>{isOpen ? '收起' : '展开明细'}</button>}
                <button type="button" className="zx-reject" disabled={locked || writing}
                  onClick={() => decide(g.id,'reject')}>拒绝</button>
                <button type="button" className="zx-accept" disabled={locked || writing}
                  onClick={() => decide(g.id,'accept')}>接受</button>
              </div>}
            {isOpen && <div className="zx-turn-list">
              {rows.map(({rev,text},j) => <button key={rev.from + '-' + rev.kind} type="button"
                title={text} onClick={() => jump(rev)}>
                <span>{j+1}</span><span className={rev.kind === 'del' ? 'zx-strike' : ''}>{text}</span>
              </button>)}
            </div>}
          </article>
        })}
      </div>
    </div>
  </aside>
}
