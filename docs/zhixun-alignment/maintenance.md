# Maintaining the customization ledger

English | [中文](maintenance.zh.md)

[Index](README.md) · [Ledger](customization-ledger.yaml) · [Features](product-capabilities.md) · [Design checks](../../README.zhixun.md#功能交付验收)

## Each delivery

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

Run from zhixun-desktop with all four repositories as siblings. Use Node 24, Git and the locked js-yaml package. The recorded trees and commits must exist locally. Stop and report missing objects without fetching them. When additions or retirements change the scope, update the definitions below and test a missing item.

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
'@ | node
if ($LASTEXITCODE -ne 0) { throw 'Ledger verification failed' }
```

The initial result is `OK 62 entries 607 desktop paths 116 Web patch paths`. Duplicate IDs, missing paths, unknown dispositions and index mismatches should fail. Review current Git changes separately for pending and new paths. This check covers the pinned sources only. Validate interface semantics, UI behavior and production suitability separately. The existing design check cannot judge ledger semantics.
