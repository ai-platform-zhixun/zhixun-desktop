import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { renderCard, renderCatalogBlock } from '../../../shared/chart-catalog/render.mjs'

const css = readFileSync(new URL('../assets/context-charts.css', import.meta.url), 'utf8')
  + '\n' + readFileSync(new URL('../../../shared/chart-catalog/components.css', import.meta.url), 'utf8')
const documentStyles = [
  ':root { color-scheme: dark; }',
  ':root:has(> body > .context-theme-light) { color-scheme: light; }',
  'body { margin: 0; background: #19191a; }',
  'body:has(> .context-theme-light) { background: #f3f4f7; }',
].join('\n')
const format = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const colors = new Set(['green', 'blue', 'amber', 'teal', 'purple', 'slate', 'pink', 'orange'])
const badgeStatuses = { done: ' context-badge-done', wait: ' context-badge-wait', plain: '' }
const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

function text(value) {
  if (typeof value !== 'string' && !Number.isFinite(value)) throw new Error('字段需要文字或有限数字')
  return String(value).replace(/[&<>"']/g, char => escapes[char])
}

function array(value, label) {
  if (!Array.isArray(value)) throw new Error(label + '需要数组')
  return value
}

function number(value, label) {
  if (!Number.isFinite(value) || value < 0) throw new Error(label + '需要有限非负数')
  return value
}

const fraction = (value, total) => total ? value / total * 100 : 0
const sum = values => number(values.reduce((total, value) => total + value, 0), '合计')
const itemTotal = items => sum(items.map(item => item.value))
const ratio = (value, total) => format.format(fraction(value, total)) + '%'

function tableCell(cell, numericColumn) {
  if (typeof cell === 'object' && cell?.badge) {
    const { label, status = 'plain' } = cell.badge
    if (!Object.hasOwn(badgeStatuses, status)) throw new Error('未知状态 ' + status)
    return `<td><span class="context-badge${badgeStatuses[status]}">${text(label)}</span></td>`
  }
  const numeric = numericColumn ? ' class="context-table-number"' : ''
  return `<td${numeric}>${text(cell)}</td>`
}

function table(block) {
  const columns = array(block.columns, '表格列')
  if (!columns.length) throw new Error('表格需要至少一列')
  const rows = array(block.rows, '表格行')
  for (const row of rows) {
    if (array(row, '表格行').length !== columns.length) throw new Error('表格列数与行内容不一致')
  }
  const numericColumns = columns.map((_, index) => rows.some(row => typeof row[index] === 'number'))
  const headings = columns.map((column, index) => {
    const numeric = numericColumns[index] ? ' class="context-table-number"' : ''
    return `<th scope="col"${numeric}>${text(column)}</th>`
  }).join('')
  const body = rows.map(row => {
    const cells = row.map((cell, index) => tableCell(cell, numericColumns[index])).join('')
    return `<tr>${cells}</tr>`
  }).join('')
  const empty = `<tr><td colspan="${columns.length}" class="context-table-empty">暂无数据</td></tr>`
  return `<div class="context-table-scroll" tabindex="0" role="region" aria-label="${text(block.label ?? '可滚动的明细表')}">`
    + `<table class="context-data-table"><thead><tr>${headings}</tr></thead><tbody>${body || empty}</tbody></table></div>`
}

function facts(block) {
  return '<dl class="context-facts">' + array(block.items, '键值明细').map(item =>
    `<div><dt>${text(item.label)}</dt><dd>${text(item.value)}</dd></div>`,
  ).join('') + '</dl>'
}

function series(item) {
  if (!colors.has(item.color)) throw new Error('未知图表颜色 ' + item.color)
  return { label: text(item.label), color: `var(--context-${item.color})` }
}

function parts(items) {
  return array(items, '图表数据').map(item => ({ ...series(item), value: number(item.value, '图表数值') }))
}

function legend(items, unit, total) {
  return '<ul class="context-legend">' + items.map(item =>
    `<li><div class="context-legend-line"><i style="--series:${item.color}"></i><strong>${item.label}</strong>`
    + (total === undefined ? '' : `<b class="context-share">${ratio(item.value, total)}</b>`) + '</div>'
    + (item.value === undefined ? '' : `<small>${format.format(item.value)}${unit}</small>`) + '</li>',
  ).join('') + '</ul>'
}

function ring(items, unit, caption) {
  const total = itemTotal(items)
  const nonzero = items.filter(item => item.value > 0)
  const stops = []
  let cursor = 0
  for (const item of nonzero) {
    const width = fraction(item.value, total)
    // Match the source chart's half-percent gap and preserve very small slices.
    const cut = nonzero.length > 1 ? Math.min(0.25, width / 4) : 0
    const end = Math.min(cursor + width, 100)
    if (cut) stops.push(`transparent ${cursor}% ${cursor + cut}%`)
    stops.push(`${item.color} ${cursor + cut}% ${end - cut}%`)
    if (cut) stops.push(`transparent ${end - cut}% ${end}%`)
    cursor = end
  }
  const fill = stops.length ? ` style="--ring-fill:conic-gradient(${stops.join(',')})"` : ''
  return `<div class="context-ring-row"><div class="context-ring"${fill}><div class="context-ring-center">`
    + `<strong>${format.format(total)}</strong><small>${caption}</small></div></div>${legend(items, unit, total)}</div>`
}

function band(items, scale, marker = '') {
  return '<div class="context-band">' + items.filter(item => item.value > 0).map(item =>
    `<span title="${item.label} ${format.format(item.value)}" style="width:${fraction(item.value, scale)}%;background:${item.color}"></span>`,
  ).join('') + marker + '</div>'
}

function timing(block, unit) {
  const items = parts(block.items)
  const total = itemTotal(items)
  if (!total) return '<p>暂无耗时数据</p>'
  const groups = new Map()
  for (const item of items) {
    const key = JSON.stringify([item.label, item.color])
    groups.set(key, { ...item, value: item.value + (groups.get(key)?.value ?? 0) })
  }
  const totals = [...groups.values()]
  return (block.composition ? ring(totals, unit, '合计' + unit) : '') + band(items, total)
    + '<div class="context-time-axis">'
    + [0, 0.25, 0.5, 0.75, 1].map(tick => `<span>${format.format(tick * total)}${unit}</span>`).join('')
    + '</div>' + (block.composition ? '' : legend(totals, unit, total))
}

function capacity(block, unit) {
  const items = parts(block.items)
  const used = itemTotal(items)
  const limit = number(block.limit, '容量')
  if (!limit) throw new Error('容量需要大于零')
  const scale = Math.max(used, limit)
  let marker = ''
  let note = ''
  if (block.threshold != null) {
    const threshold = number(block.threshold, '阈值')
    if (threshold > limit) throw new Error('阈值超过容量')
    const label = '预警阈值 ' + format.format(threshold) + unit
    marker = `<i class="context-marker" title="${label}" style="--threshold:${fraction(threshold, scale)}%"></i>`
    note = `<small>${label}</small>`
  }
  return '<div class="context-capacity">'
    + `<span><strong>${format.format(used)}</strong> / ${format.format(limit)}${unit}</span>`
    + `<span><strong>${ratio(used, limit)}</strong> 已用</span></div>`
    + band(items, scale, marker) + note + legend(items, unit, used)
}

function breakdown(block, unit) {
  const items = parts(block.items)
  const total = itemTotal(items)
  return '<div class="context-breakdown">' + items.map((item, index) =>
    `<details style="--series:${item.color}"><summary><i></i><strong>${item.label}</strong>`
    + `<small>${format.format(item.value)}${unit}</small><b>${ratio(item.value, total)}</b></summary>`
    + facts({ items: block.items[index].details }) + '</details>',
  ).join('') + '</div>'
}

function timeline(block, unit) {
  const palette = array(block.series, '时间线系列').map(series)
  if (!palette.length) throw new Error('时间线需要柱状系列')
  const periods = array(block.items, '时间线数据').map(item => {
    const values = array(item.values, '柱值').map(value => number(value, '柱值'))
    if (values.length !== palette.length) throw new Error('时间线数据与系列数量不一致')
    return { label: text(item.label), values, total: sum(values), trend: number(item.trend, '趋势值') }
  })
  if (!periods.length) return '<p>暂无时间线数据</p>'
  const countMax = periods.reduce((max, item) => Math.max(max, item.total), 1)
  const trendMax = periods.reduce((max, item) => Math.max(max, item.trend), 1)
  const trendLabel = text(block.trendLabel)
  const trendUnit = text(block.trendUnit ?? '')
  const axis = (max, suffix) => '<div class="context-axis">' + [1, 0.75, 0.5, 0.25, 0].map(tick =>
    `<span>${format.format(tick * max)}${suffix}</span>`,
  ).join('') + '</div>'
  const columns = periods.map(item => '<div class="context-column" title="' + item.label + ' · ' + format.format(item.total) + unit + '">'
    + item.values.map((value, index) =>
      `<span style="height:${fraction(value, countMax)}%;background:${palette[index].color}"></span>`,
    ).join('') + '</div>',
  ).join('')
  const points = periods.map((item, index) => ({ x: fraction(index + 0.5, periods.length), y: 100 - fraction(item.trend, trendMax) }))
  const lines = points.slice(1).map((point, index) => {
    const start = points[index]
    const down = point.y > start.y ? ' context-line-down' : ''
    return `<i class="context-line${down}" style="left:${start.x}%;top:${Math.min(start.y, point.y)}%;width:${point.x - start.x}%;height:${Math.abs(point.y - start.y)}%"></i>`
  }).join('')
  const dots = points.map(point => `<i class="context-point" style="left:${point.x}%;top:${point.y}%"></i>`).join('')
  const labels = periods.map(item => `<span title="${item.label}">${item.label}</span>`).join('')
  const detailTable = table({
    columns: ['时间', ...block.series.map(item => item.label), block.trendLabel],
    rows: periods.map((item, index) => [block.items[index].label, ...item.values, item.trend]),
  })
  return `<div class="context-plot-scroll"><div class="context-plot-row" style="--periods:${periods.length}">`
    + axis(countMax, unit) + `<div class="context-plot"><div class="context-columns">${columns}</div>${lines}${dots}</div>`
    + axis(trendMax, trendUnit) + `<div class="context-periods">${labels}</div></div></div>`
    + legend([...palette, { label: trendLabel, color: 'var(--context-trend)' }], '')
    + '<details class="context-table-details"><summary>查看时间线数据</summary>' + detailTable + '</details>'
}

const blocksByType = {
  donut: (block, unit) => ring(parts(block.items), unit, text(block.caption ?? '合计')),
  timing, capacity, breakdown, timeline, table, facts,
}

export function renderContextComponent(section) {
  const blocks = array(section.blocks, '图表组件')
  const contents = blocks.map(block => {
    if (Object.hasOwn(blocksByType, block.type)) {
      return blocksByType[block.type](block, text(block.unit ?? (block.type === 'timing' ? '分钟' : '')))
    }
    const shared = renderCatalogBlock(block)
    if (shared !== null) return shared
    throw new Error('未知图表组件 ' + block.type)
  }).join('')
  const type = blocks[0]?.type ?? 'panel'
  const classes = 'context-card' + (section.wide ? ' context-card-wide' : '')
  const heading = `<h2><i class="context-icon context-icon-${type}" aria-hidden="true"></i>${text(section.title)}</h2>`
  return renderCard(section, classes, heading, contents)
}

function panels(sections) {
  return array(sections, '页面分区').map(renderContextComponent).join('')
}

export function makeContextStyles() {
  const scoped = css.replaceAll(':is(.context-dashboard, .context-scope)', ':scope')
    .replace(/^\.context-theme-light(?=\s*\{)/m, ':scope.context-theme-light, .context-theme-light')
  return '@scope (.context-scope) {\n' + scoped + '\n}\n'
}

export function renderContextDashboard(page) {
  const name = text(page.title)
  if (!name.trim()) throw new Error('页面需要标题')
  const theme = page.theme ?? 'dark'
  if (theme !== 'dark' && theme !== 'light') throw new Error('主题必须为 dark 或 light')
  const metrics = array(page.metrics ?? [], '指标').map(item => '<div class="context-stat">'
    + `<strong>${text(item.value)}</strong><span>${text(item.label)}</span>`
    + (item.delta == null ? '' : `<small>${text(item.delta)}</small>`) + '</div>',
  ).join('')
  const badges = array(page.badges ?? [], '状态').map(item => `<span class="context-badge">${text(item.label)}</span>`).join('')
  const side = page.detailColumns == null ? '' : array(page.detailColumns, '详情分栏').map(column =>
    `<div class="context-column-panels">${panels(column)}</div>`,
  ).join('')
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
    + `<meta name="viewport" content="width=device-width,initial-scale=1"><title>${name}</title><style>${documentStyles}\n${css}</style></head><body>`
    + `<main class="context-dashboard context-theme-${theme}"><header class="context-card context-summary"><div class="context-title-row">`
    + `<h1>${name}</h1>${badges}</div>` + (page.subtitle ? `<p>${text(page.subtitle)}</p>` : '')
    + (metrics ? `<div class="context-metrics">${metrics}</div>` : '') + '</header>'
    + `<div class="context-panels">${panels(page.sections ?? [])}</div>`
    + (side ? `<div class="context-panels">${side}</div>` : '')
    + (page.note ? `<footer>${text(page.note)}</footer>` : '') + '</main></body></html>\n'
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2)
  const component = args[0] === '--component'
  const [input, output] = component ? args.slice(1) : args
  try {
    if (!input || !output || args.length !== (component ? 3 : 2)) {
      throw new Error('用法 node scripts/render-dashboard.mjs --scoped-css 输出.css 或 --component 卡片.json 输出.html 或 页面.json 输出.html')
    }
    const result = input === '--scoped-css'
      ? makeContextStyles()
      : (component ? renderContextComponent : renderContextDashboard)(JSON.parse(readFileSync(input, 'utf8')))
    writeFileSync(output, result, 'utf8')
    console.log('已生成 ' + resolve(output))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
