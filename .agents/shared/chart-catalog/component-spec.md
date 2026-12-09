# 智询图表和展示组件

传统与紧凑 Skill 都接收 `{ "title": "组件名称", "blocks": [...] }`。每个 `blocks` 元素用下表的 `type` 和数据字段。主题由组件宿主选择。下面的 [完整验收数据](catalog.json) 可直接用任一 Skill 的整页入口渲染，也可以把任一 `sections` 元素单独交给 `--component`。

卡片设 `collapsible: true` 后，可点击标题或在标题上按 Enter、空格来展开和收起。默认展开，设 `collapsed: true` 可让它初始收起。收起后只显示标题，同排仍展开的卡片保持可读。原生折叠同时适用于浏览器和工作台静态预览。

| 组件 | type | 数据 |
|---|---|---|
| 环形图 | `donut` | `items` 每项有 `label`、非负 `value`、`color`。可加 `unit`、`caption`。 |
| 柱状图 | `bar` | `items` 每项有 `label`、有限数 `value`。可加 `unit`、`color`。负值使用同一零线。 |
| 折线图 | `line` | 与柱状图同形。按 `items` 顺序连线，可添加原始数值说明。 |
| 堆叠条形图 | `stacked-bar` | `series` 每项有 `label`、`color`。`items` 每项有 `label` 和按系列顺序排列的非负 `values`。可加 `unit`。 |
| 热力图 | `heatmap` | `columns` 写列标签。`items` 每项有 `label` 和等列数的非负 `values`。可加 `rowLabel`、`color`。色阶按本图最大值归一，格内显示原值。 |
| 时间轴图 | `event-timeline` | `items` 按顺序写 `time`、`label`，可加 `note`、`color`。用事件节点与说明展示里程碑。 |
| 雷达图 | `radar` | `items` 至少三个维度。每项写 `label`、`value` 与可选正数 `max`，`max` 默认为 100。可加 `color`。 |
| 关系网络图 | `network` | `nodes` 每项有唯一 `id`、`label`、可选 `color`。可选 `x` 和 `y` 同时提供，范围 0–100。`edges` 每项指定 `from`、`to`，可加 `label`。默认围绕首个节点排布。 |
| 指标卡 | `metric` | `items` 每项有 `label`、`value`，可加 `delta`。 |
| 进度条 | `progress` | `items` 每项有 `label` 及 0–100 的 `value`。 |
| 数据表格 | `table` | `columns` 对应 `rows`。单元格接受文字、数字或 `{ "badge": { "label": "待验收", "status": "wait" } }`。 |
| 信息列表 | `list` | `items` 每项有 `title`，可加 `note` 或 `badge`。 |
| 标签 | `tags` | `items` 每项有 `label` 和可选 `status`。 |
| 图标 | `icons` | `items` 每项有 `name` 与 `label`。支持 `chart`、`trend`、`table`、`list`、`status`、`network`。 |
| 信息卡 | `info-card` | `title`、`description`、可选 `facts`，每项有 `label` 和 `value`。 |

颜色名为 `green`、`blue`、`amber`、`teal`、`purple`、`slate`、`pink`、`orange`。状态名为 `plain`、`done`、`wait`。事件时间轴保留输入顺序，既有 `timeline` 用于堆叠柱与折线趋势。图表、节点和图标使用本地 HTML/CSS，表格和折叠明细用浏览器原生元素。需要悬停状态或跨卡片筛选时，在支持 JavaScript 的宿主中使用 React 等交互层。

组件预览用两套 Skill 的整页渲染器生成。项目版 Skill 的共用文件在本目录。复制独立的组件样式时，使用 Skill 命令生成包含共用样式的 CSS。
