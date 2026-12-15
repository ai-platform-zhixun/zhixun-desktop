// Runs only during the editor's own save, after its document identity check.
// Reapply in-memory tokens to matching text marks, never to a reopened file.
import type { Node as ZxNode } from '@tiptap/pm/model'
import { Transform as ZxTransform } from '@tiptap/pm/transform'

function zxRebaseTurns(before: ZxNode, after: ZxNode) {
  const edits = new ZxTransform(after)
  if (before.content.size !== after.content.size) return after
  before.descendants((node, pos) => {
    if (!node.isText) return
    for (const old of node.marks) {
      if (!old.attrs.zxTurn || !['ins', 'del'].includes(old.type.name)) continue
      const end = pos + node.nodeSize
      if (after.textBetween(pos, end) !== node.text) continue
      after.nodesBetween(pos, end, (next, offset) => {
        if (!next.isText) return
        const mark = old.type.isInSet(next.marks)
        if (!mark || mark.attrs.author !== old.attrs.author || mark.attrs.date !== old.attrs.date) return
        edits.addMark(Math.max(pos, offset), Math.min(end, offset + next.nodeSize),
          mark.type.create({ ...mark.attrs, zxTurn: old.attrs.zxTurn }))
      })
    }
  })
  return edits.doc
}
