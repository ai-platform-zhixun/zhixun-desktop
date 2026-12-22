# Maintaining the customization ledger

English | [中文](maintenance.zh.md)

[Index](README.md) · [Ledger](customization-ledger.yaml) · [Features](product-capabilities.md) · [Design checks](../../README.zhixun.md#功能交付验收)

## Each delivery

Review [base customizations](base-customizations.md), [plugin capabilities](plugin-capabilities.md) and [host interfaces](host-interfaces.md) on every change. List all relevant F, K and H identifiers in ledger details. Put parent IDs in the second column of each row. Allocate the next unused ID per register and reuse a single row for shared behavior. Distinguish plugin services from host guarantees.

Record each switch, hidden entry, permission limit and change separately with condition, value, version, source file, locator and test. Cover plugin origin, identity, packaging, standalone and optional integration. For interfaces specify provider, consumer, call conditions, failure and disposal. Keep both paths and effective state after migration. Preserve retired IDs with a searchable replacement or retirement record. Explain unaffected registers in delivery notes. Commit both languages, pairing records and ledger together.

1. **Find the record.** Search by feature, plugin ID or path. Check requirements, implementation, prior results and open issues. Keep stable IDs. Allocate the next unused ID in the group for a new item. Describe the user task and prohibited behavior. Confirm major changes to direction, authorization or scope first.
2. **Update during development.** Maintain the module PRD or current design, ledger and feature index for additions, changes, removals, defaults, permissions, upgrades, recovery and compatibility. Retain old paths and replacement IDs after moves. Retirements keep the ID, reason and data policy. Never recycle IDs. Record internal refactoring, tests, dependencies and tooling under the relevant ID with the reason behavior stays unchanged. Edit existing records for documentation only.
3. **Distinguish versions.** Track pending work under U or a linked change with project, branch, state and next check. After commit, record the revision locally, use the source tree in desktop maintenance docs and associate the change with its feature. Retain evidence. Separate bundles, candidates, installed versions and production. Update [versions](versions.md) and affected comparisons when environments or baselines change. Preserve verified trees and commits instead of substituting a moving HEAD.
4. **Attach evidence.** Update the [verification log](verification.md) and module records. Connect scenarios, environments, outcomes and recovery by ID. Check [cross-platform cases](parity-cases.md) and [plugin boundaries](plugin-contracts.md) where relevant. For multiple repositories, track versions, order and pending deployments. When product code lands first, cite its tree in the ledger and include the ledger ID in its commit or delivery notes.
5. **Review before commit.** Run `git diff --cached --name-status`, `git diff --name-status` and `git ls-files --others --exclude-standard` to separate staged, local and untracked work. Account for all paths and exclude parallel tasks. Stage only this task. Desktop and server use `node scripts/check-design-sync.ts --staged`, then `--base` with the parent of the first delivery commit. Use the existing Web and plugin checks in each project.
6. **Close the review.** Compare each record with current behavior. Flag missing entries, ownership or evidence as pending. Verify Phil-Ko before authorized GitHub backup. Keep unrelated modules untouched and exclude raw verification material, employee files and secrets.

## Fields and scope

- Search by `id` and `title`. Use `category` for grouping, `repo` for the top-level scopes key and `targetOwner` for the responsible module. Record the task in `requirement` and observed implementation in `behavior`. Avoid speculation about motives. Use `verification` for checks, `evidence` for a starting point and `status` for evidence limits.
- `paths` are repository relative. A, B, C, D and T give each upstream difference one primary ID. Use `related` for cross references. P uses `plugins` for entire directories and records key files. W covers both src trees and uses `patches` for upstream paths inside the Web patch. S covers governance and protocol sources. U captures local observations whose paths can change.
- `disposition` suggests what to review. Check native support for reuse-upstream and policy or settings for config. Desktop-only and web-only describe host scope. Require cross-host evidence for shared-plugin and shared-patch. Specify replacements or exit criteria for retire. These values never authorize an upgrade, migration or removal.
- The [comparison](upstream-diff.json) pins a reference. When it changes, compare official and Zhixun Git trees by path, mode and object ID. List plugins separately and trace both sides of renames. Update the ledger and versions. Check that two runs agree on paths and states. Recompute for future versions.

## Read-only coverage check

Run from zhixun-desktop with all four repositories as siblings. Use Node 24, Git and the locked js-yaml package. The recorded trees and commits must exist locally. Stop and report missing objects without fetching them. When additions or retirements change the scope, update the definitions below and test a missing item. Detail checks also read the four local working trees including pending changes. Report missing sources separately from pinned path coverage.

```powershell
@'
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {execFileSync} = require('node:child_process')
const {load} = require('js-yaml')
const read = name => readFileSync('docs/zhixun-alignment/' + name, 'utf8')
const ledger = load(read('customization-ledger.yaml'))
const source = JSON.parse(read('upstream-diff.json'))
const index = read('product-capabilities.zh.md')
const rows = ledger.entries
const equalSet = (a, b) => assert.deepEqual([...a].sort(), [...b].sort())
const git = (repo, ...args) => execFileSync('git', ['-C', '../' + ledger.scopes[repo], ...args],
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
equalSet(files(/^[ABCDT]/),source.entries.map(x => x.path))
const deleted = new Set(source.entries.filter(x => x.status === 'deleted').map(x => x.path))
for (const repo of ['desktop','web','server']) {
  const names = new Set(tracked(repo,'.'))
  for (const r of rows.filter(r => r.repo === repo && !r.id.startsWith('U'))) {
    assert.ok(names.has(r.evidence), r.id + ' ' + r.evidence)
    for (const path of r.paths) assert.equal(names.has(path), !(repo === 'desktop' && deleted.has(path)), path)
  }
}
equalSet(by(/^P/).flatMap(r=>r.plugins || []), new Set(tracked('desktop','plugin-project').map(p=>p.split('/').slice(0,2).join('/'))))
equalSet(files(/^W/),tracked('web','zhixun/src','sdk/web-sdk/src'))
equalSet(files(/^S/),tracked('server','src','packages/protocol/src'))
const patch = git('web','show',ledger.web + ':zhixun/upstream/product.patch')
const patched = [...patch.matchAll(/^--- a\/(.*)$/gm)].map(m=>m[1])
equalSet(by(/^W/).flatMap(r=>r.patches || []),patched)
console.log('OK',rows.length,'entries',source.entries.length,'desktop paths',patched.length,'Web patch paths')
const details = new Map()
const {join, resolve, relative, isAbsolute} = require('node:path')
const {realpathSync} = require('node:fs')
const detailPages = {F:'base-customizations', K:'plugin-capabilities', H:'host-interfaces'}
const unquote = value => {
  assert.match(value, /^\x60[^\x60]+\x60$/)
  return value.slice(1,-1)
}
const sourceText = (repo, file) => {
  assert.ok(Object.hasOwn(ledger.scopes,repo))
  assert.ok(!/(^\/|\\|:|(^|\/)\.\.(\/|$))/.test(file))
  const root = realpathSync(resolve('..',ledger.scopes[repo]))
  const path = realpathSync(join(root,file))
  const alias = repo==='desktop' && file.startsWith('plugin-project/zx-office/')
  const allowed = alias ? [root,realpathSync(resolve('..',ledger.scopes.plugin,'plugins/zx-office'))] : [root]
  assert.ok(allowed.some(dir => {
    const p = relative(dir,path)
    return !p.startsWith('..') && !isAbsolute(p)
  }), file)
  return readFileSync(path,'utf8')
}
for (const [prefix, page] of Object.entries(detailPages)) {
  const records = ext => read(page + ext).split(/\r?\n/).filter(s => /^\| [A-Z]\d/.test(s)).map(s => {
    const cells = s.split('|').slice(1,-1).map(x=>x.trim())
    assert.ok(cells.length===6 && cells.every(Boolean),page)
    const [id, parents, action, path, locator] = cells
    assert.ok(id.startsWith(prefix) && /^[FKH]\d{3,}$/.test(id), id)
    return [id,parents,unquote(path),unquote(locator)]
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
    const content = sourceText(repo,file)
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
for (const {id,...fields} of load(sourceText('desktop',overlay))) expand(id,fields)
const documented = [...details.values()].filter(d=>d.file===overlay).map(d=>d.term)
assert.ok(JSON.stringify(actual.sort())===JSON.stringify(documented.sort()),'Check pilot overlay fields locally')
const guard = 'apps/desktop-host/src/managed-settings.ts'
const allow = sourceText('desktop',guard).split('PERSONAL_SETTINGS: readonly string[] = [')[1].split(']')[0]
equalSet([...allow.matchAll(/'([^']+)'/g)].map(m=>m[1]),[...details].filter(([id,d])=>id.startsWith('F') && d.file===guard && !d.term.includes('/')).map(([,d])=>d.term))
const actions = sourceText('desktop',guard).split('const SETTINGS_WRITES')[1].split('return undefined')[0]
equalSet([...actions.matchAll(/'([a-zA-Z]+\/[a-zA-Z]*)'/g)].map(m=>m[1]),[...details].filter(([id,d])=>id.startsWith('F') && d.file===guard && d.term.includes('/')).map(([,d])=>d.term))
console.log('OK',details.size,'details',actual.length,'pilot fields',rows.reduce((n,r)=>n+r.details.length,0),'links')
'@ | node
if ($LASTEXITCODE -ne 0) { throw 'Ledger verification failed' }
```

The initial result is `OK 62 entries 607 desktop paths 116 Web patch paths`. Duplicate IDs, missing paths, unknown dispositions and index mismatches should fail. Review current Git changes separately for pending and new paths. This check covers the pinned sources only. Validate interface semantics, UI behavior and production suitability separately. The existing design check cannot judge ledger semantics.

The initial registers also print `OK 512 details 69 pilot fields 769 links`. Check paired IDs, parents, paths, locators, reverse links, pilot fields, personal allowlist and remote denials. Check presence only for deployment fields and long prompts. Other sources only get locator checks. Manually review branches, defaults, unlisted controls and real permissions. This command is separate from CI.
