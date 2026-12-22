# 维护定制台账

[English](maintenance.md) | 中文

[总目录](README.zh.md) · [台账](customization-ledger.yaml) · [按功能查](product-capabilities.zh.md) · [设计同步规则](../../README.zhixun.md#功能交付验收)

## 每轮交付

每次开发同时查[底座定制清单](base-customizations.zh.md)、[插件能力清单](plugin-capabilities.zh.md)和[宿主接口清单](host-interfaces.zh.md)。在定制台账 details 字段列明所有适用的 F、K、H 编号，每行第二列反向列出原编号。新增明细用同类下一个未使用的编号。多对多复用同一行。插件注册的服务不能直接写成宿主保证。

每个开关、屏蔽位置、权限限制及修改点分行，写触发条件、当前值、适用版本、源码文件、可搜索字段和复验。插件注明来源、包身份、装配、独立运行和可选联动。接口注明提供方、使用方、调用条件、失败和释放。迁移保留新旧路径及生效状态。退役保留编号并指向替代位置或退役依据，核查定位改用保留的依据。无影响的清单在交付记录写明理由。变更英文、中文及对应一致性记录，连同台账一次提交。

1. **开发前定位。** 按功能名、插件 ID 或路径查台账。核对模块当前需求、现有实现、上次验收和已知缺口。沿用稳定编号。没有对应项时用同组未使用的下一个编号。描述员工任务和禁止行为，不能只写文件名。方向、授权或重大范围改变时先重新确认。
2. **开发中同步。** 更新模块 PRD 或现行设计、台账和功能索引。覆盖新增、变更、删除、默认值、权限、升级、恢复与兼容性。文件移动要保留旧路径及替代编号。撤销功能保留原编号、退出原因和旧数据处理，不把编号分配给新功能。纯内部重构、测试、依赖和工具也要在相关编号的记录中说明变更与不影响行为的依据。仅维护文档时直接更新原记录。
3. **分清版本。** 开发中的路径登记为 U 组或关联增量，标出项目、分支、实际状态和下一项待验收。提交后在本机记录提交，桌面维护文档用源码树标识并转入所属能力，保留历史证据。预装、独立候选、实际安装和生产分开记录。更换目标环境或基线时，更新[版本页](versions.zh.md)和受影响的对照表。台账中的源码树与提交指向已核查的内容版本，禁止拿浮动 HEAD 覆盖历史结论。
4. **验收后补证。** 更新[验收记录](verification.zh.md)及模块证据。用同一编号关联场景、环境、结果和失败恢复。跨端核对[场景表](parity-cases.zh.md)，插件同时核对[装配边界](plugin-contracts.zh.md)。跨仓分别记录版本标识、先后顺序及尚未部署的一侧。产品代码先提交时，后续台账引用其源码树，产品提交或交付说明关联台账编号。
5. **提交前复核。** 用 `git diff --cached --name-status`、`git diff --name-status` 和 `git ls-files --others --exclude-standard` 分开检查暂存、工作区和未跟踪项，逐项归到本任务或明确排除并行任务。只暂存本次范围。桌面和服务端按各仓规则运行 `node scripts/check-design-sync.ts --staged`；交付前用 `--base` 和本轮首个提交的父提交复核。Web、插件按各自现有入口执行，不假定同名脚本存在。
6. **收尾。** 逐条对照当前行为。缺少台账、路径归属或必要证据时保持待补或待验收。确认 GitHub 身份为 Phil-Ko 后按授权备份。不得为通过检查修改无关模块、上传原始验收材料、员工文件或秘密信息。

## 字段与差异口径

- `id` 与 `title` 是检索键。`category` 是业务分组，`repo` 对应顶层 scopes，`targetOwner` 是责任模块。`requirement` 写任务目的，`behavior` 写实测或已查到的实现范围，历史动机没有依据时不得虚构。`verification` 是待验证动作，`evidence` 是定位入口，`status` 表示证据边界。
- `paths` 使用所属仓的相对路径。A、B、C、D、T 覆盖桌面原版差异，每条一个主查编号，跨能力引用用 `related`。P 组按 `plugins` 登记整个源码目录，另列操作入口。W 组覆盖两处 src，`patches` 单列 Web 补丁内部的原生路径。S 组覆盖治理服务和协议源码。U 组是历史工作区观察，不保证路径永久存在。
- `disposition` 是维护建议。reuse-upstream 优先查原生能力，config 优先查配置或策略，desktop-only 和 web-only 指现有宿主专属，shared-plugin 和 shared-patch 须有跨宿主依据，retire 须写明替代或退出条件。不得根据该字段自动执行升级、迁移或删除。
- [差异表](upstream-diff.json) 是固定参照。换基线时读取官方和智询对应 Git 树，以路径、模式、对象号比较，插件工程另列，重命名核对新旧去向。同步台账和适用版本。两次生成的路径和状态应一致。旧表不能直接沿用为未来版本的完整差异。

## 只读覆盖核查

在四仓同级工作区的 zhixun-desktop 下执行。使用 Node 24、Git 和仓库已锁定的 js-yaml，仅读本机对象。机器需持有台账标注的源码树与提交。对象缺失时停止并记录缺项，不自动拉取。新增或退役能力涉及范围变更时，先更新下方范围定义，并用漏项样例复查。 细化检查还读取四仓当前工作区的源码定位，包含未提交增量。没有本地配套文件时记为缺项，不能用固定版本的路径核查通过代替。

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

首次基线预期输出 `OK 62 entries 607 desktop paths 116 Web patch paths`。重复编号、遗漏路径、未知去向和索引不一致应失败。此检查覆盖固定参照；开发增量和未纳入固定参照的本轮新路径必须另对 Git 差异。检查结果不证明接口语义、界面行为或生产可用。现有设计同步脚本也不自动判断台账语义。

首次拆分另输出 `OK 512 details 69 pilot fields 769 links`。检查双语明细编号、原编号、路径及定位是否对应，原编号与明细是否双向匹配，试点补丁字段、个人白名单与远程拒绝项是否完整。部署字段及长提示只检查存在，其他源码只核对定位词。源码分支、默认值、未列入的控制点和真实权限须逐项人工复核。禁止将本检查写成持续集成已强制执行。
