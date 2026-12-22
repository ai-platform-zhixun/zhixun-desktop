# 数图工作台组件盘点

按 1.1.0、1.2.2、1.3.0 的实际离线归档逐个比对组件 ID。三版均为 92 项，组件 ID 全部相同。1.2.2 将普通选型收进五个 Tab，1.3.0 沿用该目录。下表根据现有用途和入口说明取舍。

| 当前归属 | 组件库直接选用 | 组件库隐藏 | 编辑器布局入口 |
| --- | ---: | ---: | ---: |
| 图表 | 18 | 17 | 0 |
| 表格 | 5 | 0 | 0 |
| 指标 | 4 | 2 | 0 |
| 信息 | 4 | 25 | 0 |
| 筛选 | 6 | 4 | 0 |
| 布局 | 0 | 0 | 7 |
| 合计 | 37 | 48 | 7 |

## 组件库直接选用

| Tab | 名称和组件 ID | 保留在常用目录的用途 |
| --- | --- | --- |
| 图表 | 柱状图 · `chart.bar` | 比较不同分类的数值高低 |
| 图表 | 雷达图 · `chart.radar` | 比较多个对象的能力维度 |
| 图表 | 折线图 · `chart.line` | 观察按日期或顺序变化的趋势 |
| 图表 | K 线图 · `chart.candlestick` | 展示开盘、收盘和区间波动 |
| 图表 | 环形图 · `dsh-context.donut` | 看各分类在总体中所占的比例 |
| 图表 | 堆叠条形图 · `dsh-context.stacked-bar` | 比较各组的规模和内部构成 |
| 图表 | 矩形树图 · `chart.treemap` | 用面积展示多级分类的相对规模 |
| 图表 | 漏斗图 · `chart.funnel` | 查看从各环节到最终结果的转化 |
| 图表 | 散点图 · `chart.scatter` | 判断两个数值是否相关 |
| 图表 | 箱线图 · `chart.boxplot` | 比较分布范围、中位数和离群值 |
| 图表 | 热力图 · `chart.heatmap` | 查看两个维度交叉处的集中程度 |
| 图表 | 真实中国地图 · `chart.map` | 查看数据在各地理区域的分布 |
| 图表 | 业务流程图 · `process.flow-chart` | 描绘流程节点、分支和先后顺序 |
| 图表 | 组织架构树 · `process.org-tree` | 展示组织层级和上下级关系 |
| 图表 | 关系网络图 · `chart.graph` | 查看对象之间的连接和网络结构 |
| 图表 | 桑基图 · `chart.sankey` | 追踪流量或资源在节点之间的流向 |
| 图表 | 甘特图 · `process.gantt` | 按起止日期安排任务和里程碑 |
| 图表 | 事件时间轴 · `process.event-timeline` | 按时间顺序梳理关键事件 |
| 表格 | 标准数据表格 · `ui.table` | 逐行查阅完整记录 |
| 表格 | 可筛选表格 · `ui.filterable-table` | 按列筛选，定位需要的记录 |
| 表格 | 可排序表格 · `ui.sortable-table` | 按字段排序，快速比较记录 |
| 表格 | 排名列表 · `ui.rank-list` | 汇总排名靠前的项目 |
| 表格 | 明细列表 · `ui.detail-list` | 逐项展示一条记录的字段和值 |
| 指标 | 指标卡 · `ui.metric-card` | 突出一个核心数字和目标 |
| 指标 | 数据对比 · `ui.compare-panel` | 并排对照两组指标及其差异 |
| 指标 | 进度条 · `ui.progress-bar` | 展示任务或目标的完成进度 |
| 指标 | 仪表盘 · `chart.gauge` | 用量程判断当前指标所处的水平 |
| 信息 | 统计摘要卡 · `ui.summary-card` | 提炼一组数据的结论和要点 |
| 信息 | 员工信息控件 · `widget.employee-info` | 把人员信息和标签放入一张画像 |
| 信息 | 证据来源 · `ui.evidence` | 展示结论的证据及来源 |
| 信息 | 文件附件 · `ui.attachment` | 集中展示与结果有关的文件 |
| 筛选 | 下拉选择 · `ui.select` | 按一个分类筛选其他组件 |
| 筛选 | 多选筛选 · `ui.multi-select` | 用多个分类一起筛选 |
| 筛选 | 日期范围 · `ui.date-range` | 限定其他组件查看的日期范围 |
| 筛选 | 搜索框 · `ui.search` | 用关键词定位匹配的数据 |
| 筛选 | 点击下钻 · `ui.drill-down` | 从汇总层级逐级查看明细 |
| 筛选 | 图表联动面板 · `ui.chart-link` | 查看并清除当前联动条件 |

## 编辑器布局入口

七个容器用于组织画布中的其他组件。入口是画布工具栏「更多画布操作」里的「布局容器」。

- 标准卡片容器 · `ui.card-container`
- 多列布局容器 · `ui.columns-container`
- 网格布局容器 · `ui.grid-container`
- 分组容器 · `ui.group-container`
- 折叠面板 · `ui.collapse-panel`
- 标签页容器 · `ui.tabs-container`
- 弹出详情面板 · `ui.popup-panel`

## 在组件库隐藏

下列组件仍有注册实现，既有文档仍能按 ID 渲染。内置模板引用按当前模板文件记录。

