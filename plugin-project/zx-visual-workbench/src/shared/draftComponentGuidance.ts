import type { LocalText } from './schema.ts'
import { ADVANCED_ECHARTS_CHARTS } from './advancedEchartsCharts.ts'
import { getComponentUsage, type ComponentUsage } from './componentUsage.ts'

export const COMPONENT_GRID = { columns: 12, rows: 24, columnStep: 90, rowStep: 35, gap: 8 } as const

export type DraftPurpose = 'overview' | 'comparison' | 'trend' | 'composition' | 'distribution' | 'correlation'
  | 'conversion' | 'relationships' | 'regional' | 'details' | 'annotation' | 'filter'
export type DraftRole = 'main' | 'metric' | 'comparison' | 'detail' | 'annotation' | 'process' | 'filter' | 'support'

export interface DraftGeometry {
  minColumns: number
  minRows: number
  preferredColumns: number
  preferredRows: number
  maxColumns: number
  maxRows: number
  titleRows: number
  labelColumns: number
  legendRows: number
}

export interface DraftComponentGuidance {
  purposes: readonly DraftPurpose[]
  roles: readonly DraftRole[]
  question: LocalText
  conditions: LocalText
  example: LocalText
  limits: LocalText
  alternatives: readonly string[]
  geometry: DraftGeometry
  usage?: ComponentUsage
}

type Copy = readonly [zh: string, en: string]
type Props = Readonly<Record<string, unknown>>
const local = ([zh, en]: Copy): LocalText => ({ zh, en })
const geometry = (minColumns: number, minRows: number, preferredColumns: number, preferredRows: number,
  labelColumns = 0, legendRows = 0): DraftGeometry =>
  ({ minColumns, minRows, preferredColumns, preferredRows, maxColumns: 18, maxRows: 32, titleRows: 1, labelColumns, legendRows })
const axis = geometry(5, 7, 6, 8, 1, 1)
const broad = geometry(7, 9, 12, 10, 1, 1)
const compact = geometry(3, 4, 4, 4)
const tableSpace = geometry(7, 8, 12, 9, 1)
const compactSizes = [
  { ids: ['ui.icon', 'ui.tag', 'ui.status-indicator', 'ui.updated-at', 'ui.tooltip-hint'],
    size: { ...geometry(2, 3, 2, 3), maxColumns: 3, maxRows: 4 } },
  { ids: ['ui.avatar'], size: { ...geometry(2, 3, 3, 3), maxColumns: 6, maxRows: 4 } },
  { ids: ['ui.metric-card', 'ui.number-display', 'ui.rating-bar', 'ui.info-card'],
    size: { ...geometry(3, 4, 4, 4), maxColumns: 6, maxRows: 7 } },
  { ids: ['ui.select', 'ui.multi-select', 'ui.date-range', 'ui.search', 'ui.radio-toggle', 'ui.number-range', 'ui.filter-status',
    'ui.chart-link', 'ui.drill-down', 'ui.pagination', 'ui.sort-control', 'ui.progress-bar', 'ui.data-label'],
    size: { ...geometry(3, 3, 4, 4), maxColumns: 8, maxRows: 5 } },
  { ids: ['chart.gauge'], size: { ...geometry(4, 6, 5, 7), maxColumns: 8, maxRows: 12 } },
  { ids: ['ui.annotation', 'ui.text-block', 'ui.legend'],
    size: { ...geometry(4, 4, 6, 5), maxColumns: 12, maxRows: 16 } },
] as const
const componentSizes = new Map<string, DraftGeometry>(compactSizes.flatMap(({ ids, size }) => ids.map(id => [id, size] as const)))

function mediaGeometry(id: string, props: Props, size: DraftGeometry): DraftGeometry {
  if (id !== 'ui.icon' && id !== 'ui.avatar') return size
  const configured = typeof props.size === 'number' && Number.isFinite(props.size) ? props.size : id === 'ui.icon' ? 24 : 36
  const media = Math.min(96, Math.max(0, configured)) * (id === 'ui.icon' && props.boxed === true ? 1.8 : 1)
  // Include the card heading, padding and room for an icon badge.
  const minRows = Math.max(size.minRows, Math.ceil((media + 44 + COMPONENT_GRID.gap) / COMPONENT_GRID.rowStep))
  const minColumns = Math.max(size.minColumns, Math.ceil((media + 20 + COMPONENT_GRID.gap) / COMPONENT_GRID.columnStep))
  return { ...size, minRows, minColumns, preferredRows: Math.max(size.preferredRows, minRows),
    preferredColumns: Math.max(size.preferredColumns, minColumns), maxRows: Math.max(size.maxRows, minRows + 1),
    maxColumns: Math.max(size.maxColumns, minColumns + 1) }
}
const focus = ['main', 'support'] as const
const compare = ['main', 'comparison', 'support'] as const
const process = ['main', 'process', 'support'] as const
const detail = ['detail', 'main', 'support'] as const

function guide(purposes: readonly DraftPurpose[], roles: readonly DraftRole[], size: DraftGeometry,
  alternatives: readonly string[], question: Copy, conditions: Copy, example: Copy, limits: Copy): DraftComponentGuidance {
  return {
    purposes, roles, geometry: size, alternatives,
    question: local(question), conditions: local(conditions), example: local(example), limits: local(limits),
  }
}

const metric = guide(['overview'], ['metric', 'support'], compact, ['ui.metric-card', 'ui.number-display'],
  ['当前最重要的数字是多少？', 'What is the current key value?'], ['使用一个统计口径明确的数字，可附单位和基准。', 'Use one measure with a clear unit and optional baseline.'],
  ['本月待处理事项总数', 'Number of open items this month'], ['多对象排名交给柱图或明细表。', 'Use bars or a table to rank multiple entities.'])
const chartTable = guide(['details'], detail, tableSpace, ['ui.table', 'ui.detail-list'],
  ['怎样查到具体记录和字段？', 'How can readers find individual records and fields?'], ['记录按行组织，字段按列组织。', 'Organize records by row and fields by column.'],
  ['对象、更新时间、负责人和状态清单', 'List of items, updated times, owners, and statuses'], ['保留列头和滚动空间；视图只展示关键列。', 'Allow for headers and scrolling and show essential fields.'])
const notes = guide(['annotation'], ['annotation', 'support'], geometry(4, 4, 6, 5), ['ui.text-block', 'ui.annotation'],
  ['读者需要哪些上下文？', 'What context does the reader need?'], ['有明确的说明、术语口径或需要标注的位置。', 'Use for context, definitions, or a specific callout.'],
  ['数据范围与更新时间说明', 'Data scope and update note'], ['长说明使用独立通栏；避免重复卡片标题。', 'Give lengthy notes a full row and avoid repeating panel titles.'])
const filter = guide(['filter'], ['filter'], geometry(3, 4, 4, 4), ['ui.select', 'ui.date-range'],
  ['读者需要改变哪个查看范围？', 'Which viewing scope should the reader control?'], ['有明确的字段、筛选条件和受影响组件。', 'Identify the field, conditions, and affected panels.'],
  ['按部门或周期选择查看范围', 'Choose a department or reporting period'], ['绑定和联动在画布配置；预览仅示意。', 'Configure bindings and interactions on the canvas.'])
