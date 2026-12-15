// Appended to the pinned AiPanel by scripts/turn-review.mjs.
import { applyRevisions as zxApply, collectRevisions as zxCollect } from '../editor/revisions'
import { closeHistory as zxCloseHistory } from '@tiptap/pm/history'

type ZxGroup = { ranges: RevisionRange[]; conflict: boolean }

function zxReviewGroups(editor: Editor) {
  const groups = new Map<string, ZxGroup>()
  if (editor.isDestroyed) return groups
  const doc = editor.state.doc
  for (const r of zxCollect(doc, true)) {
    if (!r.zxTurn) continue
    let group = groups.get(r.zxTurn)
    if (!group) {
      group = { ranges: [], conflict: false }
      groups.set(r.zxTurn, group)
    }
    group.ranges.push(r)
    // Rejecting an insertion carrying a second reviewer's deletion would
    // discard both. Leave such decisions to the native review tools.
    if (r.overlapped || (r.kind !== 'ins' && r.kind !== 'del')) group.conflict = true
    doc.nodesBetween(r.from, r.to, node => {
      if (node.marks.some(m => m.type.name === 'rprChange' || m.type.name === 'comment')) {
        group.conflict = true
      }
    })
  }
  return groups
}

function ZxTurnReview({ editor, turn, group, disabled, select }: {
  editor: Editor
  turn: string
  group?: ZxGroup
  disabled: boolean
  select?: (rev: RevisionRange) => void
}) {
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState('')
  const [warning, setWarning] = useState('')
  const section = useRef<HTMLElement>(null)
  useEffect(() => {
    if (open) section.current?.scrollIntoView({ block: 'center' })
  }, [open])
  if (!group) return result ? <div className="zx-turn-result" role="status">{result}</div> : null
  const { doc } = editor.state
  const rows = group.ranges.map(r => ({ r, text: doc.textBetween(r.from, r.to, ' ') }))
  const added = rows.filter(({ r }) => r.kind === 'ins')
  const deleted = rows.length - added.length
  const chars = added.reduce((n, { text }) => n + (text.match(/\p{Script=Han}/gu)?.length ?? 0), 0)
  const paragraphs = new Set(added.map(({r}) => doc.resolve(r.from).start())).size
  const summary = deleted
    ? [added.length && '插入 ' + added.length + ' 处', '删除 ' + deleted + ' 处'].filter(Boolean).join(' · ')
    : '新增 ' + paragraphs + ' 段' + (chars ? ' · ' + chars + ' 个汉字' : '')
  const decide = (mode: 'accept' | 'reject') => {
    if (disabled || editor.isDestroyed || !editor.isEditable) return
    const live = zxReviewGroups(editor).get(turn)
    if (editor.state.doc !== doc || !live || live.conflict) {
      setWarning('正文已变动，请核对待处理的修订。')
      return
    }
    // Otherwise two rapid decisions on adjacent paragraphs share one undo.
    editor.view.dispatch(zxCloseHistory(editor.state.tr))
    zxApply(editor, live.ranges, mode)
    editor.view.dispatch(zxCloseHistory(editor.state.tr))
    setResult((mode === 'accept' ? '已接受' : '已拒绝') + '本次 ' + live.ranges.length + ' 处文字修订')
    setWarning('')
    setOpen(false)
  }
  return <section ref={section} className="zx-turn" aria-label="本次文字修订">
    <button type="button" className="zx-turn-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span>本次修改</span><span>{summary}</span><i className="ai-revision-chevron" aria-hidden />
    </button>
    {group.conflict ? <div role="status">与其他修订或批注重叠，请在「审阅」中逐项处理。</div> :
      <div className="zx-turn-actions">
        <button type="button" disabled={disabled} className="ai-queue-discard" onClick={() => decide('reject')}>拒绝本次</button>
        <button type="button" disabled={disabled} className="ai-queue-send" onClick={() => decide('accept')}>接受本次</button>
      </div>}
    {warning && <div role="status">{warning}</div>}
    {open && <div className="zx-turn-list">
      {rows.map(({r, text}) => <button key={r.from + '-' + r.kind} type="button"
        title="定位到正文" onClick={() => { if (editor.state.doc === doc) select?.(r) }}>
        <span>{r.kind === 'del' ? '删除' : '插入'}</span><span>{text}</span>
      </button>)}
    </div>}
  </section>
}
