# 数图画布对标与技术取舍

2026-12-12 · 对照数图工作台 1.8.90 · [开发计划](CANVAS-PLAN.md) · [工程设计](CANVAS-DEVELOPMENT.md) · [验收](CANVAS-ACCEPTANCE.md)

**本期假定数据集已经存在。** 用同一任务比较各方案。用户在四炉对比图上说「改成按气泡率排名，点炉号看批次，其他保留」，再问「为什么是 3%」，最后手动调整表格并要求「只恢复之前的颜色」。最有价值的能力是识别修改范围、复算指标、配置联动，以及保留后来发生的手工修改。

## 一次对话需要哪些能力

| 环节 | 可核实的做法 | 智询采用的机制 | 本期取舍与验收 |
|---|---|---|---|
| 理解数据 | AVA 的 [schema、profile 和 API](https://ava.antv.antgroup.com/documentation/reference/api/)区分字段结构、统计特征和业务定义。[语义说明](https://ava.antv.antgroup.com/documentation/data/semantic/)涵盖行粒度、维度和可复用度量，切换来源会清除定义 | 数据集保存业务定义和版本。点选卡片才补充相关字段的单位、空值和分类数 | 不将 SDK 实例当持久化存储。切版本后按原定义重验，见 D1、D3 |
| 将问题变成分析 | AVA 的 [translate、query、suggest](https://ava.antv.antgroup.com/documentation/analysis/overview/)分离翻译、执行和后续建议。模型生成的别名可能变化，结果也可能被截断 | 模型只选择数据集中的维度、指标、筛选和排序。程序按稳定标识执行，回传完整性 | 不接受自由查询文本。截断明细不得当作总体，见 D2、Q1 |
| 选图 | [AVA recommend](https://ava.antv.antgroup.com/documentation/visualization/overview/)可单独接收问题和数据，返回图型及 GPT-Vis 配置。无合适结果时可返回空 | 用统计目标和字段条件筛选本地组件，检查用户要求的图型是否会误导 | 不逐卡发送明细，也不替换现有 ECharts 渲染。独立比率不能解释为扇区份额，见 D2、E3 |
| 数据集与组件 | [DataRoom 数据集规范](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/agent-workspace/skills/dataset/SKILL.md)用编码执行数据集，输出字段对应组件槽位，参数可来自全局变量。文档也指出部分失败可能表现为空数组 | 图和表分别声明所需角色，共用一份带版本的数据集。执行状态区分成功无记录、缺字段和失败 | 不把底层来源类型写进新组件。字段缺失时保留图位，见 D1、D3 |
| 指标复用 | [Quanthea 查询构建器和保存查询](https://github.com/jboix/quanthea/blob/main/docs/guide/queries-and-charts.md)将分析需求变为有类型的参数，允许复用已试跑的查询 | 气泡率对应固定指标，按炉号或批次分组。模型负责理解「哪个炉问题大」，分歧在数量与比率时再问 | 优先复用已有计算函数，补齐分子分母分别汇总。无需引入整套查询服务，见 D2、E2 |
| 精确编辑 | [Quick BI 小Q](https://help.aliyun.com/zh/quick-bi/user-guide/user-guide-for-bi-copilot/)分别支持改图型、标题、聚合、排序和美化。[数据集替换](https://help.aliyun.com/zh/quick-bi/user-guide/switch-datasets)区分整页与单组件 | 用户说「改标题」只改标题，说「换统计方式」才改指标。单卡、选区、整页共享操作 | 目标含糊再让用户点选。不能更改未授权的其他卡片，见 E1、E2 |
| 组织动作 | [json-render 仪表板示例](https://github.com/vercel-labs/json-render/blob/main/examples/dashboard/README.md)限定组件目录和具名操作。[DataRoom 页面设计](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/agent-workspace/skills/page-designer/SKILL.md)按需取组件完整配置 | 复用智询注册目录、字段角色和属性 Schema。一次指令可含多个受限动作，程序检查组合结果 | 不让模型输出整页替换文档。结构校验后还要核数和检查实际显示，见 E3、F1 |
| 直接优化 | [Mokkup 连续编辑](https://www.mokkup.ai/help/article/getting-started-with-mokkup-ai/)能换图、调整分区和重点。[评审](https://www.mokkup.ai/help/article/how-to-review-wireframes-with-mokkup-ai/)可逐条接受建议 | 「优化一下」直接在画布呈现效果，「哪里有问题」只回答。复杂方案可逐条选择互不依赖的建议 | 点选一项只改该项。依赖同一数据变更的操作一起验证，见 E4 |
| 连续协作 | [Genie Code](https://docs.databricks.com/aws/en/dashboards/manage/dashboard-agent)保留资源上下文、支持看板改版和撤销。[Quanthea](https://github.com/jboix/quanthea/blob/main/docs/guide/dashboards.md)支持同线程修订、试运行查询及固定前检查 | 锁定每轮目标，允许下一轮继续指代，人工拖动和 AI 共用历史。修改计算前试算 | 只读追问不改变作品。旧回答不覆盖新改动，见 E1、E5、F1 |
| 联动 | [Power BI](https://learn.microsoft.com/en-us/power-bi/create-reports/service-reports-visual-interactions)按目标图决定交互。[Tableau](https://help.tableau.com/current/pro/desktop/en-us/actions_filter.htm)定义触发、传值字段和清除行为 | 让用户看到「点炉号 → 筛选批次表」，可当场点选验证，清除后恢复基础过滤 | 同一数据集不自动全页联动。筛选不改变对比图分母，见 I1 |
| 主动建议 | [MEDLEY](https://www.tableau.com/research/publications/medley-intent-based-recommendations-support-dashboard-composition)按意图推荐成组视图和筛选控件。[MultiVision](https://www.microsoft.com/en-us/research/publication/multivision-designing-analytical-dashboards-with-deep-learning-based-recommendation/)研究多图组合推荐 | 发现「有排名、无批次核查」时建议补明细，已有等价明细时优先建议联动 | 仅借鉴研究思路，不训练模型，不因同标题就删图。见 E4 |

## 同一条指令如何组合这些机制

| 用户原话 | 可借鉴的部分 | 智询须自行保证的结果 |
|---|---|---|
| 「把这张图改得更容易看出哪台炉最差」 | AVA 判断比较任务，Quanthea 复用已定义指标，Quick BI 拆分排序与图型操作 | 已选气泡率就沿用。未确认时在「气泡件数」和「气泡率」中点选。试算后在原位置改，明细和其他卡片不动 |
| 「选炉号能看明细就好了」 | MEDLEY 提供组合思路，DataRoom 提供字段角色，Tableau 提供联动规则 | 先找已有明细，缺少才提议新建。传递炉号标识，清除时保留原日期，真正点一次验证 |
| 「有点挤，帮我优化，下面这张别动」 | Mokkup 提供逐项建议，Genie Code 提供画布内修改和撤销 | 宿主主题、窄窗、图例及实际卡片边界由智询验收。受保护卡片不得被移动或遮挡，见 V1 |

## AVA 的复用边界

首期保留智询原生工具、会话、版本存储、组件库和渲染器。数据集提供确定的口径，模型在已有字段和指标中选择。AVA 官方指出语义定义指导生成查询，结构合法仍不能证明业务结果正确。对智询而言，已确认的公式必须在无模型时独立运行。

| 候选能力 | 目前证据 | 采用条件 |
|---|---|---|
| 字段分析 | 官方提供结构和统计特征接口。工作台已有字段角色和本地表格校验 | 先对同一份含空值、重复编号和数值文本的数据比较类型推断。仅在减少错误、兼容离线安装且无额外明细外发时考虑接入 SDK |
| 图型建议 | [项目已有对照](PRODUCT-EVIDENCE.md)复现过 AVA 选型提示，未运行完整 SDK。9 道常规题结果可用，省域、分支流程和组织层级有覆盖缺口 | 同题比较本地推荐和候选实现，记录正确目标、可绑定性、耗时、模型调用及失败回退。无有效推荐时保留原图 |
| 数据问答 | AVA 可分开生成、执行与解释。[Quanthea 查询模式](https://github.com/jboix/quanthea/blob/main/docs/guide/queries-and-charts.md)提供受限构建方式 | 先实现本地指标查询与明细溯源。已注册指标须与人工复算一致，模型不可自行改写分母 |
| 视觉评审 | 公开产品证明有评审入口，未公开完整评分算法 | 先用实际卡片边界、标签裁切、图例遮挡、重复分析目标做检查，再让模型解释、排序和提出修改 |

## 证据边界

本表比较官方说明、指定提交的操作规范和本地源码。产品演示不证明其内部实现，研究结果不代替智询验收。未部署竞品，没有新增依赖或复制第三方源码。若后续决定引入库，再核对具体版本、许可证、模型数据流和离线包体。逐项判断以[同一组验收用例](CANVAS-ACCEPTANCE.md)为准。