const relationship = guide(['relationships'], process, broad, ['process.flow-chart', 'chart.graph'],
  ['对象之间如何连接？', 'How are items connected?'], ['结构由节点和连接组成；有方向时需要来源和目标。', 'Use nodes and links with source and target for directed edges.'],
  ['提交、复核、发布之间的路径', 'Path from submission to review to release'], ['密集连线会遮挡标签，需扩大区域或先筛选。', 'Give dense networks more room or filter before rendering.'])
const profile = guide(['overview', 'details'], ['main', 'detail', 'support'], broad, ['widget.employee-info', 'ui.detail-list'],
  ['这个对象的关键属性和记录是什么？', 'What are the main attributes and records for this item?'], ['以单个对象或清晰的组织单位为中心。', 'Center the view on one item or one defined organizational unit.'],
  ['人员概况、角色和任职记录', 'Employee profile, role, and appointment history'], ['多对象对比需使用共享维度和独立对比区。', 'Use shared dimensions and a separate comparison area for multiple entities.'])
const composition = guide(['composition'], focus, geometry(5, 8, 5, 9, 0, 2), ['chart.pie', 'chart.bar', 'chart.treemap'],
  ['各部分占同一个总量的多少？', 'How large is each part of one total?'], ['分类互斥，数值非负且总量大于零。', 'Use mutually exclusive categories, nonnegative values, and a positive total.'],
  ['各来源占同一批事项的比例', 'Share of cases from each source'], ['分项过多或相近时优先以排行比较；为图例留空间。', 'Prefer rankings for many similar shares and leave room for the legend.'])
const timeline = guide(['trend', 'relationships'], process, broad, ['process.event-timeline', 'chart.line'],
  ['事件按什么顺序发生？', 'In what order did events occur?'], ['有日期或明确顺序，节点可以简短描述。', 'Use dated or ordered events with short labels.'],
  ['从启动到验收的阶段事件', 'Milestone events from kickoff to acceptance'], ['需要明确起止日期与重叠任务时使用甘特图。', 'Use a Gantt chart for task durations and overlaps.'])

