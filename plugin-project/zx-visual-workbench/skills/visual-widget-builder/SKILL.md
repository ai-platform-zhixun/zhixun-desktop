---
name: visual-widget-builder
description: Use when building or modifying composite business widgets for the DSH Visual Workbench — process/relationship visualizations (timelines, org trees, relation networks, swimlanes, gantt, lineage) and business widgets for employee and organization profiles. Guides composing base charts/UI components, business layout, data contracts between sub-components, cross-component interaction, complete widget generation and tests.
---

# Visual Widget Builder

为 DSH Visual Workbench 开发过程与关系组件（10 类）和业务组合控件（13 类）。产物是可独立复用、可构建、可测试的 React 组合控件。

## 适用场景

- 新增/修改过程关系组件（时间轴、组织树、关系网络、协作图、流程图、泳道图、甘特图、任务依赖、数据血缘）。
- 新增/修改业务组合控件（员工画像 7 类、组织画像 6 类）。
- 将多个基础组件/图表组合成完整业务控件。

## 输入

- 业务展示需求：业务场景、数据结构、子组件构成、布局、交互联动。
- 可选：数据样例、设计稿。

## 执行步骤

1. **研究与选型**：盘点可复用组件（`src/client/components/` 全部定义，用 `registry.get(id)` 查询），列出组合方案；能复用不重写。
2. **设计数据接口**：定义控件整体数据结构（`prepare` 输入输出）、子组件间数据关系（如：选中标签 → 过滤列表）；复杂布局（树/图/甘特）写独立纯函数。
3. **实现组合**：业务控件直接调用基础组件的 `render`（如 `metricCard.render({...})`）或复用其准备函数；过程关系组件以 SVG 实现布局。
4. **定义联动**：`emit('filter'|'selection'|'drilldown'|...)` 事件与 `filter` prop 响应；控件内部联动用自身状态，跨控件联动走事件总线。
5. **业务展示规则**：状态色（ok/warn/danger）、空态、溢出处理、点击下钻入口齐全。
6. **写 sample**：员工/组织/项目/数据治理场景模拟数据，禁止真实敏感数据。
7. **注册**：加入 `widget/employee/index.ts`（`widgetEmployeeBatch`）、`widget/org/index.ts`（`widgetOrgBatch`）或 `process/relation/index.ts`（`processRelationBatch`）。
8. **验证**：`npm run build`、`npm test` 通过；组合逻辑补 node:test 用例。

## 输出

- 控件文件 + 聚合注册 + 测试通过的构建产物。
- 报告：控件 id、组合结构、数据接口、联动矩阵、测试结果、已知限制。

## 文件生成规范

- 单控件单文件，≤500 行；widget 文件在 `components/widget/<组>/`（比 `components/widget/x.tsx` 深一层）：`../../../registry/types`、`../../../../shared/transforms`、`../../../registry/toolkit`；process/relation 同层级规则见 `docs/COMPONENT-SPEC.md`。
- 禁止第三方依赖、禁止网络、禁止 Math.random（用 seededRandom）。

## 质量检查

组合控件记录共享数据角色与统计粒度，区分布局成组和有效联动。通过已注册的事件、接收字段及目标卡片声明联动。

- [ ] 组合自真实基础组件/图表，非重复造轮。
- [ ] 数据接口声明完整（fields + prepare）。
- [ ] 交互联动真实触发并验证业务效果（点击学历环图 → 列表过滤）。
- [ ] `npm run build`、`npm test` 全部通过。

## 验收标准

控件可在画布独立配置数据/样式/交互，可在工作台案例（员工画像/组织画像）中实际运行并联动；测试有记录。
