---
name: zhixun-charts-classic
description: Use when styling 智询 charts, data tables and presentation components in the classic dShell style, including rings, bars, lines, heatmaps, timelines, radar charts, networks, indicators and tags.
---

# 智询图表 · 传统风格

按用户点名的组件交付可复用的样式。比如指标卡的字号和状态色、明细表的对齐和滚动、圆环与图例的画法。默认给出作用域内的 CSS、类名用法，以及需要时的单个组件示例。组件放在哪一列、如何组合、何时换数据和如何联动，由使用组件的应用决定。

与紧凑风格共用 [组件清单和数据格式](../../shared/chart-catalog/component-spec.md)。统一验收环形图、柱状图、折线图、堆叠条形图、热力图、时间轴图、雷达图、关系网络图，以及指标卡、进度条、数据表格、信息列表、标签、图标和信息卡。此前已有的阶段耗时、容量占用、分类明细、堆叠趋势和键值明细也继续支持。

## 生成组件样式

在 Skill 目录用 Node.js 22 或更新版本运行。第一条导出组件样式包，第二条从 [单卡数据](examples/data/donut.json) 生成可嵌入的标记示例。

```sh
node scripts/render-dashboard.mjs --scoped-css dshell-components.css
node scripts/render-dashboard.mjs --component examples/data/donut.json donut.fragment.html
```

在应用中载入 CSS，在 `.dshell-scope` 容器内使用组件类名。深色默认用 `.dshell-scope`，浅色容器加 `.dshell-theme-light`。React 中同样复用类名，数据通过组件参数传入。

- [原始皮肤](assets/dshell.css) 和 [组件示例](assets/components.html) 提供指标卡、状态、进度、表格、按钮和输入的类名和结构。
- [图表规格](references/chart-templates.md) 提供构成、耗时、容量、分类和趋势的画法。使用 ECharts 时参考 [主题参数](references/echarts.md) 与 [主题适配器](assets/dshell-echarts.mjs)。
- [任务提示词](references/generation-prompt.md) 可用来描述组件种类、目标技术栈、主题与状态。

## 验收

用最小容器检查组件的深浅主题、内容变长和窄宽场景，确认宿主样式和布局各自独立。需要用户打开查看样式时，提供内嵌 CSS 并带 `.dshell-scope` 的单组件预览，嵌入片段用于开发接入。完整的招聘、交付、制度及 React 页面保存在 `examples/` 供组合验收。只有用户要求完整看板时用整页生成入口，例如 `node scripts/render-dashboard.mjs examples/data/hiring.json hiring.html`。如果任务提供工作台结果清单，按实际路径和身份字段交付，并在窗口实际显示后确认绑定。