const defaults: Readonly<Record<string, DraftComponentGuidance>> = {
  'process.org-tree': guide(['relationships'], process, broad, ['process.relation-network', 'process.collaboration-graph'],
    ['谁向谁汇报？', 'Who reports to whom?'], ['逐层展示直接上级，每个下级只有一个直接上级。', 'Each subordinate has one direct manager.'],
    ['总监、组长与组员的隶属关系', 'Director, team leads and members'], ['跨项目任职用协作图，横向往来用关系网络。', 'Use a collaboration chart for project assignments and a network for peer links.']),
  'process.flow-chart': guide(['relationships'], process, broad, ['process.swimlane', 'process.dependency-graph', 'chart.sankey'],
    ['下一步做什么，未通过退回哪一步？', 'What happens next and where does a rejection lead?'], ['用箭头表示步骤、条件分支和退回路径。', 'Connect steps, conditional branches and return paths with arrows.'],
    ['申请未通过退回修改后重审', 'Return an application for revision and review'], ['分工与时段用泳道图，需要连线粗细表示数量时用桑基图。', 'Use swimlanes for timed responsibilities and a Sankey for amounts.']),
  'process.dependency-graph': guide(['relationships'], process, broad, ['process.gantt', 'process.flow-chart'],
    ['哪些前置任务完成后才能开始？', 'Which tasks must finish first?'], ['依赖有方向且不能成环，可突出关键路径。', 'Use directed, acyclic prerequisites to show a critical path.'],
    ['验收依赖施工和检测完成', 'Inspection depends on construction and testing'], ['有退回步骤用流程图，需要工期刻度用甘特图。', 'Use a flowchart for returns or a Gantt chart for a time scale.']),
  'process.swimlane': guide(['relationships'], process, broad, ['process.flow-chart', 'process.gantt'],
    ['各团队在哪个阶段负责哪项任务？', 'Which team owns each task at each stage?'], ['按职责分行、按时间阶段安排任务。', 'Organize work by owner and time period.'],
    ['各部门分阶段交接', 'Handoffs between teams by stage'], ['只有判断分支时用流程图。', 'Use a flowchart when only decisions matter.']),
  'process.collaboration-graph': guide(['relationships'], process, broad, ['process.relation-network', 'process.org-tree'],
    ['哪些人共同参与了哪些项目？', 'Who works on which projects?'], ['区分项目和人员两类节点，连线表示参与。', 'Link people to the projects they participate in.'],
    ['项目组与跨组成员协作', 'Projects and contributors across teams'], ['只看人员之间的联系用关系网络。', 'Use a network for person-to-person ties.']),
  'process.relation-network': guide(['relationships'], process, broad, ['chart.graph', 'process.org-tree'],
    ['哪些人或团队联系频繁？', 'Which people or teams interact frequently?'], ['展示成员名称、分组、负载和联系。', 'Show members, groups, workloads and their connections.'],
    ['跨部门协作强度', 'Cross-team collaboration intensity'], ['明确上下级用组织树。', 'Use an organization tree for reporting lines.']),
  'chart.graph': guide(['relationships'], process, broad, ['process.relation-network', 'chart.sankey'],
    ['多类对象之间有哪些联系？', 'How are different types of entities related?'], ['用节点和连线展示网络结构或联系强弱。', 'Use nodes and edges to show network structure or link strength.'],
    ['供应商、仓库和门店的联系', 'Links among suppliers, warehouses and stores'], ['明确流向和流量时优先桑基图。', 'Prefer a Sankey for directed quantities.']),
  'chart.echarts-example': guide(['overview'], focus, broad, ['chart.bar', 'chart.line'],
    ['想预览哪一种图表？', 'Which chart should appear?'],
    ['使用内置样例数据。', 'Uses built-in sample data.'],
    ['预览关系图力导布局', 'Preview a force-directed graph'],
    ['业务数据请选择相应的数图组件。', 'Use the corresponding workbench component for business data.']),
  'ui.section-heading': guide(['annotation'], ['annotation', 'support'], geometry(4, 3, 8, 3), ['ui.text-block'],
    ['这组图表回答什么问题？', 'What question do these charts answer?'],
    ['标题和副标题都是可编辑文本。', 'The heading and subtitle are editable text.'],
    ['经营概览与月度趋势', 'Operations overview and monthly trends'],
    ['标题用短语，详细口径放文字信息块。', 'Use a short heading and a text block for methodology.']),
  'ui.status-marker': guide(['overview', 'composition'], ['metric', 'support'], geometry(4, 3, 7, 4), ['chart.linked-status-details'],
    ['各状态分别有多少条记录？', 'How many records are in each state?'],
    ['绑定状态字段，可设置正常、预警和异常对应值。', 'Bind a status field and set the values for normal, warning, and abnormal.'],
    ['工单正常、预警和异常计数', 'Counts of normal, warning, and abnormal work orders'],
    ['一行计一条，重复记录会重复计数。', 'Each row is counted, including duplicates.']),
  'chart.linked-ranking-trend': guide(['comparison', 'trend'], compare, geometry(8, 8, 12, 11), ['chart.bar', 'chart.line'],
    ['谁的累计值最高，它的走势怎样？', 'Who ranks highest, and how has that metric changed over time?'],
    ['绑定对象、时间和可加总的数值，点选排行切换趋势。', 'Bind an entity, time, and an additive measure. Select a ranked entity to see its trend.'],
    ['订单量排行与所选区域的月度趋势', 'Order rankings and monthly trends for the selected region'],
    ['排行展示前八名；比率需先按正确口径聚合。', 'The ranking shows the top eight. Aggregate rates using the correct denominator first.']),
  'chart.linked-status-details': guide(['composition', 'details'], detail, geometry(8, 9, 12, 11), ['ui.table', 'chart.pie'],
    ['各状态有多少条记录，明细分别是什么？', 'How many records are in each state and which records are they?'],
    ['绑定状态和明细字段，点击状态筛选记录。', 'Bind a status and detail fields. Click a state to filter records.'],
    ['点击异常查看对应的工单', 'Select abnormal to see the relevant work orders'],
    ['分布按行计数，画布最多显示前 500 条匹配明细。', 'The chart counts rows and the detail view shows up to 500 matching records.']),
  'chart.bar': guide(['comparison'], compare, axis, ['ui.rank-list', 'ui.table', 'chart.line'],
    ['哪些类别更高或更低？', 'Which categories have higher or lower values?'], ['需要可比较的分类、数值和同一单位。', 'Use categories measured in comparable units.'],
    ['各岗位积压量从高到低', 'Open requests ranked by role'], ['数值轴从零开始；长分类名宜横排。', 'Use a zero baseline and put long labels on horizontal bars.']),
  'chart.line': guide(['trend'], focus, axis, ['chart.bar', 'chart.combo'],
    ['数值随时间怎样变化？', 'How does a value change over time?'], ['按可排序的日期或周期提供同口径数值。', 'Use consistently defined values and ordered dates or periods.'],
    ['按月观察岗位处理量', 'Track requests resolved by month'],
    ['缺测值应先处理；不同单位可分图或用标明单位的双轴图。', 'Handle missing measurements before binding. Use separate charts or label the units on a dual-axis chart.']),
  'chart.scatter': guide(['correlation', 'distribution'], focus, geometry(6, 8, 7, 9, 1, 1), ['chart.heatmap', 'chart.boxplot'],
    ['两项数值是否一起变化？', 'Do two measures vary together?'], ['每个观察对象有一对可比数值。', 'Use paired numeric values for each observation.'],
    ['对照等待时长和处理时长', 'Compare waiting and handling times'], ['重合点多时用透明度或改用热力图；相关不说明因果。', 'Use transparency or a heatmap for overplotting. Correlation alone cannot establish cause.']),
  'chart.combo': guide(['comparison', 'trend'], compare, broad, ['chart.bar', 'chart.line'],
    ['能否同看各期规模和走势？', 'How do amounts and trends compare across periods?'], ['不同系列必须共享有序分类；纵轴单位要标明。', 'Series must share ordered categories and use clearly labeled axes.'],
    ['按月对照完成量和完成率', 'Compare monthly completions and completion rate'], ['双轴不能据线条靠近推断数值相同，空间不足可拆图。', 'Avoid interpreting proximity across axes; separate charts when space is tight.']),
  'chart.funnel': guide(['conversion'], focus, geometry(7, 9, 9, 10, 1), ['chart.bar', 'ui.table'],
    ['在哪一阶段流失最多？', 'Where is the largest stage drop-off?'], ['按同一批对象的实际流转顺序提供非负且通常递减的计数。', 'Use nonnegative, generally decreasing counts for one cohort in stage order.'],
    ['投递、筛选、面试、发出录用和入职', 'Applications, screens, interviews, offers, and starts'], ['独立类别、反复流转或口径混合时使用柱图或流程图。', 'Use bars or a process chart for independent groups, loops, or mixed cohorts.']),
  'chart.histogram': guide(['distribution'], focus, axis, ['chart.boxplot', 'chart.bar'],
    ['哪些数值区间出现最频繁？', 'Which numeric ranges occur most often?'], ['使用一列原始连续数值并明确分箱口径。', 'Use one raw continuous measure with defined bins.'],
    ['岗位待处理天数按区间的记录数', 'Number of roles by days-open band'], ['分类计数使用柱图；结论受区间宽度影响。', 'Use bars for categories. Bin width affects the result.']),
  'chart.boxplot': guide(['distribution', 'comparison'], compare, axis, ['chart.histogram', 'chart.scatter'],
    ['哪些组的典型水平、离散程度或离群点不同？', 'Which groups differ in typical values, spread, or outliers?'],
    ['每组需要一批可比较的原始数值。', 'Use comparable numerical observations per group.'],
    ['不同流程的处理时长范围', 'Handling-time spread by process'], ['样本很少时优先显示实际散点。', 'Prefer individual points for small samples.']),
  'chart.heatmap': guide(['distribution', 'correlation'], focus, geometry(5, 8, 7, 9, 1, 1), ['chart.scatter', 'ui.pivot-table'],
    ['两个维度交叉处哪里更集中？', 'Which cells have higher values across two dimensions?'], ['每格有一个同口径值；明确缺值和零值的含义。', 'Use a comparable value per cell and distinguish zeros from missing values.'],
    ['星期与时段的会议密度', 'Meeting density by weekday and time band'], ['预留行列标题和色阶；需要读精确值时配表。', 'Reserve row, column, and color labels; use a table for exact values.']),
  'chart.map': guide(['regional', 'distribution'], focus, geometry(7, 10, 8, 12, 0, 2), ['chart.bar', 'ui.table'],
    ['业务活动集中在哪些地区，地点之间如何往来？', 'Where is activity concentrated, and how are locations connected?'],
    ['中国省份着色需要省名和数值。城市标记使用 type=city 和城市名。路线使用 type=route 和 source、target 起止城市。', 'For province shading use province and value. City markers use type=city and a city name. Routes use type=route plus source and target cities.'],
    ['各省出差次数、出差目的地与国内路线', 'Trips by province, travel destinations and domestic routes'],
    ['覆盖中国省份和内置城市。境外地点用排名表。精确比较各地数值时配排行或明细。', 'Covers China provinces and supported cities. Use a ranking for overseas locations or exact comparisons.']),
  'process.gantt': guide(['relationships', 'trend'], process, geometry(9, 10, 12, 11, 2, 1), ['process.event-timeline', 'ui.table'],
    ['任务什么时候开始、结束或相互重叠？', 'When do tasks begin, end, or overlap?'], ['每项有名称、有效起止日期，可附状态和负责人。', 'Use task names and valid start and end dates, optionally status and owner.'],
    ['需求、开发、验收的排期', 'Requirements, development, and acceptance schedule'], ['日期跨度长或任务过多时分阶段；文字列和时间轴都需空间。', 'Split long or dense schedules into stages and reserve room for titles and dates.']),
  'chart.radar': guide(['comparison'], compare, geometry(5, 8, 6, 9, 1, 1), ['chart.bar', 'chart.parallel'],
    ['少量对象在一组维度上的表现如何？', 'How do a few profiles compare across measures?'], ['维度需同一量纲或统一评分标准。', 'Use consistent units or a shared scoring rubric.'],
    ['对照沟通、交付和协作能力', 'Compare communication, delivery, and collaboration ratings'],
    ['系列和维度过多时轮廓难以区分；精确比较改用柱图。', 'Too many profiles or dimensions obscure differences; use bars for precision.']),
  'chart.tree': guide(['relationships'], process, broad, ['process.org-tree', 'chart.graph'],
    ['对象的父子结构如何展开？', 'How do child items branch from parents?'], ['每个子节点有明确父级，层级不可成环。', 'Each child needs a parent and the hierarchy must be acyclic.'],
    ['父部门到子部门的层级', 'Parent and child departments'], ['多父级或交叉关系改用网络图。', 'Use a network graph for cross-links or multiple parents.']),
  'chart.sankey': guide(['relationships', 'composition'], process, broad, ['process.flow-chart', 'chart.bar'],
    ['每条流向有多少量？', 'How much moves along each path?'], ['连接有来源、目标和同单位的非负权重。', 'Links require sources, targets, and nonnegative weights in the same units.'],
    ['事项来源流向各处理渠道', 'Cases flowing from sources to handling channels'],
    ['只有顺序或审批分支时改用流程图，避免误把线宽当成实际量。', 'Use a flowchart for unweighted paths or decisions.']),
  'ui.rank-list': guide(['comparison', 'details'], compare, geometry(4, 6, 5, 7, 1), ['chart.bar', 'ui.sortable-table'],
    ['前几名或积压最多的是谁？', 'Which items rank highest or have the biggest backlog?'], ['按同一指标排序并说明截取范围。', 'Sort by one comparable metric and communicate the cutoff.'],
    ['待处理事项最多的五个岗位', 'Five roles with the largest backlog'], ['需要完整清单时用明细表。', 'Use a table when readers need the whole list.']),
  'ui.detail-list': guide(['details'], detail, geometry(4, 5, 6, 7, 1), ['ui.table', 'ui.info-card'],
    ['一条记录的关键信息是什么？', 'What are the key attributes of one record?'], ['每项是字段名称与对应值。', 'Use field–value pairs.'],
    ['一个岗位的状态、负责人及更新时间', 'Status, owner, and last update for one role'], ['多条记录对比使用表格。', 'Use a table to compare multiple records.']),
  'ui.pivot-table': guide(['details', 'comparison'], detail, geometry(9, 10, 12, 11, 2), ['ui.table', 'chart.heatmap'],
    ['不同分组交叉后的汇总值是什么？', 'What are the aggregates at each grouping intersection?'], ['有行维度、列维度、聚合指标和明确汇总口径。', 'Use row and column dimensions and a clearly defined aggregation.'],
    ['部门与岗位类型交叉汇总', 'Department by role type'], ['高基数维度先过滤；原始行记录另列。', 'Filter high-cardinality dimensions and show raw records separately.']),
  'chart.sunburst': guide(['composition', 'relationships'], focus, geometry(7, 9, 9, 10, 0, 2), ['chart.treemap', 'chart.pie'],
    ['一个总量怎样由多层分类构成？', 'How do multiple category levels make up one total?'],
    ['有父子层级，叶子使用同口径的可加总数值。', 'Use a parent–child hierarchy and additive values at the leaves.'],
    ['按部门、目的地分层查看差旅费用', 'Break down travel spending by department and destination'],
    ['类别很多时用矩形树图。单层构成可用饼图。', 'Use a treemap for many categories or a pie for one level.']),
  'chart.treemap': guide(['composition', 'relationships'], focus, broad, ['chart.sunburst', 'chart.bar'],
    ['层级内哪些分项占用的面积最大？', 'Which groups account for most of a hierarchy?'],
    ['使用可加总的非负数值描述分类和可选父级。', 'Use additive nonnegative values for categories and optional parents.'],
    ['按业务线和项目查看预算构成', 'Show budget shares by business line and project'],
    ['要读取精确排名时使用柱图或排序表。', 'Use bars or a sorted table for exact rankings.']),
  'dsh-context.stacked-bar': guide(['comparison', 'composition'], compare, broad, ['chart.bar', 'chart.pie'],
    ['各组总量和组内构成怎样变化？', 'How do group totals and their mixes compare?'],
    ['每组有多个可加总且同单位的子类。', 'Use multiple additive subcategories in the same unit per group.'],
    ['比较不同部门的出差费用及交通、住宿构成', 'Compare trip costs and their transport and lodging components across teams'],
    ['精确比较同一个子类时使用分组柱图。', 'Use grouped bars for exact comparisons of one subcategory.']),
  'ui.progress-bar': guide(['overview', 'comparison'], ['metric', 'support', 'comparison'], compact, ['chart.gauge', 'ui.metric-card'],
    ['任务或指标离目标还有多远？', 'How much progress has been made toward a target?'],
    ['需要已完成量与目标或有定义的完成率。', 'Use a completed amount and target, or a defined completion rate.'],
    ['显示预算执行进度', 'Show budget utilization progress'],
    ['未定义目标时直接展示指标值。', 'Show the measured value alone when a target is unavailable.']),
  'ui.compare-panel': guide(['comparison'], compare, axis, ['chart.bar', 'ui.metric-card'],
    ['两个对象或期间差了多少？', 'How far apart are two items or periods?'],
    ['两个对象使用同一个指标、单位及统计口径。', 'Use the same measure, unit and definition for both items.'],
    ['本月和上月差旅总额对照', 'Compare this month’s travel spending with last month’s'],
    ['多对象排名使用柱图。', 'Use a bar chart for a ranking of many items.']),
}

