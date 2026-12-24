import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classify } from '../generate-inventory.ts'

test('tracks both ends of renames, excludes plugins and accounts for upstream deletions', () => {
  const changes = 'M\0apps/x\0A\0packages/y\0D\0vendor/z\0R095\0apps/before\0apps/after\0A\0plugin-project/p\0M\0package.json\0'
  const rows = classify(changes, 'M\0apps/x\0D\0apps/before\0')
  assert.deepEqual(rows.map(x => [x.path, x.status, x.upstreamTargetTouched]), [
    ['apps/after', 'renamed', true], ['apps/x', 'modified', true],
    ['package.json', 'modified', false], ['packages/y', 'added', false], ['vendor/z', 'deleted', false],
  ])
  assert.equal(rows[0]!.from, 'apps/before')
  assert.equal(rows[2]!.scope, 'build')
  assert.throws(() => classify('M\0', ''))
})
