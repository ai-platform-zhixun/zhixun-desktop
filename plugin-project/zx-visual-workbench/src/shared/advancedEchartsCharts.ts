import type { LocalText } from './schema'

interface AdvancedChartMetadata {
  title: LocalText
  description: LocalText
  fields: 'values' | 'matrix' | 'edges' | 'xyz' | 'coordinates' | 'routes' | 'geoRoutes' | 'vectors' | 'regions' | 'intervals'
  webgl?: true
}

const local = (zh: string, en: string): LocalText => ({ zh, en })

function chart(title: LocalText, description: LocalText, fields: AdvancedChartMetadata['fields'],
  webgl?: true): AdvancedChartMetadata {
  return { title, description, fields, webgl }
}

export const ADVANCED_ECHARTS_CHARTS = {
  'chart.matrix': chart(local('行列矩阵', 'Row and column matrix'), local('按行和列对照每个交叉项的数值。', 'Compare values at the intersections of row and column categories.'), 'matrix'),
  'chart.chord': chart(local('和弦图', 'Chord diagram'), local('用环形连线对照类别之间的流量。', 'Compare flows between categories along a circular layout.'), 'edges'),
  'chart.custom-range': chart(local('区间条形图', 'Interval bars'), local('使用自定义系列绘制每个对象的起止区间。', 'Draw a start and end interval for each item with a custom series.'), 'intervals'),
  'chart.dataset': chart(local('数据集柱状图', 'Dataset columns'), local('在 ECharts 数据集中排序原始记录，并将分类和数值映射到系列。', 'Sort records in an ECharts dataset and encode category and value in a series.'), 'values'),
  'chart.data-zoom': chart(local('可缩放时间序列', 'Zoomable time series'), local('拖动缩放条或在图内滚动，聚焦选定的时间区段。', 'Drag the range slider or scroll inside the plot to focus on a time interval.'), 'values'),
  'chart.graphic': chart(local('带目标标注的趋势图', 'Trend with an annotated target'), local('用 ECharts 图形元素在图内标注目标与最新读数。', 'Add an ECharts graphic annotation with the target and latest reading.'), 'values'),
  'chart.rich-text': chart(local('带富文本标签的排行图', 'Ranking with rich labels'), local('以独立样式显示排名、对象名称和实际读数。', 'Format the rank, item name and reading with separate text styles.'), 'values'),
  'chart.globe': chart(local('地球点位', 'Globe locations'), local('把带经纬度的地点标到可旋转的地球上。', 'Plot longitude and latitude on a rotatable globe.'), 'coordinates', true),
  'chart.bar-3d': chart(local('三维柱状图', '3D columns'), local('通过柱高展示两个分类交叉后的数值。', 'Use column height to show a measure across two category axes.'), 'matrix', true),
  'chart.scatter-3d': chart(local('三维散点图', '3D scatter plot'), local('在三维坐标中考察三个数值字段的关系。', 'Explore relationships among three numeric fields in a 3D plot.'), 'xyz', true),
  'chart.surface': chart(local('网格曲面', 'Grid surface'), local('在规则数值网格上绘制连续曲面。', 'Draw a continuous surface on a regular numerical grid.'), 'xyz', true),
  'chart.map-3d': chart(local('三维省域地图', '3D province map'), local('按省级区域显示数值和立体高度。', 'Show values and extrusion heights for provinces.'), 'regions', true),
  'chart.lines-3d': chart(local('三维地区路径', '3D geographic paths'), local('在三维地图上绘制带经纬度的起终点路线。', 'Draw routes between geographic endpoints on a 3D map.'), 'geoRoutes', true),
  'chart.line-3d': chart(local('三维轨迹折线', '3D trajectory line'), local('按记录顺序连接三维位置，显示一条轨迹。', 'Connect 3D positions in record order to trace a trajectory.'), 'xyz', true),
  'chart.scatter-gl': chart(local('密集散点图', 'Dense scatter plot'), local('在平面坐标中显示大量点及其分布。', 'Show a large set of points in a two-dimensional distribution.'), 'coordinates', true),
  'chart.lines-gl': chart(local('密集路线图', 'Dense route map'), local('在同一平面坐标中绘制大量起终点连线。', 'Draw many paths between pairs of points on shared axes.'), 'routes', true),
  'chart.flow-gl': chart(local('矢量流场', 'Vector flow field'), local('用运动粒子展示规则网格上的方向和速度。', 'Use moving particles to show direction and speed on a regular grid.'), 'vectors', true),
  'chart.graph-gl': chart(local('大规模关系网络', 'Large relationship network'), local('用 WebGL 显示由来源、目标和权重组成的网络。', 'Display a network of source, target and weight records with WebGL.'), 'edges', true),
} satisfies Record<string, AdvancedChartMetadata>
