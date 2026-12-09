import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { renderCard, renderCatalogBlock } from '../../../shared/chart-catalog/render.mjs'

const skin = readFileSync(new URL('../assets/dshell.css', import.meta.url), 'utf8')
const layout = readFileSync(new URL('../assets/dashboard.css', import.meta.url), 'utf8')
  + '\n' + readFileSync(new URL('../assets/charts.css', import.meta.url), 'utf8')
  + '\n' + readFileSync(new URL('../assets/themes.css', import.meta.url), 'utf8')
  + '\n' + readFileSync(new URL('../../../shared/chart-catalog/components.css', import.meta.url), 'utf8')
const statuses = { done: ' dshell-badgeDone', wait: ' dshell-badgeWait', plain: '' }
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

function text(value) {
  if (typeof value !== 'string' && typeof value !== 'number') throw new Error('内容应为文字或数字')
  if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('数字必须为有限值')
  return String(value).replace(/[&<>"']/g, (character) => entities[character])
}

function list(value, name) {
  if (!Array.isArray(value)) throw new Error(name + ' 应为数组')
  return value
}

function badge(item) {
  const status = item.status ?? 'plain'
  if (!Object.hasOwn(statuses, status)) throw new Error('未知状态 ' + status)
  return '<span class="dshell-badge' + statuses[status] + '">' + text(item.label) + '</span>'
}

function metric(item) {
  const delta = item.delta == null ? '' : '<div class="dshell-statDelta">' + text(item.delta) + '</div>'
  return '<div class="dshell-stat"><div class="dshell-statLabel">' + text(item.label)
    + '</div><div class="dshell-statValue">' + text(item.value) + '</div>' + delta + '</div>'
}

function progress(item) {
  if (typeof item.value !== 'number' || !Number.isFinite(item.value) || item.value < 0 || item.value > 100) {
    throw new Error('进度百分比必须为 0–100 的数字')
  }
  const label = text(item.label)
  const value = String(item.value)
  return '<div><div class="dshell-progressLabel"><span>' + label + '</span><strong>' + value + '%</strong></div>'
    + '<div class="dshell-progress" role="progressbar" aria-label="' + label
    + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + value + '">'
    + '<div class="dshell-progressBar" style="width:' + value + '%"></div></div></div>'
}

function rowItem(item) {
  const end = item.badge
    ? badge(item.badge)
    : '<span class="dshell-listItemMeta">' + text(item.note ?? '') + '</span>'
  return '<div class="dshell-listItem"><span class="dshell-listItemTitle">' + text(item.title) + '</span>' + end + '</div>'
}

function table(block) {
  const columns = list(block.columns, '表格列').map((column) => '<th scope="col">' + text(column) + '</th>')
  if (!columns.length) throw new Error('表格需要至少一列')
  const rows = list(block.rows, '表格行').map((row) => {
    if (list(row, '表格行').length !== columns.length) throw new Error('表格列数与行内容不一致')
    return '<tr>' + row.map((cell) => '<td>' + (typeof cell === 'object' && cell?.badge ? badge(cell.badge) : text(cell)) + '</td>').join('') + '</tr>'
  })
  const body = rows.length ? rows.join('') : '<tr><td colspan="' + columns.length + '" class="dshell-muted">暂无数据</td></tr>'
  return '<div class="dshell-tableScroll" tabindex="0" role="region" aria-label="' + text(block.label ?? '可滚动的明细表')
    + '"><table class="dshell-table"><thead><tr>' + columns.join('') + '</tr></thead><tbody>' + body + '</tbody></table></div>'
}

const chartColors = {
  green: '#3fb950', blue: '#4f8ef7', amber: '#d29922',
  teal: '#28b8ae', purple: '#a78bfa', slate: '#9aa4b2',
  pink: '#e482b1', orange: '#e99151',
}
const numberText = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const percent = (value, total) => total > 0 ? value / total * 100 : 0

function nonnegative(value, name) {
  if (!Number.isFinite(value) || value < 0) throw new Error(name + ' 必须为有限非负数')
  return value
}

function chartItem(item) {
  if (!Object.hasOwn(chartColors, item.color)) throw new Error('未知图表颜色 ' + item.color)
  return {
    label: text(item.label),
    color: `var(--dshell-chart-${item.color},${chartColors[item.color]})`,
    value: nonnegative(item.value, '图表数值'),
  }
}

function chartItems(block) {
  return list(block.items, '图表数据').map(chartItem)
}

function totalOf(items) {
  return nonnegative(items.reduce((sum, item) => sum + item.value, 0), '图表合计')
}

function chartLegend(items, unit, total) {
  return '<ul class="dshell-chartLegend">' + items.map((item) =>
    '<li><i style="--slice:' + item.color + '"></i><span>' + item.label + '</span><small>'
    + (item.value === undefined ? '' : numberText.format(item.value) + unit
      + (total === undefined ? '' : ' · ' + numberText.format(percent(item.value, total)) + '%'))
    + '</small></li>').join('') + '</ul>'
}

function donutMarkup(items, unit, caption) {
  const total = totalOf(items)
  let start = 0
  const slices = items.filter(item => item.value > 0).map(item => {
    const end = Math.min(100, start + percent(item.value, total))
    const stop = item.color + ' ' + start + '% ' + end + '%'
    start = end
    return stop
  })
  const fill = slices.length ? ' style="background:conic-gradient(' + slices.join(',') + ')"' : ''
  return '<div class="dshell-donutChart"><div class="dshell-donutGraphic"' + fill + '>'
    + '<div class="dshell-donutCenter"><strong>' + numberText.format(total) + '</strong><small>' + caption
    + '</small></div></div>' + chartLegend(items, unit, total) + '</div>'
}

function colorBand(items, scale) {
  return items.filter(item => item.value > 0).map(item =>
    '<span title="' + item.label + ' ' + numberText.format(item.value) + '" style="width:'
    + percent(item.value, scale) + '%;background:' + item.color + '"></span>').join('')
}

function timing(block) {
  const items = chartItems(block)
  const total = totalOf(items)
  if (!total) return '<p class="dshell-muted">暂无可显示的耗时</p>'
  const unit = text(block.unit ?? '分钟')
  const breakdown = new Map()
  for (const item of items) {
    const key = item.label + item.color
    const prior = breakdown.get(key)
    breakdown.set(key, { ...item, value: item.value + (prior?.value ?? 0) })
  }
  const sums = [...breakdown.values()]
  const ticks = [0, total / 4, total / 2, total * 0.75, total]
  return (block.composition ? donutMarkup(sums, unit, '合计' + unit) : '')
    + '<div class="dshell-timeStrip"><div class="dshell-colorBand">' + colorBand(items, total) + '</div>'
    + '<div class="dshell-timeAxis">' + ticks.map(value => '<span>' + numberText.format(value) + unit + '</span>').join('')
    + '</div></div>' + (block.composition ? '' : chartLegend(sums, unit, total))
}

function capacity(block) {
  const items = chartItems(block)
  const used = totalOf(items)
  const limit = nonnegative(block.limit, '容量')
  if (!limit) throw new Error('容量必须大于零')
  const threshold = block.threshold == null ? null : nonnegative(block.threshold, '容量阈值')
  if (threshold !== null && threshold > limit) throw new Error('容量阈值超过上限')
  const unit = text(block.unit ?? '')
  const scale = Math.max(used, limit)
  return '<div class="dshell-capacitySummary"><strong>' + numberText.format(used) + ' / ' + numberText.format(limit) + unit
    + '</strong><span>已用 ' + numberText.format(percent(used, limit)) + '%</span></div>'
    + '<div class="dshell-colorBand">' + colorBand(items, scale)
    + (threshold === null ? '' : '<i class="dshell-capacityMark" title="预警阈值 ' + numberText.format(threshold) + unit
      + '" style="left:' + percent(threshold, scale) + '%"></i>') + '</div>'
    + (threshold === null ? '' : '<p class="dshell-capacityNote dshell-muted">预警阈值 ' + numberText.format(threshold) + unit + '</p>')
    + chartLegend(items, unit, used)
}

function breakdown(block) {
  const items = chartItems(block)
  const total = totalOf(items)
  const unit = text(block.unit ?? '')
  return '<div class="dshell-breakdown">' + items.map((item, index) => {
    const rows = list(block.items[index].details, '分类明细').map(line => '<div class="dshell-kvRow"><dt class="dshell-kvKey">'
      + text(line.label) + '</dt><dd class="dshell-kvValue">' + text(line.value) + '</dd></div>').join('')
    return '<details style="--slice:' + item.color + '"><summary><i></i><span>' + item.label + '</span><strong>'
      + numberText.format(item.value) + unit + ' · ' + numberText.format(percent(item.value, total))
      + '%</strong></summary><dl class="dshell-kv">' + rows + '</dl></details>'
  }).join('') + '</div>'
}

function timeline(block) {
  const series = list(block.series, '时间线系列').map(entry => {
    const { label, color } = chartItem({ ...entry, value: 0 })
    return { label, color }
  })
  if (!series.length) throw new Error('时间线需要至少一个柱状系列')
  const periods = list(block.items, '时间线数据').map(item => {
    const values = list(item.values, '时间线柱值').map(value => nonnegative(value, '时间线柱值'))
    if (values.length !== series.length) throw new Error('时间线柱值与系列数量不一致')
    return { label: text(item.label), values, trend: nonnegative(item.trend, '时间线折线值') }
  })
  if (!periods.length) return '<p class="dshell-muted">暂无时间线数据</p>'
  const trendLabel = text(block.trendLabel)
  const unit = text(block.unit ?? '')
  const trendUnit = text(block.trendUnit ?? '')
  const rows = periods.map(period => period.values.reduce((sum, item) => sum + item, 0))
  const countMax = Math.max(1, ...rows)
  const trendMax = Math.max(1, ...periods.map(period => period.trend))
  const ticks = (max, suffix) => [max, max / 2, 0].map(value => '<span>' + numberText.format(value) + suffix + '</span>').join('')
  const columns = periods.map((period, index) => '<div class="dshell-chartColumn" title="' + period.label + ' · 合计 '
    + numberText.format(rows[index]) + unit + '">' + period.values.map((value, part) => '<span style="height:'
    + percent(value, countMax) + '%;background:' + series[part].color + '"></span>').join('') + '</div>').join('')
  const points = periods.map((period, index) => ({
    x: percent(index + 0.5, periods.length), y: 100 - percent(period.trend, trendMax),
  }))
  const line = points.slice(1).map((point, index) => {
    const prior = points[index]
    const direction = point.y > prior.y ? ' dshell-lineDown' : ''
    return '<span class="dshell-timelineLine' + direction + '" style="left:' + prior.x + '%;top:'
      + Math.min(prior.y, point.y) + '%;width:' + (point.x - prior.x) + '%;height:'
      + Math.abs(prior.y - point.y) + '%"></span>'
  }).join('')
  const dots = points.map(point => '<i class="dshell-timelineDot" style="left:' + point.x + '%;top:' + point.y + '%"></i>').join('')
  const headings = periods.map(period => '<span>' + period.label + '</span>').join('')
  const detailRows = periods.map((period, index) => [block.items[index].label, ...period.values, period.trend])
  const detail = table({ columns: ['时间', ...block.series.map(item => item.label), block.trendLabel], rows: detailRows })
  return '<div class="dshell-timelineScroll"><div class="dshell-timeline" style="--periods:' + periods.length + '">'
    + '<div class="dshell-timelineAxis">' + ticks(countMax, unit) + '</div><div class="dshell-timelinePlot">'
    + '<div class="dshell-chartColumns">' + columns + '</div>' + line + dots
    + '</div><div class="dshell-timelineAxis">' + ticks(trendMax, trendUnit) + '</div>'
    + '<div class="dshell-timelineDates">' + headings + '</div></div></div>'
    + chartLegend([...series, { label: trendLabel, color: 'var(--dshell-chart-trend,#cad5e3)' }])
    + '<details class="dshell-chartDetails"><summary>查看时间线数据</summary>' + detail + '</details>'
}

function renderBlock(block) {
  switch (block.type) {
    case 'donut':
      return donutMarkup(chartItems(block), text(block.unit ?? ''), text(block.caption ?? '合计'))
    case 'timing':
      return timing(block)
    case 'capacity':
      return capacity(block)
    case 'breakdown':
      return breakdown(block)
    case 'timeline':
      return timeline(block)
    case 'progress':
      return '<div class="dshell-progressList">' + list(block.items, '进度项').map(progress).join('') + '</div>'
    case 'list':
      return '<div class="dshell-list">' + list(block.items, '列表项').map(rowItem).join('') + '</div>'
    case 'table':
      return table(block)
    case 'facts':
      return '<dl class="dshell-kv">' + list(block.items, '信息项').map((item) =>
        '<div class="dshell-kvRow"><dt class="dshell-kvKey">' + text(item.label)
        + '</dt><dd class="dshell-kvValue" style="margin:0">' + text(item.value) + '</dd></div>').join('') + '</dl>'
    case 'text':
      return '<div class="dshell-panelText">' + list(block.items, '文本段落').map((item) => '<p>' + text(item) + '</p>').join('') + '</div>'
    case 'divider':
      return '<div class="dshell-divider" aria-hidden="true"></div>'
    default: {
      const shared = renderCatalogBlock(block)
      if (shared !== null) return shared
      throw new Error('未知组件类型 ' + String(block.type))
    }
  }
}

export function renderComponent(item) {
  const classes = 'dshell-card' + (item.wide ? ' dshell-panelWide' : '')
  const heading = '<h2 class="dshell-panelTitle">' + text(item.title) + '</h2>'
  const content = list(item.blocks, '卡片组件').map(renderBlock).join('')
  return renderCard(item, classes, heading, content)
}

export function makeScopedSkin() {
  // The example's document defaults belong to the dashboard when embedded in React.
  const scoped = skin.replace(/^:root(?=\s*\{)/m, ':scope')
    .replace(/^html, body(?=\s*\{)/m, ':scope')
    .replace(/^body(?=\s*\{)/m, ':scope')
  const scopedLayout = layout.replace(/^\.dshell-theme-light(?=\s*\{)/m, ':scope.dshell-theme-light, .dshell-theme-light')
  return '@scope (.dshell-scope) {\n' + scoped + '\n' + scopedLayout + '\n}\n'
}

export function renderDashboard(page) {
  const title = text(page.title)
  if (!title.trim()) throw new Error('页面标题不能为空')
  const theme = page.theme ?? 'dark'
  if (theme !== 'dark' && theme !== 'light') throw new Error('主题必须为 dark 或 light')
  const badges = list(page.badges ?? [], '状态').map(badge).join('')
  const metrics = list(page.metrics ?? [], '指标').map(metric).join('\n')
  return '<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8">\n'
    + '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + '</title>\n'
    + '<style>\n' + skin + '\n' + layout + '</style></head><body>\n'
    + '<main class="dshell dshell-page dshell-theme-' + theme + '"><header class="dshell-pageHeader"><h1 class="dshell-title">' + title + '</h1>'
    + (page.subtitle ? '<p class="dshell-sub">' + text(page.subtitle) + '</p>' : '')
    + (badges ? '<div class="dshell-badges">' + badges + '</div>' : '') + '</header>\n'
    + (metrics ? '<section class="dshell-grid" aria-label="关键指标">\n' + metrics + '</section>\n' : '')
    + '<div class="dshell-panels">\n' + list(page.sections ?? [], '页面分区').map(renderComponent).join('\n') + '\n</div>'
    + (page.note ? '<footer class="dshell-bottomNote dshell-muted">' + text(page.note) + '</footer>' : '')
    + '</main></body></html>\n'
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
      ? makeScopedSkin()
      : (component ? renderComponent : renderDashboard)(JSON.parse(readFileSync(input, 'utf8')))
    writeFileSync(output, result, 'utf8')
    console.log('已生成 ' + resolve(output))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