const families: readonly [DraftComponentGuidance, readonly string[]][] = [
  [composition, ['chart.pie', 'dsh-context.donut', 'dsh-context.stacked-bar', 'chart.sunburst', 'chart.treemap']],
  [relationship, ['process.flow-chart', 'chart.graph', 'chart.tree', 'chart.sankey', 'process.org-tree', 'process.swimlane',
    'process.dependency-graph', 'process.data-lineage', 'process.collaboration-graph', 'process.relation-network', 'dsh-context.agent-graph']],
  [timeline, ['process.timeline', 'process.event-timeline', 'dsh-context.timeline']],
  [profile, ['widget.employee-info', 'widget.employee-basic', 'widget.employee-engagement', 'widget.employee-evidence', 'widget.employee-ability',
    'widget.employee-performance', 'widget.employee-timeline', 'widget.org-cadre', 'widget.org-composition', 'widget.org-efficiency',
    'widget.org-risk', 'widget.org-structure', 'widget.org-talent']],
  [chartTable, ['ui.table', 'ui.filterable-table', 'ui.sortable-table', 'ui.category-list']],
  [metric, ['ui.metric-card', 'ui.number-display', 'ui.progress-bar', 'ui.rating-bar', 'ui.compare-panel', 'chart.gauge', 'ui.status-indicator']],
  [notes, ['ui.annotation', 'ui.text-block', 'ui.image-block', 'ui.attachment', 'ui.avatar', 'ui.data-label', 'ui.data-source', 'ui.empty',
    'ui.error', 'ui.evidence', 'ui.icon', 'ui.info-card', 'ui.legend', 'ui.loading', 'ui.summary-card', 'ui.tag', 'ui.updated-at',
    'ui.card-container', 'ui.collapse-panel', 'ui.columns-container', 'ui.grid-container', 'ui.group-container', 'ui.popup-panel', 'ui.tabs-container']],
  [filter, ['ui.select', 'ui.multi-select', 'ui.date-range', 'ui.search', 'ui.radio-toggle', 'ui.number-range', 'ui.filter-status',
    'ui.chart-link', 'ui.drill-down', 'ui.pagination', 'ui.sort-control', 'ui.tooltip-hint']],
]
const byId = new Map(families.flatMap(([metadata, ids]) => ids.map(id => [id, metadata] as const)))