| 分组与理由 | 名称和组件 ID | 内置模板引用 |
| --- | --- | --- |
| 同类呈现入口收拢。常用目录展示环形图、事件时间轴、组织架构图和关系网络图。这一组存在用途重叠，具体字段和交互仍各有差异。 | 饼图 · `chart.pie` | 员工画像工作台、智能会议工作台 |
| 同类呈现入口收拢 | 经历时间轴 · `process.timeline` | — |
| 同类呈现入口收拢 | 时间线图 · `dsh-context.timeline` | — |
| 同类呈现入口收拢 | 树图 · `chart.tree` | — |
| 同类呈现入口收拢 | 人员关系网络 · `process.relation-network` | — |
| 同类呈现入口收拢 | Agent 关系图 · `dsh-context.agent-graph` | — |
| 专业图表和专用图形。这批类型没有进入常用清单，仍注册在产品中。连线、数据血缘等用途独立，应作为进阶图形提供手动发现入口。 | 涟漪散点图 · `chart.effect-scatter` | — |
| 专业图表和专用图形 | 平行坐标图 · `chart.parallel` | — |
| 专业图表和专用图形 | 旭日图 · `chart.sunburst` | — |
| 专业图表和专用图形 | 路径流向图 · `chart.lines` | — |
| 专业图表和专用图形 | 主题河流图 · `chart.theme-river` | — |
| 专业图表和专用图形 | 象形柱图 · `chart.pictorial-bars` | — |
| 专业图表和专用图形 | 自定义系列图 · `chart.custom` | — |
| 专业图表和专用图形 | 项目协作关系图 · `process.collaboration-graph` | — |
| 专业图表和专用图形 | 泳道图 · `process.swimlane` | 研发项目管理工作台 |
| 专业图表和专用图形 | 任务依赖关系图 · `process.dependency-graph` | 研发项目管理工作台 |
| 专业图表和专用图形 | 数据血缘关系图 · `process.data-lineage` | — |
| 指标和展示基础件。上一版首屏优先完整指标或信息卡。这些基础件适合直接编排，需要给熟悉组件的用户保留手动入口。 | 数值展示 · `ui.number-display` | 智能会议工作台 |
| 指标和展示基础件 | 评分条 · `ui.rating-bar` | — |
| 指标和展示基础件 | 信息卡 · `ui.info-card` | — |
| 指标和展示基础件 | 标签 · `ui.tag` | 员工画像工作台、智能会议工作台、组织画像工作台 |
| 指标和展示基础件 | 图标 · `ui.icon` | — |
| 指标和展示基础件 | 头像 · `ui.avatar` | — |
| 指标和展示基础件 | 状态指示 · `ui.status-indicator` | 研发项目管理工作台 |
| 指标和展示基础件 | 分类列表 · `ui.category-list` | — |
| 随组件使用的显示与状态。图例、数据标签、加载、空态、错误、来源和更新时间通常跟随具体图表或页面。通用列表不需要逐一推荐。 | 图例 · `ui.legend` | — |
| 随组件使用的显示与状态 | 数据标签 · `ui.data-label` | — |
| 随组件使用的显示与状态 | 加载状态 · `ui.loading` | — |
| 随组件使用的显示与状态 | 空数据状态 · `ui.empty` | — |
| 随组件使用的显示与状态 | 错误提示 · `ui.error` | — |
| 随组件使用的显示与状态 | 数据来源标识 · `ui.data-source` | — |
| 随组件使用的显示与状态 | 更新时间标识 · `ui.updated-at` | — |
| 业务专用组件。按人才或组织任务使用。部分已有模板引用，额外保留可编辑的原组件 ID。 | 员工基本信息控件 · `widget.employee-basic` | — |
| 业务专用组件 | 经历时间轴控件 · `widget.employee-timeline` | 员工画像工作台 |
| 业务专用组件 | 能力评价控件 · `widget.employee-ability` | 员工画像工作台 |
| 业务专用组件 | 成果绩效控件 · `widget.employee-performance` | 员工画像工作台 |
| 业务专用组件 | 工作投入控件 · `widget.employee-engagement` | 员工画像工作台 |
| 业务专用组件 | 数据证据控件 · `widget.employee-evidence` | 员工画像工作台 |
| 业务专用组件 | 组织结构控件 · `widget.org-structure` | 组织画像工作台 |
| 业务专用组件 | 人员结构分析控件 · `widget.org-composition` | 组织画像工作台 |
| 业务专用组件 | 人才队伍分析控件 · `widget.org-talent` | 组织画像工作台 |
| 业务专用组件 | 干部队伍分析控件 · `widget.org-cadre` | — |
| 业务专用组件 | 组织效能分析控件 · `widget.org-efficiency` | 组织画像工作台 |
| 业务专用组件 | 组织风险分析控件 · `widget.org-risk` | 组织画像工作台 |
| 低层交互与辅助控件。排序、分页、提示通常跟随宿主组件，单选显示与已有的单字段筛选用途重叠。旧的具体交互仍保留。 | 单选切换 · `ui.radio-toggle` | — |
| 低层交互与辅助控件 | 排序控制 · `ui.sort-control` | — |
| 低层交互与辅助控件 | 分页 · `ui.pagination` | — |
| 低层交互与辅助控件 | 提示气泡 · `ui.tooltip-hint` | — |

## 93 项的历史口径

早期验收记录曾统计 93 项。后续曾去掉与日历热力图重叠的 `dsh-context.heatmap`，保留支持双模式的 `chart.heatmap`。同轮去掉示意地图，下一轮重新以离线真实中国地图交付 `chart.map`，其 ID 仍在 92 项之内。见 [历史验收记录](TEST-REPORT.md#15-用户点名问题与标杆风格对齐2026-12-08-第八轮)。
