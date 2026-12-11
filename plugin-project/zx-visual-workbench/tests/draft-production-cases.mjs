export const productionDraftCases = [
  {
    id: 'production-water-choice', label: '洗衣厂月会 · 点选单位用水量后核对明细',
    prompt: '月会上要比较每家洗衣厂。请先让我在「本月用水总量」和「每吨衣物平均用水量」之间点选主图口径。图表下方放各厂本月用水量和洗衣吨数，方便核对，再生成示意。',
    choices: [/每吨/u], requiredChoices: 1,
    expected: { first: ['chart.bar'], includes: ['ui.table', 'ui.filterable-table'], goal: [/用水|耗水/u, /每吨|单位/u],
      fields: { value: /每吨|单位.*水|单耗|平均.*用水|水.*强度|(?:m³|m3|立方米|吨)\s*[/／]\s*(?:t|吨)/iu },
      confirmedFocus: /每吨/u, planning: true,
      reconciliation: { numerator: /用水.*量|水耗|耗水.*量/u, denominator: /(?:洗衣|衣物|洗涤).*?(?:吨|量|重)/u } },
  },
  {
    id: 'production-cold-room-recovery', label: '冷库运营 · 五周恢复时长只出一张趋势图',
    prompt: '维修会上想看冷库每次开门后恢复到目标温度要等几分钟，过去五周的周平均有没有变长？只看这一张，先画示意。',
    expected: { exactCount: 1, first: ['chart.line', 'chart.area'], goal: [/恢复/u, /耗时|时长|用时|分钟|时间/u],
      fields: { value: /耗时|时长|用时|分钟|时间|minute|duration/iu } },
  },
  {
    id: 'production-borrowed-equipment', label: '礼堂设备 · 有明确业务步骤的一图和文字说明',
    prompt: '排个礼堂设备借用草稿：填申请后库管核对库存，接着到窗口领用，最后验收归还。画这四步怎么接，下面加一句「话筒请按编号归还」。',
    expected: { first: ['process.flow-chart', 'process.dependency-graph'], includes: ['ui.text-block', 'ui.annotation'],
      nodes: ['申请', '核对库存', '领用', '归还'], mark: 'svg path[marker-end]', marks: 3, visibleNote: '话筒请按编号归还' },
  },
  {
    id: 'production-attrition-keep', label: '当前页复现 · 一句话仅保留已有柱状图',
    seed: '分别用柱状图和折线图展示各部门离职率对比和近6个月离职率变化，先给一份数图草稿。',
    prompt: '我只想要一个柱状图，其他都不要',
    expected: { exact: ['chart.bar'], sameWork: true, preserveMain: true, mark: 'svg rect.zx-item' },
  },
]
