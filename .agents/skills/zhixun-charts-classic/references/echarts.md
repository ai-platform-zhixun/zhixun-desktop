# ECharts 与 dShell

在支持脚本的页面可使用本机已安装的 ECharts。图表颜色在 ECharts 内由主题与 option 设定。使用 [主题适配器](../assets/dshell-echarts.mjs) 从图表所在元素读取 dShell 的文字、强调色和边框变量，设置坐标文字、分割线、工具提示与系列颜色。

```js
import * as echarts from 'echarts'
import { makeDshellTheme } from './dshell-echarts.mjs'

const target = document.getElementById('delivery-trend')
echarts.registerTheme('dshell', makeDshellTheme(getComputedStyle(target)))
const chart = echarts.init(target, 'dshell')
chart.setOption({
  animation: false,
  xAxis: { type: 'category', data: ['一月', '二月', '三月'] },
  yAxis: { type: 'value', minInterval: 1 },
  series: [{ name: '交付', type: 'bar', data: [9, 12, 15] }],
})
```

容器使用可测量的高度。React 中在元素挂载后初始化，尺寸变化时调用 `chart.resize()`，组件卸载时调用 `chart.dispose()`。对照图表与数据表的数值，并检查轴文字、网格线和系列颜色。

智询静态预览可展示图表导出的本地 PNG，并配一张可阅读的数据表。静态 JSON 渲染器负责生成表格和文字。如果任务要求图片，渲染后在相应卡片里添加带替代文本的 img 元素，并使用同目录 PNG 的相对路径。浏览器交互版把 ECharts 打进本地资源，页面运行时使用本机文件。

