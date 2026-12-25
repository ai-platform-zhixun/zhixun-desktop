const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {execFileSync} = require('node:child_process')
const {load} = require('js-yaml')
exports.verifySources = function verifySources(ledger, source, docs = 'docs/zhixun-alignment') {
const read = name => readFileSync(require('node:path').join(docs,name), 'utf8')
const rootDir = require('node:path').resolve(execFileSync('git',['rev-parse','--git-common-dir'],{encoding:'utf8'}).trim(),'../..')
// Historical locators follow the legacy worktree even when RC2 is the primary checkout.
const legacyTree = execFileSync('git', ['worktree','list','--porcelain','-z'], {encoding:'utf8'})
  .split('\0\0').map(record => record.split('\0'))
  .find(fields => fields.includes('branch refs/heads/feat/office-dual-host'))
  ?.find(field => field.startsWith('worktree '))?.slice('worktree '.length)
const known = new Set()
const index = read('product-capabilities.zh.md')
const rows = ledger.entries
const equalSet = (a, b) => assert.deepEqual([...a].sort(), [...b].sort())
const git = (repo, ...args) => execFileSync('git', ['-C', require('node:path').join(rootDir,ledger.scopes[repo]), ...args],
  {encoding:'utf8',maxBuffer:16000000,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}})
const tracked = (repo, ...paths) => git(repo, 'ls-tree', '-rz', '--name-only', repo === 'desktop' ? ledger.desktopTree : ledger[repo], '--', ...paths).split('\0').filter(Boolean)
const by = re => rows.filter(r => re.test(r.id))
const files = re => by(re).flatMap(r => r.paths)
assert.equal(source.desktopTree, ledger.desktopTree)
assert.equal(new Set(rows.map(r => r.id)).size, rows.length)
assert.equal(new Set(source.entries.map(x => x.path)).size, source.entries.length)
for (const r of rows) {
  assert.match(r.id, /^[A-Z]\d{2,}$/)
  for (const field of ['title','category','requirement','behavior','status','targetOwner','verification','evidence']) {
    assert.ok(typeof r[field] === 'string' && r[field].trim(), r.id + ' ' + field)
  }
  assert.ok(['reuse-upstream','config','shared-plugin','shared-patch','desktop-only','web-only','retire'].includes(r.disposition), r.id)
  assert.ok(index.includes(r.id + ' ' + r.title) && index.includes(r.behavior) && index.includes(r.verification), r.id)
  assert.ok(r.paths.length && r.paths.every(p => !/(^\/|\\|:|(^|\/)\.\.(\/|$))/.test(p)), r.id)
  for (const id of r.related || []) assert.ok(rows.some(x => x.id === id), id)
}

