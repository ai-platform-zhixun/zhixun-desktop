import assert from 'node:assert/strict'
import test from 'node:test'
import { createSymbolSearch } from '../src/host/retrieval.ts'
import { decodeContext } from '../src/host/gitnexus.ts'
import { loadCallGraph } from '../src/host/graph.ts'

function symbol(uid, relativePath = `${uid}.ts`) {
  return { uid, name: uid, relativePath, startLine: 3, endLine: 5 }
}

test('searches Chinese source with no glossary and preserves duplicate names across files', () => {
  const search = createSymbolSearch([
    { ...symbol('a', 'warehouse/Reserve.ts'), name: 'checkStock', text: '查询库存不足时暂停确认' },
    { ...symbol('b', 'sale/Reserve.ts'), name: 'checkStock', text: '检查结算渠道' },
  ])
  try {
    assert.deepEqual(search.find('库存不足怎么办？').map(item => item.uid), ['a'])
    assert.deepEqual(new Set(search.find('哪里有 checkStock？').map(item => item.uid)), new Set(['a', 'b']))
    assert.deepEqual(search.find('未知信用卡退款'), [])
    assert.deepEqual(search.find(')"*----'), [])
  } finally {
    search.close()
  }
})

test('recognizes a Chinese question with English search phrases without promoting generic functions', () => {
  const search = createSymbolSearch([
    { ...symbol('wrong'), name: 'check', text: 'check whether time is up' },
    { ...symbol('right'), name: 'restoreSavedResult', text: 'the saved receipt revisionId does not match the expected revision' },
  ])
  try {
    const [first] = search.find('怎样查到回退以后版本不一致？', ['revision check', 'revisionId', 'expected revision'])
    assert.equal(first.uid, 'right')
  } finally {
    search.close()
  }
})

test('rejects context pointing to a different source path or invalid line range', () => {
  const result = {
    status: 'found',
    symbol: { uid: 'a', name: 'a', filePath: 'a.ts', startLine: 2, endLine: 4 },
    incoming: {}, outgoing: { calls: [{ uid: 'b' }], uses: [{ uid: 'c' }] },
  }
  assert.deepEqual(decodeContext(result, 'a', 'a.ts').outgoing, ['b'])
  assert.throws(() => decodeContext(result, 'a', 'other.ts'), /源码位置/)
  assert.throws(() => decodeContext({ ...result, symbol: { ...result.symbol, startLine: 0 } }, 'a', 'a.ts'), /源码位置/)
})

test('keeps incoming and outgoing paths separate, even when two nodes share a depth', async () => {
  const calls = [
    ['up', 'focus'], ['focus', 'left'], ['focus', 'right'],
    ['peer', 'left'], ['left', 'leaf'], ['leaf', 'focus'],
  ]
  const read = async uid => ({
    symbol: symbol(uid),
    incoming: calls.filter(([, target]) => target === uid).map(([source]) => source),
    outgoing: calls.filter(([source]) => source === uid).map(([, target]) => target),
  })
  const graph = await loadCallGraph('focus', read, { depth: 2 })
  assert.deepEqual(new Set(graph.nodes.map(node => node.uid)), new Set(['focus', 'left', 'right', 'leaf', 'up']))
  assert.equal(graph.edges.length, 5)
  assert(graph.edges.every(edge => calls.some(([source, target]) => source === edge.sourceUid && target === edge.targetUid)))
  const upstream = await loadCallGraph('focus', read, { direction: 'upstream', depth: 3 })
  assert(upstream.nodes.some(node => node.uid === 'peer'))
  assert(!upstream.nodes.some(node => node.uid === 'right'))
  const limited = await loadCallGraph('focus', read, { nodeLimit: 2, edgeLimit: 1 })
  assert.equal(limited.truncated, true)
  assert.equal(limited.nodes.length, 2)
  assert.equal(limited.edges.length, 1)
  const partial = await loadCallGraph('focus', async uid => {
    if (uid === 'left') throw new Error('unavailable')
    return read(uid)
  })
  assert.equal(partial.partial, true)
  assert(!partial.edges.some(edge => edge.targetUid === 'left'))
})

test('propagates a cancellation while resolving a neighbor', async () => {
  const controller = new AbortController()
  await assert.rejects(loadCallGraph('focus', async uid => {
    if (uid === 'neighbor') controller.abort()
    return { symbol: symbol(uid), incoming: [], outgoing: uid === 'focus' ? ['neighbor'] : [] }
  }, { signal: controller.signal }), { name: 'AbortError' })
})
