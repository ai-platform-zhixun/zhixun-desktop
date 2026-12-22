import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { bindRows } from '../src/shared/transforms.ts'
import { datasetToECharts, renderEChartsSvg } from '../skills/visual-echarts-data/scripts/dataset-to-echarts.ts'

const { values } = parseArgs({ options: { out: { type: 'string' } } })
const fixture = new URL('../skills/visual-echarts-data/assets/hr-fixture.json', import.meta.url)
const { roster, hours } = JSON.parse(await readFile(fixture, 'utf8'))
const active = { op: 'filter', field: '任职状态', equals: '在职' }
const departmentCount = { op: 'aggregate', groupField: '部门', valueField: '工号', fn: 'countDistinct', as: '在职人数' }
const byDepartment = rows => bindRows(rows, { category: '部门', value: '在职人数' }, [active, departmentCount], {}).rows
const headcount = byDepartment(roster)
const dailyHours = bindRows(hours, { category: '日期', value: '工时合计' }, [
  { op: 'aggregate', groupField: '日期', valueField: '实际工时', fn: 'sum', as: '工时合计' },
  { op: 'sort', field: '日期', order: 'asc' },
], {}).rows

assert.deepEqual(headcount, [
  { 部门: '销售部', 在职人数: 3 }, { 部门: '研发部', 在职人数: 2 }, { 部门: '财务部', 在职人数: 1 },
])
assert.deepEqual(dailyHours.map(row => row.工时合计), [45, 47, 44])
assert.deepEqual(byDepartment([...roster, roster[0]]), headcount)
assert.deepEqual(byDepartment([...roster, { ...roster[0], 工号: 'DEMO-009' }]).map(row => row.在职人数), [4, 2, 1])

const figures = [
  { file: 'hr-department-headcount', rows: headcount, chart: { type: 'bar', title: '各部门在职人数', x: '部门', y: '在职人数', unit: '人' }, expected: ['销售部', '研发部', '财务部'] },
  { file: 'hr-headcount-share', rows: headcount, chart: { type: 'pie', title: '部门在职人员构成', x: '部门', y: '在职人数', unit: '人' }, expected: ['50%', '33.33%', '16.67%'] },
  { file: 'hr-daily-hours', rows: dailyHours, chart: { type: 'line', title: '每日实际工时', x: '日期', y: '工时合计', unit: '小时' }, expected: ['2026-11-16', '2026-11-17', '2026-11-18'] },
  { file: 'hr-overtime-scatter', rows: hours, chart: { type: 'scatter', title: '加班工时与实际工时', x: '加班工时', y: '实际工时', unit: '小时', xUnit: '小时' }, expected: ['加班工时', '实际工时'] },
]

const bar = figures[0]
assert.deepEqual(datasetToECharts(bar).dataset.source, [['销售部', 3], ['研发部', 2], ['财务部', 1]])
assert.deepEqual(datasetToECharts(figures[2]).dataset.source.map(row => row[1]), [45, 47, 44])
assert.equal(datasetToECharts(figures[3]).dataset.source.length, 18)
assert.deepEqual(datasetToECharts(figures[3]).dataset.source[0], [0, 8])
assert.throws(() => datasetToECharts({ ...bar, rows: [{ 部门: '销售部' }] }), /第 1 行「在职人数」/u)
assert.throws(() => datasetToECharts({ ...bar, rows: [...headcount, headcount[0]] }), /分类「销售部」重复/u)
assert.throws(() => datasetToECharts({ ...bar, rows: [] }), /数据集没有记录/u)

const rendered = []
for (const figure of figures) {
  const option = datasetToECharts(figure)
  const svg = await renderEChartsSvg(option)
  assert.match(svg, /^<svg\b/u)
  assert.ok(svg.includes(figure.chart.title))
  for (const label of figure.expected) assert.ok(svg.includes(label), figure.file + ' · 缺少 ' + label)
  rendered.push({ file: figure.file, option, svg })
}

if (values.out) {
  const out = resolve(values.out)
  await mkdir(out, { recursive: true })
  for (const { file, option, svg } of rendered) {
    await writeFile(join(out, file + '.svg'), svg, { flag: 'wx' })
    await writeFile(join(out, file + '.option.json'), JSON.stringify(option, null, 2) + '\n', { flag: 'wx' })
  }
}
console.log('4 张人力单图已实际渲染。各部门在职 3 / 2 / 1 人，每日实际工时 45 / 47 / 44 小时，散点 18 条。')
