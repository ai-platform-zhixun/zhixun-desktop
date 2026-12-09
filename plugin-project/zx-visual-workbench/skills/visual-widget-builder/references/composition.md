# 组合控件开发参考

## 组合方式

业务控件必须复用已有组件的渲染函数与准备函数：

```ts
import { metricCard } from '../../ui/metricCard'
// 在 render 内：
metricCard.render({ data, config, style, width, height: 72, emit, filter, clearFilter })
```

- 直接调用 `definition.render(props)`：拿到完整渲染结果，布局由控件安排。
- 复用 `definition.prepare(bound, config)`：共享数据口径（如占比计算）。
- 禁止复制粘贴基础组件实现。

## 数据关系声明

控件 fields 声明整体数据角色；`prepare` 把原始行拆成子组件数据：

```ts
interface WidgetData {
  header: EmployeeInfoData   // → ui/metric-card、ui/tag
  metrics: MetricData[]      // → ui/metric-card × N
  timeline: TimelineData     // → process/timeline
}
```

## 联动矩阵模板

| 源 | 事件 | 目标 | 动作 |
|---|---|---|---|
| 能力雷达图 | selection | 成果列表 | filter.field=能力 |
| 标签 | filter | 全部子组件 | filter.field=category |
| 时间轴条目 | click | 详情面板 | selection |

控件内部联动用 React 状态；跨控件联动通过 `emit` 事件由工作台 interaction 表路由。

## 业务展示规则

- 状态色固定：成功 `#36c98f`、警告 `#f2c94c`、危险 `#eb5757`、信息/强调 `#4c8dff`。
- 空数据：子组件各自空态 + 控件整体空态。
- 点击下钻入口必须真实 emit drilldown。
