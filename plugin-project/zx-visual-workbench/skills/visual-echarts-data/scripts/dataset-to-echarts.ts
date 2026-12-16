import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import type { EChartsOption } from 'echarts'

const chartTypes = ['bar', 'line', 'pie', 'scatter'] as const
type ChartType = typeof chartTypes[number]
type Cell = string | number
type Row = Record<string, unknown>

function record(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(field + ' 必须为非空文本。')
  return value.trim()
}

function cell(row: Row, field: string, position: number, numeric: boolean): Cell {
  const value = Object.hasOwn(row, field) ? row[field] : undefined
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    if (!numeric) return value.trim()
    if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(value.trim())) {
      const number = Number(value)
      if (Number.isFinite(number)) return number
    }
  }
  throw new Error(`第 ${position} 行「${field}」${numeric ? '缺失或不是有限数值' : '缺失或无法作为分类'}。`)
}

function axisLabel(unit: string) {
  return { formatter: unit ? '{value} ' + unit : '{value}', color: '#475569' }
}

export function datasetToECharts(input: unknown): EChartsOption {
  if (!record(input) || !record(input.chart) || !Array.isArray(input.rows)) throw new Error('输入需要 rows 和 chart。')
  const { chart, rows } = input
  if (!rows.length) throw new Error('数据集没有记录。')
  const type = chartTypes.find(entry => entry === chart.type)
  if (!type) throw new Error('图型须为 bar、line、pie 或 scatter。')
  const title = text(chart.title, 'chart.title')
  const x = text(chart.x, 'chart.x')
  const y = (Array.isArray(chart.y) ? chart.y : [chart.y]).map(field => text(field, 'chart.y'))
  if (!y.length || new Set([x, ...y]).size !== y.length + 1) throw new Error('分类列和数值列须各不相同。')
  if ((type === 'pie' || type === 'scatter') && y.length !== 1) throw new Error('饼图和散点图需要绑定一个数值列。')
  const unit = chart.unit === undefined ? '' : text(chart.unit, 'chart.unit')
  const xUnit = chart.xUnit === undefined ? '' : text(chart.xUnit, 'chart.xUnit')
  const categories = new Set<string>()
  const source = rows.map((entry, index) => {
    if (!record(entry)) throw new Error(`第 ${index + 1} 行必须为对象。`)
    const raw = cell(entry, x, index + 1, type === 'scatter')
    const category = type === 'scatter' ? raw : String(raw)
    if (type !== 'scatter' && categories.has(String(category))) throw new Error(`分类「${category}」重复，请先按该字段汇总。`)
    categories.add(String(category))
    const values = y.map(field => Number(cell(entry, field, index + 1, true)))
    if (type === 'pie' && values[0] < 0) throw new Error(`第 ${index + 1} 行为负数，不能计算占比。`)
    return [category, ...values]
  })
  if (type === 'pie' && !source.some(row => Number(row[1]) > 0)) throw new Error('占比合计须大于零。')

  const option: EChartsOption = {
    title: { text: title, left: 20, top: 16, textStyle: { color: '#0f172a', fontSize: 19 } },
    backgroundColor: '#ffffff',
    textStyle: { fontFamily: 'Microsoft YaHei, Noto Sans CJK SC, sans-serif' },
    color: ['#2863cc', '#0b897d', '#c47720', '#7250ac'],
    animation: false,
    dataset: {
      source,
      sourceHeader: false,
      dimensions: [{ name: x, type: type === 'scatter' ? 'float' : 'ordinal' },
        ...y.map(name => ({ name, type: 'float' as const }))],
    },
    tooltip: { trigger: type === 'pie' || type === 'scatter' ? 'item' : 'axis' },
  }
  if (type === 'pie') {
    return { ...option, legend: { bottom: 15 }, series: [{
      type, name: y[0], center: ['50%', '51%'], radius: ['34%', '59%'],
      encode: { itemName: x, value: y[0] },
      label: { formatter: '{b} · {d}%', color: '#334155' },
    }] }
  }
  const minInterval = source.every(row => row.slice(1).every(Number.isInteger)) ? 1 : undefined
  const label = { show: source.length <= 12 && y.length === 1, position: 'top' as const }
  return {
    ...option,
    legend: { show: y.length > 1, bottom: 8 },
    grid: { left: 74, right: 46, top: 78, bottom: y.length > 1 ? 68 : 54 },
    xAxis: type === 'scatter'
      ? { type: 'value', name: x, nameLocation: 'middle', nameGap: 33, axisLabel: axisLabel(xUnit) }
      : { type: 'category', axisLabel: { color: '#475569', hideOverlap: true } },
    yAxis: { type: 'value', name: type === 'scatter' ? y[0] : undefined, minInterval, axisLabel: axisLabel(unit) },
    series: y.map(name => ({
      type, name, encode: { x, y: name, tooltip: [x, name] },
      ...(type === 'bar' ? { barMaxWidth: 76, label } : {}),
      ...(type === 'line' ? { symbolSize: 8, label } : {}),
      ...(type === 'scatter' ? { symbolSize: 11, itemStyle: { opacity: 0.68 } } : {}),
    })),
  }
}

export async function renderEChartsSvg(option: EChartsOption): Promise<string> {
  const { init } = await import('echarts').catch((error: unknown): typeof import('echarts') => {
    if (!record(error) || error.code !== 'ERR_MODULE_NOT_FOUND') throw error
    const require = createRequire(resolve('package.json'))
    return require('echarts') as typeof import('echarts')
  })
  const chart = init(null, undefined, { renderer: 'svg', ssr: true, width: 820, height: 410 })
  try {
    chart.setOption(option)
    return chart.renderToSVGString()
  } finally {
    chart.dispose()
  }
}

async function main(): Promise<void> {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { svg: { type: 'string' } } })
  if (positionals.length !== 1) throw new Error('用法：node dataset-to-echarts.ts <输入.json> [--svg <输出.svg>]')
  const input: unknown = JSON.parse((await readFile(positionals[0], 'utf8')).replace(/^\uFEFF/u, ''))
  const option = datasetToECharts(input)
  if (values.svg) await writeFile(values.svg, await renderEChartsSvg(option), { flag: 'wx' })
  process.stdout.write(JSON.stringify(option, null, 2) + '\n')
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch((error: unknown) => {
    process.stderr.write((error instanceof Error ? error.message : String(error)) + '\n')
    process.exitCode = 1
  })
}
