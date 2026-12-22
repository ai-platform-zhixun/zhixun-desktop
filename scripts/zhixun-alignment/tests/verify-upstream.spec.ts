import { test } from 'node:test'
import assert from 'node:assert/strict'
import { verify } from '../verify-upstream.ts'
import baseline from '../../../docs/zhixun-alignment/baselines.json' with { type: 'json' }

test('requires exactly one tested patch per changed path inside upstream scope', () => {
  const patch = {id:'A01', paths:['apps/a'], tests:['apps/a.spec.ts'], upstreamCommit:baseline.upstream.commit,
    reason:'employee identity', upstreamIssue:'local', removalCondition:'native policy'}
  verify([], [])
  verify([patch], ['apps/a'])
  assert.throws(() => verify([], ['apps/a']))
  assert.throws(() => verify([patch, {...patch,id:'A02'}], ['apps/a']))
  assert.throws(() => verify([{...patch, tests:[]}], ['apps/a']))
  assert.throws(() => verify([{...patch, paths:['apps/../secret']}], ['apps/../secret']))
  assert.throws(() => verify([{...patch, paths:['docs/a']}], ['docs/a']))
})
