---
name: visual-echarts-data
description: 将已有数据集的明细或统计结果按字段绑定为独立 ECharts 图表。用于人力人数、占比、工时趋势和散点关系的单图试算、SVG 出图和换数复核。
---

# 数据集接入 ECharts

先确定图要回答的问题、每条记录的粒度和计算口径。人数和工时等指标优先复用数图工作台已有的计算规则。按部门统计在职人数时，先筛在职，再按部门和工号去重计数。每日工时按日期求和，保留小时单位。缺字段、条件不明确或无记录时，先报告缺项。

把核对过的结果交给 [绑定脚本](scripts/dataset-to-echarts.ts)。输入 JSON 包含 `rows`（对象数组）和 `chart`（绑定）。`chart` 的字段如下：

| 字段 | 用途 |
| --- | --- |
| `type` | `bar`、`line`、`pie` 或 `scatter` |
| `title` | 图表标题 |
| `x` | 分类、日期或散点横轴列名 |
| `y` | 数值列名或数值列名数组。饼图和散点图使用一列 |
| `unit` | 可选，纵轴或数值单位 |
| `xUnit` | 可选，散点横轴单位 |

例如 `{"rows":[{"部门":"销售部","在职人数":3},{"部门":"研发部","在职人数":2}],"chart":{"type":"bar","title":"各部门在职人数","x":"部门","y":"在职人数","unit":"人"}}`。

用 Node.js 24.9 或更高版本执行 `node scripts/dataset-to-echarts.ts 输入.json`，从标准输出获得 ECharts option。加 `--svg 单图.svg` 时同时使用当前环境已安装的 ECharts 渲染 SVG。脚本仅将绑定用到的列交给图表，保留零值，校验缺列、非法数值和重复分类。

真实数据沿用授权的数据集或附件。需要智询会话里可编辑的图时，调用 `visual_workbench` 的 `kind: chart`，通过现有来源、组件字段和计算步骤出图。SVG 用于预览和分享。

人力样例均为合成数据。运行 `node scripts/generate-hr-data.mjs <新输出目录>` 可生成组织、员工、月末快照、异动、考勤、绩效、招聘和编制八份 CSV，口径见 [合成人力数据说明](references/hr-data.md)。

在插件源码目录运行 `node scripts/verify-hr-data.mjs` 验证八张表的关系和月末人数、编制、招聘与加班出图，可加 `--out <新目录>` 导出单图。小型测试仍可用 `node scripts/render-hr-charts.mjs` 复算 [花名册和工时样本](assets/hr-fixture.json)。先逐张确认图上的值和明细，再组合页面。
