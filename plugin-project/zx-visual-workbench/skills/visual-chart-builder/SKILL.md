---
name: visual-chart-builder
description: Use when developing, modifying or reviewing a React statistical chart component for the DSH Visual Workbench library (bar, line, pie, scatter, radar, heatmap, boxplot, gauge, funnel, parallel, tree, treemap, sunburst, graph, sankey, map, lines, candlestick, theme river, pictorial bar and custom series). Guides research of dsh-context charts, React+SVG/CSS implementation, data/style/event schemas, tests and registration into the public component library.
---

# Visual Chart Builder

为 DSH Visual Workbench 开发统计图表组件。产物是可构建、可测试、可注册的真实 React 图表组件，不是说明文档。

## 适用场景

- 新增或修改 22 类统计图表之一（含同图表的多种展示形式，通过配置实现，不重复建组件）。
- 复用或改造 dsh-context 图表（donut、stackedBar、heatmap、timelineChart、agentGraph）。
- 为图表补数据 Schema、样式 Schema、事件 Schema、模拟数据与测试。

## 输入

- 图表需求：图表类型、展示形式、数据字段、交互、视觉要求。
- 可选：参考实现（dsh-context 源码路径）、真实数据样例。

## 执行步骤

1. **研究现状**：在 `zx-visual-workbench/src/client/components/charts/` 检查是否已有同类图表；有则优先扩展配置。研究 dsh-context 实际源码（`dsh-context/src/client/components/`）的实现方式与视觉。
2. **定位文件**：`src/client/components/charts/<组>/<id>.tsx`，读 `docs/COMPONENT-SPEC.md` 与参考实现 `charts/bar.tsx`。
3. **定义契约**：id（`chart.<name>`）、fields（数据字段角色）、propsSchema（行为配置）、styleSchema（颜色/配色/字号）、events（click/selection/drilldown/filter 事件载荷）。
4. **实现 prepare**：纯函数，绑定行数据 → 渲染数据；统计计算（求和/均值/排序/占比/极值）用确定性代码，复杂布局算法写成独立纯函数。
5. **实现 render**：React + SVG/CSS；复用 `registry/toolkit.ts`（PALETTE/THEME/scaleLinear/niceTicks/arcPath/polar/smoothPath/seededRandom/formatNumber）；深色视觉（白标题、浅灰正文、蓝色强调）；支持空数据空态；按 width/height 自适应；交互真实触发 `emit`。
6. **写 sample**：真实感模拟数据（人力/研发/组织场景），禁止真实敏感数据。
7. **注册**：加入所属组的 `index.ts` 聚合数组（如 `chartsBasicBatch`）。
8. **验证**：`npm run build` 通过；`npm test` 通过（prepare 单测 + 渲染冒烟）；如有布局算法，为纯函数补 node:test 用例。

## 输出

- 组件文件 + 聚合注册 + 测试通过的构建产物。
- 报告：组件 id、变体清单、事件清单、测试结果、已知限制。

## 文件生成规范

- 单组件单文件，≤400 行；导入路径以 `docs/COMPONENT-SPEC.md` 为准（`../../../registry/types`、`../../../../shared/transforms`、`../../../registry/toolkit`，组件在 `charts/<组>/` 一层目录下）。
- 禁止第三方依赖、禁止网络、禁止 Math.random（用 seededRandom）、禁止全局副作用。

## 质量检查

核验不同宽高下的轴、图例、标签和命中范围。带参考线时确认所用数轴及量纲。构造待绑定、空数据、单值与负值样例，并通过现有组件目录注册。

- [ ] 所有变体可用配置切换且真实渲染。
- [ ] 空数据不崩溃并显示空态。
- [ ] 事件点击真实触发且载荷符合声明。
- [ ] 数值计算确定可复现（同样输入同样输出）。
- [ ] `npm run build`、`npm test` 全部通过。

## 验收标准

组件能在组件总览页显示真实预览、在详情页配置同步更新、在画布中组合并通过联动事件与其他组件交互；测试有记录；不以占位卡片冒充实现。
