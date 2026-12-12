export const unseenDraftCases = [
  {
    id: 'unseen-library-no-shows', label: '图书馆 · 口语描述预约爽约趋势',
    prompt: '方便图书馆主任一眼看到过去六周的预约爽约率有没有降下来，先给我一页示意。',
    expected: { first: ['chart.line', 'chart.area'], goal: [/爽约|未到|未赴约/u, /率|比例/u],
      fields: { value: /爽约率|未到.*率|未赴约率|爽约比例/u } },
  },
  {
    id: 'unseen-store-loss', label: '门店报损 · 按未处理件数排名',
    prompt: '给门店领班看一下哪类报损一直拖着没处理，做一页。按报损类别比未处理件数，越多排越靠前。',
    expected: { first: ['chart.bar', 'ui.rank-list'], goal: [/报损/u, /未处理|待处理|待办/u],
      fields: { value: /未处理|待处理|待办/u } },
  },
  {
    id: 'unseen-repair-cost', label: '维修开销 · 描述同一总费用的构成',
    prompt: '整理一页维修开销，让采购一眼看出零部件、人工、运输各占维修总费用多少。先拿示意做。',
    expected: { first: ['chart.pie', 'dsh-context.donut', 'chart.treemap'], goal: [/维修/u, /费用|成本|开销/u],
      fields: { value: /费用|成本|金额|占比/u } },
  },
  {
    id: 'unseen-museum-entry', label: '展馆 · 由业务描述识别流程',
    prompt: '展馆这张页面给周末运营交班用。观众先预约，到了入口验票，最后进馆。想直观看出三步之间怎么接。',
    expected: { first: ['process.flow-chart', 'process.dependency-graph'],
      nodes: ['预约', '验票', '进馆'], mark: 'svg path[marker-end]', marks: 2 },
  },
  {
    id: 'unseen-temperature-defects', label: '车间质检 · 判断两个变量的关系',
    prompt: '温度一上来，次品率是不是也跟着上来？先做一个示意，按班次观察。',
    expected: { first: ['chart.scatter', 'chart.bubble'], goal: [/温度/u, /次品率|不良率|不合格率/u],
      fields: { x: /温度/u, y: /次品率|不良率|不合格率/u } },
  },
  {
    id: 'unseen-stock-metric-choice', label: '滞销库存 · 先确认件数或资金',
    prompt: '做个仓库滞销库存概况。主图要决定先看积压件数，还是看压货金额。我想自己选了再看。',
    choices: [/金额|资金|库存价值/u], requiredChoices: 1,
    expected: { first: ['chart.bar', 'ui.rank-list', 'chart.pie', 'dsh-context.donut', 'chart.treemap'],
      goal: [/库存|积压|滞销|压货/u, /金额|资金|货值|价值/u], fields: { value: /金额|资金|货值|价值/u } },
  },
  {
    id: 'unseen-class-metric-choice', label: '教务 · 两种不同口径由用户选择',
    prompt: '教务开会前，帮我先把学员到课情况放一页。现在只想在「本周和上周迟到人数变化」和「各班缺勤率差异」之间选一个做主图，给我选项。',
    choices: [/缺勤率/u], requiredChoices: 1,
    expected: { first: ['chart.bar', 'ui.rank-list'], goal: [/班/u, /缺勤率/u],
      fields: { value: /缺勤率/u } },
  },
  {
    id: 'unseen-repair-downtime', label: '设备维修 · 开放表达时长排名和明细',
    prompt: '值班员下班交接的时候，要先看到哪类故障让设备趴得最久，再能核对每笔维修记录。给他们一页预览。',
    expected: { first: ['chart.bar', 'ui.rank-list'], includes: ['ui.table', 'ui.detail-list', 'ui.filterable-table'],
      goal: [/故障|停机/u, /时间|时长|耗时|分钟|小时/u], fields: { value: /时间|时长|耗时|分钟|小时/u } },
  },
]

export const heldOutDraftCases = [
  {
    id: 'holdout-carrier-delays', label: '外部验收 · 承运商平均延误排名',
    prompt: '调度例会上要一眼看出来哪家承运商平均晚发时间最长。给一页示意，延误以分钟展示。',
    expected: { first: ['chart.bar', 'ui.rank-list'], goal: [/承运商/u, /晚发|延误|迟发/u],
      fields: { value: /分钟|延误|晚发/u } },
  },
  {
    id: 'holdout-music-festival-revenue', label: '外部验收 · 门票收入构成',
    prompt: '音乐节复盘要看早鸟票、单日票、通票分别贡献了门票总收入的几成，先出一页示意。',
    expected: { first: ['chart.pie', 'dsh-context.donut', 'chart.treemap'], goal: [/门票|票种|票务|早鸟票|单日票|通票/u, /收入|营收/u],
      fields: { value: /收入|营收|金额|占比/u } },
  },
  {
    id: 'holdout-community-room', label: '外部验收 · 活动场地预约交接',
    prompt: '社区活动场地交接页，先提交预约，管理员确认后现场签出，想看环节的先后和衔接。先把示意做出来。',
    expected: { first: ['process.flow-chart', 'process.dependency-graph'], nodes: ['提交预约', '管理员确认', '现场签出'],
      mark: 'svg path[marker-end]', marks: 2 },
  },
  {
    id: 'holdout-inspection-metric', label: '外部验收 · 巡检缺陷或设备数点选后出稿',
    prompt: '月底看设施巡检结果。我还没决定主图按区域比未通过的设备数，还是按区域比发现的缺陷项数。请先给选项。',
    choices: [/缺陷.*(?:项数|数量|数)/u], requiredChoices: 1,
    expected: { first: ['chart.bar', 'ui.rank-list'], goal: [/区域|片区/u, /缺陷/u],
      fields: { value: /缺陷/u } },
  },
]
