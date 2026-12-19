# 从大商所演练到岗位验收

## 谁可以点亮最后一盏灯

治理员签收本机查询，授权团队掌握企业上线权限。库写入必须指向独立、最小可见范围的候选库。文档在 WeKnora 中可检索的时间可能早于工作台验收。验收人应在导入前使用无权限账号验证候选库不可见。若不通过，停止写入。修改服务路由、分块、索引、嵌入模型、重排器或同名模型版本，都应退回质量验收。发现授权或文档问题时先停用查询，并由库管理员撤销相应访问。

## 从工作台导出复核清单

在质量验收或知识服务页点击“导出评测记录”。在插件目录运行以下命令，使用本地导出文件生成独立 Markdown 清单。清单只用逐题记录重算指标，不读取导出文件中的汇总分，不含完整条款。问题、版本、判分点仍按原件密级保管。暂停时导出仅包含已测题，未知题目总数，不能据此签收。

```powershell
$out = 'D:/AI_Project_Dev/outputs/zx-governance-v020'
node scripts/quality-report.ts "$out/52题待复核.json" "$out/复核-$([guid]::NewGuid()).md"
```

## 模拟接口回归

在插件目录用 Node.js 24 依次执行 `npm.cmd run verify:browser` 和 `node scripts/remote-browser.mjs`。后一条命令启动本地 WeKnora 模拟服务和宿主模型替身，浏览器通过构建后的插件发送实际 HTTP 请求。用 25 道合成题检查六步辅助、第三题中途暂停、刷新续跑、两道故障题重测、导出记录与修改正文后撤回。只应写入一次、检索 53 次。模拟服务不连接企业地址，不验证企业模型质量。

## 怎样区分检索和回答问题

| 现象 | 应先检查 | 回归用例 |
| --- | --- | --- |
| 没有找对条文 | 原文、条号和分块是否完整，候选库是否索引结束，旧条文是否混入 | 交易口令和交易密码的同义问法 |
| 找到多条相似依据但选错 | 比对义务人、触发事件、截止期限、例外条件 | 收到申请材料和收到批复，两个十日各自从哪天算 |
| 问金额却给出期限 | 原文是否有金额，候选只包含相关词时模型是否拒答 | 问使用费多少，不接受只讲何时交费 |
| 回答正确但证据不对 | 核对来源、版本摘要、有效期和适用范围 | 同标题不同版本，版本使用错误即失败 |
| 答复超出单条原文 | 是否需要多个文件或表格才能下结论 | 不具备完整依据就转人工，另列多依据能力缺口 |

### 评分口径

重测时检查中断续跑、退步题优先、人工评分清空及签收阻断。页面的改善和退步只统计选条是否符合标准的变化。两次均选错会记为持平，不能推断错误类型相同。未匹配的本轮题单列为不可比。

每次冻结同一份原文、题库、知识库和模型配置。评测问题不作为知识入库。正例指定唯一完整依据。前五条召回率分母为所有正例，分子是正确条款进入前五的题数。准确率分母也是所有正例，分子是选中正确条款且人工核对要点后判对的题数。反例单独核对无依据拒答率。误拒正例仍计入正例分母，防止全部拒答获得高分。

演练内置的八正两负用于功能回归。另一次开发验收用 20 道改写题、8 道反例测试本机关键词算法，正例前五及首条均命中 14 道，反例拒答 3 道。采用条号匹配的自动模拟判分时，页面停在第 5 步。扩展题和原始记录只留本机。通过设置 ZX_GOV_CHALLENGE 为对应的本地 JSON 绝对路径，运行 npm.cmd run verify:browser 可重放阻断用例。该组题只按节选标注，换成全文必须重新核定反例。

### 企业验收建议

1. 使用已核准的完整原文，登记发布、修订、生效、失效和适用范围。签收前将分条结果与原件逐条比对。正文之外的关键表格或例外丢失时，停止该版开通。
2. 业务专家独立编制留出集，将常问、低频高风险、口语改写、易混主体、时间条件、过期文件和无依据题分开。先冻结题集再评测。20 正 5 负是软件允许的起点，不能单靠这 25 题作投产结论。
3. 使用普通治理员和非授权员工账号，分别测权限和结果。保留服务版本、索引参数、模型版本、文档 ID、摘要、评测导出、复核人员与日期。问题按错因分组，修正后跑原题和独立新题。模型编题不能兼任该题的最终裁判。
4. 在真实内网计量端到端耗时和失败率，模拟模型故障、候选库断开、解析回退、文档被禁用、凭据过期、权限撤回和版本替换。确认不泄露文档和凭据，旧版本不被自动放行，不走公网备用服务。
5. 业务审核人和库管理员共同确认上线范围与回滚版本。跨用户发布、不可篡改审计、授权续期、服务级监控和回滚由企业服务另行验收。发现越权、虚构条款或错版即停用并复查。

## 独立 Windows 候选包复测

在智询仓库根目录、已准备离线构建输入的环境执行。使用本次启动时的提交标识，避免并行任务提交导致构建和装配读取不同的 Git 元数据。不得修改默认交付目录。

```powershell
$ErrorActionPreference = 'Stop'
$env:DSH_CLIENT_COMMIT_HASH = git rev-parse HEAD
$root = (Get-Location).Path
$dir = Join-Path $root 'apps/desktop/.desktop-build/governance-020'
$env:DSH_DESKTOP_TARGET_BUILD_DIR = Join-Path $dir 'build-locked'
$env:DSH_DESKTOP_PLUGINS_MANIFEST = Join-Path $dir 'plugins.json'
$env:DSH_DESKTOP_GOVERNANCE_DRAWER = Join-Path $dir 'dsh-worktable-0.1.13.tgz'
$env:DSH_DESKTOP_PILOT_DELIVERY_DIR = Join-Path $dir 'delivery'
$env:DSH_DESKTOP_OFFLINE = '1'
$env:npm_config_offline = 'true'
Push-Location plugin-project/zx-governance
try {
  npm.cmd run pack:offline
  if ($LASTEXITCODE) { throw '插件打包失败' }
  npm.cmd run verify:pilot
  if ($LASTEXITCODE) { throw '候选清单失败' }
} finally { Pop-Location }
pnpm.cmd run package:desktop:win:x64:pilot
if ($LASTEXITCODE) { throw 'Windows 构建失败' }
node plugin-project/zx-governance/scripts/desktop.mjs
```

脚本在固定预装清单之外增加治理工作台，用独立构建的抽屉候选包加载新入口。测试使用临时员工配置，不启用企业密钥，校验启动器实际解压的安装包摘要。