function variant(base: DraftComponentGuidance, example: Copy, limits: Copy, changes: Partial<DraftComponentGuidance> = {}): DraftComponentGuidance {
  return { ...base, ...changes, example: local(example), limits: local(limits) }
}

const pieVariants: Readonly<Record<string, DraftComponentGuidance>> = {
  donut: variant(composition, ['来源构成，中心显示总量', 'Source shares with a total in the center'],
    ['中心仅放简短数字或标签。', 'Use only a short value or label in the center.']),
  'half-donut': variant(composition, ['半圆展示三类事项的比例', 'Three case shares in a semicircle'],
    ['半圆下方留出图例空间，避免多扇区小标签。', 'Reserve legend room and avoid many small sectors.']),
  'rounded-donut': variant(composition, ['圆角扇区呈现几种清晰的类别', 'A few distinct categories in rounded sectors'],
    ['占比非常小时圆角不利于辨认，优先普通环形。', 'Use a standard donut when tiny slices are important.']),
  'nested-donut': variant(composition, ['内圈为一级分类，外圈为对应子类', 'Parent groups inside and matching subgroups outside'],
    ['只使用能逐层合计的父子关系，双层标签需留出更多空间。', 'Use consistent parent totals and allow more room for two rings of labels.'],
    { geometry: geometry(7, 10, 9, 11, 0, 2), alternatives: ['chart.sunburst', 'chart.treemap'] }),
  rose: variant(composition, ['若干类别以不同半径强调相对量级', 'Emphasize relative magnitudes with different radii'],
    ['要精确比较同单位数据时用柱图，避免把扇形半径误读为比例。', 'Use bars for precise comparisons to avoid treating radius as share.']),
}

const comboVariants: Readonly<Record<string, readonly [example: Copy, limits: Copy]>> = {
  'bar-line': [['各月处理量用柱，完成率用线', 'Completion amounts in bars and rates on a line'],
    ['单位不一致时标明两个纵轴。', 'Label both axes when units differ.']],
  'stacked-line': [['分类型处理量堆叠，叠加完成率走势', 'Stack amounts by category and overlay the completion rate'],
    ['分类过多可先合并小类，留够多系列图例空间。', 'Consolidate small groups when needed and reserve space for the series legend.']],
  'area-line': [['实际量铺为面积，目标量叠加在同一纵轴', 'Actuals as an area with a target line on the same scale'],
    ['共享轴要求同单位；填充避免遮盖目标线。', 'Shared axes require matching units; keep the target line visible above the fill.']],
  'bar-scatter': [['各对象的实际量与参考目标点', 'Actual quantities and reference targets by group'],
    ['只有共享分类和单位时才使用单轴。', 'Use one axis when categories and units match.']],
  pareto: [['按来源降序排列问题数并叠加累计占比', 'Rank issue sources and overlay cumulative share'],
    ['排序依据非负数；累计比例独立标轴。', 'Rank nonnegative counts and label the cumulative percentage axis.']],
  custom: [['为多个系列分别选择柱、线、面积或散点与对应轴', 'Choose marks and axes separately for each series'],
    ['清楚标识系列和单位；避免过多编码挤占主图。', 'Label series and units clearly and limit the number of encodings.']],
}

