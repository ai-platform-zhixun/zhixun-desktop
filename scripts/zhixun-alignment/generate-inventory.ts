import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import baseline from '../../docs/zhixun-alignment/baselines.json' with { type: 'json' }

const kinds = { M:'modified', T:'modified', A:'added', D:'deleted', R:'renamed' } as const

function parse(raw: string) {
  const parts = raw.split('\0')
  assert.equal(parts.pop(), '')
  const changes = []
  for (let i = 0; i < parts.length;) {
    const code = parts[i++]?.[0] as keyof typeof kinds
    assert(Object.hasOwn(kinds, code))
    const from = code === 'R' ? parts[i++] : undefined
    const path = parts[i++]
    assert(path && (code !== 'R' || from))
    changes.push({path, from, status:kinds[code]})
  }
  return changes
}

export function classify(current: string, upstream: string) {
  const touched = new Set(parse(upstream).flatMap(row => row.from ? [row.from, row.path] : [row.path]))
  return parse(current).filter(x => !x.path.startsWith('plugin-project/')).map(row => ({
    ...row,
    scope: /^(apps|packages|vendor)\//.test(row.path) ? 'core'
      : /^(scripts\/|\.github\/|\.gitignore$|package\.json$|pnpm-lock\.yaml$|preview\.cmd$)/.test(row.path) ? 'build' : 'support',
    upstreamTargetTouched: touched.has(row.path) || (!!row.from && touched.has(row.from)),
  })).sort((a,b) => a.path < b.path ? -1 : a.path === b.path ? 0 : 1)
}

if (import.meta.main) {
  const git = (...args: string[]) => execFileSync('git',args,{
    encoding:'utf8', maxBuffer:32*1024*1024, env:{...process.env, GIT_NO_LAZY_FETCH:'1'},
  })
  const {desktop, upstream} = baseline
  const tree = (ref:string) => git('rev-parse',ref+'^{tree}').trim()
  assert.equal(tree(desktop.source.commit), desktop.source.tree)
  assert.equal(tree(desktop.snapshot), desktop.snapshotTree)
  const diff = (id:string) => git('diff','-l10000','--name-status','-z','--find-renames',desktop.source.tree,id,'--','.',':(exclude)plugin-project')
  const entries = classify(diff(desktop.snapshotTree),diff(upstream.tree))
  const header = JSON.stringify({
    upstreamTag:desktop.source.tag, upstreamCommit:desktop.source.commit, upstreamTree:desktop.source.tree,
    desktopTree:desktop.snapshotTree, upstreamTargetTree:upstream.tree,
    excludedTree:'plugin-project', comparison:'git-mode-and-object-by-path',
  },null,2).slice(0,-2)
  writeFileSync('docs/zhixun-alignment/upstream-diff.json',header+',\n  "entries": [\n'+
    entries.map(row=>'    '+JSON.stringify(row)).join(',\n')+'\n  ]\n}\n')
  for (const scope of ['core','build','support']) {
    const group = entries.filter(row => row.scope === scope)
    console.log(scope,group.length,'upstream also changed',group.filter(x => x.upstreamTargetTouched).length)
  }
}
