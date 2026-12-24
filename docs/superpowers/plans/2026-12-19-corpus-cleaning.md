# 数据治理一期实施计划

对应[整体设计](../specs/2026-12-19-governance-lifecycle-design.md)。以本机员工配置保存 TXT、Markdown 和粘贴正文，沿用现有插件、主题和批准的宿主模型。离线规则可独立执行。保留旧版记录和演练。

1. 在 tests/cleaning.test.mjs 固化九类分条样本及高风险操作拒绝条件。用 node --test tests/cleaning.test.mjs 验证失败后实现 src/cleaning.ts 的逐行分析、原文归属、审核与清洗稿生成。
2. 在 tests/library.test.mjs 覆盖任务切换、查重、中断续办、跨窗口过期、撤销、模型错误及下游签收。由 src/workflow.ts 校验状态，SQLite 区分任务，src/shared.ts 定义消息。固定原件与来源摘要，AI 只提供可定位的建议。
3. 在 src/Workbench.tsx 接入语料列表与清洗复核，独立组件承担筛选、对照、原因输入和导出。用 scripts/browser.mjs 验证常用宽度与深浅主题，用 scripts/remote-browser.mjs 验证模拟服务。
4. 执行 npm.cmd test、npm.cmd run typecheck、npm.cmd run verify:browser、npm.cmd run pack:offline、npm.cmd run verify:pilot，按 docs/acceptance.md 的隔离配置打包并执行 node scripts/desktop.mjs。检查差异、清理本次中间产物，仅备份本次变更。

## 对话与工作区调整

1. 用 tests/assistant.test.mjs 验证检索结果、对话归属、引用、换稿、关闭重开和中止条件。工作流依据员工配置和当前任务存储对话，不引入外部对话库。
2. 用 Copilot.tsx 实现发送、添加材料、检查提示、引用与清空。Workbench.tsx 管理当前步骤和定位，Cleaning.tsx 关联原文、处理预览和人工决定。沿用智询主题和既有 React 构建环境。
3. 以 docs/acceptance.md 的任务对话用例核对 375、980、1240 及 1440 像素窗口。模拟服务覆盖提取和诊断，固定合成探针验证真实模型追问，独立 Windows 候选包验收重开与原件关联。

## 批量收件与按风险复核

- 把一批制度视为一次工作。先保存原件，再按选项进行企业 AI 预审，单份失败不影响其他文件。用合成测试验证来源未确认、模型故障、部分可用、重开及后续复核。
- 语料库显示可操作的问题和阻塞原因。清洗页优先呈现风险段落及处置影响，已登记待补的项目排在尚可继续处理的项目后面。输入框按需展开。未保存时保留当前选择。
- 验收同批多份文件的入队、优先顺序、缺件停留、字段复用、风险复核和处理结果。保留原有全链路回归测试。

设计借鉴 [OpenRefine 的分面筛选](https://openrefine.org/docs/manual/facets/)、[Power Query 的步骤预览](https://learn.microsoft.com/en-us/power-query/applied-steps)及 [Unstructured 的文档元素和元数据](https://docs.unstructured.io/open-source/concepts/document-elements)。岗位试用时记录完成时间、退回次数和遗漏数。不能把模型建议数量当作节省的工时。

## v0.6 复核工作区

先用合成件测试跨材料证据、范围、模型回引和未确认推演。然后实现主进程只读检查与渲染端可续办的证据清单，重排原文与处理结果。用相同样本核对本机检查、模型补充意见、证据定位、推演与实际签收，回归两种主题、窄窗和 Windows 候选包。