/** Readable minimum geometry includes the space for common headings, labels, and legends. */
export function getDraftComponentGuidance(componentId: string, props: Props = {}): DraftComponentGuidance {
  const metadata = (Object.hasOwn(defaults, componentId) ? defaults[componentId]
    : Object.hasOwn(supplemental, componentId) ? supplemental[componentId] : byId.get(componentId) ?? advancedGuidance(componentId)) ?? notes
  const usage = getComponentUsage(componentId, props)
  const base = { ...metadata, ...(usage && { usage }), geometry: mediaGeometry(componentId, props, componentSizes.get(componentId) ?? metadata.geometry),
    alternatives: metadata.alternatives.filter(id => id !== componentId) }
  if (componentId === 'chart.bar') {
    const horizontal = props.orientation === 'horizontal'
    const size = horizontal ? geometry(6, 8, 7, 9, 2) : axis
    switch (props.mode) {
      case 'ranking': return variant(base, ['逐月播放各团队排名变化', 'Play monthly shifts in team rankings'],
        ['绑定分类、数值和期次字段，按期次比较同一指标。', 'Bind a category, a measure and a period, then compare the same measure over time.'],
        { purposes: ['comparison', 'trend'], geometry: broad,
          conditions: local(['同一批对象有多个可排序的期次，关注名次变化。', 'Compare ranks of the same categories across ordered periods.']) })
      case 'grouped': return variant(base, ['同一组内比较实际和目标', 'Compare actual and target within each group'],
        ['系列使用同单位并保留图例。要同时看可相加分项与总量，用堆叠柱。不同单位应分别展示。', 'Keep series in the same unit and leave room for a legend. Use stacked bars for additive parts and totals. Show different units separately.'],
        { conditions: local(['每类有多个同单位数值，重点是并排比较各项高低。', 'Compare several values in the same unit side by side for each category.']),
          geometry: { ...size, minColumns: 6, minRows: 8, legendRows: 1 } })
      case 'stacked':
      case 'percent-stacked': {
        const percent = props.mode === 'percent-stacked'
        return variant(base, props.sampleSigned === true ? ['各对象相对基准的正负差额', 'Positive and negative differences from a baseline']
          : percent ? ['比较各部门内部类型比例', 'Compare within-department shares'] : ['对比各岗位总量及状态构成', 'Compare role totals and their status mix'],
        props.sampleSigned === true ? ['正负项分布在清晰的零轴两侧。', 'Plot positive and negative amounts on opposite sides of a visible zero line.']
          : percent ? ['分项非负且分组总量为正才有有效占比。要保留总量用普通堆叠，有正负差额可用正负条形图。', 'A valid share needs nonnegative parts and a positive group total. Use ordinary stacking to keep totals or diverging bars for signed differences.']
            : ['仅堆叠同单位、可相加的分项。独立计算的比率或实际与目标用分组柱比较。', 'Stack only additive parts in the same unit. Compare independent rates or actual versus target with grouped bars.'],
        { purposes: percent ? ['composition', 'comparison'] : ['comparison', 'composition'],
          conditions: local(props.sampleSigned === true ? ['同一基准上比较正负差额。', 'Compare gains and losses from a common baseline.']
            : percent ? ['只比较每组内部构成比例，各组分别归一到 100%。', 'Compare within-group shares, normalizing each group to 100%.']
              : horizontal ? ['类别名较长，同时比较总量与可相加的各分项。', 'Show totals and additive parts for long category names.']
                : ['各分项可以相加，既要看总量也要比较构成。', 'Compare totals together with their additive parts.']),
          geometry: { ...size, minColumns: 6, minRows: 9, preferredRows: Math.max(size.preferredRows, 9), legendRows: 1 } })
      }
      default: return horizontal ? variant(base, ['按长岗位名称显示积压排名', 'Backlog ranking with long role names'],
        ['左侧留足类别名空间，类别过多时用表格扩展。', 'Reserve left-side label space and use a table for additional rows.'],
        { geometry: size, conditions: local(['类别名较长或类别较多，横排便于比较名次。', 'Use horizontal bars for long labels or many ranked categories.']) }) : base
    }
  }
  if (componentId === 'chart.line') {
    if (props.showAnomalies === true) return variant(base,
      ['找出时间序列中需要核查的点', 'Identify points in a time series that need review'],
      ['绑定异常标记字段或配置同单位的阈值。', 'Bind a flag field or set a threshold in the same unit.'])
    if (typeof props.referenceTarget === 'number') return variant(base,
      ['对照目标值查看何时达标', 'See when a series reaches its target'],
      ['目标值与纵轴使用同一单位。', 'Use the same unit for the target and axis.'])
    if (typeof props.referenceBaseline === 'number') return variant(base,
      ['查看每期较固定基准的偏离', 'Compare each period with a fixed baseline'],
      ['基准值与纵轴使用同一单位。', 'Use the same unit for the baseline and axis.'])
    if (typeof props.referenceLower === 'number' && typeof props.referenceUpper === 'number') return variant(base,
      ['查看数据何时超出固定参考区间', 'See when values leave a fixed reference band'],
      ['上下限与纵轴使用同一单位，下限应小于上限。', 'Use axis units for both bounds and set the lower value below the upper value.'])
    if (props.intervalBand === true) return variant(base, ['每周预测及其上下限', 'Weekly forecast with upper and lower bounds'],
      ['每个期次绑定同单位的数值、下限和上限。', 'Bind a value, lower bound and upper bound in the same unit for each period.'])
    const changes = props.mode === 'multi' ? { geometry: geometry(6, 8, 8, 9, 1, 1) } : {}
    if (props.lineShape === 'area' || props.lineShape === 'gradient' || props.area === true) {
      return variant(base, props.lineShape === 'gradient' || props.areaFill === 'gradient'
        ? ['周期变化，渐变填充强调高低', 'Use a gradient to emphasize changes in magnitude']
        : ['以面积显示每周请求量变化', 'Show changes in weekly request volume as an area'],
      ['同一图避免叠放过多不透明填充；从可解释的基准填充。', 'Limit overlapping fills and use a meaningful fill baseline.'], changes)
    }
    if (props.mode === 'multi') {
      return variant(base, ['对照各渠道的每月处理量', 'Compare monthly completion counts across channels'],
        ['系列使用同一时间轴和统计单位，留出图例空间。', 'Share a time axis and units across series and reserve legend room.'], changes)
    }
  }
  if (componentId === 'chart.pie' && typeof props.mode === 'string' && Object.hasOwn(pieVariants, props.mode)) {
    const candidate = pieVariants[props.mode] ?? base
    return { ...candidate, ...(usage && { usage }), alternatives: candidate.alternatives.filter(id => id !== componentId) }
  }
  if (componentId === 'chart.heatmap' && props.mode !== 'matrix') {
    return variant(base, ['沿日历显示每日会议或事项密度', 'Show daily meeting or case density on a calendar'],
      ['日历模式需要可解析日期；非日期维度选矩阵模式。', 'Calendar mode requires valid dates; use matrix mode for other dimensions.'],
      { purposes: ['distribution', 'trend'], geometry: geometry(7, 8, 9, 9, 1, 1) })
  }
  if (componentId === 'chart.gauge') {
    return variant(base, props.mode === 'semicircle' ? ['半圆量程呈现当期目标达成率', 'Show current target attainment on a semicircular scale']
      : ['环形显示当前指标在预警量程中的位置', 'Place a current value in threshold bands on a circular scale'],
    ['必须说明量程和阈值；比较多项时用指标卡加对比图。', 'Set the scale and thresholds. Use metric cards with a comparison chart for multiple values.'],
    { geometry: geometry(4, 6, 5, 6, 0, 1) })
  }
  if (componentId === 'chart.radar' && props.mode === 'compare') {
    return variant(base, ['用同一评分标尺对照两个人员画像', 'Compare two employee profiles on the same scoring scale'],
      ['同一维度的尺度必须可比，图例不遮住顶点名称。', 'Use comparable scales and keep the legend clear of axis labels.'],
      { geometry: geometry(6, 9, 7, 10, 1, 1) })
  }
  if (componentId === 'chart.graph' && props.mode === 'hierarchy') {
    return variant(base, ['把依赖对象按上游和下游分层', 'Layer dependency nodes from upstream to downstream'],
      ['层内或回流连线较多时考虑力导向布局。', 'Consider a force layout for many links within layers or feedback loops.'],
      { geometry: geometry(8, 9, 12, 10, 2, 1) })
  }
  if (componentId === 'chart.tree' && props.orientation === 'vertical') {
    return variant(base, ['从顶端逐层展开组织关系', 'Show hierarchy levels from the top down'],
      ['层内分支宽时需要通栏；层级深时横排更容易查看。', 'Use a full row for broad branches and consider a horizontal tree for deep hierarchies.'],
      { geometry: geometry(8, 9, 12, 10, 1, 1) })
  }
  if (componentId === 'chart.boxplot' && props.orientation === 'horizontal') {
    return variant(base, ['比较多个长部门名对应的数值分布', 'Compare distributions for groups with long names'],
      ['左侧留出组名空间；组太多时分开呈现。', 'Leave room for labels on the left and split too many groups.'],
      { geometry: geometry(6, 8, 7, 9, 2, 1) })
  }
  if (componentId === 'chart.scatter' && props.mode === 'bubble') {
    return variant(base, ['位置对照处理时长与等待时长，气泡大小表示记录数', 'Plot handling and wait time, with bubble size for case count'],
      ['第三项使用非负数，标明大小含义并减少重叠。', 'Use a nonnegative third measure, label size encoding, and reduce overlap.'],
      { geometry: { ...base.geometry, minColumns: 7, preferredColumns: 8 } })
  }
  if (componentId === 'chart.funnel' && props.mode === 'pyramid') {
    return variant(base, ['按层显示入门、进阶、熟练三个层级规模', 'Show introductory, intermediate, and advanced levels by tier'],
      ['层级宽度用于有序规模比较；阶段流失应使用漏斗。', 'Use width for ordered tiers. Use a funnel to represent stage drop-off.'],
      { purposes: ['composition', 'comparison'], alternatives: ['chart.bar', 'ui.table'] })
  }
  if (componentId === 'chart.combo') {
    const copy = typeof props.composition === 'string' && Object.hasOwn(comboVariants, props.composition)
      ? comboVariants[props.composition] : comboVariants['bar-line']
    const limits: Copy = props.mode === 'shared' ? ['共享纵轴要求单位一致，并标明各系列。', 'Use matching units on the shared axis and identify each series.']
      : props.mode === 'dual' ? ['同时给出两个纵轴的单位，避免比较无关系列。', 'Label both units and avoid combining unrelated series.'] : copy[1]
    return variant(base, copy[0], limits, props.mode === 'shared' ? {} : { geometry: geometry(8, 9, 12, 10, 2, 1) })
  }
  return base
}

