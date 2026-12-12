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
