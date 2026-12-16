/** Binding constraints that cannot be inferred from the registered field names alone. */
export const componentBindingNotes: Readonly<Partial<Record<string, readonly [zh: string, en: string]>>> = {
  'chart.combo': [
    '各系列使用同一列日期或类别。给柱形和折线各选对应的数值；单位不同时用双轴并标注单位。',
    'Use one date or category field for all series. Bind the measures for bars and lines, and label separate axes for different units.',
  ],
  'chart.waterfall': [
    '按增减发生的顺序提供各阶段的带符号变化量，纵向位置按累计值计算。',
    'Supply signed changes in stage order. The vertical position follows the running total.',
  ],
  'chart.histogram': [
    '一行是一条数值观测。使用原始数值，由组件分箱后统计各区间频数。',
    'Use one raw numeric observation per row. The chart bins the observations and counts each interval.',
  ],
  'chart.scatter': [
    '每行对应同一对象的一对 X、Y 数值。可用系列字段区分组，用标签识别单个对象。',
    'Each row contains paired X and Y measurements for the same entity. Use a series for grouping and a label for individual observations.',
  ],
  'chart.effect-scatter': [
    'X、Y 必须来自同一条观测。可用标签识别要解释的点，所有组使用可比的坐标单位。',
    'X and Y must come from the same observation. Label individual points and use comparable axis units across groups.',
  ],
  'chart.scatter-matrix': [
    '一行对应一个对象的各项数值。可增加第三、第四个数值字段，查看不同变量的两两关系。',
    'Each row contains measures for one entity. Add third and fourth numeric fields to examine more pairwise relationships.',
  ],
  'chart.map': [
    '按中国省级区域名称绑定指标。先统一行政区口径和单位，再按省份整理可比较的数值。',
    'Bind a measure to Chinese province-level region names. Use a consistent administrative level and unit across provinces.',
  ],
  'chart.candlestick': [
    '绑定时间和收盘价，按时间升序排列。保留名为 open、high、low 的列以提供开盘价、最高价和最低价。',
    'Bind time and closing price in ascending time order. Keep columns named open, high, and low to supply the other OHLC values.',
  ],
  'chart.radar': [
    '各对象必须共享同一组维度和可比的评分尺度。用系列字段区分不同对象。',
    'Use the same dimensions and comparable rating scales for all entities. Bind a series field to distinguish them.',
  ],
  'chart.boxplot': [
    '每个分类提供多条原始数值观测。组件使用这些观测计算该类的分布位置和离散程度。',
    'Provide several raw observations per category so the chart can calculate each group’s location and spread.',
  ],
  'chart.heatmap': [
    '矩阵模式把分类映射到行、系列映射到列。每个交叉位置使用同一单位的数值。',
    'In matrix mode, category maps to rows and series maps to columns. Use a consistent unit at each intersection.',
  ],
  'chart.graph': [
    '使用能与节点 ID 对齐的来源和目标。标签用于显示名称，权重用于表达连线强弱。',
    'Match source and target values to node IDs. Labels provide readable names and weights express link strength.',
  ],
  'chart.lines': [
    '用省级区域名称填写起点和终点，并提供同一单位的流量。检查两个端点都能映射到内置底图。',
    'Supply province-level source and destination names with flows in a consistent unit. Verify both endpoints match the bundled map.',
  ],
  'chart.tree': [
    '每个节点使用唯一 ID，父节点列引用直接上级。根节点的父节点留空。',
    'Use a unique ID for each node and a parent field referencing its immediate parent. Leave the parent blank for roots.',
  ],
  'chart.treemap': [
    '绑定类别及非负、可加总的数值。要显示分区时，再用分组字段给类别指定上一级。',
    'Bind a category and a nonnegative additive value. Use the group field to assign categories to parent groups.',
  ],
  'chart.sunburst': [
    '节点 ID 唯一，父节点引用直接上级。各子项按同一口径汇总，避免父项和子项重复计量。',
    'Use unique node IDs and references to direct parents. Keep one aggregation convention to avoid double-counting parent and child values.',
  ],
  'chart.parallel': [
    '用标签识别对象，提供多个数值维度。比较前统一各维度的口径，分组列可用于区分对象群。',
    'Identify observations by label and provide multiple numeric dimensions. Use comparable definitions and a group field when needed.',
  ],
  'chart.sankey': [
    '每行是一条有方向的流，填写来源、目标和非负流量。各条流的计量单位一致。',
    'Each row is a directed flow with source, target, and nonnegative amount. Use a consistent unit across flows.',
  ],
  'chart.funnel': [
    '每一行是一阶段的非负计数。按同一批对象的真实流转顺序整理阶段。',
    'Supply a nonnegative count per stage, ordered by the progression of the same cohort.',
  ],
  'chart.gauge': [
    '绑定单个指标，并为它配置同一单位的最小值、最大值和阈值。',
    'Bind one measure and configure its minimum, maximum, and thresholds in the same unit.',
  ],
  'chart.pictorial-bars': [
    '绑定类别和可比较的数值。需要用重复图标表达数量时，给所有类别使用同一图标尺度。',
    'Bind categories and comparable values. For repeated icons, use the same scale across all categories.',
  ],
  'chart.theme-river': [
    '每行绑定时间、系列和数值。各系列共享可比较的时间刻度与计量单位。',
    'Bind time, series, and value per row. Use comparable time points and units across series.',
  ],
  'chart.matrix': [
    '分类是行，系列是列。先整理每个行列交叉项的数值，避免用重复记录定义同一格。',
    'Category defines rows and series defines columns. Prepare one value per cell and resolve duplicate intersections before binding.',
  ],
  'chart.chord': [
    '每行提供连线两端的类别及流量。用相同名称标识同一端点，流量使用非负值。',
    'Provide two endpoint categories and a nonnegative flow per row. Use consistent names for the same endpoints.',
  ],
  'chart.custom': [
    '所有自定义系列共享分类轴；绑定分类和数值，按需使用系列字段区分组。',
    'Custom series share the category axis. Bind category and value, and add a series field when you need grouping.',
  ],
  'chart.custom-range': [
    '每行给出一个类别和两个同单位的数值端点，起点小于或等于终点。',
    'Supply an item and two numeric endpoints in the same unit. The start must be at or before the end.',
  ],
  'process.gantt': [
    '每行给出任务名称及可解析的起止日期。使用依赖线时，任务 ID 必须唯一且前置任务能找到。',
    'Provide a task name and parseable start and end dates per row. For dependencies, use unique task IDs and resolvable predecessors.',
  ],
  'chart.dataset': [
    '提供分类及数值字段。更改排序只调整呈现顺序，原数据仍按同一分类口径组织。',
    'Provide category and numeric columns. Sort order changes presentation while preserving the category definitions.',
  ],
  'chart.data-zoom': [
    '在分类字段中按时间顺序提供日期或周期，并为各点绑定同单位的数值。',
    'Supply dates or periods in time order and bind measurements with a consistent unit.',
  ],
  'chart.graphic': [
    '绑定有序时间字段和数值；目标配置与纵轴使用同一单位。',
    'Bind an ordered period field and a measure. Configure the target in the same unit as the vertical axis.',
  ],
  'ui.section-heading': [
    '在属性中输入标题和可选副标题。这个组件可直接放在一组图表上方。',
    'Enter the heading and optional subtitle in properties. Place the component above a group of related charts.',
  ],
  'ui.status-marker': [
    '把业务状态列绑定到状态字段。配置正常、预警、异常各自对应的原始值；统计按行计数。',
    'Bind a status column and configure the raw value for each status. Counts are calculated per row.',
  ],
  'chart.rich-text': [
    '绑定对象类别和同尺度数值。为每个对象提供用于比较的单一指标。',
    'Bind entity categories and values on a common scale. Provide one comparable measure per entity.',
  ],
  'chart.globe': [
    '用十进制度数绑定经度和纬度。可绑定名称帮助定位点位。',
    'Bind longitude and latitude in decimal degrees. Add a name to identify each point.',
  ],
  'chart.bar-3d': [
    '两个分类字段定义底面网格，数值决定柱高。先按两个分类汇总，给每个格点提供一个数值。',
    'Two category fields define the grid, and the measure determines column height. Aggregate to one value per grid cell.',
  ],
  'chart.scatter-3d': [
    '每行提供同一对象的 X、Y、Z 数值，分类字段可区分组。',
    'Provide X, Y, and Z measurements for the same entity on each row. Use a category to distinguish groups.',
  ],
  'chart.surface': [
    'X、Y 构成规则网格，Z 是每个网格位置的数值。绑定前检查重复坐标和缺失格点。',
    'X and Y form a regular grid, and Z is the value at each location. Check duplicate coordinates and missing cells before binding.',
  ],
  'chart.map-3d': [
    '用内置中国底图能识别的省级名称绑定数值。各区域的指标应共享同一口径。',
    'Bind values to province-level names recognized by the bundled China map. Use a consistent measure across regions.',
  ],
  'chart.lines-3d': [
    '每行填写一条路线的起点和终点经纬度，单位均为十进制度数。',
    'Provide start and end longitude and latitude in decimal degrees for each route.',
  ],
  'chart.line-3d': [
    '每行提供 X、Y、Z 坐标。按轨迹推进顺序排列记录，组件依次连接。',
    'Provide X, Y, and Z coordinates per row. Order rows by progression along the trajectory so the chart connects them correctly.',
  ],
  'chart.scatter-gl': [
    '给每个点提供同一对平面坐标单位下的 X、Y 数值。分类字段可区分不同点群。',
    'Provide X and Y for every point in a shared coordinate system. Use the category field to distinguish groups.',
  ],
  'chart.lines-gl': [
    '每行填写一条连线的起点和终点坐标。两端使用同一平面坐标系和单位。',
    'Provide a start and an end point per row, using the same planar coordinate system and units.',
  ],
  'chart.flow-gl': [
    '给规则网格的每个位置提供 X、Y 坐标及水平、垂直两个速度分量。',
    'Provide X and Y plus horizontal and vertical velocity components at each location on a regular grid.',
  ],
  'chart.graph-gl': [
    '每行提供来源节点、目标节点和非负连线权重。用一致的名称标识同一节点。',
    'Provide source, target, and a nonnegative link weight per row. Identify each node consistently.',
  ],
}
