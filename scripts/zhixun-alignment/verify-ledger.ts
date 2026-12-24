import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { load } from 'js-yaml'
import inventory from '../../docs/zhixun-alignment/upstream-diff.json' with { type: 'json' }

type Row = {
  id:string, title:string, category:string, requirement:string, disposition:string,
  targetOwner:string, verification:string, status:string, paths:string[], repo?:string
}
const categories = ['办公基础','工程支撑','工作台和插件','开发增量','企业服务','员工使用','智能执行','桌面治理','Web 业务']
const actions = ['reuse-upstream','config','shared-plugin','shared-patch','desktop-only','web-only','retire']

export function check(rows: Row[], paths: string[], known: Set<string>) {
  const ids = new Set<string>()
  const covered = new Set<string>()
  for (const row of rows) {
    assert.match(row.id,/^[A-Z]\d{2,}$/)
    assert(!ids.has(row.id), row.id)
    ids.add(row.id)
    assert(categories.includes(row.category) && actions.includes(row.disposition),row.id)
    for (const field of [row.title,row.requirement,row.targetOwner,row.verification,row.status]) assert(field.trim(),row.id)
    if (row.disposition.startsWith('shared-')) {
      assert(row.verification.length >= 10 && /(核对|验证|检查|应当|expect|assert)/i.test(row.verification),row.id)
    }
    assert(row.paths.length,row.id)
    for (const path of row.paths) {
      assert(known.has((row.repo ? row.repo+'/' : '')+path),row.id+' '+path)
      if (!row.repo || row.repo==='desktop') covered.add(path)
    }
  }
  assert.equal(new Set(paths).size,paths.length)
  for (const p of paths) assert(covered.has(p),'uncovered '+p)
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { compare: { type: 'string' } } })
  const { verifySources } = await import('./verify-sources.cjs')
  const { readCatalog, validateCatalog, checkPair } = await import('./catalog.ts')
  const catalog = readCatalog()
  validateCatalog(catalog)
  function verify(root: string, snapshot: typeof inventory) {
    const docs = join(root, 'docs/zhixun-alignment')
    const ledger = load(readFileSync(join(docs, 'customization-ledger.yaml'), 'utf8')) as {desktopTree:string,entries:Row[]}
    assert.equal(ledger.desktopTree, snapshot.desktopTree)
    const known = verifySources(ledger, snapshot, docs)
    check(ledger.entries, snapshot.entries.map(x => x.path), known)
  }
  verify(process.cwd(), inventory)
  if (values.compare) {
    checkPair(catalog, readCatalog(values.compare))
    const diff = join(values.compare, 'docs/zhixun-alignment/upstream-diff.json')
    verify(values.compare, JSON.parse(readFileSync(diff, 'utf8')))
  }
}
