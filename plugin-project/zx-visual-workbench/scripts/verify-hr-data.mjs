import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { bindRows } from '../src/shared/transforms.ts'
import { datasetToECharts, renderEChartsSvg } from '../skills/visual-echarts-data/scripts/dataset-to-echarts.ts'
import { createHrDatasets } from '../skills/visual-echarts-data/scripts/generate-hr-data.mjs'

const { values } = parseArgs({ options: { out: { type: 'string' } } })
const datasets = createHrDatasets()
const [org, roster, snapshots, events, attendance, performance, recruiting, staffing] = datasets.map(dataset => dataset.rows)
const countBy = (rows, field, name) => bindRows(rows, { category: field, value: name }, [
  { op: 'aggregate', groupField: field, valueField: '员工编号', fn: 'countDistinct', as: name },
], {}).rows
const orgById = new Map(org.map(row => [row.部门编号, row]))
const employeeById = new Map(roster.map(row => [row.员工编号, row]))

for (const { id, rows, keys } of datasets) {
  const unique = new Set()
  for (const row of rows) {
    const parts = keys.map(key => row[key])
    assert.ok(parts.every(Boolean), id + ' 主键为空')
    const key = JSON.stringify(parts)
    assert.ok(!unique.has(key), id + ' 主键重复 ' + key)
    unique.add(key)
    for (const employee of [row.员工编号, row.录用员工编号].filter(Boolean)) assert.ok(employeeById.has(employee), id)
    for (const [code, label] of [
      ['部门编号', '部门'], ['原部门编号', '原部门'], ['新部门编号', '新部门'], ['上级部门编号', undefined],
    ]) {
      if (row[code]) {
        const department = orgById.get(row[code])
        assert.ok(department, id + ' 未知部门')
        if (label) assert.equal(row[label], department.部门)
      }
    }
  }
}
assert.equal(roster.length, 54)
assert.equal(roster.filter(row => row.任职状态 === '离职').length, 9)
assert.ok(new Set(roster.map(row => row.姓名)).size < roster.length)
assert.equal(attendance.length, 4453)

const monthly = countBy(snapshots, '月份', '月末在职人数')
assert.deepEqual(monthly.map(row => row.月末在职人数), [39, 40, 43, 44, 45])
const finalMonth = monthly.at(-1).月份
const latest = snapshots.filter(row => row.月份 === finalMonth)
assert.deepEqual(latest.map(row => row.员工编号).sort(),
  roster.filter(row => row.任职状态 === '在职').map(row => row.员工编号).sort())

const running = new Map(org.map(row => [row.部门编号, 0]))
for (const row of performance.filter(row => row.季度 === '2026Q2')) {
  running.set(row.部门编号, running.get(row.部门编号) + 1)
}
for (const { 月份 } of monthly) {
  for (const event of events.filter(row => row.月份 === 月份)) {
    if (event.事件类型 === '调岗') assert.notEqual(event.原部门编号, event.新部门编号)
    if (event.原部门编号) running.set(event.原部门编号, running.get(event.原部门编号) - 1)
    if (event.新部门编号) running.set(event.新部门编号, running.get(event.新部门编号) + 1)
  }
  const actual = Map.groupBy(snapshots.filter(row => row.月份 === 月份), row => row.部门编号)
  for (const [department, count] of running) assert.equal(count, actual.get(department)?.length ?? 0, 月份 + ' ' + department)
}

for (const row of [...attendance, ...snapshots, ...performance]) {
  const person = employeeById.get(row.员工编号)
  const date = row.日期 ?? row.月末日期 ?? row.评估期末
  assert.ok(person.入职日期 <= date && (!person.离职日期 || date < person.离职日期))
  if ('应出勤工时' in row) {
    assert.equal(row.常规工时, row.应出勤工时 - row.请假工时 - row.缺勤工时)
    assert.equal(row.实际工时, row.常规工时 + row.加班工时)
  }
  if ('综合得分' in row) assert.equal(row.综合得分, (row.结果得分 * 7 + row.行为得分 * 3) / 10)
}

const pipeline = Object.entries({
  投递: '投递日期', 面试: '面试日期', 录用通知: '录用通知日期', 入职: '入职日期',
}).map(([阶段, field]) => ({ 阶段, 候选人数: recruiting.filter(row => Boolean(row[field])).length }))
assert.deepEqual(pipeline.map(row => row.候选人数), [54, 36, 26, 18])
const newHires = events.filter(row => row.事件类型 === '入职' && row.月份 >= '2026-07')
assert.deepEqual(recruiting.filter(row => row.录用员工编号).map(row => row.录用员工编号).sort(), newHires.map(row => row.员工编号).sort())
for (const row of recruiting) {
  const stages = [row.投递日期, row.面试日期, row.录用通知日期, row.入职日期]
  for (let index = 1; index < stages.length; index++) {
    if (stages[index]) assert.ok(stages[index - 1] && stages[index - 1] <= stages[index])
  }
  if (row.录用员工编号) assert.equal(employeeById.get(row.录用员工编号).入职日期, row.入职日期)
}

const byDepartment = new Map(countBy(latest, '部门编号', '在职人数').map(row => [row.部门编号, row.在职人数]))
const plan = staffing.filter(row => row.月份 === finalMonth).map(row => ({
  ...row, 在职人数: byDepartment.get(row.部门编号) ?? 0,
}))
assert.equal(plan.reduce((total, row) => total + row.在职人数, 0), 45)
assert.equal(plan.reduce((total, row) => total + row.计划编制, 0), 63)
const overtime = bindRows(attendance, { category: '月份', value: '加班合计' }, [
  { op: 'aggregate', groupField: '月份', valueField: '加班工时', fn: 'sum', as: '加班合计' },
], {}).rows
assert.deepEqual(overtime.map(row => row.加班合计),
  monthly.map(row => attendance.filter(entry => entry.月份 === row.月份).reduce((total, entry) => total + entry.加班工时, 0)))

const examples = [
  { file: 'month-end-headcount', rows: monthly, chart: { type: 'line', title: '月末在职人数', x: '月份', y: '月末在职人数', unit: '人' }, label: '2026-11' },
  { file: 'department-staffing', rows: plan, chart: { type: 'bar', title: '11 月部门人数与计划编制', x: '部门', y: ['在职人数', '计划编制'], unit: '人' }, label: '计划编制' },
  { file: 'recruitment-stages', rows: pipeline, chart: { type: 'bar', title: '各招聘阶段候选人数', x: '阶段', y: '候选人数', unit: '人' }, label: '录用通知' },
  { file: 'monthly-overtime', rows: overtime, chart: { type: 'line', title: '月度加班工时', x: '月份', y: '加班合计', unit: '小时' }, label: '小时' },
]
const rendered = []
for (const { file, chart, rows, label } of examples) {
  const option = datasetToECharts({ rows, chart })
  const svg = await renderEChartsSvg(option)
  assert.match(svg, /^<svg\b/u)
  assert.ok(svg.includes(chart.title) && svg.includes(label), file)
  rendered.push({ file, svg })
}
if (values.out) {
  await mkdir(values.out)
  for (const { file, svg } of rendered) await writeFile(join(values.out, file + '.svg'), svg, { flag: 'wx' })
}
console.log('8 张表已核对，4 张 ECharts 单图已渲染。')
console.log('月末在职 ' + monthly.map(row => row.月末在职人数).join(' / ') + ' 人。')
console.log('招聘各阶段 ' + pipeline.map(row => row.候选人数).join(' / ') + ' 人。')
