# 数据治理一期实施计划

对应[整体设计](../specs/2026-12-19-governance-lifecycle-design.md)。以本机员工配置保存 TXT、Markdown 和粘贴正文，沿用现有插件、主题和批准的宿主模型。离线规则可独立执行。保留旧版记录和演练。

1. 在 tests/cleaning.test.mjs 固化九类分条样本及高风险操作拒绝条件。用 node --test tests/cleaning.test.mjs 验证失败后实现 src/cleaning.ts 的逐行分析、原文归属、审核与清洗稿生成。
2. 在 tests/library.test.mjs 覆盖任务切换、查重、中断续办、跨窗口过期、撤销、模型错误及下游签收。由 src/workflow.ts 校验状态，SQLite 区分任务，src/shared.ts 定义消息。固定原件与来源摘要，AI 只提供可定位的建议。
3. 在 src/Workbench.tsx 接入语料列表与清洗复核，独立组件承担筛选、对照、原因输入和导出。用 scripts/browser.mjs 验证常用宽度与深浅主题，用 scripts/remote-browser.mjs 验证模拟服务。
4. 执行 npm.cmd test、npm.cmd run typecheck、npm.cmd run verify:browser、npm.cmd run pack:offline、npm.cmd run verify:pilot，按 docs/acceptance.md 的隔离配置打包并执行 node scripts/desktop.mjs。检查差异、清理本次中间产物，仅备份本次变更。

设计借鉴 [OpenRefine 的分面筛选](https://openrefine.org/docs/manual/facets/)、[Power Query 的步骤预览](https://learn.microsoft.com/en-us/power-query/applied-steps)及 [Unstructured 的文档元素和元数据](https://docs.unstructured.io/open-source/concepts/document-elements)。岗位试用时记录完成时间、退回次数和遗漏数。不能把模型建议数量当作节省的工时。
