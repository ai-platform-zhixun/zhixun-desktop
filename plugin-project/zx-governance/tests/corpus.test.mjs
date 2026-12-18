import assert from 'node:assert/strict'
import test from 'node:test'
import { matchHits, metrics, retrieve, splitClauses, validateQuestions } from '../src/corpus.ts'
import { pilot, questions } from '../src/pilot.ts'

const a = { ref: '第一条', text: '复核人应当签署纸质登记表。' }
const b = { ref: '第二条', text: '提交申请后十个工作日内完成复核。' }
const sample = [
  { query: '谁签署登记表？', ref: '第一条', expected: '复核人' },
  { query: '完成复核的时限？', ref: '第二条', expected: '提交后十个工作日内' },
  { query: '补贴多少？', ref: '', expected: '拒答' },
]

test('only line headings start articles, retaining internal references and lists', () => {
  const doc = '登记办法\r\n第一章 总则\r\n 第 一 条　提交登记表。\n（一）参见第二条。\n第二章 复核\n第二条\n提交申请后十个工作日内完成复核。'
  assert.deepEqual(splitClauses(doc), [{ ref: '第一条', text: '提交登记表。\n（一）参见第二条。' }, b])
  assert.deepEqual(splitClauses('第１２条 复核人签字。'), [{ ref: '第12条', text: '复核人签字。' }])
})

test('invalid, empty or duplicate articles fail without echoing their content', () => {
  for (const doc of ['', '未编号', '第一条\n第二条 材料', '第一条 材料\n第一条 复核', '第０条 材料', '第一条 材料\n第1条 复核']) {
    assert.throws(() => splitClauses(doc), error => /条/.test(error.message) && !error.message.includes('材料'))
  }
})

test('rejects invalid references, empty fields, repeated queries and unbalanced samples', () => {
  validateQuestions(sample, [a, b])
  for (const variant of [
    sample.slice(0, 2), sample.slice(1),
    [sample[0], { ...sample[1], ref: a.ref }, sample[2]],
    ...[{ query: '  ' }, { expected: '' }, { ref: '第三条' }, { ref: ' ' }, { query: ' 谁签署 登记表? ' }]
      .map(change => [...sample, { ...sample[1], query: '补充问题', ...change }]),
  ]) assert.throws(() => validateQuestions(variant, [a, b]), /题|问题|条/)
})

test('retrieval uses only the supplied document, respects explicit references and caps results', () => {
  assert.deepEqual(retrieve('第2条说了什么？', [a, b]), [b])
  assert.deepEqual(retrieve('第三条如何提交申请？', [a, b]), [])
  assert.deepEqual(retrieve('复核时要签署哪种登记表？', [b, a])[0], a)
  assert.deepEqual(retrieve('复核人员的差旅费报销上限？', [a, b]), [])
  assert.deepEqual(retrieve('', [a, b]), [])
  const many = Array.from({ length: 7 }, (_, i) => ({ ref: '第' + (i+1) + '条', text: '登记表分类' + i }))
  assert.deepEqual(retrieve('登记表分类', many), many.slice(0, 5))
})

test('remote chunks need textual evidence and keep the returned order across and within chunks', () => {
  const hits = [
    { content: '第一条 只需口头确认。' },
    { content: '第二条 提交申请后十个工作日内完成复核。\n第一条 复核人应当签署\n纸质登记表。' },
    { content: a.text },
  ]
  assert.deepEqual(matchHits(hits, [a, b]), [b, a])
  assert.deepEqual(matchHits([{ content: b.text }], [a, b]), [b])
  for (const content of ['', '仅参见第一条', '第一条 复核人', '第二条 提交申请后二十个工作日内完成复核。']) {
    assert.deepEqual(matchHits([{ content }], [a, b]), [])
  }
})

test('a negated body, conflicting heading or ambiguous unnumbered text cannot establish a citation', () => {
  const x = { ref: '第一条', text: '允许补交。' }
  const y = { ref: '第二条', text: '允许补交。' }
  assert.deepEqual(matchHits([{ content: '第一条 不允许补交。' }], [x]), [])
  assert.deepEqual(matchHits([{ content: '第二条 允许补交。' }], [x]), [])
  assert.deepEqual(matchHits([{ content: x.text }], [x, y]), [])
  assert.deepEqual(matchHits([{ content: '第二条 允许补交。' }], [x, y]), [y])
})

test('retrieval, manual accuracy and actual abstention have independent denominators', () => {
  const rows = [
    { ref: a.ref, hits: [b, a], correct: true },
    { ref: a.ref, hits: [a], correct: false },
    { ref: b.ref, hits: [], correct: null },
    { ref: '', hits: [a], answeredRef: '', correct: true },
    { ref: '', hits: [], correct: null },
    { ref: '', hits: [], answeredRef: a.ref, correct: true },
    { ref: '', hits: [b], correct: false },
  ]
  assert.deepEqual(metrics(rows), { recall: 2 / 3, accuracy: 1 / 3, refusal: 0.5 })
  assert.deepEqual(metrics([]), { recall: 0, accuracy: 0, refusal: 0 })
})

test('DCE pilot distinguishes the two ten-day periods and rejects unsupported questions', () => {
  const clauses = splitClauses(pilot.text)
  validateQuestions(questions, clauses)
  const top = query => retrieve(query, clauses)[0]?.ref
  assert.equal(top('交易所收到远程席位申请材料后多久批复？'), '第八条')
  assert.equal(top('收到同意批复后多久缴纳使用费？'), '第九条')
  assert.ok(new Set(questions.map(q => q.ref).filter(Boolean)).size >= 6)
  assert.ok(questions.filter(q => !q.ref).length >= 2)
  for (const q of questions) assert.equal(top(q.query) ?? '', q.ref, q.query)
})
