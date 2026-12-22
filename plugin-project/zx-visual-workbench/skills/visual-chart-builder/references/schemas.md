# 图表 Schema 与事件参考

## fields 角色

| role | 含义 | 典型组件 |
|---|---|---|
| category | 分类/横轴 | bar、line、pie、funnel |
| value | 数值（multiple 表示多系列） | 几乎全部图表 |
| time | 时间/日期 | heatmap、themeRiver、candlestick |
| series | 系列/主题/图例分组 | line、graph、legend |
| label | 名称/提示 | scatter、rankList |
| relation | 父节点/来源 | tree、sankey、flow |
| size | 气泡/节点大小 | scatter、graph |
| group | 分组/状态 | treemap、timeline |
| detail | 附加信息 | tooltip 明细 |

## propsSchema 常用项

- 方向：`orientation: enum(vertical|horizontal)`
- 展示形式：`mode: enum(...)`（同一图表的变体一律走配置）
- 显示开关：`showValues/showGrid/showLegend/showLabels: boolean`
- 数量限制：`maxBars/maxRows/topN: number`

## styleSchema 常用项

`accent: color`、`palette: colors`、`valueFormat: enum(auto|plain)`、`barRadius: number`、`fontSize: number`。

## 事件载荷约定

| 事件 | 载荷 |
|---|---|
| click | `{ category?, series?, value? }` |
| selection | `{ category }` 或 `{ label }` |
| drilldown | `{ category, value }` |
| filter | `{ field, value }`（value 为空字符串表示清除） |
| hover | `{ category?, series?, value? }`（不进联动表也可发） |

## prepare 纯函数检查单

- 输入同样数据 + 同样 config ⇒ 输出完全一致（禁 Math.random/Date.now）。
- 空行集返回空结构（render 显示空态）。
- 数值异常（NaN/负值/极大值）不崩溃。
