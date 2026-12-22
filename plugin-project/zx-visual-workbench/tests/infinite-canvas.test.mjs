import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as geometry from '../src/shared/canvasGeometry.ts'
import { applyTemplate, duplicateBlock, insertComponent } from '../src/shared/editing.ts'

const block = (id, w = 6, h = 6, x = 0, y = 0) => ({
  id, componentId: 'chart.bar', x, y, w, h, props: {}, style: {}, binding: { sourceId: 'source', mapping: {}, transforms: [] },
})
const page = (blocks, positioning, layout = 'grid') => ({ id: 'page', name: 'Page', blocks, filters: [], layout, positioning })
const doc = page => ({
  id: 'project', name: 'Project', description: '', version: '1', theme: { mode: 'dark', accent: '#2879ef', density: 'compact' },
  pages: [page], dataSources: [{ id: 'source', kind: 'inline', name: 'Source', rows: [] }], interactions: [], dependencies: {}, updatedAt: '',
})

test('the seed scene wraps old grid blocks and retains a full-width legacy row layout', () => {
  const grid = geometry.sceneRects(page([block('a'), block('b'), block('c')]))
  assert.deepEqual(grid.map(({ x, y }) => [x, y]), [[0, 0], [540, 0], [0, 210]])
  assert.equal(grid[0].width, 532)
  const rows = geometry.sceneRects(page([block('a'), block('b')], undefined, 'rows'))
  assert.deepEqual(rows.map(({ x, y, width }) => [x, y, width]), [[0, 0, 1072], [0, 210, 1072]])
})

test('saved coordinates including negative coordinates replace automatic placement', () => {
  const cards = [block('a', 6, 6, -46, 93), block('b', 6, 6, 195, 246)]
  const saved = geometry.sceneRects(JSON.parse(JSON.stringify(page(cards, 'freeform'))))
  assert.deepEqual(saved.map(({ x, y }) => [x, y]), [[-46, 93], [195, 246]])
})

test('independent freeform card dimensions survive saving and leave legacy defaults available', () => {
  const input = page([{ ...block('wide'), width: 677, height: 190 }, block('original')], 'freeform')
  const reopened = geometry.sceneRects(JSON.parse(JSON.stringify(input)))
  assert.deepEqual(reopened.map(rect => [rect.width, rect.height]), [[677, 190], [532, 202]])
})

test('component size limits stop new edits and let older cards resize toward the allowed range', () => {
  const icon = geometry.componentSizeLimits('ui.icon')
  const largeIcon = geometry.componentSizeLimits('ui.icon', { size: 96, boxed: true })
  assert.ok(largeIcon.minHeight >= 220 && largeIcon.maxHeight > largeIcon.minHeight)
  assert.ok(geometry.componentSizeLimits('ui.avatar', { size: 96 }).minHeight >= 135)
  const gantt = geometry.componentSizeLimits('process.gantt')
  assert.ok(icon.maxHeight < gantt.minHeight)
  const requested = { width: 4000, height: 1 }
  assert.deepEqual(geometry.constrainComponentSize(icon, requested), { width: icon.maxWidth, height: icon.minHeight })
  const legacy = { width: 900, height: 70 }
  assert.deepEqual(geometry.constrainComponentSize(icon, requested, legacy), legacy)
  assert.deepEqual(geometry.constrainComponentSize(icon, { width: 800 }, legacy), { width: 800 })
  assert.deepEqual(geometry.constrainComponentSize(icon, { width: 120, height: 200 }, legacy), { width: icon.minWidth, height: icon.maxHeight })
})

test('newly inserted controls and dense charts use their component size in freeform', () => {
  const original = doc(page([], 'freeform'))
  for (const [id, kind] of [['ui.icon', 'ui'], ['ui.select', 'ui'], ['process.gantt', 'process']]) {
    const { doc: created } = insertComponent(original, 'page', { id, kind, version: '1' }, { rows: [], mapping: {} },
      { sampleName: 'Sample', title: 'Chart', props: {} })
    const [rect] = geometry.sceneRects(created.pages[0])
    const bounds = geometry.componentSizeLimits(id)
    assert.ok(rect.width >= bounds.minWidth && rect.width <= bounds.maxWidth, id)
    assert.ok(rect.height >= bounds.minHeight && rect.height <= bounds.maxHeight, id)
  }
  const icon = { ...block('icon', 3, 3), componentId: 'ui.icon' }
  const [grid] = geometry.sceneRects(page([icon], undefined, 'rows'))
  const [moved] = geometry.sceneRects(page([{ ...icon, x: 100, y: 80 }], 'freeform', 'rows'))
  assert.equal(grid.width, 262)
  assert.deepEqual([moved.x, moved.y, moved.width, moved.height], [100, 80, grid.width, grid.height])
})

test('zoom keeps the world point under the pointer fixed and fit includes negative coordinates', () => {
  const center = { x: 100, y: 40 }
  assert.deepEqual(geometry.zoomAround({ x: 10, y: 20, scale: 1 }, center, 2), { x: -80, y: 0, scale: 2 })
  const view = geometry.fitCanvas([{ x: -100, y: -100, width: 400, height: 200 }], { width: 250, height: 150 }, 20)
  assert.equal(view.scale, 0.525)
  const left = -100 * view.scale + view.x
  const top = -100 * view.scale + view.y
  assert.equal(left, 20)
  assert.ok(top >= 20 && top + 200 * view.scale <= 130)
})

test('inserted and duplicated freeform blocks append outside existing rectangles', () => {
  const original = doc(page([block('initial', 6, 6, -84, 85)], 'freeform'))
  const component = { id: 'chart.bar', kind: 'chart', version: '1' }
  const added = insertComponent(original, 'page', component, { rows: [], mapping: {} }, { sampleName: 'Sample', title: 'Chart', props: {} })
  assert.deepEqual([added.block.x, added.block.y], [-84, 295])
  const copy = duplicateBlock(added.doc, 'page', 'initial')
  const [, addedRect] = geometry.sceneRects(added.doc.pages[0])
  assert.deepEqual([copy.block.x, copy.block.y], [addedRect.x, addedRect.y + addedRect.height + 8])
  assert.deepEqual([original.pages[0].blocks[0].x, original.pages[0].blocks[0].y], [-84, 85])
})

test('applying a freeform group retains its internal coordinates and appends below existing cards', () => {
  const host = doc(page([block('existing', 6, 6, 20, 100)], 'freeform'))
  const template = doc(page([block('left', 6, 6, -120, 40), block('right', 6, 6, 430, 65)], 'freeform'))
  const imported = applyTemplate(host, template, 'group', 'page').pages[0]
  assert.equal(imported.positioning, 'freeform')
  assert.deepEqual(imported.blocks.map(({ x, y }) => [x, y]), [[20, 100], [0, 310], [550, 335]])
})
