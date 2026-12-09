---
name: visual-ui-builder
description: Use when developing, modifying or reviewing a React basic display component for the DSH Visual Workbench library — information display, data display, layout containers, interactive controls and state helpers (metric cards, tables, lists, tags, progress, filters, pagination, loading/empty/error states and similar). Guides component implementation, DSH-native reuse, unified dark styling, config schemas, interactions, responsive layout, tests and examples.
---

# Visual UI Builder

为 DSH Visual Workbench 开发基础展示组件（43 类）。产物是可构建、可测试、可注册的真实 React 组件。

## 适用场景

- 新增/修改信息展示、数据展示、布局容器、交互、状态辅助五类基础组件。
- 统一组件视觉规范、属性配置与交互行为。
- 为组件补属性 Schema、样式 Schema、事件、模拟数据与测试。

## 输入

- 组件需求：功能、属性、交互、响应式要求、视觉参考。
- 可选：DSH 原生组件或 dsh-context 组件参考。

## 执行步骤

1. **研究现状**：在 `src/client/components/ui/` 检查同类组件，优先扩展配置。参考 `ui/metricCard.tsx` 的结构风格。
2. **定位文件**：`src/client/components/ui/<组>/<id>.tsx`（组：info/data/layout/interactive/status），先读 `docs/COMPONENT-SPEC.md`。
3. **定义契约**：id（`ui.<name>`）、fields、propsSchema（属性/行为）、styleSchema（颜色/字号/间距/形态）、events（click/selection/filter/update/expand/collapse）。
4. **实现**：HTML/CSS 内联 style + SVG 图标；深色视觉（`#111418` 背景、`#1a1f27` 卡片、白色标题、`#c3ccd6` 正文、`#4c8dff` 强调）；交互组件必须真实改变自身状态并 `emit` 事件，收到 `filter` prop 时同步显示；浮层（tooltip/下拉/弹出）绝对定位且不溢出容器。
5. **响应式**：宽度自适应、超长文本省略、多列在窄容器折行，禁止横向滚动与内容重叠。
6. **写 sample**：真实感模拟数据；空数据空态。
7. **注册**：加入所属组 `index.ts` 聚合数组（如 `uiInfoBatch`）。
8. **验证**：`npm run build`、`npm test` 通过；交互类组件人工核对状态变化路径。

## 输出

- 组件文件 + 聚合注册 + 测试通过的构建产物。
- 报告：组件 id、属性清单、事件清单、测试结果、已知限制。

## 文件生成规范

- 单组件单文件，≤400 行；组件在 `ui/<组>/` 一层目录下：`../../../registry/types`、`../../../../shared/transforms`、`../../../registry/toolkit`。
- 禁止第三方依赖、禁止网络、禁止全局副作用；图标用内置 SVG path。

## 质量检查

只有独立说明、图像等无需真实数据的组件才声明 `dataOptional`。数值卡和明细表在待绑定后呈现数据状态。支持窄卡、浮动控件缩放和表格滚动。

- [ ] 属性默认值完整，SchemaForm 可渲染全部配置项。
- [ ] 交互真实生效（排序/筛选/分页/展开收起/选择）。
- [ ] 空数据、超长文本、窄容器三种情况不破版。
- [ ] `npm run build`、`npm test` 全部通过。

## 验收标准

组件在总览页真实预览、详情页配置同步、画布中可组合、事件可联动；测试有记录；不交付空壳组件。