export function hasDraftComponentGuidance(componentId: string): boolean {
  return Object.hasOwn(defaults, componentId) || Object.hasOwn(supplemental, componentId) || byId.has(componentId)
    || Object.hasOwn(ADVANCED_ECHARTS_CHARTS, componentId)
}

const advancedFieldGuidance = {
  values: ['comparison', '一列对象名称和一列数值。', 'An item name and a numeric value.'],
  matrix: ['comparison', '每条记录包含行类别、列类别和数值。', 'Each record needs a row category, column category and measure.'],
  edges: ['relationships', '每条连线都有来源、目标和非负权重。', 'Every edge needs a source, target and nonnegative weight.'],
  xyz: ['correlation', '三列数值对应 X、Y、Z 轴。', 'Use three numeric columns for the X, Y and Z axes.'],
  coordinates: ['distribution', '每个对象包含两列数值坐标。', 'Each item needs two numeric coordinates.'],
  routes: ['relationships', '每条路线需要成对的起点和终点坐标。', 'Use paired start and end coordinates for every path.'],
  geoRoutes: ['regional', '每条路线需要起点和终点的经度、纬度。', 'Use longitude and latitude for both geographic endpoints.'],
  vectors: ['distribution', '在规则网格上记录 X、Y 和两个方向的速度。', 'Record X, Y and both velocity components on a regular grid.'],
  regions: ['regional', '使用与省级边界对应的地区名称以及一列数值。', 'Use province names matching the map and one measure.'],
  intervals: ['comparison', '对象名称、起点和终点，起止值使用相同单位。', 'Use an item name and two endpoints with matching units.'],
} as const

function advancedGuidance(id: string): DraftComponentGuidance | undefined {
  if (!Object.hasOwn(ADVANCED_ECHARTS_CHARTS, id)) return
  const item = ADVANCED_ECHARTS_CHARTS[id as keyof typeof ADVANCED_ECHARTS_CHARTS]
  const [purpose, zh, en] = advancedFieldGuidance[item.fields]
  const spatial = 'webgl' in item && item.webgl
  return {
    purposes: [purpose], roles: focus, geometry: spatial ? geometry(7, 9, 10, 11) : broad,
    question: item.description, conditions: { zh, en }, example: item.description,
    limits: spatial ? { zh: '需要启用 WebGL。用于对照精确值时可补充明细。', en: 'Requires WebGL. Add details for exact comparisons.' }
      : { zh: '明确字段口径，使用代表性的数据区间。', en: 'Define comparable fields and use a representative range.' },
    alternatives: purpose === 'relationships' ? ['chart.graph', 'chart.sankey'] : ['chart.bar', 'chart.scatter'],
  }
}

const supplemental: Readonly<Record<string, DraftComponentGuidance>> = {
  'chart.scatter-matrix': guide(['correlation', 'distribution'], focus, broad, ['chart.scatter', 'chart.parallel'],
    ['多项指标任意两项之间有什么关系？', 'How do pairs of measures relate to each other?'],
    ['绑定两至四个不同的数值列，可附对象标签。', 'Bind two to four distinct numeric columns and an optional item label.'],
    ['对照各团队成本、工时和产量之间的关系', 'Compare cost, effort and output across teams'],
    ['每格使用同一维度的统一量程，密集数据先筛选。', 'Each dimension uses a consistent scale. Filter dense records first.']),
  'chart.waterfall': guide(['comparison'], compare, broad, ['chart.bar', 'ui.table'],
    ['哪些增减项解释了起点到终点的差额？', 'Which contributions explain the net change?'],
    ['按步骤使用同单位的正负增减值与小计。', 'Use ordered signed changes and subtotals in the same unit.'],
    ['按原因拆解期初至期末待办量变化', 'Explain the change in open requests from start to end'],
    ['用途是解释累计增减；独立分类使用普通柱图。', 'Use standard bars for independent groups.']),
  'chart.effect-scatter': guide(['correlation', 'distribution'], focus, axis, ['chart.scatter', 'chart.heatmap'],
    ['哪些点需要在同一坐标中突出？', 'Which observations need emphasis on shared axes?'],
    ['使用配对数值，并定义高亮条件。', 'Use paired numbers and define a highlighting rule.'],
    ['对照两项时长并高亮超期对象', 'Compare two timing measures and highlight overdue items'],
    ['保留普通点作参照，避免过多高亮。', 'Keep regular points as context and limit highlights.']),
  'chart.parallel': guide(['correlation', 'distribution'], focus, broad, ['chart.radar', 'ui.table'],
    ['多项数值的组合是否呈现模式？', 'Do profiles show patterns across multiple measures?'],
    ['需要多个可解释的数值维度。', 'Use several interpretable numerical dimensions.'],
    ['对照不同岗位的等待、处理和复核时长', 'Compare waiting, handling, and review duration by role'],
    ['过多记录需筛选，轴的量程需明确。', 'Filter dense records and label axis ranges clearly.']),
  'chart.lines': guide(['relationships', 'regional'], process, broad, ['chart.map', 'process.flow-chart'],
    ['地点之间如何连通或流动？', 'How do locations connect or exchange flows?'],
    ['有起点和终点，可附方向和强度。', 'Use endpoints with optional direction and strength.'],
    ['不同地区间的交付路径', 'Delivery routes between regions'],
    ['没有地点或路径信息时使用普通流程图。', 'Use a process chart if locations or routes are unavailable.']),
  'chart.candlestick': guide(['trend'], focus, broad, ['chart.line', 'ui.table'],
    ['每期的开盘、收盘与区间波动如何？', 'What are each period’s open, close, and range?'],
    ['每期有开、高、低、收四项同单位数值。', 'Use open, high, low, and close in the same unit.'],
    ['按日查看价格区间和收盘方向', 'Daily price ranges and closing direction'],
    ['只有单值序列时使用折线。', 'Use a line for a single value per period.']),
  'chart.theme-river': guide(['trend', 'composition'], focus, broad, ['chart.line', 'dsh-context.stacked-bar'],
    ['各主题的量随时间怎样变化？', 'How do topic volumes change over time?'],
    ['使用同一时间轴上的多个非负系列。', 'Use nonnegative series on a shared time axis.'],
    ['不同事项类型每周的规模变化', 'Weekly volume by case type'],
    ['精确比较各系列时可改用折线或表格。', 'Use lines or a table to compare values precisely.']),
  'chart.pictorial-bars': guide(['comparison'], compare, axis, ['chart.bar', 'ui.rank-list'],
    ['能否用少量图标表示一个直观的量级？', 'Can repeated icons convey relative category sizes?'],
    ['各单位使用同一图形和比例。', 'Use the same icon and scale across categories.'],
    ['对照各组完成事项数量', 'Compare completed case counts across groups'],
    ['密集或需要精确标签时优先柱图。', 'Prefer standard bars for dense or precise comparisons.']),
  'chart.custom': guide(['comparison', 'trend'], compare, broad, ['chart.combo', 'chart.line'],
    ['能否在同一坐标系中表达多个系列？', 'Can several series share the same coordinate system?'],
    ['确认系列图形、单位和数据字段。', 'Define series marks, units, and data fields.'],
    ['各阶段的实际量和参考线', 'Actual values and a reference line by stage'],
    ['只在明确需要自定义表达时使用。', 'Use when a custom visual encoding is required.']),
}

