import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { load } from 'js-yaml'

const pages = { F: 'base-customizations', K: 'plugin-capabilities', H: 'host-interfaces' }
type Entry = { id: string; details: string[] }
type Migration = { branch: string; from: string; to: string; original: string; moved: string }
type Ledger = {
  entries: Entry[]
  catalog: {
    highWater: Record<string, number>
    migrations: Migration[]
    officeIncrements: string[]
  }
  targetOnly: string[]
  targetMoves: Record<string, { file?: string; term?: string }>
}
type Detail = {
  id: string; refs: string[]; action: string; path: string; term: string; behavior: string
  implementation: string; inheritance: string; automation: string
}
type Catalog = { ledger: Ledger; zh: Detail[]; en: Detail[] }

function readDetails(root: string, suffix: string): Detail[] {
  const rows: Detail[] = []
  for (const [prefix, page] of Object.entries(pages)) {
    const file = join(root, page + suffix)
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      if (!/^\|\s*[A-Z]\d/.test(line)) continue
      const values = line.split('|').slice(1,-1).map(v => v.trim())
      assert.equal(values.length, 9, file + ' needs nine columns at ' + values[0])
      const [id, parents, action, path, term, behavior, implementation, inheritance, automation] = values as
        [string,string,string,string,string,string,string,string,string]
      assert.ok(id.startsWith(prefix) && /^[FKH]\d{3,}$/.test(id), page + ' invalid ID ' + id)
      assert.ok(values.every(Boolean), id + ' empty column')
      assert.match(path, /^`(desktop|plugin|server|web)\/[^`]+`$/, id)
      assert.match(term, /^`[^`]+`$/, id)
      rows.push({ id, refs: parents.split(/\s+/), action, path: path.slice(1,-1), term: term.slice(1,-1),
        behavior, implementation, inheritance, automation })
    }
  }
  return rows
}

export function readCatalog(repo = process.cwd()): Catalog {
  const root = join(repo, 'docs/zhixun-alignment')
  const ledger = load(readFileSync(join(root, 'customization-ledger.yaml'), 'utf8')) as Ledger
  return { ledger, zh: readDetails(root, '.zh.md'), en: readDetails(root, '.md') }
}

function unique(ids: string[], name: string) {
  const seen = new Set<string>()
  for (const id of ids) {
    assert.ok(!seen.has(id), name + ' duplicate ' + id)
    seen.add(id)
  }
  return seen
}

