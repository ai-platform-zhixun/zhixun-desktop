# dShell 数据图形模板

静态模板使用 HTML 与 CSS。组件输入是一张卡片的 `title` 与 `blocks`。可以单独导出样式和组件标记。五类图表的组合验收数据见 [context-charts.json](../examples/data/context-charts.json)。

| 场景 | type | 数据字段 |
|---|---|---|
| 构成占比与图例 | `donut` | `items` 每项有 `label`、`value`、`color`。可提供 `unit` 和圆心 `caption`。 |
| 顺序与时长 | `timing` | 按实际发生顺序填写 `items`。重复阶段可以重复出现。设 `composition: true` 可在色带上方展示从同一批数据汇总的环图，`unit` 默认分钟。 |
| 限额与多类占用 | `capacity` | 填写有效的 `limit`、各类 `items`、`unit`，可选 `threshold`。容许展示超额值。 |
| 分类与展开明细 | `breakdown` | 每个分类用 `items` 表示，并附 `details`，每个明细有 `label` 和 `value`。可用 `unit` 标记分类数值单位，同时显示占比。 |
| 多分类数量与趋势指标 | `timeline` | 提供 `series` 的名称和颜色。每期 `items` 提供标签、与系列顺序对应的 `values`、折线值 `trend`。写明 `unit`、`trendLabel` 和 `trendUnit`。 |

使用颜色名 `green`、`blue`、`amber`、`teal`、`purple`、`slate`、`pink`、`orange`，同一分类沿用同一个颜色。数据使用有限的非负数字。时间色带保留先后顺序，容量条保留剩余空间，时间线的数量轴和折线轴使用各自的单位。时间线自带可展开的数据表。

两套风格共用 `table` 与 `facts`。`table` 接收 `columns` 和等列数的 `rows`，单元格可传文字、数字或 `{"badge":{"label":"待验收","status":"wait"}}`，状态可用 `done`、`wait`、`plain`。传空数组 `rows: []` 显示「暂无数据」。`facts` 的 `items` 每项给 `label` 和 `value`。宽表在容器内横向滚动。组合输入见 [表格示例](../examples/data/table-components.json)。

组件主题随 `.dshell-scope` 容器设置。浅色加 `.dshell-theme-light`，由 [主题扩展](../assets/themes.css) 设置卡片、文字、状态和图表颜色。完整页面验收用根字段 `theme` 设置主题。

并排卡片用同一个 `.dshell-panels` 网格。每一行由内容最高的卡片决定行高，同排卡片的上下边缘对齐，标题和组件内容保持从顶部排布。单列时各卡片按自身内容取高。

从 Skill 目录运行：

```sh
node scripts/render-dashboard.mjs --component examples/data/donut.json donut.fragment.html
```

根据用户业务目标改写 JSON。看板需要交付到某个工作台窗口时，使用宿主提供的目标目录和清单，验证窗口渲染后报告状态。

