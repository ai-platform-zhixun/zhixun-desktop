import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

void test('default Windows pilot packages the integrated workspace and keeps the explicit standard command', () => {
  const { scripts } = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'))
  assert.match(scripts['package:desktop:win:x64:pilot'], /package-windows-preview.mjs$/)
  assert.match(scripts['package:desktop:win:x64:pilot:standard'], /run package:win:x64:pilot$/)
})

void test('custom manifests stay isolated, incomplete delivery settings fail closed', async () => {
  const { mode } = await import('../../package-windows-preview.mjs')
  assert.equal(mode({}), 'integrated')
  assert.equal(mode({DSH_DESKTOP_PLUGINS_MANIFEST:'selected.json'}), 'explicit')
  assert.throws(() => mode({DSH_DESKTOP_PILOT_DELIVERY_DIR:'unsafe'}))
  assert.throws(() => mode({DSH_DESKTOP_PLUGINS_MANIFEST:''}))
})

void test('approved HR packages cover eleven dimensions and keep the old photo roster out of V2', async () => {
  const { validate, pins } = await import('../../package-windows-preview.mjs')
  assert.equal(pins.views.length, 221)
  for (const label of ['单月高峰不足以支持增编','暂不据此调整部门编制','暂无对应岗位和技能的评定依据','同岗仅本人登记这项能力','优先减轻兼任负担','年龄分布不能说明岗位缺人'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['员工推荐问题','用人决策','专业牵头与跨部门统筹','留岗支援与整岗调出','查看本轮画布','返回原画像','跨维度依据对照','本轮用人洞察'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['五因素性格测评','性格测评','主管工作观察'])
    assert.ok(pins.views.includes(label), label)
  assert.equal(new Set(pins.views).size, pins.views.length)
  for (const label of ['模拟自评','查看性格测评和协作评价','履历与能力','绩效与奖惩','工作特点与状态'])
    assert.ok(!pins.views.includes(label), label)
  for (const label of ['人际信任','情绪状态','压力反应','ar-health-score','自我约束不足','有时遗漏细节','ar-report','心理健康','工作价值观详解','激励建议','素质画像','ex-cards','ec-head','ec-path','ec-foot','ec-history','ec-studio','ec-cloud-key','ec-tile','ec-pin','ec-questions','基本资料','完整档案','岗位与用工','敬业度综合评价','近三年绩效','ec-observation'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['组织结构','人员配置','组织能力','工时投入','基本信息','关键历练','能力素质','性格特点','成就信息','工作投入','敬业度'])
    assert.ok(pins.views.includes(label))
  for (const label of ['本部门同岗使用登记','专业技能差距','当日实际到岗','新老员工搭配','年度明细','年度重点事项','当日记录不全','成员名册','综合洞察'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['长期方向','近期工作','阶段目标','所需技能','应用到组织画像','重点工作所需技能','按所需技能筛选','工作方向重复','长期方向与近期工作'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['本岗技能关联的重点工作','部门岗位技能中未找到同名项','年度明细','判断依据','工作投入方向','同名记录','再定向培养','智能应用开发缺少高级能力','内部调配后仍有长期缺口','专业评定重点'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['直属组织洞察','当前画像只比较直属','pc-chapter','pc-units','按期率','优先为','管理人数与计划不同'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['pc-actions','有条件通过','集团可比单位第','跟进验收条件','知识库近期事项','经验接续','近期重点'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['di-card','dm-brief','di-skills','岗位负荷分布'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['dm-rank-history','集团饱和度排名','比集团均值','负荷压力持续偏高','持续高位','年均','ev-saturation'])
    assert.ok(pins.views.includes(label), label)
  for(const label of ['集团同班制','训练和应用能否共用评测人员','本月跃升'])assert.ok(!pins.views.includes(label))
  for(const label of ['pf-review','人员稳定与构成','有效经办授权下限','新老人员搭配','分析与标准'])assert.ok(pins.views.includes(label),label)
  assert.equal(pins.basic.version,'1.0.103')
  for (const label of ['员工智能应用','组织智能应用','缩小人力工作台','放大人力工作台','人力工作台缩放比例','zx-hr-profile.view.zoom','hr-zoom','pr-leading'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['并排图表','合并图表','逐项对比','添加人员','同事评分均值','tc-paired','tc-radar','tc-proficiency','近12月','月度工作饱和度','历年考核'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['智能应用','标签找人','人才对比','满足全部','满足任一','共同登记技能','只看差异','在本部门选人'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['人力数据查询','生成图表','上报文件生成','通用工具','自动问数并生成','zx-office:quarterly'])
    assert.ok(pins.views.includes(label), label)
  for (const label of ['年轻型组织占比界线','技能登记与能力标准','能力水平分布','战略能力储备','关键能力集中度','ca-heat','ec-layout','data-columns','三列两行','两列三行','组织专题分析','判断依据是什么？','下一步怎么安排？','查看数据表','oq-canvas','oq-plot','oq-track','直属','工作负荷有什么差别','ed-layout','ed-profile-body','ed-side','月度负荷变化','任职路径','技能与岗位要求','同一行为的两方评价','本人的绩效在什么位置','任职变动记录','ca-section','ca-extract','熟练及以上人数目标','差异涉及人数','对应专业评定','岗位饱和度关注线','岗位、编制与职级核对','试算仅在本次知识库会话内按部门保留'])
    assert.ok(pins.views.includes(label), label)
  assert.equal(pins.portraits,undefined)
  for (const label of ['组织画像','员工画像','智询洞察','人力知识库','语料管理','标签总览','知识管理','组织洞察标准','岗位快捷标签','试算确认','组织结构图','左侧导航','大连商品交易所集团画像','岗位规划年度','年度规划','人员队伍','在册','实际在岗','专业职级','组织目录','集团全员','员工花名册','默认男性头像','默认女性头像','轮岗经历','画像对话','输入当前画像的问题','智能生成中','与上月比','与去年同期比','党员分布','查看整体判断']) assert.ok(pins.views.includes(label))
  assert.ok(pins.views.every(label=>!/概览|全部信息/.test(label)))
  assert.equal(Object.keys(pins.skills).length, 21)
  for (const entry of [pins.basic, pins.portraits].filter(Boolean)) {
    assert.doesNotThrow(() => validate(entry, {...pins.skills, ...entry.files}, pins.views))
    assert.throws(() => validate(entry, {...pins.skills, ...entry.files}, pins.views.slice(1)))
    assert.throws(() => validate(entry, {...pins.skills, ...entry.files, 'dist/client.js':'stale'}, pins.views))
    assert.throws(() => validate(entry, entry.files, pins.views))
    for (const obsolete of ['oi-rail','oi-nav','洞察主题'])
      assert.throws(() => validate(entry, {...pins.skills, ...entry.files}, pins.views.join(' ')+' '+obsolete), /Obsolete HR navigation/)
  }
})

void test('a stale archive with an approved version cannot be passed through or quietly replaced', async () => {
  const { stagePeople, pins } = await import('../../package-windows-preview.mjs')
  const root = mkdtempSync(join(tmpdir(), 'hr pilot test '))
  try {
    const name = 'zx-hr-profile'
    const project = join(root, name)
    mkdirSync(join(project, 'release'), {recursive:true})
    writeFileSync(join(project, 'package.json'), JSON.stringify({name,version:pins.basic.version}))
    await assert.rejects(stagePeople(project, join(root, 'missing')), /Missing HR archive/)
    for (const pin of [pins.basic, pins.portraits].filter(Boolean)) {
      writeFileSync(join(project, 'release', name+'-'+pin.version+'.tgz'), 'older payload')
      await assert.rejects(stagePeople(project, join(root, pin.version)), /HR archive changed/)
    }
    writeFileSync(join(project,'package.json'),JSON.stringify({name,version:'1.0.41-portraits.5'}))
    await assert.rejects(stagePeople(project,join(root,'old-photos')),/Review HR pins/)
  } finally {
    rmSync(root, {recursive:true,force:true})
  }
})

void test('offline SDK configuration is optional, checked and local to the child build', async () => {
  const { localTools } = await import('../../package-windows-preview.mjs')
  const root = mkdtempSync(join(tmpdir(), 'hr pilot SDK '))
  try {
    assert.deepEqual(localTools({}, root), {})
    writeFileSync(join(root, 'windows-offline-tools.json'), JSON.stringify({offlineRoot:root}))
    assert.throws(() => localTools({},root), /Incomplete/)
    mkdirSync(join(root,'dotnet'))
    mkdirSync(join(root,'offline-feed'))
    writeFileSync(join(root,'dotnet','dotnet.exe'), '')
    const caller = {PATH:'existing'}
    assert.equal(localTools(caller,root).DOTNET_ROOT, join(root,'dotnet'))
    assert.deepEqual(caller, {PATH:'existing'})
    assert.deepEqual(localTools({DOTNET_ROOT:'custom'},root), {})
  } finally {
    rmSync(root, {recursive:true,force:true})
  }
})
