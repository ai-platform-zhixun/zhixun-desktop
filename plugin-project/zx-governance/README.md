# 智询数据治理工作台 v0.2.0

运行 `node scripts/desktop.mjs` 通过验收并退出预览后，按[测试安装包保留规则](../../docs/pilot-installer-retention.md)核对本工作台的版本交付目录。额外回滚包用 `.keep` 固定。

在 Windows x64 智询中选装。打开「数据治理工作台」，从公开制度演练或实库治理进入。默认不连接外部服务。演练使用[大商所八条节选释义](docs/pilot.md)，可恢复样本。实库使用单独的[本机 WeKnora 候选库](docs/weknora.md)。未配置时可保存和审核语料，禁止模拟入库回执。

## 治理员操作

1. 核验原件、发布机构、文号和适用期，粘贴或导入 UTF-8 TXT / Markdown 纯文本。每条另起一行，行首用「第一条」或「第1条」。最多 10 万字符、200 条，每条 3000 字符。原件留在原处。输入变更时先保存草稿再离开。
2. 对照原件复核抽取内容。前言、独立章标题和无条号附件可能不进入条款。遇到表格、附则、需要跨条组合的条件，先人工整理，避免丢失适用对象和例外。退回前序步骤会清除下游验收，保留远端文件。
3. 编题或导入 JSON 数组。每题有问题 query、依据 ref、判分点 expected，均为字符串。反例 ref 填空字符串。最多 250 题，实库至少 20 道正例、5 道反例且每条都有正例。独立留出题不进库，不把判分点发给答题模型。

```json
[
  {"query":"谁负责保管样品？","ref":"第一条","expected":"核对责任人"},
  {"query":"销毁要几人签字？","ref":"第二条","expected":"两人"},
  {"query":"保管费是多少？","ref":"","expected":"未给出金额，拒答"}
]
```

4. 选已授权隔离库，确认写入，检查解析并回读原文。中断后先通过标题和文档编号核对，禁止盲目重试。重新入库会生成新文档。上版文档由库管理员处理。
5. 在智询宿主选择企业模型 dce-litellm。一次启动整批实库评测，逐题保存，暂停在当前题完成后生效。中断后刷新，从下一题继续。退步题和应拒未拒题优先展示，筛选异常后，处理完最后一道异常会返回全部题目。重新评测会保留上一轮完整选条结果，同一模式和来源摘要下，按问题、标准条号和判分点匹配，不继承人工评分。模型仅能选择完整条款或拒答，失败时中止。每次人工对照条号和判分点判对或判错。默认门槛为正例前五条召回率、人工确认正确率各至少 95%，拒答题全部正确。拒答或命中错误条号的正例不可标对。导出的 JSON 含测试问题及证据，按原件密级保管。每步可请 AI 找例外、补题或分析错因，界面显示的建议不触发写入与签收。复核提示最多取正文前 4200 字符、前 20 题或前 10 条问题记录。
6. 全绿后在本工作台内查本版条款。更换模型标识、端点或文档内容时需重新核验。查询时再核对授权、解析状态与正文。此开关不控制 WeKnora 其他客户端，也不授予组织发布权限。每个智询配置在 profileContext.dir 下独立保存 zx-governance/work.sqlite，演练和实库各一份当前任务，最近 100 条操作摘要。新建前导出记录。停用后保留数据。

## 离线开发与验收

在已完成离线依赖装配的 zhixun-desktop 仓库使用 Node 24.22.2 和宿主锁定的 React 18.3.1、TypeScript、tsx、esbuild、jsdom、js-yaml、Playwright。运行包无新增 npm 运行依赖，复用 Cordis 4.1.0、React 及智询 0.2.2-rc.5 宿主服务。未安装依赖的开发机先在仓库根目录执行离线恢复命令，缓存不全时停止。

```powershell
pnpm.cmd install --offline --frozen-lockfile
Set-Location plugin-project/zx-governance
npm.cmd test
npm.cmd run typecheck
npm.cmd run verify:browser
npm.cmd run pack:offline
npm.cmd run dev
```

浏览器回归使用本机 Chromium 1217，其他本机版本可用 CHROME_PATH 指定。开发入口默认 http://127.0.0.1:4187，加载同一份 dist 产物，禁用实库和模型，开发记录保存在 dist/dev-profile，不进入归档。按 Ctrl+C 结束。离线包在 release。桌面候选清单生成见 scripts/manifest.mjs，需先打包。仅隔离研发环境可运行 node scripts/synthetic-model.mjs，通过已配置的 MiMo 使用固定合成材料核验选条、拒答和编题，此脚本不随运行包分发。

## 代码与证据

src/index.ts 注册宿主路由，workflow.ts 管理步骤和持久化，weknora.ts 限制外部操作，corpus.ts 负责分条、检索与计分，pilot.ts 提供演练，model.ts 和 shared.ts 管理模型调用与复核提示。client.tsx 负责主面板、草稿及卸载，Workbench.tsx、Quality.tsx 和 workbench.css 负责交互，review.ts 管理批量调度、错因与两轮对比。tests 以本机模拟服务、内存库和隔离配置复验。scripts 下的 build、dev、browser、manifest 和 synthetic-model 分别用于构建、预览、页面验收、候选清单和合成模型探针。

本版面向单制度、单条可直接回答的查询。投产前还要验证真实版本、隔离网络、权限回收、历史版本退出、真实岗位盲测、审计保留与回滚。模型同名升级或重新分块后必须人工触发重测。固定练习题与模型自编题不得单独作为投产依据。
