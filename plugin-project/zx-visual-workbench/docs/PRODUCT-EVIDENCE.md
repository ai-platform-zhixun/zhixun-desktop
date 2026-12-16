# 数图工作台重构证据与设计取舍

**核对日期 2026-12-12**　[产品方案](PRODUCT-DESIGN.md) · [草稿交互](DRAFT-DESIGN.md) · [选图与组合](DRAFT-SELECTION.md) · [实施与验收](PRODUCT-BACKLOG.md)

最值得保留的是用户在评审中可以直接改动的业务草稿。整页先明确要回答的问题，再为每个问题选一组有分工的视图，最后验证每张图的口径和阅读效果。业务示意记录让没有数据源的用户也能进入这个过程。

## 1. 建设范围与证据对照

前十一项覆盖产品和技术参考清单。后三项补齐看板从可讨论到可交付的要求。各行说明设计决策及验收方法，未标成智询已交付能力。

| 序号 | 智询建设内容 | 主要参考 | 采纳方式与验收信号 |
| --- | --- | --- | --- |
| 01 | 整体产品体验 | Mokkup | 输入想法后看到可继续改的业务组件。评审中改一处，进画布仍是同一作品 |
| 02 | 草稿欢迎页 | Quanthea | 新建即进入草稿空态。首次发送原地展开，大纲、预览、会话共用上下文 |
| 03 | 渐进式追问 | Quanthea、DataRoom、Gamma | 会话内点选或补充，已确认的不重复问。清楚的需求能直接出稿 |
| 04 | 设计大纲与确认 | Quanthea、小Q报告 | 大纲显示真实业务问题和待定项，选区关联草稿。整体变更先显示影响，单图简化流程 |
| 05 | 组件注册与配置规范 | DataRoom | 一份目录提供适用条件、变体、字段和尺寸。新图通过登记和测试即可参与通用操作 |
| 06 | 智能图表推荐 | AntV AVA | 用业务意图与数据特征筛选候选。保留地图、关系、流程等智询能力，允许无图或表格答案 |
| 07 | 结构化草稿生成 | json-render | 模型描述业务对象，程序校验和渲染注册组件。流式半成品不能成为已保存版本 |
| 08 | 局部修改与版本管理 | Quanthea、json-render | 按对象标识提交差异，保存失败保留旧版。撤销、比较和重开有版本依据 |
| 09 | 业务示意数据生成 | 智询自主建设，参考 Mokkup、ClickUp | 同口径共享一组示意记录，数字可复算。草稿 JSON 内嵌，换图不漂移 |
| 10 | 多组件组合推荐 | 智询自主建设，参考 MEDLEY、MultiVision | 以要回答的问题评价整组，保留互补视角，去掉没有新信息的卡片 |
| 11 | 业务区域渐进式完善 | 智询自主建设，参考 MEDLEY、Quanthea | 允许先做一个区域，也能一次说明多区。修改目标区时保护其余内容和已确认口径 |
| 12 | 字段与分析调整 | 小Q搭建 | 区分改名、换指标、改聚合、加参照和换图。每种改法只影响所需对象 |
| 13 | 整页评审 | Mokkup、Quanthea | 自动查错，按需给设计建议。指出位置、原因和改动，用户能逐项采用或忽略 |
| 14 | 画布真实数据交接 | Mokkup、小Q搭建、Power BI | 交接字段角色、公式、依赖和版式。真实字段不匹配时明确标出，示例结论不得发布 |

## 2. 产品案例能支持哪些判断

**证据口径。** 客户证言来自厂商公开页面，说明有人这样使用。官方演示说明产品提供的操作，研究原型提供可检验的设计思路。下文的源码检查以固定提交为准，未部署第三方系统。没有独立核验厂商的效率、转化率或用户规模，不能据此推断智询的准确率。

### Mokkup AI 与现场评审

