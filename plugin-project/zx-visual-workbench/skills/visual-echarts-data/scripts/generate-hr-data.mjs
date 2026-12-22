import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const months = [
  { month: '2026-07', end: '2026-07-31', hires: 4 },
  { month: '2026-08', end: '2026-08-31', hires: 3 },
  { month: '2026-09', end: '2026-09-30', hires: 4 },
  { month: '2026-10', end: '2026-10-31', hires: 3 },
  { month: '2026-11', end: '2026-11-30', hires: 4 },
]
const asOf = months.at(-1).end
const root = 'D00'
const departments = [
  { id: 'D01', name: '销售部', location: '上海', job: '客户经理', plan: 12 },
  { id: 'D02', name: '研发部', location: '杭州', job: '软件工程师', plan: 14 },
  { id: 'D03', name: '交付部', location: '成都', job: '实施顾问', plan: 11 },
  { id: 'D04', name: '财务部', location: '上海', job: '财务分析师', plan: 7 },
  { id: 'D05', name: '人力资源部', location: '杭州', job: '人力专员', plan: 7 },
  { id: 'D06', name: '运营部', location: '成都', job: '运营专员', plan: 10 },
]
const departmentOrder = [0, 1, 2, 1, 4, 1, 3, 0, 2, 5, 1, 5, 0, 1, 2, 4, 5, 1]
const leaves = new Map([
  [3, '2026-07-23'], [8, '2026-08-11'], [19, '2026-08-25'], [11, '2026-09-15'],
  [18, '2026-10-12'], [31, '2026-10-27'], [24, '2026-11-09'], [38, '2026-11-13'], [45, '2026-11-25'],
])
const transfers = new Map([
  [4, { date: '2026-08-18', department: 5 }],
  [10, { date: '2026-09-10', department: 1 }],
  [34, { date: '2026-10-22', department: 2 }],
  [52, { date: '2026-11-27', department: 0 }],
])
const promotions = new Map([[6, '2026-07-15'], [16, '2026-09-14'], [28, '2026-10-21'], [43, '2026-11-19']])
const surnames = ['林', '陈', '周', '顾', '许', '沈', '蒋', '姚', '罗', '孟', '温', '苏', '陶', '徐', '杜', '夏']
const names = ['宁', '知远', '语乔', '晴川']
const serial = number => String(number).padStart(3, '0')

