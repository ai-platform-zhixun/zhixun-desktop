import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { load } from 'js-yaml'
import baseline from '../../docs/zhixun-alignment/baselines.json' with { type: 'json' }

type Patch = {
  id:string, paths:string[], tests:string[], reason:string, upstreamIssue:string,
  removalCondition:string, upstreamCommit:string
}
export function verify(rows: Patch[], changes: string[]) {
  assert.equal(new Set(rows.map(item => item.id)).size, rows.length)
  for (const row of rows) {
    assert.equal(row.upstreamCommit, baseline.upstream.commit)
    for (const text of [row.id,row.reason,row.upstreamIssue,row.removalCondition]) assert(text.trim())
    assert(row.paths.length && row.tests.length)
    for (const p of row.paths) assert(/^(apps|packages|vendor)\//.test(p), p)
    for (const p of [...row.paths,...row.tests]) assert(p && !/(^\/|\\|:|(^|\/)\.\.(\/|$))/.test(p),p)
  }
  assert.deepEqual(rows.flatMap(r => r.paths).sort(), [...new Set(changes)].sort())
}

if (import.meta.main) {
  const git = (...args:string[]) => execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024})
  const {upstream,desktop} = baseline
  assert.equal(git('rev-parse',desktop.cleanCommit+'^{tree}').trim(),upstream.tree)
  const scope = ['--','apps','packages','vendor']
  const changed = git('diff','--name-only','--no-renames','-z',upstream.tree,...scope)
  const added = git('ls-files','--others','--exclude-standard','-z',...scope)
  const patches = load(readFileSync('docs/zhixun-alignment/upstream-patches.yaml','utf8')) as Patch[]
  verify(patches,(changed+added).split('\0').filter(Boolean))
  for (const p of patches) for (const test of p.tests) assert(statSync(test).isFile(), test)
  console.log('Upstream',upstream.version,'registered patches',patches.length)
}
