import { StoreError } from './projects'

export type Population = 'active' | 'all'
export interface TravelFacts {
  roster: { 员工编号: string; 部门: string }[]
  events: { 出差编号: string; 员工编号: string; 省份: string; 出发日期: string }[]
}

export function travelFacts(clock = new Date()): TravelFacts {
  const month = Math.floor(clock.getMonth() / 3) * 3 + 1
  const two = (n: number) => String(n).padStart(2, '0')
  const roster = [8, 4].flatMap((size, i) => Array.from({ length: size }, (_, j) => ({
    员工编号: ['A', 'B'][i] + two(j + 1), 部门: ['甲部', '乙部'][i],
  })))
  // Concentrate repeated trips in one department, spread them across the other.
  const events = [0, 0, 1, 1, 0, 1, 8, 9, 10, 11, 8, 9, 10, 11].map((person, index) => ({
    出差编号: 'T' + two(index + 1), 员工编号: roster[person].员工编号,
    省份: [4, 5, 13].includes(index) ? '四川' : index < 8 ? '江苏' : '浙江',
    出发日期: clock.getFullYear() + '-' + two(month) + '-' + two(index + 1),
  }))
  return { roster, events }
}

export function summarizeTravel({ roster, events }: TravelFacts, population: Population) {
  const fail = (message: string): never => { throw new StoreError('invalid-draft-example', message) }
  if (events.length > 36 || roster.length > 36) fail('每张示意表最多 36 行，请缩小范围。')
  const people = new Map(roster.map(person => [person.员工编号, person.部门]))
  if (!people.size || people.size !== roster.length || roster.some(p => !p.员工编号 || !p.部门)) fail('名册需有部门和唯一的员工编号。')
  const ids = new Set<string>()
  for (const row of events) {
    if (!row.出差编号 || ids.has(row.出差编号)) fail('出差编号缺失或重复。')
    ids.add(row.出差编号)
    if (!people.has(row.员工编号) || !row.省份) fail('请检查员工名册与省份。')
  }
  const distinct = (rows: typeof events) => new Set(rows.map(r => r.员工编号)).size
  const byProvince = [...new Set(events.map(r => r.省份))].map(省份 => {
    const rows = events.filter(row => row.省份 === 省份)
    return { 省份, 人次: rows.length, 人数: distinct(rows) }
  })
  const ranking = [...new Set(people.values())].map(部门 => {
    const rows = events.filter(row => people.get(row.员工编号) === 部门)
    const 人数 = population === 'all' ? roster.filter(p => p.部门 === 部门).length : distinct(rows)
    return { 部门, 次数: rows.length, 人数, 人均次数: 人数 ? rows.length / 人数 : null }
  }).sort((a, b) => (b.人均次数 ?? -1) - (a.人均次数 ?? -1))
  return { byProvince, ranking }
}

export function populationChoice(prompt: string): Population | undefined {
  const answer = prompt.trim().replace(/[。！]$/u, '')
  if (/^(?:部门人均出差次数)?(?:改为|改成)?(?:只算|按)?(?:实际出差(?:的)?(?:员工|人)|出过差的人)(?:计算)?$/u.test(answer)) return 'active'
  if (/^(?:部门人均出差次数)?(?:改为|改成)?(?:按)?部门全员(?:计算)?$/u.test(answer)) return 'all'
}