export interface DraftComponentVariant {
  id: string
  name: LocalText
  props: Props
  guidance: DraftComponentGuidance
  aliases?: readonly string[]
}

export interface DraftChoiceSource {
  id: string
  name?: LocalText
  description?: LocalText
  keywords?: readonly string[]
  fields?: readonly DraftChoiceField[]
  draftGuidance?: DraftComponentGuidance
  draftVariants?: readonly DraftComponentVariant[]
}

interface DraftChoiceField {
  key: string
  label: LocalText
  role: string
  required: boolean
  multiple?: boolean
}

export interface DraftChoiceQuery {
  purpose?: DraftPurpose
  query?: string
  role?: DraftRole
  availableColumns?: number
  availableRows?: number
  excludeComponentIds?: readonly string[]
}

export interface DraftComponentChoice {
  componentId: string
  variant?: string
  name?: LocalText
  description?: LocalText
  props?: Props
  guidance: DraftComponentGuidance
  fields: readonly DraftChoiceField[]
  score: number
}

const normalize = (value: string) => value.normalize('NFKC').toLowerCase().trim()
const purposeQueries: Record<DraftPurpose, RegExp> = {
  overview: /概览|摘要|指标|总览|overview|summary|metrics?|kpi/iu,
  comparison: /对比|比较|差异|排名|排行|积压|卡在(?:哪个|哪些|什么)(?:岗位|部门|地区)|各岗位待处理(?!明细|清单)|compar|rank|backlog/iu,
  trend: /随时间|趋势|变化|走势|环比|同比|按(?:周|月|季度|年)|trend|over time|(?:weekly|monthly|quarterly|annual) (?:changes?|trends?)/iu,
  composition: /占比|构成|份额|组成|part of|share|composition|proportion/iu,
  distribution: /分布|区间|离散|频数|密度|distribut|spread|frequency|density/iu,
  correlation: /相关|关联性|散点|correlat|associat|scatter/iu,
  conversion: /流失|转化|漏斗|conversion|drop.off|funnel/iu,
  relationships: /关系链|关系图|流程|依赖|层级|网络|排期|组织架构|上下级|workflow|process|dependen|hierarchy|network/iu,
  regional: /地区|地理|区域|各省|地市|地域|目的地|都去(?:了)?哪|去向分布|出差路线|regional|geograph|\b(?:destination|map)s?\b/iu,
  details: /列表|表格|明细|清单|记录|details?|records?|table|list/iu,
  annotation: /标注|文字|说明|背景|notes?|annotation|text/iu,
  filter: /筛选|过滤|联动|搜索|filter|drill|search/iu,
}

export const DRAFT_PURPOSES = Object.keys(purposeQueries) as DraftPurpose[]
export const mentionsInternationalGeography = (text: string): boolean =>
  /境外|海外|国际|跨国|全球|世界地图|各国|\b(?:worldwide|global|international|overseas|world map)\b/iu.test(text)

/** Inferred purposes use the first matching phrase in the request. */
export function inferDraftPurpose(query: string): DraftPurpose | undefined {
  let purpose: DraftPurpose | undefined
  let first = Infinity
  for (const key of DRAFT_PURPOSES) {
    const index = query.search(purposeQueries[key])
    if (index >= 0 && index < first) {
      first = index
      purpose = key
    }
  }
  return purpose
}

/** Rank only registered choices supplied by the caller. Space limits filter out choices that need a larger slot. */
export function rankDraftComponentChoices(input: DraftChoiceQuery, candidates: readonly DraftChoiceSource[]): DraftComponentChoice[] {
  const query = normalize(input.query ?? '')
  if (!input.purpose) {
    const purposes = DRAFT_PURPOSES.map(key => ({ key, index: query.search(purposeQueries[key]) }))
      .filter(match => match.index >= 0).sort((a, b) => a.index - b.index)
    if (purposes.length > 1) {
      // Interleave before applying the caller's limit. One component may serve several goals.
      const lists = purposes.map(({ key }) => rankDraftComponentChoices({ ...input, purpose: key }, candidates))
      const ranked = new Map<string, DraftComponentChoice>()
      for (let i = 0; i < Math.max(...lists.map(list => list.length)); i++) {
        for (const list of lists) {
          const choice = list[i]
          if (!choice) continue
          const id = JSON.stringify([choice.componentId, choice.variant])
          if (!ranked.has(id)) ranked.set(id, choice)
        }
      }
      return [...ranked.values()]
    }
  }
  const purpose = input.purpose ?? inferDraftPurpose(query)
  const matches: DraftComponentChoice[] = []
  for (const candidate of candidates) {
    if (input.excludeComponentIds?.includes(candidate.id)) continue
    if (candidate.id === 'chart.map' && mentionsInternationalGeography(query)) continue
    const choices = [
      { id: undefined, name: candidate.name, props: undefined, aliases: candidate.keywords,
        guidance: candidate.draftGuidance ?? getDraftComponentGuidance(candidate.id) },
      ...(candidate.draftVariants ?? []),
    ]
    for (const choice of choices) {
      const { guidance } = choice
      const { minColumns, minRows } = guidance.geometry
      if (minColumns > (input.availableColumns ?? 12) || minRows > (input.availableRows ?? 24)) continue
      if (input.role && !guidance.roles.includes(input.role)) continue
      if (input.purpose && !guidance.purposes.includes(input.purpose)) continue
      const names = [choice.id ? `${candidate.id}:${choice.id}` : candidate.id, choice.name?.zh ?? '', choice.name?.en ?? '',
        ...(choice.aliases ?? [])].map(normalize)
      const description = [candidate.description, guidance.question, guidance.example].flatMap(label => label ? [label.zh, label.en] : [])
      const exact = query !== '' && names.includes(query)
      const named = query !== '' && names.some(name => name.includes(query))
      const described = query !== '' && description.some(label => normalize(label).includes(query))
      const purposeIndex = purpose === undefined ? -1 : guidance.purposes.indexOf(purpose)
      if (query && !exact && !named && !described && purposeIndex < 0 && input.purpose === undefined) continue
      const score = (exact ? 100 : named ? 60 : described ? 20 : 0)
        + (purposeIndex === 0 ? 20 : purposeIndex > 0 ? 10 : 0)
        + (input.role === guidance.roles[0] ? 3 : 0) - (choice.id ? 1 : 0)
      matches.push({ componentId: candidate.id, variant: choice.id, name: choice.name, description: candidate.description,
        props: choice.props, guidance, fields: candidate.fields ?? [], score })
    }
  }
  return matches.sort((left, right) => right.score - left.score)
}
