---
name: zhixun-charts-compact
description: Use when styling 智询 charts, data tables and presentation components in the compact dsh-context style, including rings, bars, lines, heatmaps, timelines, radar charts, networks, indicators and tags.
---

# 智询图表 · 紧凑风格

按用户点名的图表交付样式。默认提供作用域内的 CSS 与类名用法，需要时附单个组件的 HTML 或 JSX 示例。用 [图表规格](references/chart-spec.md) 明确形状、尺寸、间隙、刻度、图例、深浅色和本组件的状态表现。宿主负责排列卡片、提供真实数据，并决定悬停、选择和筛选如何联动。

与传统风格共用 [组件清单和数据格式](../../shared/chart-catalog/component-spec.md)。统一验收环形图、柱状图、折线图、堆叠条形图、热力图、时间轴图、雷达图、关系网络图，以及指标卡、进度条、数据表格、信息列表、标签、图标和信息卡。此前已有的阶段耗时、容量占用、分类明细、堆叠趋势和键值明细也继续支持。

## 生成组件样式

在 Skill 目录用 Node.js 22 或更新版本运行。第一条导出紧凑图表样式包，第二条从 [单卡数据](examples/donut.json) 生成可嵌入的标记示例。

```sh
node scripts/render-dashboard.mjs --scoped-css context-components.css
node scripts/render-dashboard.mjs --component examples/donut.json donut.fragment.html
```

在应用中载入 CSS，在 `.context-scope` 容器内使用组件类名。默认深色，浅色容器加 `.context-theme-light`。圆环、色带和折线在工作台静态预览使用 CSS，折叠明细使用原生 HTML。React 项目可参考 [环形图和明细跨卡片联动](examples/context-donut.tsx)。应用保存共享的选中状态，圆环根据选中状态高亮，明细卡按同一个状态过滤。悬停时的临时高亮保持独立。

## 验收

用最小容器检查主题、字体、图例、比例和窄宽场景。确认样式只在容器内生效。需要用户打开查看样式时，提供内嵌 CSS 并带 `.context-scope` 的单组件预览，嵌入片段用于开发接入。需要检查同排外缘对齐时，用规格中的网格规则组合两张卡片。用户要求完整看板或组合示例时，参考 [整页验收数据](examples/delivery.json)，例如 `node scripts/render-dashboard.mjs examples/delivery.json delivery.html`。
