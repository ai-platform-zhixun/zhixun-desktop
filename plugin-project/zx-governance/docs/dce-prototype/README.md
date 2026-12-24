# 大商所制度工作台 · 修订 10

入口为本机 AI_Project_Dev/outputs/zx-governance-workbench-v10/workbench.html，直接用浏览器打开。无需服务、安装或联网。HTML 内含制度和题目，保留在本机。首次打开从建设看板开始。进度使用当前浏览器本地存储，建议仅使用一个标签页。右上角可查看记录、重新演练和切换主题。

## 上手

1. 对话发送“帮我把这份制度整理成知识库”，或点击“开始建设”。在任务看板点“交给 AI”，另派“检查跨页条款”。结果可追到原页。
2. 核对附件分工。有疑问时可转复核并设置负责人。完成该任务后再确认。依次核对跨页、标题和表格，检查题集，可追加问题，确认本机候选。切回建设看板可重新办理已签环节。
3. 进入质量评测，先看批复与缴费混淆。点击“调整规则并复测”。勾选“放宽批复匹配”观察退步，再取消该对照，采用无退步的试验。到服务试问使用“申请回复”和“跨条比较”。交接单为本机文本，含待处理问题。
4. 仅模拟岗位操作。对话按规则识别有限指令，支持指令示例。独立任务和主计划使用演示时钟，关页时不运行后台服务。任务指派不发送消息。质量计算使用本机检索，预置答复为人工拟稿。未调用模型、WeKnora 或 MCP，未开展实库授权、真实员工效率与业务盲测。第 5、6 步不能签成上线。

## 文件与复跑

| 文件 | 用途 |
| --- | --- |
| plan.md | 实施与验收计划 |
| build.mjs | 校验本地走查输入，提取 18 页影像，打包离线 HTML |
| app.tsx、app.css | 项目状态、对话、指令、联动与布局 |
| model.ts | 条文核对、候选选证、试验和评分 |
| ui.tsx、board.tsx | 通用组件、原页、语料、建设与任务看板 |
| review.tsx、quality.tsx | 人工复核、差异、试问与交班 |
| smoke.cjs、journey.cjs | 离线 Chromium 端到端检查 |

开发只依赖现有客户端 pnpm 缓存、Windows 上的 Chromium 1217、Node 24.22.2、Python 3.13.5 与 PyMuPDF。React 18、Tailwind CSS 4、按 shadcn/ui 变体方式实现的本地 Button 和 Framer Motion 独立于正式插件。构建需有上轮本地走查目录中的 source.pdf、revision.pdf、revision.json、report.json、verified.json、extra.json、raw.txt、local-engine.js、revision-check.png、table-8.png 和 table-9.png。文件不随仓库分发，缺失时不会下载。

在当前工作区使用已有离线输入。以下命令用于复跑，本机浏览无需执行。

```powershell
$root='D:/AI_Project/zhixun-desktop'
$src=Join-Path $root 'plugin-project/zx-governance/docs/dce-prototype'
$w='D:/AI_Project_Dev/outputs/zx-governance-dce-walkthrough'
$dest='D:/AI_Project_Dev/outputs/zx-governance-workbench-v10'
Set-Location -LiteralPath $dest
npm.cmd install --offline --no-audit --no-fund --ignore-scripts --no-save --no-package-lock --registry=https://registry.npmjs.org react@18.3.1 react-dom@18.3.1 framer-motion@12.23.24 tailwindcss@4.1.17 lucide-react@0.468.0 class-variance-authority@0.7.1 motion-dom@12.23.23 motion-utils@12.23.6
if ($LASTEXITCODE) { throw '离线输入不完整' }
node "$root/node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/bin/tsc" -p "$dest/tsconfig.json"
if ($LASTEXITCODE) { throw '类型检查失败' }
node "$src/build.mjs" $w $dest
if ($LASTEXITCODE) { throw '装配失败' }
node "$src/smoke.cjs" $dest
if ($LASTEXITCODE) { throw '主流程失败' }
node "$src/journey.cjs" $dest
if ($LASTEXITCODE) { throw '联动场景失败' }
```

## 开发环境验收

- 2026-12-20 本机 TypeScript 严格检查通过。Playwright 1.61.1 离线打开单文件。主流程 1440、1100、780、375 像素均输出 Pass，覆盖签收、暂停、复测拦截、采用、试问、暗色、刷新。扩展流程 1360、375 像素均输出 Pass，覆盖通过对话下达主任务、并行核查、暂停重开、另派复核、阻塞签收、追加第 104 题、试问、文本导出、重开清洗导致下游失效和重置。截图在输出目录。
- 固定演练题包含 84 道原题、16 道改问和 3 道跨条题。初次 11 题选证不符。按预置数据仅启用批复限制修复 1 题、无新增错误。放宽限制会新增缴费题错误，不能采用。四项规则均启用时仍有 3 题不符。属于已知样本上的检索实验，不能推断正式准确率。
- 原型没有修改插件运行代码、候选插件版本、服务器或预装清单。验证限本地预览环境。