export function validateCatalog({ ledger, zh, en }: Catalog) {
  const ids = unique(zh.map(d => d.id), 'zh')
  unique(en.map(d => d.id), 'en')
  const parents = unique(ledger.entries.map(e => e.id), 'parent')
  const meta = ledger.catalog
  assert.ok(meta && parents.size >= 62, 'catalog or parent missing')
  for (const [prefix, floor] of Object.entries({ F: 295, K: 182, H: 84 })) {
    const count = meta.highWater[prefix]!
    assert.ok(Number.isSafeInteger(count) && count >= floor, 'numbering floor ' + prefix)
    assert.equal(zh.filter(v => v.id.startsWith(prefix)).length, count, prefix + ' count')
    for (let i = 1; i <= count; i++) {
      const id = prefix + String(i).padStart(3, '0')
      assert.ok(ids.has(id), 'retain missing or retired ' + id)
    }
  }
  assert.equal(zh.length, en.length, 'translation count')
  for (const [i, row] of zh.entries()) {
    const peer = en[i]!
    for (const field of ['id','refs','path','term'] as const) {
      assert.deepEqual(peer[field], row[field], 'translation ' + row.id + ' ' + field)
    }
    const [zhType,enType] = row.path === 'desktop/apps/desktop/resources/desktop-pilot.patch.yml'
      ? ['字段','Field'] : row.id.startsWith('F') && row.path === 'desktop/apps/desktop-host/src/managed-settings.ts'
      ? ['配置','Config'] : ['定位','Source']
    assert.ok(row.automation.startsWith(zhType + ' · ') && peer.automation.startsWith(enType + ' · '),
      row.id + ' automation kind')
    const tests = (d: Detail) => [...d.automation.matchAll(/\x60([^\x60]+)\x60/g)].map(match => match[1])
    assert.deepEqual(tests(row), tests(peer), row.id + ' test paths')
    for (const detail of [row,peer]) {
      for (const key of ['implementation','inheritance','automation'] as const) {
        const text = detail[key].trim()
        assert.ok(text.length >= 4 && !/^(TODO|TBD|待补|待定|同上|N\/A|\.\.\.)$/i.test(text), row.id + ' missing ' + key)
      }
      assert.notEqual(detail.implementation, detail.inheritance, row.id)
      assert.ok(detail.automation.split(' · ')[1]?.trim(), row.id + ' automation target')
    }
    for (const ref of unique(row.refs, row.id)) assert.ok(parents.has(ref), row.id + ' unknown parent ' + ref)
  }
  for (const entry of ledger.entries) {
    unique(entry.details, entry.id)
    const expected = zh.filter(d => d.refs.includes(entry.id)).map(d => d.id)
    assert.ok(expected.length, 'empty parent ' + entry.id)
    assert.deepEqual([...entry.details].sort(), expected.sort(), 'links ' + entry.id)
  }
  for (const id of unique([...ledger.targetOnly, ...meta.officeIncrements], 'origin')) {
    assert.ok(ids.has(id), 'unknown origin ' + id)
  }
  const office = new Set(meta.officeIncrements)
  for (const row of zh) {
    if (/^K(?:16[5-9]|17\d|18[0-2])$|^H08[1-4]$/.test(row.id)) {
      assert.ok(office.has(row.id) && row.path.startsWith('plugin/plugins/zx-office/'), 'Office ' + row.id)
    }
    assert.equal(row.implementation.startsWith('公共办公 · '), office.has(row.id), 'Office scope ' + row.id)
    assert.equal(row.implementation.startsWith('RC2 · '), ledger.targetOnly.includes(row.id), 'RC2 scope ' + row.id)
  }
  for (const id of Object.keys(ledger.targetMoves)) assert.ok(ids.has(id), 'unknown move ' + id)
  const byId = new Map(zh.map(d => [d.id, d]))
  unique(meta.migrations.map(m => m.branch + '/' + m.from), 'migration source')
  unique(meta.migrations.map(m => m.to), 'migration target')
  for (const m of meta.migrations) {
    assert.ok(m.branch && m.from !== m.to && byId.get(m.from)?.term === m.original &&
      byId.get(m.to)?.term === m.moved, 'migration ' + m.from + ' to ' + m.to)
  }
  for (const [i,from] of ['K162','K163','K164'].entries()) {
    assert.ok(meta.migrations.some(m => m.branch === 'feat/office-dual-host' &&
      m.from === from && m.to === 'K' + (180 + i)), 'migration ' + from)
  }
}

export function checkPair(master: Catalog, copy: Catalog) {
  validateCatalog(master)
  validateCatalog(copy)
  for (const field of ['catalog','targetOnly','targetMoves'] as const) {
    assert.deepEqual(copy.ledger[field], master.ledger[field], 'catalog drift ' + field)
  }
  for (const language of ['zh','en'] as const) {
    const rows = new Map(copy[language].map(d => [d.id,d]))
    assert.equal(rows.size, master[language].length)
    for (const row of master[language]) assert.deepEqual(rows.get(row.id), row, 'catalog drift ' + language + ' ' + row.id)
  }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { compare: { type: 'string' }, id: { type: 'string' }, json: { type: 'boolean' } } })
  const catalog = readCatalog()
  validateCatalog(catalog)
  if (values.compare) checkPair(catalog,readCatalog(values.compare))
  const { zh, ledger } = catalog
  const rows = zh.filter(row => !values.id || row.id === values.id || row.refs.includes(values.id))
  assert.ok(rows.length, 'Unknown customization ' + values.id)
  if (values.id || values.json) {
    console.log(JSON.stringify(rows.map(row => ({ ...row,
      origin: ledger.targetOnly.includes(row.id) ? 'rc2' : ledger.catalog.officeIncrements.includes(row.id) ? 'office' : 'baseline',
      target: ledger.targetMoves[row.id], migration: ledger.catalog.migrations.find(m => m.to === row.id),
    })), null, 2))
  } else {
    console.log('OK', ledger.entries.length, 'parents', zh.length, 'details', ledger.catalog.migrations.length,
      'migrations', values.compare ? 'both copies match' : 'catalog')
  }
}
