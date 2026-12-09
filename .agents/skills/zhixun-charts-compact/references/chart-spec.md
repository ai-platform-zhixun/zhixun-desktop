# dsh-context 图表规格

使用主区域宽度。深色卡片外间距 7px、内边距 7×8px。浅色外间距 9px、内边距 8×9px，卡片标题下有细分隔线。保留对齐的卡片标题、紧凑间距和 13px 基准字。业务内容适合时，将趋势与明细并排。窄窗叠放为单列。

同一行的并排卡片放在同一个 `.context-panels` 网格里，行高由内容最高的卡片决定，卡片外框上下边缘对齐。卡片内容从顶部排布，额外空间留在内容下方，图表尺寸按组件规格计算。单列和 `detailColumns` 内的卡片各自按内容取高。React 布局复用这些类。

| 类型 | 数据 | 绘制规则 |
|---|---|---|
| `donut` | `items` 每项有 `label`、`value`、`color`，可加 `unit`、`caption` | 96px 容器、约 82px 外径、约 9px 环宽。多段按各自占比起止角绘制，边界间隔为整圈的 0.5%，极小扇段缩短间隔。圆心放合计及单位。图例色点、名称、右对齐百分比在第一行，绝对量在第二行。 |
| `timing` | 按发生顺序填 `items`。可用 `composition: true` 加汇总环图，`unit` 默认分钟 | 色带顺序与输入一致，分段宽度对应时长。重复工序在环图中合并，在色带维持原位置。用 0、1/4、1/2、3/4 和总时长标记刻度。 |
| `capacity` | `items`、正数 `limit`，可加 `unit` 和 `threshold` | 标明绝对量、上限和已用比例。未用量保留轨道，阈值用独立细线，超量仍显示真实占用比例。 |
| `breakdown` | `items` 的每项附 `details`，其中每行有 `label`、`value`，可给分类数值设置 `unit` | 同类别用同一色点和浅底色，右侧对齐数值及占比。为每类提供原生可展开明细。 |
| `timeline` | `series` 每项有 `label`、`color`。`items` 每期给 `label`、按系列排列的 `values`、`trend`。填 `trendLabel`，可加 `unit`、`trendUnit` | 紧凑堆叠柱、五级刻度虚线、双轴和折线，柱和折线共用日期。每组柱宽上限 14px，横向空间不足时仅滚动画布。保留可展开的原始数值表。 |

单卡输入含 `title` 和 `blocks`，见 [圆环示例](../examples/donut.json)。组件外部由 `.context-scope` 容器提供主题，浅色时在容器加 `.context-theme-light`。在完整页面的组合验收中，`sections` 包含这些卡片，可用 `wide: true` 横跨两列。需要独立堆叠两列时可用 `detailColumns`。组合数据见 [delivery.json](../examples/delivery.json)。

颜色用 `green`、`blue`、`amber`、`teal`、`purple`、`slate`、`pink`、`orange`。同一概念、工序或状态在所有组件里沿用同一颜色。标题图标使用样式内的 12px 单色线条，同类卡片保持同一形状。

两套风格共用 `table` 与 `facts`。`table` 接收 `columns` 和等列数的 `rows`，单元格可传文字、数字或 `{"badge":{"label":"待验收","status":"wait"}}`，状态可用 `done`、`wait`、`plain`。传空数组 `rows: []` 显示「暂无数据」。`facts` 的 `items` 每项给 `label` 和 `value`。宽表在容器内横向滚动。时间线的数据表复用同一套表格样式。

在 React 中沿用同一规格。用 SVG `viewBox="0 0 42 42"`、`r=15.9155`、`strokeWidth=4`，通过 `strokeDasharray` 和 `strokeDashoffset` 表示弧段。悬停圆弧或用键盘聚焦图例时，令两处同步高亮。源实现见仓库 `plugin-project/dsh-context/src/client/components/donut.tsx` 和 `sliceList.tsx`，尺寸与布局来自 `styles/base.css`、`stats.css` 和 `timelineChart.css`。
