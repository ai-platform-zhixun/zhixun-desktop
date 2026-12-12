# 数图草稿功能与开源实现引入方案

范围从用户说出想法，到得到可继续修改、可重开的示意稿。用户可从一句话、模板、手选组件或已有草稿开始。全程无需连接数据。下文写的是拟引入的机制和验收场景。

## 先决定用户要怎么做

借 [Quanthea 的阶段指令](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/apps/server/src/agent/prompt-text.ts#L20-L45)，把提问、规划、生成和续改分开。每个阶段只提供这一步要用的操作。沿用智询原生会话，四条路径共享同一份业务设计信息。

| 用户怎么说 | 智询怎么响应 | 什么时候写草稿 |
| --- | --- | --- |
| “只画一张图，比较各部门本季度出差人次” | 直接生成一张比较图，排序和配色由系统推荐 | 图形、标题、示例通过检查后写入 |
| “做个公司出差看板” | 问最关心出行地点、人员频率、费用还是综合概览，允许自填。回答已经够用就画 | 只讨论或明确要求先选时不写入 |
| “想一步步做。先看国内目的地，部门这块等一下” | 列出可改的区域。先画国内目的地图，部门区只保留待办 | 只写已要求生成的内容，待办不保存成空卡 |
| “你来安排，做一页出差概览” | 自主推荐组合，简要列明采用的示意范围。遇到会改变业务结论的未决事项，先做不受影响的部分 | 组合检查通过后一次写入。涉及未确认定义的结论暂缓 |

**明确的需求优先。** 用户已手选的图、指定的文字和模板保留项进入计划。遇到“只要一张图”和“另加明细表”一类冲突，先解释取舍。用户说“先别画”时，即使已有完整计划也不执行。

## 逐项引入

| 数图功能 | 外部实现如何做 | 智询具体拿什么，如何改造 |
| --- | --- | --- |
| 渐进式确认 | Quanthea 的 [AskCard](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/apps/web/src/features/thread/ask-card.tsx#L45-L155) 支持单选、多选和已答状态。[DataRoom 页面流程](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/agent-workspace/skills/page-designer/SKILL.md#L8-L32)要求新建前澄清并确认方案 | 引入问题与答案的结构、等待和继续执行的顺序。每次只问影响判断的一件事。问题关联区域和发问时的版本。跳过不代表同意，旧选项不能改新稿。常规新建免去逐项审批 |
| 大纲与逐区制作 | Quanthea 的[计划卡](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/docs/guide/dashboards.md#L28-L46)先列内容，用户能够修改后再执行 | 把计划单位换成业务区域，每区记录要回答的问题、必含项、建议、未决项和依赖。一个区域可以有多张图。明确单图只在内部计划，复杂草稿才展开大纲 |
| 业务示意记录 | [DataRoom 系统提示](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/agent-workspace/SysPrompt.md#L30-L42)提供静态 JSON 示例选项。Quanthea 的[面板生成指令](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/apps/server/src/agent/prompt-text.ts#L43-L45)先考虑回答问题需要怎样的记录，再选图 | 借用先定义记录、再选表达的顺序。智询自己生成同源记录，声明每行含义、唯一编号、单位、范围和公式。分组、排名、比率和注释由程序计算。无记录来源的业务结论不能出现在示意稿中 |
| 选图与配置 | AVA 的[图型定义](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/visualization/vis.ts)列出用途、数据要求和限制，[推荐器](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/visualization/advisor.ts#L29-L90)结合用户问题和字段判断类型。DataRoom [先查组件列表、再取配置](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/agent-workspace/skills/page-designer/SKILL.md#L51-L100) | 将知识转成智询组件及变体的条件。每个目标保留一个候选位置，再补充备选。按选中组件批量读取字段、尺寸和交互。保留本地地图、组织树、流程和表格。避免每张图各自查目录、再分别请求模型 |
| 多图组合与布局 | [Mokkup](https://www.mokkup.ai/help/article/getting-started-with-mokkup-ai/)展示通过对话改分区、换图和评审布局。[MEDLEY](https://www.tableau.com/research/publications/medley-intent-based-recommendations-support-dashboard-composition)研究围绕意图选择互补视图 | 只取交互原则。先给每个必答问题安排可见内容。添加辅助图前写清它多回答哪个问题。明确要求查记录时配明细。模型给主次和相对位置，程序按实际空间排版 |
| 局部修改 | Quanthea 的[计划差异](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/apps/web/src/features/thread/plan-changes.ts#L84-L150)区分变动和保留项，[编辑逻辑](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/apps/server/src/dashboards/panels/edit.ts#L76-L174)检查目标。json-render 的[编辑模式](https://github.com/vercel-labs/json-render/blob/e1b75b699bb2bbb98c320a7a7418df0c9f2b5724/packages/core/src/edit-modes.ts#L121-L133)区分字段修改和结构调整 | 标题、排序等小改只发变更字段。增删区域或更换统计口径先算受影响的卡片。仅在影响超出指定范围或目标不明确时追问。提交时校验作品、基准版本、页面、区域和卡片标识 |
| 评审与保存 | json-render 的[结构验证](https://github.com/vercel-labs/json-render/blob/e1b75b699bb2bbb98c320a7a7418df0c9f2b5724/packages/core/src/spec-validator.ts)检查引用和孤立元素。Mokkup 提供独立的布局评审入口 | 保存前按原话核对必答项，再检查字段、计算和实际预览。能局部修复就只修相关项。失败保留旧版本。用户主动要求评审时只给建议，采纳后再改稿 |

## 先补哪些组件知识

**当前首稿范围**见[样式预览实施记录](DRAFT-STYLE-RESEARCH.md)。先用现有组件和场景样例画出可编辑的布局。下述出差人均口径、跨图复算用于业务精调，用户只想看样式时可以先出稿。

2026-12-12 本地盘点以工作台范围过滤后的注册目录为准。119 个组件已有选型说明，22 个组件登记了 67 个变体。按业务问题、适用条件、限制和示例四项中文文本完全相同分组，有 8 组共 69 个组件共用说明。这些是优先复核项，共用说明本身不等于选错。另有 329 个图表样例，样例数不能当成可自动出稿的图型数。目录变化后按实际 ID 重新核对。

| 来源 | 具体借鉴 | 智询怎么落地 |
| --- | --- | --- |
| [AVA 图型定义](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/visualization/vis.ts#L16-L44) | 用途、数据要求和不适用条件 | 把业务问题写成一句话，将可以由程序判断的限制用于校验 |
| [Quanthea 柱状图配方](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/comparison/bar.ts#L6-L60)和[一级目录](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/catalogue.ts) | 反例指向替代图型，变体各有适用条件和配置差异 | 先分清横向、分组、堆叠、百分比堆叠等用途。数量限制按实际渲染能力确定 |
| [DataRoom 组件目录](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/mcp/component-configs/index.json)和[配置明细](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/mcp/component-configs/DrBarChart.config.json) | 简短索引与详细配置分开读取 | 使用智询的字段、默认值、尺寸和交互，选中后按需读取 |
| [图表样例快照](../vendor/echarts-examples/README.md) | 同一图型有多种视觉表现 | 记录样例与组件、变体之间的对应关系，只补差异。换用业务示意数据验证后才可自动采用 |

编写时按[组件规范](COMPONENT-SPEC.md#草稿选型说明与样例)检查五项知识。使用时按[区域目标分步读取](DRAFT-SELECTION.md#按区域分步选图)。本轮不增加独立 AVA 请求，不建设上游自动同步服务。

## 一件作品，贯穿所有步骤

用户说“做一页出差分析，想知道这个季度国内都去了哪些省，还想比较各部门人均出差次数。一步一步来。”

1. **先展示能确定的部分。** 大纲列“国内目的地”和“部门人均次数”。前者允许多人多次，按出差人次分省。后者只问“人均按部门全员算，还是只算出过差的人？”“国内”先只约束目的地区，若用户希望整页统一范围，可一次修改。
2. **先把记录定义清楚。** 示例约定每行是一个人一次去往一个省的出差，记录出差编号、员工编号、部门、日期和省份。另备虚构部门人员名册，包含零出差员工。没有这份名册就无法按全员算。
3. **选择会改变结果。** 假设甲部全员 20 人、出差 5 人、共 20 人次；乙部全员 10 人、出差 8 人、共 24 人次。按全员，甲为 1 次、乙为 2.4 次，乙更高。按实际出差员工，甲为 4 次、乙为 3 次，甲更高。这个问题值得问，柱形颜色可以直接推荐。
4. **选完只更新关联区域。** 用户选全员，第二块按全员计算并写清分母。第一块地图的地点、数值和配色保持不变。用户说“改成只算实际出差的”，部门排名随之反转。其他区域保持原样，重开能看到最新选择。
5. **评审不越权。** 用户说“检查一下”时指出两种分母为什么会改变排名。没有新的修改要求就不生成新版本。

## 引入顺序

[查看六项实施计划和三次产品演示](superpowers/plans/2026-12-12-draft-generation.md) · [查看已复算的出差示意样本](superpowers/plans/2026-12-12-travel-example.json)

**先补选型说明，再接入问答与计划。** 执行[本轮清单](superpowers/plans/2026-12-12-draft-generation.md#本轮先做任务-4-的组件选型说明)，先用柱状图变体和关系类组件打通一条路径。提炼 Quanthea 的分阶段指令和计划差异，定义“直出、待答、只做局部、按推荐补齐”四种行为。保留一个原生会话，内部计划无需每轮交给用户审批。

**第二步完成示意稿。** 取 DataRoom 的静态示例和配置检索机制、AVA 的图型条件，由智询把业务问题、同源记录、图型和区域串在一起。一次提交可以包括多个区域，按业务依赖执行即可，无需逐区调用模型。

**第三步完成续改与复核。** 借 Quanthea 的目标定位和 json-render 的局部更新方式，演示上述分母切换。只有当用户看到排名准确反转、地图未发生变化、版本重开后仍正确，才算该功能交付。