const details = new Map()
const targetOnly = new Set(ledger.targetOnly)
const targetMoves = ledger.targetMoves
const targetText = file => {
  assert.ok(!/(^\/|\\\\|:|(^|\/)\.\.(\/|$))/.test(file), file)
  const actual = realpathSync(resolve(file))
  const root = file.startsWith('plugin-project/zx-office/')
    ? realpathSync(resolve(rootDir,ledger.scopes.plugin,'plugins/zx-office')) : realpathSync(process.cwd())
  const rel = relative(root,actual)
  assert.ok(!isAbsolute(rel) && !rel.startsWith('..'),file)
  return readFileSync(actual,'utf8')
}
const {join, resolve, relative, isAbsolute} = require('node:path')
const {realpathSync} = require('node:fs')
const checkedTests = new Set()
const detailPages = {F:'base-customizations', K:'plugin-capabilities', H:'host-interfaces'}
const unquote = value => {
  assert.match(value, /^\x60[^\x60]+\x60$/)
  return value.slice(1,-1)
}
const sourceText = (repo, file) => {
  assert.ok(Object.hasOwn(ledger.scopes,repo))
  assert.ok(!/(^\/|\\|:|(^|\/)\.\.(\/|$))/.test(file))
  const root = realpathSync(repo === 'desktop' && legacyTree ? legacyTree : resolve(rootDir,ledger.scopes[repo]))
  const path = realpathSync(join(root,file))
  const alias = repo==='desktop' && file.startsWith('plugin-project/zx-office/')
  const allowed = alias ? [root,realpathSync(resolve(rootDir,ledger.scopes.plugin,'plugins/zx-office'))] : [root]
  assert.ok(allowed.some(dir => {
    const p = relative(dir,path)
    return !p.startsWith('..') && !isAbsolute(p)
  }), file)
  return readFileSync(path,'utf8')
}
const deleted = new Set(source.entries.filter(x => x.status === 'deleted').map(x => x.path))
for (const repo of ['desktop','web','server']) {
  const names = new Set(tracked(repo,'.'))
  for (const path of names) known.add(repo+'/'+path)
  if (repo === 'desktop') for (const path of deleted) known.add(repo+'/'+path)
  for (const r of rows.filter(r => r.repo === repo)) {
    if (r.id.startsWith('U') || r.paths.some(p=>p.startsWith('plugin-project/zx-office/'))) {
      for (const path of [r.evidence,...r.paths]) {
        if (names.has(path)) continue
        sourceText(repo,path)
        known.add(repo+'/'+path)
      }
      continue
    }
    assert.ok(names.has(r.evidence), r.id + ' ' + r.evidence)
    for (const path of r.paths) assert.equal(names.has(path), !(repo === 'desktop' && deleted.has(path)), path)
  }
}
equalSet(by(/^P/).flatMap(r=>r.plugins || []), new Set(['plugin-project/zx-office',...tracked('desktop','plugin-project').map(p=>p.split('/').slice(0,2).join('/'))]))
equalSet(files(/^W/),tracked('web','zhixun/src','sdk/web-sdk/src'))
equalSet(files(/^S/),tracked('server','src','packages/protocol/src'))
const patch = git('web','show',ledger.web + ':zhixun/upstream/product.patch')
const patched = [...patch.matchAll(/^--- a\/(.*)$/gm)].map(m=>m[1])
equalSet(by(/^W/).flatMap(r=>r.patches || []),patched)
console.log('OK',rows.length,'entries',source.entries.length,'desktop paths',patched.length,'Web patch paths')
for (const [prefix, page] of Object.entries(detailPages)) {
  const records = ext => read(page + ext).split(/\r?\n/).filter(s => /^\| [A-Z]\d/.test(s)).map(s => {
    const cells = s.split('|').slice(1,-1).map(x=>x.trim())
    assert.ok(cells.length===9 && cells.every(Boolean),page)
    const [id, parents, action, path, locator] = cells
    assert.ok(id.startsWith(prefix) && /^[FKH]\d{3,}$/.test(id), id)
    const test = cells[8].match(/\(`((?:plugin|desktop)\/[^`]+)`\)$/)?.[1]
    if (test && !checkedTests.has(test)) {
      checkedTests.add(test)
      const [owner,...segments] = test.split('/')
      if (owner === 'desktop') targetText(segments.join('/'))
      else sourceText(owner,segments.join('/'))
    }
    return [id,parents,unquote(path),unquote(locator),test]
  })
  const primary = records('.zh.md')
  assert.deepEqual(primary,records('.md'))
  for (const [id,parents,path,term] of primary) {
    assert.ok(!details.has(id),id)
    const refs = parents.split(' ')
    assert.equal(refs.length,new Set(refs).size,id)
    for (const ref of refs) assert.ok(rows.some(r=>r.id===ref),id+' '+ref)
    const [repo,...parts] = path.split('/')
    const file = parts.join('/')
    const moved = targetMoves[id]
    if (repo==='desktop') {
      const current = targetText(moved?.file ?? file)
      if (file!=='apps/desktop/resources/desktop-pilot.patch.yml') {
        assert.ok(current.toLowerCase().includes((moved?.term ?? term).toLowerCase()),'target '+id+' '+file)
      }
    } else assert.ok(!targetOnly.has(id) && !moved, id)
    const content = targetOnly.has(id) ? targetText(file) : sourceText(repo,file)
    if (file!=='apps/desktop/resources/desktop-pilot.patch.yml') {
      assert.ok(content.toLowerCase().includes(term.toLowerCase()), id+' '+file)
    }
    details.set(id,{refs,file,term})
  }
}
for (const r of rows) {
  assert.ok(Array.isArray(r.details) && r.details.length,r.id)
  equalSet(r.details,[...details].filter(([,d])=>d.refs.includes(r.id)).map(([id])=>id))
}
for (const id of [...targetOnly, ...Object.keys(targetMoves)]) assert.ok(details.has(id), id)
const overlay = 'apps/desktop/resources/desktop-pilot.patch.yml'
const actual = []
function expand(key, value) {
  if (key.endsWith('.models') && Array.isArray(value)) {
    for (const model of value) expand(key+'['+model.id+']',model)
  } else if (value && typeof value==='object' && !Array.isArray(value)) {
    for (const [k,v] of Object.entries(value)) expand(key+'.'+k,v)
  } else {
    const label = /\.(baseURL|apiKeyEnv)$/.test(key) ? '[deployment]'
      : key.endsWith('.harnessIdentity') ? '[product]' : key.endsWith('.guidance') ? '[titles]'
      : Array.isArray(value) ? value.join(', ') : String(value)
    actual.push(key+'='+label)
  }
}
// RC2 adds F295, F306–F313 and extends F054. Keep checking the rest against the legacy overlay.
const pilot = load(targetText(overlay))
const baseline = load(sourceText('desktop',overlay))
const beforeAnalytics = baseline.findIndex(row => row.id === 'product-analytics')
assert.ok(beforeAnalytics >= 0, 'Missing pilot analytics anchor')
baseline.splice(beforeAnalytics, 0, {id: 'remote-config', disabled: true})
const go = baseline.find(entry => entry.id === 'llm-pi-ai').config.providers
assert.ok(!Object.hasOwn(go, 'opencode-go'), 'Review F306–F313 if the historical provider list changes')
go['opencode-go'] = {
  displayName: 'OpenCode Go', api: 'openai-completions', baseURL: 'https://opencode.ai/inference/go/openai/v1',
  apiKeyEnv: 'OPENCODE_API_KEY', listModelsWithoutKey: true,
  models: [{id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash', input: ['text', 'image']}],
}
baseline.find(entry => entry.id === 'agent-default-model').config.managedProviders.push('opencode-go')
assert.deepEqual(pilot, baseline, 'Unexpected target pilot overlay change beyond F295, F054 and F306–F313')
for (const {id,...fields} of pilot) expand(id,fields)
const documented = [...details.values()].filter(d=>d.file===overlay).map(d=>d.term)
assert.ok(JSON.stringify(actual.sort())===JSON.stringify(documented.sort()),'Check pilot overlay fields locally')
const guard = 'apps/desktop-host/src/managed-settings.ts'
const allow = targetText(guard).split('PERSONAL_SETTINGS: readonly string[] = [')[1].split(']')[0]
equalSet([...allow.matchAll(/'([^']+)'/g)].map(m=>m[1]),[...details].filter(([id,d])=>id.startsWith('F') && d.file===guard && !d.term.includes('/')).map(([,d])=>d.term))
const actions = targetText(guard).split('const SETTINGS_WRITES')[1].split('return undefined')[0]
equalSet([...actions.matchAll(/'([a-zA-Z]+\/[a-zA-Z]*)'/g)].map(m=>m[1]),[...details].filter(([id,d])=>id.startsWith('F') && d.file===guard && d.term.includes('/')).map(([,d])=>d.term))
console.log('OK',details.size,'details',actual.length,'pilot fields',rows.reduce((n,r)=>n+r.details.length,0),'links')
return known
}
