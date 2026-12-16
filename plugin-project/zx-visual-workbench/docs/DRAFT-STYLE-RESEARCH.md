# 首稿先看样式 · 开源代码对照与实施记录

2026-12-12 · 适用于数图工作台未绑定数据的新草稿

**交付首稿的判断**是用户能看清准备展示的业务区域、各区采用的组件和相互位置，能保存、重开并继续调整。明确要先讨论或先选择时照办。仅为看样式，不向用户索要主键、真实数据、精确分母或颜色尺寸。样例只说明视觉效果，不据此总结业务事实。

## 这次改了哪里

| 环节 | 落点 | 做法 |
| --- | --- | --- |
| 从原话开始 | [会话判断](../src/host/gallery-draft-intent.ts)、[原生会话指令](../src/host/project-conversation-native.ts)、[工具说明](../src/host/workbench-tool-schema.ts) | 明确只想先看布局时，跳过可延后的口径问题，保留明确要求先问的选择题。一次提交多张卡的组件、变体、标题和位置。 |
| 选择组件 | [选型说明](../src/shared/draftComponentGuidance.ts)、[多目标候选](../src/shared/draftBusinessCandidates.ts) | 区分组织、审批、依赖、分工、协作等七类表达，细分柱图变体使用条件。日常表达补充候选，显式组件名和尺寸约束仍优先。 |
| 保存与重开 | [草稿提交](../src/host/session-workbench.ts)、[示意处理](../src/host/draft-examples.ts)、[版本校验](../src/host/session-artifacts.ts) | 未绑定的语义新建、非模板、显式提交卡片列表，且整次都未传数据集或卡片示例时，可记录本地预览标识。先保留能解析的实名步骤或汇报线。已提交的无效示例不以无关样例替代。 |
| 实际预览 | [预览](../src/client/app/draftPreview.ts)、[组件样例](../src/client/app/ComponentSample.tsx)、[场景示意](../src/shared/draftSceneExamples.ts) | 在预览副本里填入场景示意或组件内置样例。动态排名、区间折线和组合图使用相应变体的样例。沿用“效果示意”标记，不把临时数据写入实际数据源。 |
| 避免样式失真 | [多值柱图](../src/client/components/charts/bar.tsx)、[系列颜色](../src/client/components/charts/echarts/cartesianOptions.ts)、[桑基布局](../src/client/components/charts/hierarchy/sankeyLayout.ts) | 拆开多值列，保留含逗号的真实列名。多系列颜色按图例区分。没有根节点的流向图先锚定首节点，再交给已有循环流向绘制逻辑。 |

仅看布局时，首稿不必依赖全量组件知识建设。模板、已有版本、用户给出数据集或指定映射时仍走原校验。陌生题材可能显示“类别 A”等中性标签。特定人名、顺序、指标要求仍要保留，缺少依据时不能将通用样例当作业务结论。

## 开源项目具体借到哪一步