function shift(day, offset) {
  const date = new Date(day + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}

function hiresByDate() {
  const established = Array.from({ length: 36 }, (_, index) => {
    const year = 2024 + index % 3
    const month = String(1 + (index * 5) % 6).padStart(2, '0')
    return `${year}-${month}-${String(6 + (index * 3) % 19).padStart(2, '0')}`
  })
  return established.concat(months.flatMap(({ month, hires }) =>
    Array.from({ length: hires }, (_, index) => `${month}-${19 + index}`)))
}

function makePeople() {
  return hiresByDate().map((hired, index) => {
    const number = index + 1
    return {
      number, id: 'HR-' + serial(number), hired, left: leaves.get(number),
      startingDepartment: departments[departmentOrder[index % departmentOrder.length]], initialGrade: 1 + index % 4,
      name: number === 13 ? '林宁' : surnames[index % surnames.length] + names[Math.floor(index / surnames.length)],
      gender: index % 2 === 0 ? '女' : '男', birthYear: 1978 + (index * 7) % 25,
      education: ['大专', '本科', '本科', '硕士'][index % 4],
      employment: index % 9 === 0 ? '实习' : index % 7 === 0 ? '合同制' : '正式',
    }
  })
}

function activeOn(person, day) {
  return person.hired <= day && (!person.left || day < person.left)
}

function assignmentOn(person, day) {
  const transfer = transfers.get(person.number)
  const promotion = promotions.get(person.number)
  const department = transfer && transfer.date <= day ? departments[transfer.department] : person.startingDepartment
  const grade = person.initialGrade + Number(promotion !== undefined && promotion <= day)
  return { 部门编号: department.id, 部门: department.name, 岗位: department.job, 职级: 'P' + grade, 工作地: department.location }
}

function ageBand(person, day) {
  const age = Number(day.slice(0, 4)) - person.birthYear
  return age < 30 ? '29岁及以下' : age < 40 ? '30–39岁' : age < 50 ? '40–49岁' : '50岁及以上'
}

function makeEvents(people) {
  const events = people.flatMap(person => {
    const move = transfers.get(person.number)
    const promotion = promotions.get(person.number)
    const changes = [
      { date: person.hired, type: '入职', reason: '招聘入职' },
      ...(move ? [{ date: move.date, type: '调岗', reason: '内部流动' }] : []),
      ...(promotion ? [{ date: promotion, type: '晋升', reason: '职级调整' }] : []),
      ...(person.left ? [{ date: person.left, type: '离职', reason: person.number % 2 ? '个人原因' : '合同到期' }] : []),
    ]
    return changes.map(({ date, type, reason }) => {
      const before = type === '入职' ? null : assignmentOn(person, shift(date, -1))
      const after = type === '离职' ? null : assignmentOn(person, date)
      return {
        日期: date, 月份: date.slice(0, 7), 员工编号: person.id, 事件类型: type, 事由: reason,
        原部门编号: before?.部门编号 ?? '', 原部门: before?.部门 ?? '',
        新部门编号: after?.部门编号 ?? '', 新部门: after?.部门 ?? '',
        原职级: before?.职级 ?? '', 新职级: after?.职级 ?? '',
      }
    })
  })
  return events.sort((left, right) => left.日期.localeCompare(right.日期) || left.员工编号.localeCompare(right.员工编号))
    .map((event, index) => ({ 异动编号: 'EV-' + serial(index + 1), ...event }))
}

function makeAttendance(people) {
  const rows = []
  for (let day = '2026-07-01', index = 0; day <= asOf; day = shift(day, 1), index++) {
    const weekday = new Date(day + 'T00:00:00Z').getUTCDay()
    if (weekday === 0 || weekday === 6) continue
    for (const person of people) {
      if (!activeOn(person, day)) continue
      const pattern = person.number * 11 + index
      const leave = pattern % 31 === 0 ? 8 : pattern % 23 === 0 ? 4 : 0
      const absent = leave === 0 && pattern % 67 === 0 ? 8 : 0
      const late = leave === 0 && absent === 0 && pattern % 13 === 0 ? 5 + pattern % 16 : 0
      const overtime = leave === 0 && absent === 0 && pattern % 7 === 0 ? 1 + pattern % 3 : 0
      const { 部门编号, 部门 } = assignmentOn(person, day)
      const regular = 8 - leave - absent
      rows.push({
        员工编号: person.id, 日期: day, 月份: day.slice(0, 7), 部门编号, 部门,
        应出勤工时: 8, 常规工时: regular, 实际工时: regular + overtime, 加班工时: overtime,
        请假工时: leave, 缺勤工时: absent, 迟到分钟: late,
        出勤状态: absent ? '缺勤' : leave ? '请假' : late ? '迟到' : '正常',
      })
    }
  }
  return rows
}

function makePerformance(people) {
  const periods = [{ quarter: '2026Q2', end: '2026-06-30' }, { quarter: '2026Q3', end: '2026-09-30' }]
  return periods.flatMap(({ quarter, end }, index) => people.filter(person => activeOn(person, end)).map(person => {
    const { 部门编号, 部门, 职级 } = assignmentOn(person, end)
    const result = 66 + (person.number * 7 + index * 5) % 34
    const behavior = 73 + (person.number * 3 + index * 7) % 27
    const score = (result * 7 + behavior * 3) / 10
    return {
      员工编号: person.id, 季度: quarter, 评估期末: end, 部门编号, 部门, 职级,
      结果得分: result, 行为得分: behavior, 综合得分: score,
      绩效等级: score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : 'D',
    }
  }))
}

function makeRecruitment(people) {
  const hired = people.filter(person => person.hired >= '2026-07-01').map(person => ({
    department: person.startingDepartment, applied: shift(person.hired, -14), interview: shift(person.hired, -9),
    offer: shift(person.hired, -5), hired: person.hired, employee: person.id,
  }))
  const remaining = Array.from({ length: 36 }, (_, index) => {
    const applied = months[index % months.length].month + '-05'
    return {
      department: departments[index % departments.length], applied, interview: index < 18 ? shift(applied, 5) : '',
      offer: index < 8 ? shift(applied, 10) : '', hired: '', employee: '',
    }
  })
  return [...hired, ...remaining].map((entry, index) => ({
    候选编号: 'CAND-' + serial(index + 1), 部门编号: entry.department.id, 部门: entry.department.name, 招聘岗位: entry.department.job,
    来源渠道: ['内部推荐', '社会招聘', '校园招聘'][index % 3], 投递日期: entry.applied, 面试日期: entry.interview,
    录用通知日期: entry.offer, 入职日期: entry.hired, 录用员工编号: entry.employee,
    当前阶段: entry.hired ? '已入职' : entry.offer ? '已发录用通知' : entry.interview ? '已面试' : '已投递',
  }))
}

export function createHrDatasets() {
  const people = makePeople()
  const organization = [
    { 部门编号: root, 部门: '智询样例公司', 上级部门编号: '', 工作地: '' },
    ...departments.map(({ id, name, location }) => ({ 部门编号: id, 部门: name, 上级部门编号: root, 工作地: location })),
  ]
  const roster = people.map(person => ({
    员工编号: person.id, 姓名: person.name, ...assignmentOn(person, person.left ? shift(person.left, -1) : asOf),
    性别: person.gender, 年龄段: ageBand(person, asOf), 学历: person.education, 用工类型: person.employment,
    入职日期: person.hired, 离职日期: person.left ?? '', 任职状态: activeOn(person, asOf) ? '在职' : '离职', 名册日期: asOf,
  }))
  const snapshots = months.flatMap(({ month, end }) => people.filter(person => activeOn(person, end)).map(person => ({
    月份: month, 月末日期: end, 员工编号: person.id, ...assignmentOn(person, end),
    用工类型: person.employment, 年龄段: ageBand(person, end),
  })))
  const staffing = months.flatMap(({ month }) => departments.map(({ id, name, plan }, index) => ({
    月份: month, 部门编号: id, 部门: name, 计划编制: plan + Number(month >= '2026-10' && index < 2),
  })))
  return [
    { id: '01-organization', title: '组织架构', grain: '每个组织节点一行', keys: ['部门编号'], rows: organization },
    { id: '02-employee-roster', title: '员工名册', grain: '每名员工一行', keys: ['员工编号'], rows: roster },
    { id: '03-month-end-headcount', title: '月末在职快照', grain: '每月每名在职员工一行', keys: ['月份', '员工编号'], rows: snapshots },
    { id: '04-employee-movements', title: '人员异动', grain: '每次人事变动一行', keys: ['异动编号'], rows: makeEvents(people) },
    { id: '05-attendance-hours', title: '考勤工时', grain: '每个排班日每名员工一行', keys: ['日期', '员工编号'], rows: makeAttendance(people) },
    { id: '06-quarterly-performance', title: '季度绩效', grain: '每季度每名参评员工一行', keys: ['季度', '员工编号'], rows: makePerformance(people) },
    { id: '07-recruitment-pipeline', title: '招聘进程', grain: '每个候选记录一行', keys: ['候选编号'], rows: makeRecruitment(people) },
    { id: '08-staffing-plan', title: '月度编制', grain: '每月每个业务部门一行', keys: ['月份', '部门编号'], rows: staffing },
  ]
}

function csvCell(value) {
  const text = String(value ?? '')
  return /[,"\r\n]/u.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text
}

async function main() {
  const [, , out, ...extra] = process.argv
  if (!out || extra.length) throw new Error('用法：node generate-hr-data.mjs <新输出目录>')
  const datasets = createHrDatasets()
  await mkdir(out)
  for (const dataset of datasets) {
    const columns = Object.keys(dataset.rows[0])
    const lines = [columns.join(','), ...dataset.rows.map(row => columns.map(column => csvCell(row[column])).join(','))]
    await writeFile(join(out, dataset.id + '.csv'), '\uFEFF' + lines.join('\r\n') + '\r\n', { flag: 'wx' })
    console.log(`${dataset.title}\t${dataset.rows.length} 行`)
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(error => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
