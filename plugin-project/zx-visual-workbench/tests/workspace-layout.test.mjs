import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dockPlacement, normalizeLayout } from '../src/client/app/workspaceLayout.ts'

test('desktop docking protects the readable canvas and falls back by available height', () => {
  assert.equal(dockPlacement('right', 1200, 720), 'right')
  assert.equal(dockPlacement('right', 820, 720), 'bottom')
  assert.equal(dockPlacement('right', 820, 480), 'overlay')
  assert.equal(dockPlacement('bottom', 1250, 480), 'right')
  assert.equal(dockPlacement('bottom', 1250, 720), 'bottom')
})

test('stored preferences are validated and old preferences can reopen without invalid sizes', () => {
  assert.deepEqual(normalizeLayout({ preset: 'audit', position: 'bottom', width: 9999, height: 1 }), {
    preset: 'audit', position: 'bottom', width: 540, height: 200,
  })
  assert.deepEqual(normalizeLayout({ preset: 'broken', position: 'left', width: null, height: Infinity }), {
    preset: 'create', position: 'right', width: 380, height: 300,
  })
})