| 项目和固定源码 | 查到的机制 | 对数图的决定 |
| --- | --- | --- |
| [Quanthea 一级目录](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/catalogue.ts#L87-L101)、[配方结构](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/recipe.ts#L57-L89)、[变体应用](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/fill.ts#L54-L66) | 目录只给用途、形态和变体名。配方另含角色、样例、配置和易错点。程序先拒绝未知变体，再把变体差异应用到默认配置。 | 复用数图现成的组件注册表和变体样例。样式稿让模型先选组件与变体。目录工具当前仍会返回候选明细，精简摘要和批量按需展开留作性能改进。 |
| [Quanthea 推断与检查](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/roles.ts#L69-L132)、[柱图](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/comparison/bar.ts#L10-L59) | 先保留已指定的字段，按类型推断空缺角色，可接多列。检查缺列和类型。 | 直接运行两个原函数，六组字段输入中，能区分漏列和列类型错误。加入“报销笔数”后，默认多值角色会连同两列金额一起接收，显式给定两列可避免。单位和口径仍归业务阶段。 |
| [AVA 选型](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/visualization/advisor.ts#L47-L91)、[推荐入口](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/ava.ts#L395-L408)、[配置生成](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/visualization/generator.ts#L61-L106) | 入口检查有无数据，先给模型字段特征选图，之后把数据与图表约束用于生成配置，最后按结构解析。 | 借用选图适用边界。数图首稿允许没有数据，直接用本地样例，省去逐张生成配置的模型请求。 |
| [DataRoom 组件服务](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/java/com/gccloud/gcpaas/dataroom/core/mcp/ChartComponentMcpToolService.java#L41-L64)、[页面流程](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/agent-workspace/skills/page-designer/SKILL.md#L51-L111) | 组件概要、初始化字段、绑定信息分开取，已有页面先读取再改。 | 复用数图默认配置。真实绑定留在画布。不移植其网格尺寸或[整页覆盖接口](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/java/com/gccloud/gcpaas/dataroom/core/page/PageController.java#L339-L355)。 |
| [json-render 结构检查](https://github.com/vercel-labs/json-render/blob/e1b75b699bb2bbb98c320a7a7418df0c9f2b5724/packages/core/src/spec-validator.ts#L21-L100)和[编辑协议](https://github.com/vercel-labs/json-render/blob/e1b75b699bb2bbb98c320a7a7418df0c9f2b5724/packages/core/src/edit-modes.ts#L6-L35) | 检查根和引用，孤立元素检查可选。支持只描述局部改动。 | 保留数图现有版本和卡片标识。结构正确、组件能绘制、数据能复算分开检验。只换一张图时保护其他区域。 |
| [Mokkup 公开操作说明](https://www.mokkup.ai/help/article/getting-started-with-mokkup-ai/) | 先生成布局，能继续对话精调，布局评审有独立入口。 | 只参考产品交互，未取得内部实现。用户看完再决定要细化哪一区。 |

## 本地复现与优先级

10 条检索输入针对已知易混表达，使用默认 12 个名额。原话不附目的时，目标项进入前 12 的数量从 2 条变为 10 条。指定目的后从 8 条变为 10 条。这些题直接指导了修订，仅作回归。指定名称“分组柱状图”一直能找对，而业务说法“并排比较各部门交通和住宿两项金额”原先排在第 19。改前只替换使用条件、限制和备选文字，10 条的候选顺序均不变。因此本次同时补检索入口。模型仍可以不查目录，不能据此推断整页成功率。

另用 40 组人工构造的工具入参检查保存、重开、预览绑定和组件准备结果，包含有意提供的异常输入。改前 36 组能重开，其中一组在准备图形时抛错。改后这 36 组均能完成准备。其他四组分别涉及直接将分组比率拼饼、分母为零、重复分箱和明细缺少示例。该组数据只用于定位边界。

| 复现 | 结果和处理 | 后续落点 |
| --- | --- | --- |
| 两部门交通和住宿金额分别为 1、3 与 2、2 | 改前两列合为一个列名，合计为 0。改后合计 8，百分比为 25/75 和 50/50，与长表和已有转表方式一致 | 已纳入[回归测试](../tests/draft-composition.test.mjs) |
| 甲到乙再回甲 | 原先重开后在布局时出错，现能准备两条流向。审批退回仍优先流程图 | 已修复布局。参考[Quanthea 对回路的替代建议](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/flow/sankey.ts#L10-L18) |
| 明确要排名和月趋势两张图，只提交排名 | 该工具入参仍能保存一张。首稿应提示缺少的区域，保留已画出的内容。分步创建时允许区域待补 | **下一项优先**。在[区域计划](../src/shared/draftRegions.ts)记录原话中的必答项，用[保存入口](../src/host/session-workbench.ts)区分已展示、用户暂缓和漏项 |
| 用户要前两名，卡名只写“费用排名” | 合计后保留四行。标题写“前2名”保留两行，“前2个月”也可能误截取 | 精调时在[工具参数](../src/host/workbench-tool-schema.ts)单列排序和条数，由[聚合逻辑](../src/host/draft-aggregation.ts)执行。参考[排名配方](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/comparison/ranked-bar.ts#L10-L38) |
| 各部门独立比率、频数表或漏斗环节逆增 | 比率直接给数时有机会被拼成饼。字段名从“寿命区间”换成“寿命档位”可能重复分箱。漏斗会按值重排，掩盖同批人数逆增 | 业务示意阶段在[示例校验](../src/shared/draftExamples.ts)和[聚合](../src/host/draft-aggregation.ts)检查分母、记录粒度和阶段顺序。参考[直方图](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/distribution/histogram.ts#L10-L20)、[漏斗](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/flow/funnel.ts#L10-L42) |
| 明细含合计行、重复分类与系列、未识别省份 | 3、5 和合计 8 会再相加为 16。同一分类同系列多条会被覆盖。地图会把未知省名列入 skipped | 在[同源校验](../src/host/draft-consistency.ts)区分明细与汇总，明确聚合粒度，画布绑定前核对未映射地区 |
| 组织汇报成环与相互依赖 | 两个节点互为上级仍可保存。依赖图也可保留回路 | 在[关系校验](../src/shared/draftRelations.ts)按类型区分单上级树、无环依赖和允许退回的流程图 |

### 复核边界

项目下运行 `npm run build`、`node tests/draft-matrix.mjs --replay` 和 `npm test`。浏览器测试通过环境变量 `ZX_EDITOR_CHROMIUM` 指向已有 Chrome。本地另在桌面仓库的 `dist/chart-source-audit-20261212` 留存 `inspect-draft.mjs`、`findings-before.json`、`findings.json`、`role-check.mjs` 和 `style-check.mjs`。该目录属于可清理的验证资料。检查只使用虚构输入，未接数据、未调用付费模型，未安装新版客户端。源码对照、Quanthea 字段函数和智询插件本地回放分别计证。
