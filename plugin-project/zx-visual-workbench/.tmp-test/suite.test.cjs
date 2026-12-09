
const test = require('node:test')
const assert = require('node:assert')
const { applyTransforms, bindRows, distinctValues, compareValues } = require("D:\\AI_Project\\zhixun-desktop\\plugin-project\\zx-visual-workbench\\.tmp-test\\transforms.cjs")
const { schemaDefault, schemaMerge, schemaPaths } = require("D:\\AI_Project\\zhixun-desktop\\plugin-project\\zx-visual-workbench\\.tmp-test\\schema.cjs")
const { registry } = require("D:\\AI_Project\\zhixun-desktop\\plugin-project\\zx-visual-workbench\\.tmp-test\\registry.cjs")

test('transform: aggregate sum groups rows', () => {
  const rows = [{ dept: 'a', n: 2 }, { dept: 'b', n: 3 }, { dept: 'a', n: 5 }]
  const out = applyTransforms(rows, [{ op: 'aggregate', groupField: 'dept', valueField: 'n', fn: 'sum' }])
  assert.deepStrictEqual(out, [{ dept: 'a', n: 7 }, { dept: 'b', n: 3 }])
})

test('transform: sort desc is deterministic', () => {
  const rows = [{ n: 1 }, { n: 3 }, { n: 2 }]
  const out = applyTransforms(rows, [{ op: 'sort', field: 'n', order: 'desc' }])
  assert.deepStrictEqual(out.map(r => r.n), [3, 2, 1])
})

test('transform: ratio computes share of total', () => {
  const out = applyTransforms([{ v: 1 }, { v: 3 }], [{ op: 'ratio', field: 'v', as: 'r' }])
  assert.strictEqual(out[0].r, 0.25)
  assert.strictEqual(out[1].r, 0.75)
})

test('transform: limit truncates', () => {
  const out = applyTransforms([{ n: 1 }, { n: 2 }, { n: 3 }], [{ op: 'limit', count: 2 }])
  assert.strictEqual(out.length, 2)
})

test('bindRows applies filter state before transforms', () => {
  const rows = [{ dept: 'a', n: 1 }, { dept: 'b', n: 2 }]
  const bound = bindRows(rows, { category: 'dept', value: 'n' }, [], { dept: 'a' })
  assert.strictEqual(bound.rows.length, 1)
  assert.strictEqual(bound.rows[0].n, 1)
})

test('distinctValues keeps first-seen order', () => {
  assert.deepStrictEqual(distinctValues([{ k: 'b' }, { k: 'a' }, { k: 'b' }], 'k'), ['b', 'a'])
})

test('compareValues compares numbers numerically', () => {
  assert.ok(compareValues(2, 10) < 0)
  assert.ok(compareValues('a', 'b') < 0)
})

test('schemaMerge fills defaults and drops unknown keys', () => {
  const schema = { type: 'object', properties: { a: { type: 'number', title: { zh: 'a', en: 'a' }, default: 1 }, b: { type: 'boolean', title: { zh: 'b', en: 'b' }, default: false } } }
  assert.deepStrictEqual(schemaMerge(schema, { a: 5, z: 9 }), { a: 5, b: false })
  assert.deepStrictEqual(schemaDefault(schema), { a: 1, b: false })
  assert.deepStrictEqual(schemaPaths(schema), ['a', 'b'])
})

test('registry: every definition is complete', () => {
  const all = registry.all()
  assert.ok(all.length >= 80, 'expected at least 80 components, got ' + all.length)
  for (const def of all) {
    assert.match(def.id, /^(chart|ui|process|widget|dsh-context)\./, def.id)
    assert.strictEqual(typeof def.prepare, 'function', def.id)
    assert.strictEqual(typeof def.render, 'function', def.id)
    assert.ok(def.propsSchema.type === 'object', def.id + ' propsSchema')
    assert.ok(def.styleSchema.type === 'object', def.id + ' styleSchema')
    const sample = def.sample()
    assert.ok(Array.isArray(sample.rows) && sample.rows.length > 0, def.id + ' sample rows')
    const data = def.prepare({ rows: sample.rows, mapping: sample.mapping, fields: Object.keys(sample.rows[0]) }, {})
    assert.ok(data !== undefined && data !== null, def.id + ' prepare')
  }
})

test('registry: ids are unique and searchable', () => {
  const ids = registry.all().map(d => d.id)
  assert.strictEqual(new Set(ids).size, ids.length)
  assert.ok(registry.search('bar').length >= 1)
})
