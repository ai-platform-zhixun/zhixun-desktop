// Selection belongs to the review list while it has keyboard focus. Paint the
// corresponding document range without adding marks, undo steps or DOCX data.
function useZxReviewFocus(editor: Editor | null, documentKey: number, pane: boolean) {
  const release = useRef<(() => void) | null>(null)
  useEffect(() => () => release.current?.(), [editor, documentKey, pane])
  return useCallback((target: RevisionRange) => {
    release.current?.()
    if (!editor || editor.isDestroyed || target.story) return
    const { doc, selection } = editor.state
    const { view } = editor
    const scroll = view.dom.closest<HTMLElement>('.editor-scroll')
    if (!scroll || target.from < 0 || target.to > doc.content.size) return
    let marker: HTMLElement | undefined
    let bubble: HTMLElement | undefined
    let frame = 0
    const clear = () => {
      cancelAnimationFrame(frame)
      CSS.highlights.delete('zx-review')
      marker?.classList.remove('zx-review-marker')
      bubble?.classList.remove('zx-review-bubble')
      observer.disconnect()
      document.removeEventListener('pointerdown', clear, true)
      document.removeEventListener('keydown', escape, true)
      editor.off('transaction', check)
      release.current = null
    }
    const check = () => {
      if (editor.isDestroyed || editor.state.doc !== doc || !editor.state.selection.eq(selection)) clear()
    }
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') clear() }
    const deletion = target.kind === 'del' || target.kind === 'moveFrom'
    const syncBubble = () => {
      const selector = deletion ? '.rev-bubble-del' : '.rev-bubble-fmt'
      const match = Array.from(scroll.querySelectorAll<HTMLElement>(selector)).find(el => {
        const start = Number(el.dataset.pos), end = Number(el.dataset.end)
        return start === target.from || (start < target.from && target.from < end)
      })
      if (bubble !== match) {
        bubble?.classList.remove('zx-review-bubble')
        bubble = match
        bubble?.classList.add('zx-review-bubble')
      }
    }
    const observer = new MutationObserver(syncBubble)
    const paint = () => {
      if (editor.isDestroyed || editor.state.doc !== doc || !view.dom.isConnected) return clear()
      const a = view.domAtPos(selection.from, 1), b = view.domAtPos(selection.to, -1)
      const range = document.createRange()
      range.setStart(a.node, a.offset)
      range.setEnd(b.node, b.offset)
      if (!range.collapsed) CSS.highlights.set('zx-review', new Highlight(range))
      if (deletion && view.dom.closest('.rev-balloon')) {
        marker = Array.from(view.dom.querySelectorAll<HTMLElement>('.doc-del-marker'))
          .find(node => view.posAtDOM(node, 0) === target.from)
        marker?.classList.add('zx-review-marker')
      }
      if (deletion || target.kind !== 'ins') {
        syncBubble()
        // Pagination can replace the native bubble after the pane scrolls.
        observer.observe(scroll, { childList: true, subtree: true })
      }
      const rect = marker?.getBoundingClientRect() ?? range.getBoundingClientRect()
      const box = scroll.getBoundingClientRect()
      const anchor = rect.height ? rect : view.coordsAtPos(selection.from)
      if (anchor.top < box.top + 16 || anchor.bottom > box.bottom - 16) {
        scroll.scrollTop += anchor.top - box.top - Math.max(18, (box.height - anchor.height) / 3)
      }
      if (anchor.left < box.left || anchor.left > box.right) scroll.scrollLeft += anchor.left - box.left - 24
    }
    release.current = clear
    document.addEventListener('pointerdown', clear, true)
    document.addEventListener('keydown', escape, true)
    editor.on('transaction', check)
    frame = requestAnimationFrame(paint)
  }, [editor])
}