- **客户使用。** Mokkup 在 [Customer stories](https://www.mokkup.ai/) 中刊载企业应用高级经理 Trevor Clinard 的反馈。团队能在会议中改看板草图，随后开始制作报表。对智询，评审时换指标、换图、补一句说明和退回上一版都要足够快。该证言没有单独评估 AI。
- **销售看板示范。** 厂商在[同题演示](https://www.mokkup.ai/blogs/chatgpt-bi-dashboard-wireframing/)中展示了筛选、带参照的指标、区域收入比较、经常性收入趋势、销售阶段转化和交易明细。它们分别支持限定范围、判断表现、寻找差异、看变化、查漏损和查单据。原题已经指定多项结构，不能据此宣称模型能从模糊主题推断出整套需求。
- **交互与交接。** [对话生成与修改](https://www.mokkup.ai/help/article/getting-started-with-mokkup-ai/)支持换图、移动分区和调整重点。[当前页评审](https://www.mokkup.ai/help/article/how-to-review-wireframes-with-mokkup-ai/)给出层次、分组和平衡建议，保留原稿。[Power BI 交接指南](https://www.mokkup.ai/help/article/powerbi-export-guide/)要求替换占位数据后复查映射和关系。智询在同一作品内完成交接，无需先导出再重画。

### Quick BI 的搭建、分析与交付

- **客户使用。** [阿里云客户案例的文娱传媒部分](https://www.aliyun.com/product/quick-bi)记录了 KTV 门店在清洗并接入数据后对话搭报表、嵌入业务系统的做法。这支持将制作与阅读分开，不能证明无数据首稿的质量。
- **小Q搭建。** [销售部门展示案例](https://help.aliyun.com/zh/quick-bi/user-guide/intelligent-assistant-of-quick-bi)把自动成报表、同环比、极值提示和统一品牌分开处理。[官方操作示例](https://help.aliyun.com/zh/quick-bi/user-guide/user-guide-for-bi-copilot/)从选数据集、推荐问题、汇总各区域商机开始，后续可以改聚合、排序、字段名和组合图某个系列。智询在草稿里先依据业务语义与示例推荐下一问，在画布里才依据真实字段修订。
- **小Q报告。** [分析大纲流程](https://help.aliyun.com/zh/quick-bi/user-guide/intelligent-analysis/)允许应用、弃用、重新生成和固定大纲，再按大纲填充内容。这是报告创作能力。智询将它转为可选择的业务区域大纲，左侧位置与状态由智询设计。

### 可选引导和数据切换

[Gamma 的 Plan 与 Express](https://help.gamma.app/en/articles/15002203-how-do-i-create-with-agent-in-gamma)支持引导、代选和快速生成。[Databricks Genie Code](https://docs.databricks.com/aws/en/dashboards/manage/dashboard-agent)在复杂任务中可先澄清和列计划。[ClickUp Artifacts](https://help.clickup.com/hc/en-us/articles/40440126306199-Create-custom-apps-dashboards-prototypes-and-other-Artifacts)在模板流程找不到匹配列表时可显示示例并切换到真实列表。[Power BI Copilot](https://learn.microsoft.com/en-us/power-bi/create-reports/copilot-create-reports)则依赖可用的语义模型。智询分别处理引导程度、内容详略和数据状态，任何单一模式都不同时决定这三项。

### 多图组合的研究依据

[Tableau 的 MEDLEY 研究](https://www.tableau.com/research/publications/medley-intent-based-recommendations-support-dashboard-composition)评估了 13 名参与者在明确及开放任务中的操作。其[零售演示](https://www.tableau.com/blog/supporting-dashboard-composition-through-intent-based-recommendations)先选销售指标和地图，再切到利润年度变化，加入利润变化地图、差额条形图和年份选择器。值得借鉴的是用户可以从同一问题下的多种视图中选取需要的部分，并继续调整联动。

[Microsoft Research 的 MultiVision](https://www.microsoft.com/en-us/research/publication/multivision-designing-analytical-dashboards-with-deep-learning-based-recommendation/)研究基于已有表格和可选字段推荐多图，使用历史制作记录离线学习。两项研究都以已有数据为起点。智询无数据阶段还要验证模型拆分业务问题的能力，并保证推荐不会被随机构造的假数据左右。首版无需训练专用模型或采集用户会话。

## 3. 开源项目的具体实现与限制

### DataRoom · [Apache 2.0](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/LICENSE)

[默认系统提示词](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/agent-workspace/SysPrompt.md#L5-L55)列出页面、内容、数据来源、主题、布局、尺寸和交互等考虑项，建议静态 JSON 和带理由的选择题。[页面设计流程](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/agent-workspace/skills/page-designer/SKILL.md#L38-L120)先读页面和组件概要，再按需获取字段。[通用组件服务](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/java/com/gccloud/gcpaas/dataroom/core/mcp/ChartComponentMcpToolService.java#L41-L62)和[柱状图定义](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/mcp/component-configs/DrBarChart.config.json#L1-L40)可核对目录与默认尺寸的分工。

采纳按需读取和统一配置。该提示词要求创建前确认，未指定数量时要求推荐至少 20 个组件。智询按问题覆盖和可读性决定数量。[更新接口](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/java/com/gccloud/gcpaas/dataroom/core/page/PageController.java#L339-L357)整体替换设计配置，调用更新后未检查返回值便返回成功。智询需要校验同一作品的版本提交结果，不能把工具调用结束当作保存凭据。

### Quanthea · [MIT](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/LICENSE)

[产品流程与截图](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/docs/guide/dashboards.md#L1-L88)展示居中起步、会话选项、计划、草稿与版本对比。[问题卡](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/apps/web/src/features/thread/ask-card.tsx)支持单选和多选，[计划差异](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/apps/web/src/features/thread/plan-changes.ts)把新增、修改、删除和不变内容分开。[修改逻辑](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/apps/server/src/dashboards/panels/edit.ts#L118-L174)支持指定替换对象，也按标题补匹配。[版本逻辑](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/apps/server/src/dashboards/versions.ts)把撤销产生的结果另存为版本。

智询用稳定标识确定目标，同名时在会话中选取。其[规划提示词](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/apps/server/src/agent/prompt-text.ts#L25-L48)限定了问题次数和面板数量，且依赖真实数据源。智询按尚未解决的业务分歧决定追问，保留单图、局部草稿和示意数据路径。

### AntV AVA · [MIT](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/LICENSE)

核对的是 [@antv/ava 4.0.7](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/package.json#L1-L6)。[推荐入口](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/ava.ts#L395-L409)先检查数据，缺少数据时返回空。对有数据且选出类型的路径，[选型](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/visualization/advisor.ts#L32-L132)和[生成配置](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/visualization/generator.ts#L57-L100)先后请求模型，后者会把数据和配置约束放进提示词。它不是离线、零调用的评分函数。不能将每张图直接串接两次模型请求作为快速首稿的默认路径。

[类型定义](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/visualization/vis.ts)与[字段说明](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/skills/ava/references/visualization.md#L5-L35)列出 19 种表达（含 `table`）和额外的 `summary`。可借鉴分类基数、时序、正负、分布粒度及字段角色判断。该列表没有中国地图、组织树、一般关系网络、甘特图和带分支的业务流程图。[官方推荐与渲染说明](https://ava.antv.vision/zh/documentation/visualization/overview/)支持把两者分开。智询先复用判断方法，保留本地渲染。实际引入库须单独比较覆盖、时延、数据传递和依赖成本。

### Vercel json-render · [Apache 2.0](https://github.com/vercel-labs/json-render/blob/e1b75b699bb2bbb98c320a7a7418df0c9f2b5724/LICENSE)

[仪表盘示例](https://github.com/vercel-labs/json-render/blob/e1b75b699bb2bbb98c320a7a7418df0c9f2b5724/examples/dashboard/README.md#L1-L12)用组件目录约束模型，流式构建单个组件，支持重新排序和追问修改。[组件目录](https://github.com/vercel-labs/json-render/blob/e1b75b699bb2bbb98c320a7a7418df0c9f2b5724/examples/dashboard/lib/render/catalog.ts)、[编辑模式](https://github.com/vercel-labs/json-render/blob/e1b75b699bb2bbb98c320a7a7418df0c9f2b5724/packages/core/src/edit-modes.ts#L1-L35)和[结构检查](https://github.com/vercel-labs/json-render/blob/e1b75b699bb2bbb98c320a7a7418df0c9f2b5724/packages/core/src/spec-validator.ts#L57-L100)分别处理可用能力、局部差异和结构完整性。示例使用数据库。智询只借鉴描述与局部更新机制，保留现有 JSON 版本存储，并独立校验统计含义。

## 4. 智询本地证据

### 单句包含两个目标时，候选会受语序影响

2026-12-12 使用 Node 24.22.2 直接运行[用途推断与候选排序](../src/shared/draftComponentGuidance.ts)。本地构建目录 `dist/assets/component-catalog.json` 的 SHA-256 前 12 位为 `22253A329C59`，源码为 `250F97778251`。101 个组件经[业务范围过滤](../src/shared/workbenchScope.ts)剩 99 个。按[草稿目录工具](../src/host/session-tools.ts)的默认顺序，计入变体，截取前 12 项后检查组件标识。没有启动客户端或调用模型。

复查时将 A 和 B 用「，还要」连接，各测两种语序。对照组人工按原分句独立检索，各取前六项并合并，总预算相同。表中「仅 A」表示两个指定参考组件中只找回 A 对应的一个。参考组件用于诊断检索遗漏，不能当作唯一正确图型。

| A | B | 检查的组件 A / B | A 在前 | B 在前 | 分开检索 |
| --- | --- | --- | --- | --- | --- |
| 国内出差目的地分布 | 部门排名 | `chart.map` / `chart.bar` | 仅 A | 仅 B | 均有 |
| 比较各仓的逾期件数 | 每月趋势 | `chart.bar` / `chart.line` | 仅 A | 仅 B | 均有 |
| 各培训环节转化 | 报名渠道构成 | `chart.funnel` / `chart.pie` | 仅 A | 均有 | 均有 |
| 客诉类型占比 | 投诉明细 | `chart.pie` / `ui.table` | 仅 A | 仅 B | 均有 |
| 车间能耗趋势 | 班组排名 | `chart.line` / `chart.bar` | 仅 A | 仅 B | 均有 |
| 各省退货量 | 退货原因构成 | `chart.map` / `chart.pie` | 仅 A | 仅 B | 均有 |
| 订单明细 | 门店排名 | `ui.table` / `chart.bar` | 仅 A | 仅 B | 均有 |
| 各省网点分布 | 每月开店趋势 | `chart.map` / `chart.line` | 仅 A | 仅 B | 均有 |

整句两项同时命中 **1/16**，取全部匹配仍为 **1/16**。人工拆分后 **8/8 组**都找回两项，对应两种语序共 **16/16**。当前用途推断只返回首次命中的一种用途，整句又难以完整匹配组件描述，增加返回上限无济于事。另测「仓库之间的调拨走向，按吨数看从哪里到哪里」，整句零候选，显式指定关系用途后前 12 项内出现桑基图和普通关系图。还需判断流量与方向才能决定选哪种。

该结果衡量的是特定查询方式对候选范围的影响。人工拆分已提供目标边界，八组题也只覆盖部分用途。它不能说明模型会自行拆对，更不能推断整个产品的成功率。需要在全新需求上另测自动拆分、候选选择及最终图面。

### 历史模型验证的限制

同日已有的 MiMo v2.6 Flash 隔离验证记录位于桌面仓库本机构建目录 `dist/draft-core-v2-McZHkW/验证结论.md`。其中 7 个回归题、4 个新题，另有 1 个仅测追问的主题。模型生成后调用实际草稿函数，在隔离 JSON 存储中重开并静态渲染，未核对安装版客户端。

| 11 个成稿任务 | 直接生成 | 对其中 5 例复核一次后 |
| --- | ---: | ---: |
| 可保存、重开和渲染 | 8 | 10 |
| 示意数据或业务关系通过 | 7 | 8 |
| 通过当时全部自动检查 | 4 | 6 |
| 累计模型响应时间中位数 | 6.5 秒 | 8.7 秒 |

历史失败包括主地图被挪到明细下方、错误的平均值分母、示意数据未体现要求的名次差异，以及树节点字段映射错误。还有一题将可接受的柱图按唯一预设折线判错，一题自动通过但日期标签被截断。后续把业务适配、多图覆盖、视觉可读性、持久化分开评价。上述调试样本不进入独立盲测。

## 5. 开源做法的同题对照

**选型、数据和绘制各有独立的失败路径。** 维修站两张图都选得合理，按故障汇总是 154 次，按周汇总却是 671 次。拍卖行的草稿已有八件拍品的起拍价和成交价，预览仍只有空轴。两页都保存并重开成功。若只统计出稿或工具成功次数，这些问题都看不到。

### 哪些开源能力实际跑过

| 项目 | 本次核对或执行的部分 | 结果与限制 |
| --- | --- | --- |
| Quanthea | 用维修站草稿的两个卡片标识，执行固定提交中的 [changeRows 与 panelMarks](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/apps/web/src/features/thread/plan-changes.ts#L84-L150)。输入计划由人工指定 | 同名改右图、只留原柱图、新增说明、同时改删增四例，列表和卡片标记一致。传入过期目标时，列表报修改，两张卡都标为保留。同一目标既改又删时，列表给出两项，卡片只标删除。智询需在展示差异前检查版本、目标存在性和冲突。这两个反例仅针对展示函数，未测其服务端拦截 |
| json-render | 将卡片映射为一棵元素树，抽取 [validateSpec](https://github.com/vercel-labs/json-render/blob/e1b75b699bb2bbb98c320a7a7418df0c9f2b5724/packages/core/src/spec-validator.ts#L85-L196) 的结构校验逻辑执行。开启孤立元素检查，未用条件显示、重复项或组件目录验证 | 缺子节点和根标识无效都报错。孤立图只警告。维修站两版、苗圃、拍卖行四棵树都通过。结构有效无法证明合计、排名和可见图形正确 |
| AntV AVA | 复现上文提交的选型提示词、20 个类型说明和内存表字段描述，使用 MiMo v2.6 Flash。未安装完整库，未调用其配置生成或渲染 | 9 道常规题分别选出条形、折线、饼、散点、箱线、漏斗、桑基、直方和瀑布，均可用于目标判断。另三题要求的省域空间、条件流程、组织层级没有对应类型，依次返回条形、桑基和空。单次选型耗时中位数约 0.75 秒，不能当作成图时间 |
| DataRoom | 读[柱图配置](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/mcp/component-configs/DrBarChart.config.json#L1-L40)及上文通用工具，未部署服务 | 柱图文件列出 88 个字段。页面默认 16 × 5 网格，大屏 400 × 300 像素。目录先给能力摘要，选中后才取详细约束。智询尺寸由当前布局和组件规格换算，模型不直接照搬默认宽高 |

AVA 的[内存表字段提取](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/util/schema.ts#L35-L45)用首行键名列出字段，再从各行推断类型。选型提示中提到基数、负值等条件，字段说明本身未给出这些统计量。智询可以在本地计算分类数、空值、负值和时间连续性，另从业务定义读取分母、粒度、地理层级和是否可加。不能只凭两个数字字段就认定适合散点图。

这里验证的是特定代码和选择步骤。Mokkup 和小Q的公开案例用于确定体验目标，未与商业产品或四个开源项目的完整应用做同题盲测。

### 两种生成方式的实测

2026-12-12，使用同一 MiMo v2.6 Flash、相同的 12 个首稿请求和 2 个明确要求先问的问题。题目覆盖花市排序、烘焙趋势、民宿构成、维修站两种语序、巡诊、拍卖、寄售、合唱团、苗圃、修鞋说明、水站精简、托育方向和仓库分母。每题新会话，未把评分要求交给模型。

| 方式 | 12 题保存且重开 | 这 12 题的总请求数 | 总 token | 双方都保存的 9 题耗时中位数 |
| --- | ---: | ---: | ---: | ---: |
| 现有工作台会话工具，最多调用模型 4 次 | 12 | 17 | 139,397 | 9,639 毫秒 |
| 试验提示词，按行给出问题、表和视图，最多修复一次 | 9 | 14 | 52,221 | 4,805 毫秒 |

两条路径都经过插件执行、隔离 JSON 保存和重开。试验组借鉴上述做法，自行实现格式转换。它将目录摘要与选型条件一并送入模型。两组的上下文、输出上限和并发不同，耗时含后端处理，不含前端绘制或用户等待。这是一轮定位问题的对照，不能归因于某一个项目或推算上线提速。

试验组在可颂、民宿、水站三题多问了一轮。用户已经说「多少桶」，仍被要求选择桶或升。两道要求先问的题都未落稿。现有路径一题给出文字列表，一题在四次模型调用内反复查目录，未给出问题。试验路径两题都生成结构化选项，未验证客户端点击。应独立判断是否值得问、问题是否好选。不能靠提高追问频率解决理解问题。

### 同一批业务能否分维度对上

复核约定为每张报修单属于一个周次和一种故障，维修两图都取最近六周。每场巡诊只计入一个省和一个主责队。原话并未排除跨队合作，实际使用应显示统计约定，允许纠正。以下按画面顺序列两张图各自的合计，末列从现有稿做隔离试验。

| 任务 | 现有会话 | 试验提示词 | 共享示意记录后 |
| --- | ---: | ---: | ---: |
| 维修站先看故障、再看近六周走势 | 154 / 671 | 140 / 613 | 671 / 671，人工指定两图同范围 |
| 维修站先看近六周走势、再看故障 | 929 / 355 | 1,247 / 302 | 929 / 929 |
| 巡诊先看省份、再看队伍 | 262 / 155 | 90 / 78 | 262 / 262 |
| 追加对照，摄影节按渠道和季度看通票 | 12,000 / 12,000 | 未测 | 12,000 / 12,000 |

加入八个题目后，共有七个应共享统计范围的案例、四个应分开计算的案例。后者覆盖跨月售退票、来电量和满意率、人次与去重人数、全量与未处理子集。让模型看原话和已选视图，识别出 6/7 个应共享案例，4/4 个负例未合并。维修站正序被误判，理由是分组维度不同。只按两份自由文本描述完全相等来匹配，识别出 0/7 个正例。让模型直接规划来源分组，识别出 5/7 个正例，且有一题遗漏队伍维度。识别共享范围、保留用户全部目标、成功生成要分别计分。

隔离试验只处理两张正值汇总图。三题自动进入计算，一题人工指定同范围。另三题有额外明细或指标，未进入计算。试验按较大合计及相对权重分配虚构交叉计数，第一次计算改变了周次和排名顺序。修订后四题都重开核对了合计、类别顺序、相邻升降、最高项、组件配置和位置。这只能证明受限样本可以复算。正式方案从原始示意记录推导各图，禁止事后按大数配平、推断真实交叉关系或改写用户指定值。

现有路径有成功的同源案例。车队 35 行明细按司机和日期都能重算出 3,644 件，茶店 20 行按茶类和分店都能核对上 3,700 公斤。园区告警则按楼栋和班次都是 147 条，八行明细只加出 91 条，六个楼栋和三个班次逐项都不符，若为节选就必须标明范围。

还要核对数据能否展示用户要求的现象。苗圃要求发芽最多和发芽率最高属于不同树种，现有稿两项第一都是杉。试验稿的公式算出柏约 82.26%、松约 82.08%，说明文字却把松写成第一。明细须按组反算，结论须从最终数据取得。

### 保持草稿不变只切换绘制方式

用本地 Chromium 加载[草稿预览组件](../src/client/app/GalleryWorkPreview.tsx)，暗色，宽 1,120 像素。对照时使用同一份已存 JSON、相同视口与样式，隔离构建仅对受测组件跳过[统一渲染替换](../src/client/components/charts/echarts/registryRenderers.tsx)，调用仓库原有组件自身的绘制函数。没有改变正式客户端。

| 草稿 | 当前注册路径 | 组件自身绘制 | 后续检查 |
| --- | --- | --- | --- |
| 公益巡诊 | 图例有五档，省面全为底色 | 十个省出现五档分色，部分图例文字截断 | 比较[地图配置](../src/client/components/charts/echarts/specialOptions.ts)中的地理底图和数据区域。核对有值省份、图例及无数据区域 |
| 八件拍品 | 只有空轴 | 八个散点可见 | [数据准备](../src/client/components/charts/basic/scatter.tsx)过滤空系列名，[适配器](../src/client/components/charts/echarts/cartesianOptions.ts)只遍历系列名。未指定分组时需要默认系列，并显示轴含义和单位 |
| 寄售鉴定 | 六个节点高约 1.35 像素，三个边标签为 `undefined` | 六个节点高 38 像素，分支可读 | 检查[流程适配](../src/client/components/charts/echarts/processOptions.ts)的坐标缩放、方向配置和无文案连线。验证文字、箭头和分支 |

当前三例均被[预览检查](../src/client/app/draftPreviewLayout.ts)标成 `checked`。水站题还有一张「待绑定数据」空卡。图形存在、能读懂、业务正确、成功持久化需要不同的证据。切换绘制方式是定位手段，尚未验证交互、导出、主题、窄屏和性能，不能据此整批切换渲染器。

### 复核范围

本机实验目录为桌面仓库下的 `dist/draft-open-comparison-erju4T`，属于可清理的构建产物。`cases.json`、`transfer.json` 保存题目与约定，`protocol.md` 保存试验提示。`A`、`B` 为现有和试验方式，`av-*.json` 为选型记录，`C`、`D`、`E` 为口径判断，`G` 为四个受限复算结果。`quanthea-results.json`、`json-render-results.json` 记录源码版本、输入或检查结果。`browser.json` 和 `render-compare/measurements.json` 保存浏览器检查结果。输入均为虚构业务，未接真实数据源。以上调试题排除在[独立盲测](DRAFT-SELECTION.md#样本与放行条件)之外。

## 6. 草稿准确性修订与复验

2026-12-12 · 数图插件 1.8.71 · Node 24.22.2 · MiMo v2.6 Flash

保留欢迎页、草稿、画布精调和接数的路径。本轮只调整草稿生成和共用图表渲染。第 1 节中的产品参考仍按各自用途取舍。大纲编辑、任意区域独立重生成及自动绑定真实数据不在本次验收范围。

| 取舍 | 对应实现与验证 |
| --- | --- |
| 借鉴 Quanthea 的会话内确认 | [会话调度](../src/host/project-conversation-native.ts)在明确要求先选时只开放提问。点选后才按本轮权限继续。只讨论时不写入。覆盖工具暴露、用户选项、只讨论和版本保护 |
| 采用 DataRoom 的组件登记思路与 AVA 的选型分工 | [候选目录](../src/shared/draftComponentGuidance.ts)为多个用途分别留位，显式限定优先。目录收到自然语言用途时按问题检索。延续本地组件及模型决策，不引入另一套图表引擎 |
| 借鉴 json-render 的结构化约束 | [草稿参数](../src/host/workbench-tool-schema.ts)描述组件、数据集、映射与聚合。提交时校验所有计划保留的卡片。缺数据的辅助卡不能静默丢弃 |
| 业务示意数据由智询生成和复算 | [聚合](../src/host/draft-aggregation.ts)和[一致性校验](../src/host/draft-consistency.ts)支持交叉表展开、按维度复算、合计与分组对照。相关卡片共享记录。期间不同分表声明范围，独立指标不强制配平。示例随作品版本内嵌，不接真实库 |
| 直接验收图形 | [浏览器测试](../tests/echarts-library-browser.test.mjs)除组件样例外，还检查无分组及部分分组的散点、真实省面色阶、流程节点尺寸与方向。保留工具栏及深浅色切换 |

### 本轮测量

| 样本 | 观察结果 | 适用范围 |
| --- | --- | --- |
| [多用途检索](../tests/draft-composition.test.mjs) | 原 8 组交换语序，双目标进入前 12 个候选由 1/16 提升到 16/16。另加一组两种语序，共 18/18 | 只衡量目录候选，最终选型仍由模型决定 |
| 16 个真实请求 S | 15 份保存并重开，其中 7 份只调模型一次。16 次请求耗时中位数 10.56 秒。工厂产量题因映射引用了聚合前字段而失败 | 同一轮最多 4 次模型调用，计时至宿主处理结束。含调试题，未计客户端绘制 |
| 同一批参数离线回放 | 15 份通过首次提交，另 1 份使用第三次提交后通过。16 份均重开核对。维修按周及故障汇总均为 238 次，巡诊按省及队伍均为 87 场 | 使用原模型响应，不重新请求模型。水站题前两次有空指标卡，继续拒绝。工厂按季度产量与按车间报废件数分别保留 |
| 历史反例与对照 | 7 份不合格参数被拒绝，6 份正常参数保留。包括异名同指标、空卡片、错合计、不同期间售退票和报障总量与未处理量 | 仅覆盖已知反例。别名检查是提示重试的启发式判断。分母与最高项的约束依赖结构化声明 |
| 追加真实请求 T 和 U | 各 4 次都保存并重开，有重复题。海洋馆由 36.30 秒和多余明细变为 11.15 秒及两张图。快递与设备两题各用 31.10 和 26.51 秒，各图合计分别为 8317、662 | 有参数位置、统计范围、交叉表缺列及合计不符引起的重试。小样本单次计时不能证明稳定提速 |
| 预览与自动测试 | 16 份回放及 8 份追加输出各在 1120 像素深色、632 像素浅色下打开。48 次预览通过布局检查或自动重排，未捕获页面异常。插件测试 16 + 161 项通过，无跳过 | 使用 Chromium 加载实际草稿预览组件。未在安装版客户端验收。渲染正常无法证明业务判断全部正确 |

苗圃题的发芽粒数有两组并列第一，模型说明只提到其中一组。展示数据能复算，文字仍有遗漏。后续盲测应单列排名并列、分母、跨图合计和首张图可见时间。继续采用[独立样本与放行条件](DRAFT-SELECTION.md#样本与放行条件)。

复验使用本地缓存，在插件目录运行 `npm run build`、`npm test` 和 `npm run pack:release`。浏览器测试使用 `ZX_EDITOR_CHROMIUM` 指定已有 Chromium。工作区另有同时开发的组件，复验目录 `dist/draft-ready-1871` 以任务起点和本次代码组成。调试记录位于桌面仓库 `dist/draft-accuracy`，包含 S、T、U、replay.log、browser.json 和 browser-light.json。调试输出不进入 Git。
