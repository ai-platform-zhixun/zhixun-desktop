import type { LocalText } from './schema'

/** Extra instructions for using a registered component and its active variant. */
export interface ComponentUsage {
  operation: LocalText
  bindingNote: LocalText
  hiddenFields?: readonly string[]
  requiredForVariant?: readonly string[]
}

export function getComponentUsage(id: string, props: Readonly<Record<string, unknown>> = {}): ComponentUsage | undefined {
  if (id === 'chart.line') {
    const interval = props.intervalBand === true
    const anomalies = props.showAnomalies === true
    const hiddenFields = interval ? [] : ['lower', 'upper']
    if (!anomalies) hiddenFields.push('anomaly')
    return {
      hiddenFields,
      requiredForVariant: interval ? ['lower', 'upper'] : [],
      bindingNote: anomalies ? {
        zh: '按日期或周期排序。可绑定异常标记字段并设置匹配值，也可在画布上设置阈值。',
        en: 'Order rows by date or period. Bind a flag field and set its match value, or set a threshold on the canvas.',
      } : {
        zh: '按日期或周期排序。同一期次、同一系列的多行先汇总，每个点对应一条数值。',
        en: 'Order rows by date or period. Aggregate rows for the same period and series so each point has one value.',
      },
      operation: props.rangeZoom === true ? {
        zh: '拖动图下方的滑块查看某段时间，点击「重置时间范围」恢复全量。',
        en: 'Drag the slider under the chart to inspect a period. Choose Reset time range to restore the whole series.',
      } : {
        zh: '悬停数据点查看该期数值；切换到多系列可并排比较同一周期的各组走势。',
        en: 'Hover over a point for its value. Choose multiple series to compare groups over the same periods.',
      },
    }
  }
  if (id === 'chart.bar') {
    if (props.mode === 'ranking') return {
      hiddenFields: ['series'],
      requiredForVariant: ['time'],
      bindingNote: { zh: '每行填写对象、期次和数值，同一对象同一期次可按量加总。', en: 'Each row has an entity, period, and measure. Use an additive measure within each entity and period.' },
      operation: { zh: '点选底部期次查看当期排名，或点击播放按期浏览。', en: 'Select a period on the timeline, or press Play to browse the rankings.' },
    }
    return {
      hiddenFields: ['time'],
      bindingNote: { zh: '每行提供一个类别和数值。多系列可绑定分组列，或选多个数值列。', en: 'Provide a category and measure per row. For multiple series, bind a grouping field or select multiple value columns.' },
      operation: props.mode === 'percent-stacked' ? {
        zh: '悬停某段柱形查看它占该组总量的比例。',
        en: 'Hover over a segment to inspect its share of the group total.',
      } : {
        zh: '悬停柱形查看数值；切换同类变体可看并排比较、合计或组内占比。',
        en: 'Hover over a bar for its value. Switch variants to compare groups, totals, or within-group shares.',
      },
    }
  }
  if (id === 'chart.pie') return {
    bindingNote: props.mode === 'nested-donut' ? {
      zh: '分类值用「一级/二级」写法，例如「云平台/计算」，每行提供该子类的数值。',
      en: 'Use parent/child category values, such as Cloud/Compute, and provide a value for each child category.',
    } : {
      zh: '每行提供一个类别和非负数值，各类别共同构成一个整体。',
      en: 'Provide a category and a nonnegative amount per row. All categories must form a single whole.',
    },
    operation: { zh: '悬停扇区查看类别、数值和占比；点击扇区选中该类别。', en: 'Hover over a slice to inspect its category, amount, and share. Click the slice to select that category.' },
  }
  if (id === 'chart.linked-ranking-trend') return {
    bindingNote: { zh: '例如绑定区域、月份、订单量。排行按同一区域的订单量合计，趋势按月份汇总。', en: 'For example, bind region, month, and order count. The ranking sums by region and the trend aggregates by month.' },
    operation: { zh: '点击左侧排行的柱形，右侧切换到该对象的趋势。也可以从下拉框选择对象。', en: 'Click a bar in the ranking to show that entity’s trend. You can also select an entity from the dropdown.' },
  }
  if (id === 'chart.linked-status-details') return {
    bindingNote: { zh: '每行对应一条记录。绑定状态列，明细首列可选工单号，其余列可选处理组等。', en: 'Use one row per record. Bind a status column, and optionally show a ticket ID first and fields such as the owner team next.' },
    operation: { zh: '点击环图里的「异常」，右侧筛出异常记录；再点一次恢复全部。下拉框也可以切换状态。', en: 'Click Abnormal in the ring to filter the table. Click it again to restore all records, or switch states from the dropdown.' },
  }
}
