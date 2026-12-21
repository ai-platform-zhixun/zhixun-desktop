import { describe, expect, it, vi } from 'vitest'
import { createPanelDocuments } from '../src/client/panel-document.ts'

describe('right sidebar workbench previews', () => {
  it('requires the active panel and never reopens a closed or replaced document', async () => {
    let panel: string | null = null
    const toggle = vi.fn()
    const previews = createPanelDocuments(() => panel, toggle)
    const read = vi.fn(async () => ({ kind: 'text' as const, text: 'input' }))
    expect(() => previews.open('office', 'a.txt', read)).toThrow()
    expect(read).not.toHaveBeenCalled()
    panel = 'office'
    const close = previews.open('office', 'a.txt', read)
    const first = previews.current.getSnapshot()
    previews.open('office', 'b.txt', read)
    close()
    expect(first?.signal.aborted).toBe(true)
    const second = previews.current.getSnapshot()
    expect(second?.name).toBe('b.txt')
    panel = 'sheets'
    previews.sync()
    expect(second?.signal.aborted).toBe(true)
    expect(previews.current.getSnapshot()).toBeUndefined()
    expect(toggle.mock.calls).toEqual([[true], [false]])
  })
})
