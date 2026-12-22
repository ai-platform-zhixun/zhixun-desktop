const colors = new Set(['green', 'blue', 'amber', 'teal', 'purple', 'slate', 'pink', 'orange'])
const shapes = new Set(['chart', 'trend', 'table', 'list', 'status', 'network'])
const statuses = new Set(['plain', 'done', 'wait'])
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const format = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const fmt = value => format.format(value)

function text(value) {
  if (typeof value !== 'string' && !Number.isFinite(value)) throw new Error('内容应为文字或有限数字')
  return String(value).replace(/[&<>"']/g, character => entities[character])
}

function list(items, label) {
  if (!Array.isArray(items)) throw new Error(label + '需要数组')
  return items
}

function number(value, min = -Infinity, max = Infinity) {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error('数值超出允许范围')
  return value
}

function color(key = 'blue') {
  if (!colors.has(key)) throw new Error('未知图表颜色 ' + key)
  return `var(--zc-${key})`
}

function empty(message = '暂无数据') {
  return `<p class="zc-muted">${message}</p>`
}

function segment(start, end) {
  const down = end.y > start.y ? ' zc-line-down' : ''
  return `<i class="zc-line${down}" style="left:${start.x}%;top:${Math.min(start.y, end.y)}%;width:${end.x - start.x}%;height:${Math.abs(end.y - start.y)}%"></i>`
}

function chartPoints(block) {
  return list(block.items, '图表数据').map(item => ({ label: text(item.label), value: number(item.value) }))
}

function cartesian(block, isBar) {
  const items = chartPoints(block)
  if (!items.length) return empty()
  const unit = text(block.unit ?? '')
  const low = items.reduce((min, item) => Math.min(min, item.value), 0)
  const high = items.reduce((max, item) => Math.max(max, item.value), 0)
  const scale = Math.max(Math.abs(low), Math.abs(high)) || 1
  const min = low / scale
  const range = high / scale - min || 1
  const y = value => (1 - (value / scale - min) / range) * 100
  const baseline = y(0)
  const points = items.map((item, index) => ({ ...item, x: (index + 0.5) / items.length * 100, y: y(item.value) }))
  const guides = [0, 0.25, 0.5, 0.75, 1].map(tick =>
    `<span class="zc-axis-label" style="top:${tick * 100}%">${fmt((min + (1 - tick) * range) * scale)}${unit}</span>`,
  ).join('')
  const marks = isBar ? points.map(item =>
    `<i class="zc-bar" title="${item.label} ${fmt(item.value)}${unit}" style="left:${item.x}%;top:${Math.min(item.y, baseline)}%;height:${Math.abs(item.y - baseline)}%"></i>`,
  ).join('') : points.slice(1).map((end, index) => segment(points[index], end)).join('')
    + points.map(item => `<i class="zc-point" title="${item.label} ${fmt(item.value)}${unit}" style="left:${item.x}%;top:${item.y}%"></i>`).join('')
  const labels = items.map(item => `<span title="${item.label}">${item.label}</span>`).join('')
  const values = items.map(item => `<li>${item.label} <b>${fmt(item.value)}${unit}</b></li>`).join('')
  return `<div class="zc-scroll"><div class="zc-chart" style="--columns:${items.length};--plot-color:${color(block.color)}">`
    + `<div class="zc-axis">${guides}</div><div class="zc-plot"><i class="zc-zero" style="top:${baseline}%"></i>${marks}</div>`
    + `<div class="zc-axis-names">${labels}</div></div></div><details><summary>查看图表数据</summary><ul class="zc-detail">${values}</ul></details>`
}

function stacked(block) {
  const unit = text(block.unit ?? '')
  const series = list(block.series, '堆叠系列').map(item => ({ label: text(item.label), color: color(item.color) }))
  if (!series.length) throw new Error('堆叠图需要至少一个系列')
  const rows = list(block.items, '堆叠数据').map(item => {
    const values = list(item.values, '堆叠数值').map(value => number(value, 0))
    if (values.length !== series.length) throw new Error('堆叠数值与系列数量不一致')
    return { label: text(item.label), values, sum: number(values.reduce((total, value) => total + value, 0)) }
  })
  if (!rows.length) return empty()
  const max = rows.reduce((value, row) => Math.max(value, row.sum), 0) || 1
  const bars = rows.map(row => {
    const chunks = row.values.map((value, index) => `<i class="zc-stack-segment" title="${series[index].label} ${fmt(value)}${unit}" style="width:${value / max * 100}%;background:${series[index].color}"></i>`).join('')
    return `<div class="zc-stack-row"><span>${row.label}</span><div class="zc-track">${chunks}</div><b>${fmt(row.sum)}${unit}</b></div>`
  }).join('')
  const legend = series.map(item => `<span><i style="background:${item.color}"></i>${item.label}</span>`).join('')
  return `${bars}<div class="zc-legend">${legend}</div>`
}

function heatmap(block) {
  const columns = list(block.columns, '热力图列').map(text)
  const rows = list(block.items, '热力图数据').map(row => {
    const values = list(row.values, '热力图数值').map(value => number(value, 0))
    if (columns.length !== values.length) throw new Error('热力图数值与列数不一致')
    return { label: text(row.label), values }
  })
  if (!rows.length || !columns.length) return empty()
  const top = rows.reduce((max, row) => row.values.reduce((m, value) => Math.max(m, value), max), 0) || 1
  const headings = columns.map(label => `<th scope="col">${label}</th>`).join('')
  const cells = rows.map(row => {
    const values = row.values.map((value, index) => `<td class="zc-heat-cell" title="${row.label} ${columns[index]} ${fmt(value)}" style="--heat:${value / top * 58}%">${fmt(value)}</td>`).join('')
    return `<tr><th scope="row">${row.label}</th>${values}</tr>`
  }).join('')
  return `<div class="zc-scroll" tabindex="0"><table class="zc-heatmap" style="--plot-color:${color(block.color)}">`
    + `<thead><tr><th scope="col">${text(block.rowLabel ?? '类别')}</th>${headings}</tr></thead><tbody>${cells}</tbody></table></div>`
}

function eventTimeline(block) {
  const items = list(block.items, '事件数据')
  if (!items.length) return empty('暂无事件')
  return '<ol class="zc-events">' + items.map(item =>
    `<li class="zc-event" style="--event-color:${color(item.color)}"><span>${text(item.time)}</span>`
    + `<div><strong>${text(item.label)}</strong>${item.note == null ? '' : `<p>${text(item.note)}</p>`}</div></li>`,
  ).join('') + '</ol>'
}

function polygon(points) {
  return `polygon(${points.map(({ x, y }) => `${x}% ${y}%`).join(',')})`
}

function radialPoint(index, count, radius) {
  const theta = index / count * Math.PI * 2 - Math.PI / 2
  return { x: 50 + Math.cos(theta) * radius, y: 50 + Math.sin(theta) * radius }
}

function diagramLine(from, to, className) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  const angle = Math.atan2(dy, dx) * 180 / Math.PI
  return `<i class="${className}" style="left:${from.x}%;top:${from.y}%;width:${length}%;transform:rotate(${angle}deg)"></i>`
}

function radar(block) {
  const axes = list(block.items, '雷达图维度').map(item => {
    const max = number(item.max ?? 100, Number.MIN_VALUE)
    return { label: text(item.label), max, value: number(item.value, 0, max) }
  })
  if (!axes.length) return empty()
  if (axes.length < 3) throw new Error('雷达图需要至少三个维度')
  const layers = [42, 31.5, 21, 10.5].map(radius => '<i class="zc-radar-grid" style="clip-path:'
    + polygon(axes.map((_, index) => radialPoint(index, axes.length, radius))) + '"></i>').join('')
  const rays = axes.map((_, index) => `<i class="zc-ray" style="transform:rotate(${index / axes.length * 360 - 90}deg)"></i>`).join('')
  const points = axes.map((axis, index) => radialPoint(index, axes.length, axis.value / axis.max * 42))
  const outline = points.map((point, index) => diagramLine(point, points[(index + 1) % points.length], 'zc-radar-edge')).join('')
  const ticks = axes.map((axis, index) => {
    const point = radialPoint(index, axes.length, 46)
    return `<span class="zc-radar-label" title="${axis.label}" style="left:${point.x}%;top:${point.y}%">${axis.label}</span>`
  }).join('')
  const details = axes.map(axis => `<li>${axis.label} <b>${fmt(axis.value)} / ${fmt(axis.max)}</b></li>`).join('')
  return `<div class="zc-square" style="--plot-color:${color(block.color)}">${layers}${rays}`
    + `<i class="zc-radar-data" style="clip-path:${polygon(points)}"></i>${outline}${ticks}</div><ul class="zc-detail">${details}</ul>`
}

function network(block) {
  const nodes = list(block.nodes, '关系图节点')
  const byId = new Map()
  const markers = nodes.map((node, index) => {
    if (typeof node.id !== 'string' || !node.id.trim() || byId.has(node.id)) throw new Error('节点 ID 需要存在且唯一')
    const point = node.x == null && node.y == null
      ? (index === 0 ? { x: 50, y: 50 } : radialPoint(index - 1, nodes.length - 1, 34))
      : { x: 10 + number(node.x, 0, 100) * 0.8, y: 10 + number(node.y, 0, 100) * 0.8 }
    const label = text(node.label)
    byId.set(node.id, { ...point, label })
    return `<span class="zc-node" title="${label}" style="left:${point.x}%;top:${point.y}%;--node-color:${color(node.color)}">${label}</span>`
  }).join('')
  const edges = list(block.edges, '关系图连线').map(edge => {
    const from = byId.get(edge.from)
    const to = byId.get(edge.to)
    if (!from || !to || from === to) throw new Error('连线需要两个不同的已定义节点')
    return {
      label: `${from.label} → ${to.label}${edge.label == null ? '' : ' · ' + text(edge.label)}`,
      line: diagramLine(from, to, 'zc-edge'),
    }
  })
  if (!nodes.length) return empty('暂无节点')
  const lines = edges.map(edge => edge.line).join('')
  const details = edges.length ? `<details><summary>查看节点关系</summary><ul class="zc-detail">${edges.map(edge => `<li>${edge.label}</li>`).join('')}</ul></details>` : ''
  return `<div class="zc-square">${lines}${markers}</div>${details}`
}

function metric(block) {
  return '<div class="zc-metrics">' + list(block.items, '指标数据').map(item =>
    `<div class="zc-metric"><span>${text(item.label)}</span><strong>${text(item.value)}</strong>`
    + (item.delta == null ? '' : `<small>${text(item.delta)}</small>`) + '</div>',
  ).join('') + '</div>'
}

function progress(block) {
  return list(block.items, '进度数据').map(item => {
    const value = number(item.value, 0, 100)
    return `<div class="zc-progress"><span>${text(item.label)}</span><b>${fmt(value)}%</b>`
      + `<div class="zc-track" role="progressbar" aria-label="${text(item.label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}"><i style="width:${value}%;background:${color('green')}"></i></div></div>`
  }).join('')
}

function tag(item) {
  const status = item.status ?? 'plain'
  if (!statuses.has(status)) throw new Error('未知状态 ' + status)
  return `<span class="zc-tag zc-tag-${status}">${text(item.label)}</span>`
}

function infoList(block) {
  return '<ul class="zc-list">' + list(block.items, '列表数据').map(item =>
    `<li><span>${text(item.title)}</span>${item.badge ? tag(item.badge) : `<small>${text(item.note ?? '')}</small>`}</li>`,
  ).join('') + '</ul>'
}

function icons(block) {
  return '<ul class="zc-icons">' + list(block.items, '图标数据').map(item => {
    if (!shapes.has(item.name)) throw new Error('未知图标 ' + item.name)
    return `<li><i class="zc-icon zc-icon-${item.name}" aria-hidden="true"></i>${text(item.label)}</li>`
  }).join('') + '</ul>'
}

function infoCard(block) {
  return '<div class="zc-info"><strong>' + text(block.title) + '</strong><p>' + text(block.description) + '</p>'
    + (block.facts == null ? '' : '<dl>' + list(block.facts, '卡片信息').map(item =>
      `<div><dt>${text(item.label)}</dt><dd>${text(item.value)}</dd></div>`,
    ).join('') + '</dl>') + '</div>'
}

const catalog = {
  bar: block => cartesian(block, true), line: block => cartesian(block, false),
  'stacked-bar': stacked, heatmap, 'event-timeline': eventTimeline, radar, network,
  metric, progress, list: infoList, tags: block => '<div class="zc-tags">' + list(block.items, '标签数据').map(tag).join('') + '</div>',
  icons, 'info-card': infoCard,
}

export function renderCatalogBlock(block) {
  if (!Object.hasOwn(catalog, block.type)) return null
  return `<div class="zc-component zc-component-${block.type}">${catalog[block.type](block)}</div>`
}

export function renderCard(section, classes, heading, content) {
  if (section.collapsible !== true) return `<section class="${classes}">${heading}${content}</section>`
  const open = section.collapsed === true ? '' : ' open'
  return `<details class="${classes} zc-fold-card"${open}><summary class="zc-fold-title">${heading}</summary>`
    + `<div class="zc-fold-body">${content}</div></details>`
}
