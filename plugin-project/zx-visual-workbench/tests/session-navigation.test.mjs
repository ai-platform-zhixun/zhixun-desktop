import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getWorkbenchOpen,
  loadSessionWorkbench,
  publishWorkbenchOpen,
  readWorkbenchReceipt,
  selectActiveWorkbenchSession,
  subscribeWorkbenchOpen,
} from '../src/client/sessionNavigation.ts'

const receipt = { sessionId: 'session-a', artifactId: 'wb-a', revisionId: 'r-old', title: '员工画像' }
const doc = {
  id: 'wb-a', name: '员工画像', description: '', version: '1.0.0', updatedAt: '',
  theme: { mode: 'dark', density: 'compact', accent: '#2879ef' },
  pages: [{ id: 'page-1', name: '页面 1', layout: 'grid', blocks: [], filters: [] }],
  dataSources: [], interactions: [], dependencies: {},
}

test('session binding selects the main retained Session rather than another open Session', () => {
  assert.equal(selectActiveWorkbenchSession({ byId: {
    background: { id: 'session-a', retainedBy: {} }, foreground: { id: 'session-b', retainedBy: { mainView: 1 } },
  } }), 'session-b')
  assert.equal(selectActiveWorkbenchSession({ byId: {} }), undefined)
})

test('a recorded success produces a receipt for its exact session and revision', () => {
  assert.deepEqual(readWorkbenchReceipt({ ...receipt, irrelevant: ['saved'] }, 'session-a'), receipt)
  assert.equal(readWorkbenchReceipt(receipt, 'session-b'), undefined)
  assert.equal(readWorkbenchReceipt({ ...receipt, revisionId: '' }), undefined)
})

test('historic cards request their recorded revision and reject a switched revision', async () => {
  const open = await loadSessionWorkbench(receipt, async (url, init) => {
    assert.equal(url, 'api/zx-visual-workbench/session-artifact-get')
    assert.deepEqual(JSON.parse(init.body), {
      sessionId: 'session-a', artifactId: 'wb-a', revisionId: 'r-old',
    })
    return Response.json({ ok: true, doc, receipt })
  })
  assert.deepEqual(open, { ...receipt, doc })
  await assert.rejects(loadSessionWorkbench(receipt, async () => Response.json({
    ok: true, doc, receipt: { ...receipt, revisionId: 'r-new' },
  })), /revision/i)
})

test('the canvas receives a single coherent snapshot after a card opens', () => {
  let observed
  const unsubscribe = subscribeWorkbenchOpen(() => { observed = getWorkbenchOpen() })
  publishWorkbenchOpen({ ...receipt, doc })
  assert.deepEqual(observed, { ...receipt, doc })
  unsubscribe()
  publishWorkbenchOpen(undefined)
  assert.deepEqual(observed, { ...receipt, doc })
})
