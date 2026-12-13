'use strict'

const iconPaths = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10M9 20v-6h6v6',
  library: 'M4 5h4v14H4zM11 5h4v14h-4zM17 6l3-.5L23 19l-3 .5z',
  bar: 'M3 4v16h18M7 16v-5m5 5V7m5 9v-7',
  line: 'M3 4v16h18M6 15l4-5 4 2 5-6',
  pie: 'M11 3a9 9 0 1 0 9 9h-9zM14 3v6h6a8 8 0 0 0-6-6z',
  table: 'M3 5h18v14H3zM3 10h18M3 15h18M10 5v14',
  group: 'M3 4h8v7H3zM13 4h8v7h-8zM3 13h8v7H3zM13 13h8v7h-8z',
  board: 'M3 4h18v16H3zM3 8h18M10 8v12',
  arrow: 'M5 12h14m-5-5 5 5-5 5',
  close: 'M6 6l12 12M18 6 6 18',
  moon: 'M20 14a8 8 0 0 1-10-10 8 8 0 1 0 10 10z',
  source: 'M12 4c-4 0-7 1.5-7 3.5S8 11 12 11s7-1.5 7-3.5S16 4 12 4zM5 7.5V12c0 2 3 3.5 7 3.5s7-1.5 7-3.5V7.5M5 12v4.5c0 2 3 3.5 7 3.5s7-1.5 7-3.5V12',
  plus: 'M12 5v14M5 12h14',
  save: 'M5 4h12l3 3v13H4V5zM8 4v6h8V4M8 20v-7h8v7',
  export: 'M12 4v11m-4-4 4 4 4-4M5 17v3h14v-3',
  check: 'M4 12l5 5L20 6',
  assistant: 'M4 5h16v11H9l-4 4v-4H4zM8 10h1m3 0h1m3 0h1',
  horizontal: 'M4 4v16h16M8 8h5m-5 4h11m-11 4h8',
  stacked: 'M3 4v16h18M7 16V9h4v7m3 0V5h4v11M7 13h4m3-3h4',
  metric: 'M4 5h16v14H4zM8 14l3-4v5m3-5h3l-2 5',
  link: 'M10 7H8a5 5 0 1 0 0 10h2m4-10h2a5 5 0 1 1 0 10h-2M8 12h8',
}

function icon(name, extra = '') {
  return `<svg class="icon ${extra}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPaths[name]}"/></svg>`
}

const escape = value => String(value ?? '').replace(/[&<>"']/gu, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character])
const copy = value => JSON.parse(JSON.stringify(value))
const typeNames = { bar: '柱状图', horizontal: '横向条形图', pie: '环形图', line: '折线图', metric: '指标卡', stacked: '堆叠柱状图', table: '表格' }
const themes = { blue: '默认配色', green: '青绿', neutral: '灰蓝' }
const chartAppearances = {line:{plain:'普通折线',area:'填充面积'},pie:{plain:'显示占比',numbers:'只显示数值'}}
const sources = window.HR_PROTOTYPE_SOURCES
sources.roster.types.push('horizontal','metric')
sources.monthly.types.push('horizontal','stacked')
sources.hours.types.push('horizontal')
function departmentStack(source) {
  return [...new Set(source.details.map(row => row[2]))].map(name => ({
    name, values: source.summary.map(([month]) => new Set(source.details
      .filter(row => row[0] === month && row[2] === name).map(row => row[1])).size),
  }))
}
const suggestedTitle = (source,type) => type === 'metric' ? '在职总人数' : type === 'stacked' ? '各部门月末在职人数' : source.title
const direction = document.body.dataset.direction
const directionNames = { native: '分析台', result: '预览室', source: '制图目录' }
const query = new URLSearchParams(location.search)
const initialTheme = query.get('theme') ?? document.body.dataset.theme
const assetKinds = { chart: '图', group: '图组', board: '看板' }
const createScreen = { chart: 'single', group: 'group', board: 'board' }
// Each row covers six equal columns. Repeated letters form one rectangular region.
const groupLayouts = [
  { id:'side-by-side', name:'左右双图', rows:['aaabbb'] },
  { id:'stacked', name:'上下双图', rows:['aaaaaa','bbbbbb'] },
  { id:'wide-left', name:'左宽右窄', rows:['aaaabb'] },
  { id:'wide-right', name:'左窄右宽', rows:['aabbbb'] },
  { id:'three-across', name:'三图并排', rows:['aabbcc'] },
  { id:'main-left', name:'左主图 · 右双图', rows:['aaaabb','aaaacc'] },
  { id:'main-right', name:'左双图 · 右主图', rows:['aabbbb','ccbbbb'] },
  { id:'main-top', name:'上主图 · 下双图', rows:['aaaaaa','bbbccc'] },
  { id:'main-bottom', name:'上双图 · 下主图', rows:['aaabbb','cccccc'] },
  { id:'four-grid', name:'四图矩阵', rows:['aaabbb','cccddd'] },
  { id:'one-three', name:'上主图 · 下三图', rows:['aaaaaa','bbccdd'] },
  { id:'one-three-side', name:'左主图 · 右三图', rows:['aaaabb','aaaacc','aaaadd'] },
  { id:'two-three', name:'上双图 · 下三图', rows:['aaabbb','ccddee'] },
  { id:'six-grid', name:'三列六图', rows:['aabbcc','ddeeff'] },
  { id:'six-portrait', name:'两列六图', rows:['aaabbb','cccddd','eeefff'] },
]
const layoutAreas = layout => [...new Set(layout.rows.flatMap(row => [...row]))]
const layoutStyle = layout => {
  const balance = Number(layout.balance) || 0
  const columns = [1,1,1,-1,-1,-1].map(side => `minmax(0,${1 + side * balance / 5}fr)`).join(' ')
  return '--group-areas:' + layout.rows.map(row => '&quot;' + [...row].join(' ') + '&quot;').join(' ')
    + ';--group-columns:' + columns
}
const groupTemplateStorage = 'zx-design-group-templates-v1'
let customTemplates = []
try {
  const saved = JSON.parse(localStorage.getItem(groupTemplateStorage) ?? '[]')
  if (Array.isArray(saved)) customTemplates = saved.filter(layout => /^custom-\d+$/.test(layout?.id) && Array.isArray(layout.rows)
    && layout.rows.every(row => typeof row === 'string' && /^[a-z]{6}$/.test(row)) && typeof layout.name === 'string')
} catch { }
let layoutDraft

function findGroupLayout(id, count = 0) {
  if (id !== 'legacy') {
    if (state.groupCustomLayout && state.groupCustomLayout.id === id) return state.groupCustomLayout
    return [...groupLayouts,...customTemplates].find(layout => layout.id === id)
  }
  const rows = Array.from({length:Math.ceil(count/2)},(_,index) => {
    const left = 'slot' + index * 2
    const right = index * 2 + 1 < count ? 'slot' + (index * 2 + 1) : left
    return [left,left,left,right,right,right]
  })
  return { id:'legacy', name:'原版式', rows }
}
const dashboardExample = {
  'sample-trend': {
    unit: '人', value: '在职人数',
    summary: [['7 月',224],['8 月',227],['9 月',234],['10 月',241],['11 月',248]],
  },
  'sample-departments': {
    unit: '人', value: '部门人数',
    summary: [['研发',92],['交付',61],['运营',43],['销售',34],['职能',18]],
  },
}
const state = {
  page: 'welcome', theme: initialTheme === 'dark' || initialTheme !== 'light' && direction === 'result' ? 'dark' : 'light', source: '',
  type: 'bar', palette: 'blue', appearance: 'plain', selectedView: '', views: [], editId: '', details: false, detailLabel: '',
  prompt: '', messages: [], proposal: null, assets: load(), library: 'chart', group: [], board: [], collectionId: '',
  chartTitle:'', description:{}, assetQuery:'', groupLayout:'', groupChoosing:false, groupTitle:'', groupDescription:{}, groupLegacyCount:0, groupTarget:'', groupCustomLayout:null,
  groupLinks:[],
  boardPlan:null,boardDraft:null,boardTarget:'',boardTitle:'',boardLegacy:false,boardMode:'quick',boardGroupFocus:'',boardGroupTarget:'',
}
const charts = new Map()
const renderedGroups = new Map()
const groupSelections = new Map()
let linkDraft
let toastTimer = 0
let nextId = Date.now()

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem('zx-design-drafts-v1') ?? '[]')
    return Array.isArray(saved) ? saved.filter(item => item && Object.hasOwn(assetKinds,item.kind)) : []
  } catch { return [] }
}

function saveAsset(asset) {
  const next = [asset,...state.assets.filter(item => item.id !== asset.id)]
  try { localStorage.setItem('zx-design-drafts-v1', JSON.stringify(next)) }
  catch { notify('无法写入本地存储，成果尚未保存。'); return false }
  state.assets = next
  return true
}

function button(label, action, options = {}) {
  const { style = '', glyph, value = '', title = '', pressed } = options
  return `<button type="button" class="btn ${style}" data-act="${action}" data-value="${escape(value)}"${title ? ` title="${escape(title)}"` : ''}${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>${glyph ? icon(glyph) : ''}${escape(label)}</button>`
}

const navItems = [['welcome', '欢迎页', 'home'], ['library', '我的数图', 'library']]
const screenNames = { welcome: '欢迎页', single: '制图', group: '制作一组图', board: '制作一个看板', library: '我的数图' }
const entryActions = [
  { route: 'single', title: '制作一张图', text: '选一份数据，切换图型与视图', icon: 'bar' },
  { route: 'group', title: '制作一组图', text: '把几个相关的图放在一起', icon: 'group' },
  { route: 'board', title: '制作一个看板', text: '把图和图组排成一页', icon: 'board' },
]

function launchAction(entry, preview = '') {
  return `<button class="launch-action ${entry.route === 'single' ? 'launch-primary' : ''}" data-act="go" data-value="${entry.route}" type="button"
    aria-label="${entry.title}" aria-describedby="launch-${entry.route}">
    ${preview}<span class="launch-action-line"><span class="launch-icon">${icon(entry.icon)}</span>
    <span class="launch-action-text"><strong>${entry.title}</strong><small id="launch-${entry.route}">${entry.text}</small></span>
    ${icon('arrow','launch-arrow')}</span></button>`
}

function welcomeDashboard() {
  return `<article class="native-hero" aria-label="人力资源看板示例">
    <header class="sample-dashboard-head"><h2>人力资源看板</h2><span class="sample-label">示例</span></header>
    <div class="sample-metrics">
      <div><span>在职员工</span><p><strong>248</strong><small>人</small></p></div>
      <div><span>本月入职</span><p><strong>16</strong><small>人</small></p></div>
      <div><span>本月离职</span><p><strong>9</strong><small>人</small></p></div>
    </div>
    <div class="sample-panels">
      <section class="sample-panel"><h3>月度在职趋势</h3><div class="sample-plot" data-chart="sample-trend" data-type="line" data-hero="dashboard" role="img" aria-label="示例月度趋势"></div></section>
      <section class="sample-panel"><h3>部门人数分布</h3><div class="sample-plot" data-chart="sample-departments" data-type="bar" data-hero="dashboard" role="img" aria-label="示例部门人数"></div></section>
    </div>
  </article>`
}

function chartMini(key, type) {
  return `<div class="launch-mini" data-chart="${key}" data-type="${type}" data-hero="mini" aria-hidden="true"></div>`
}

function welcome() {
  const actions = `<div class="launch-actions">${entryActions.map(entry => launchAction(entry)).join('')}</div>`
  if (direction === 'result') {
    return `<section class="launch page-result"><div class="result-hero"><div class="result-heading"><h1>制作数图</h1>
      <p>从一张图开始，把相关结果整理成图组或看板。</p><div class="hero-metric"><strong>45</strong><span>人</span></div>
      <p class="result-caption">11 月末在职人数</p></div><article class="result-chart-card">
      <header><h2>月末在职人数趋势</h2><span>2026 年 7–11 月</span></header>
      <div class="result-plot" data-chart="monthly" data-type="line" data-hero="trend"></div>
      <footer>月末在职快照 · 人力合成样例</footer></article></div>${actions}</section>`
  }
  if (direction === 'source') {
    const miniatures = [
      `<div class="entry-preview entry-single">${chartMini('roster','bar')}</div>`,
      `<div class="entry-preview entry-group">${chartMini('roster','pie')}${chartMini('monthly','line')}</div>`,
      `<div class="entry-preview entry-board"><span class="entry-board-title">人力月报 <small>月末在职 <b>45</b> 人</small></span>${chartMini('roster','bar')}${chartMini('monthly','line')}</div>`,
    ]
    return `<section class="launch page-source"><div class="source-heading"><h1>制作数图</h1><p>选择这次要交付的成果。</p></div>
      <div class="launch-actions">${entryActions.map((entry,index)=>launchAction(entry,miniatures[index])).join('')}</div>
      <div class="source-index"><strong>人力样例数据</strong>${Object.values(sources).map(item=>`<span>${item.name}<b>${item.count.toLocaleString('zh-CN')} 条</b></span>`).join('')}</div></section>`
  }
  return `<section class="launch page-native"><div class="native-copy"><h1>用图看数据</h1><p>制作一张图，或把已有的图组合成看板。</p>${actions}</div>
    ${welcomeDashboard()}</section>`
}

function messageList(source) {
  if (!state.messages.length) {
    return `<div class="chat-start"><p>说说你想看什么，或试用一个示例。</p>
      ${button(source ? '比较各部门占比' : '看看各部门在职人数', 'example-prompt', { style:'ghost', value:source ? '比较各部门占比' : '看看各部门在职人数' })}</div>`
  }
  return state.messages.map(message => `<p class="message ${message.side}">${escape(message.text)}</p>`).join('')
}

function chat(source) {
  return `<aside class="chat studio-tools" aria-label="制图工具">
    <section class="studio-control"><h2>数据</h2>
      <button class="studio-source" type="button" data-act="data">${icon('source')}
        <span><strong>${source ? escape(source.name) : '选择数据'}</strong><small>${source ? escape(source.grain) + ' · 合成样例' : '打开数据集或试用人力样例'}</small></span>${icon('arrow')}</button></section>
    <section class="studio-ai" aria-label="AI 制图助手">
      <header><h2>${icon('assistant')}AI 制图助手</h2><span>交互演示</span></header>
      <div class="chat-log" role="log" aria-label="对话内容">${messageList(source)}
        ${state.proposal ? `<div class="studio-proposal"><strong>${escape(sources[state.proposal.source].title)}</strong>
          <p>${typeNames[state.proposal.type]} · ${escape(sources[state.proposal.source].name)}</p>
          <div class="actions">${button('应用建议','apply-proposal',{style:'primary'})}${button('取消预览','cancel-proposal',{style:'ghost'})}</div></div>` : ''}</div>
      <div class="composer"><form id="composer"><textarea id="prompt" aria-label="输入制图需求" placeholder="例如，改成环形图">${escape(state.prompt)}</textarea><button class="btn primary" type="submit">发送</button></form></div>
    </section></aside>`
}

function dataTable(source, details = false, group = '', renderCategory) {
  const rows = details ? source.details.filter(row => !group || row[0] === group) : source.summary
  const columns = details ? source.columns : [source.category, source.value + '（' + source.unit + '）']
  return `<div class="table-wrap"><table class="summary-table"><thead><tr>${columns.map(label => `<th scope="col">${escape(label)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row => `<tr>${row.map((cell,index) => `<td>${index === 0 && renderCategory ? renderCategory(cell) : escape(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}

function componentCards({ source: sourceKey, type: selectedType, palette } = {}, action = 'type') {
  const source = sources[sourceKey]
  const ordered = ['bar','horizontal','pie','line','metric','stacked','table']
  return `<div class="chart-tabs studio-components" role="group" aria-label="图型">${ordered.map(type => {
      const selected = Boolean(source && selectedType === type)
      const compatible = source?.types.includes(type)
      const note = source && !compatible ? ({
        line:'需要时间字段', pie:'需要可比较的分类', metric:'需要在职人数口径', stacked:'需要月份和部门分组',
      })[type] : ''
      const thumbnail = !compatible ? icon(type) : type === 'table'
        ? `<span class="studio-table-mini">${source.summary.slice(0,2).map(([name,value]) => `<span>${escape(name)} <b>${escape(value)}</b></span>`).join('')}</span>`
        : `<span class="studio-chart-mini" data-chart="${sourceKey}" data-type="${type}" data-palette="${palette}" data-hero="component"></span>`
      return `<button type="button" class="chart-tab ${selected ? 'active' : ''}" data-act="${action}" data-value="${type}" aria-label="${typeNames[type]}"
        aria-pressed="${selected}" ${note ? 'aria-describedby="component-note-' + type + '"' : ''}>
        <span class="studio-thumbnail" aria-hidden="true">${thumbnail}</span><span>${typeNames[type]}</span>
        ${note ? `<small id="component-note-${type}">${note}</small>` : ''}</button>`
    }).join('')}</div>`
}

function componentLibrary() {
  return `<section class="studio-library" aria-labelledby="studio-library-title"><h2 id="studio-library-title">组件库</h2>
    ${componentCards(state)}</section>`
}

function renderChartBody(key, type, palette, extra = '', appearance = 'plain') {
  return type === 'table' ? dataTable(sources[key])
    : `<div class="chart" data-chart="${key}" data-type="${type}" data-palette="${palette}" data-appearance="${appearance}" ${extra}></div>`
}

const linkableFields = {roster:['部门'],monthly:['月份','部门'],hours:['月份']}

function groupSourceFields(item) {
  if (item.type === 'metric') return []
  return item.type === 'stacked' ? linkableFields[item.source] : [sources[item.source].category]
}

function compatibleGroupLinks(items, links) {
  if (!Array.isArray(links)) return []
  return links.flatMap(link => {
    const source = items.find(item => item.slot === link.source)
    if (!source || !groupSourceFields(source).includes(link.field)) return []
    const targets = link.targets.filter(slot => slot !== link.source && items.some(item => item.slot === slot
      && linkableFields[item.source].includes(link.field)))
    return targets.length ? [{...link,targets}] : []
  })
}

function linkedGroupData(item, filters) {
  const source = sources[item.source]
  if (!filters.length) return source
  const byColumn = filters.map(filter => [source.columns.indexOf(filter.field),filter.value])
  const details = source.details.filter(row => byColumn.every(([index,value]) => row[index] === value))
  const byCategory = new Map()
  for (const row of details) {
    const category = row[0]
    if (item.source === 'hours') {
      byCategory.set(category,(byCategory.get(category) ?? 0) + row[3])
    } else {
      if (!byCategory.has(category)) byCategory.set(category,new Set())
      byCategory.get(category).add(row[1])
    }
  }
  const summary = source.summary.filter(([key]) => byCategory.has(key)).map(([key]) => {
    const value = byCategory.get(key)
    return [key,typeof value === 'number' ? value : value.size]
  })
  return {...source,summary,details,total:summary.reduce((sum,[,value]) => sum + value,0)}
}

function registerGroup(scope, items, links = []) {
  const activeLinks = compatibleGroupLinks(items,links)
  const selections = groupSelections.get(scope)
  const filters = activeLinks.filter(link => selections?.has(link.source))
    .map(link => ({...link,value:selections.get(link.source)}))
  const context = {scope,links:activeLinks,filters,data:new Map()}
  renderedGroups.set(scope,context)
  return context
}

function renderGroupChart(item, context) {
  const source = linkedGroupData(item,context.filters.filter(filter => filter.targets.includes(item.slot)))
  const outgoing = context.links.find(link => link.source === item.slot)
  context.data.set(item.slot,source)
  if (source.summary.length === 0) return '<p class="group-chart-empty" role="status">当前筛选下没有数据。</p>'
  if (item.type === 'table') return dataTable(source,false,'',outgoing ? name =>
    button(name,'group-filter-value',{style:'ghost group-cell-filter',value:JSON.stringify([context.scope,item.slot,name])}) : undefined)
  const attributes = `data-link-scope="${escape(context.scope)}" data-link-area="${escape(item.slot)}"`
  return renderChartBody(item.source,item.type,item.palette,attributes,item.appearance)
}

function groupLinkStatus(context) {
  if (!context.links.length) return ''
  return `<div class="group-link-status"><span role="status">${context.filters.length
    ? '当前筛选 · ' + context.filters.map(filter => escape(filter.field) + '：' + escape(filter.value)).join(' · ')
    : '点击来源图中的类别，筛选关联区域。'}</span>
    ${context.filters.length ? button('清除筛选','group-filter-clear',{style:'ghost',value:context.scope}) : ''}</div>`
}

function groupAreaLinkLabel(item, context) {
  const incoming = context.filters.filter(filter => filter.targets.includes(item.slot))
  const outgoing = context.links.find(link => link.source === item.slot)
  const labels = incoming.map(filter => filter.field + '：' + filter.value)
  if (outgoing) labels.push('联动来源 · ' + outgoing.field)
  return labels.length ? `<span class="group-area-link-label">${escape(labels.join(' · '))}</span>` : ''
}

function applyGroupSelection(scope, slot, name, seriesName) {
  const context = renderedGroups.get(scope)
  const link = context?.links.find(rule => rule.source === slot)
  const value = link?.field === '部门' && seriesName ? seriesName : name
  if (!link || typeof value !== 'string' || !value) return
  const selections = groupSelections.get(scope) ?? new Map()
  if (selections.get(slot) === value) selections.delete(slot)
  else selections.set(slot,value)
  groupSelections.set(scope,selections)
  render()
}

function studioFigure(source) {
  if (state.type !== 'pie') return renderChartBody(state.source,state.type,state.palette,'data-inspect="true"',state.appearance)
  const total = source.summary.reduce((sum, [, value]) => sum + value, 0)
  const colors = chartColors(getTheme(),state.palette)
  const showShare = state.appearance !== 'numbers'
  const legend = source.summary.map(([name,value],index) =>
    `<button class="legend-row" data-act="detail-group" data-value="${escape(name)}" type="button">
      <span class="legend-swatch" style="background:${colors[index%colors.length]}"></span><span>${escape(name)}</span>
      <strong>${value}</strong>${showShare ? `<small>${(100*value/total).toFixed(1)}%</small>` : ''}</button>`).join('')
  return `<div class="studio-figure" data-show-share="${showShare}"><div class="studio-ring">
      ${renderChartBody(state.source,state.type,state.palette,'data-inspect="true" data-external-legend="true"',state.appearance)}
      <div class="ring-total"><strong>${total}</strong><span>${escape(source.value)}（${escape(source.unit)}）</span></div></div>
    <div class="figure-legend" role="group" aria-label="按部门查看数据依据">${legend}</div></div>`
}

function studio() {
  const source = sources[state.source]
  return `<div class="editor studio-editor">${chat(source)}<main class="studio-workbench">${componentLibrary()}
    <div class="preview">${studioPreview(source)}</div></main></div>`
}

function studioPreview(source) {
  const proposal = state.proposal
  if (proposal) {
    const suggested = sources[proposal.source]
    return `<header class="preview-heading"><div><h2>${escape(suggestedTitle(suggested,proposal.type))}</h2><p>AI 建议预览 · 应用后更新当前图</p></div></header>
      <article class="preview-card studio-preview-card">${renderChartBody(proposal.source,proposal.type,state.palette)}</article>`
  }
  const empty = `<section class="preview-empty studio-empty"><div class="empty-chart-icon">${icon('bar')}</div><h2>选择数据开始制图</h2>
    <p class="muted">选好数据就会出图，再按需切换图型。</p>
    <div class="actions">${button('选择数据','data',{style:'primary',glyph:'source'})}
    ${button('试用人力样例','source',{style:'ghost',value:'roster'})}</div></section>`
  if (!source) return empty
  const currentView = state.views.find(view => view.id === state.selectedView && matchesCurrentView(view))
  const views = state.views.map(view => `<button type="button" aria-pressed="${currentView?.id === view.id}" class="view-link ${currentView?.id === view.id ? 'active' : ''}"
    data-act="view" data-value="${view.id}">${typeNames[view.type]}${view.appearance && view.appearance !== 'plain' ? ' · ' + chartAppearances[view.type][view.appearance] : ''}${view.palette === 'blue' ? '' : ' · ' + themes[view.palette]}</button>`).join('')
  return `<header class="preview-heading"><div><h2>${escape(state.chartTitle || suggestedTitle(source,state.type))}</h2><p>${source.scope}</p></div>
    <div class="actions">${button('保存到我的数图','save-chart',{style:'primary',glyph:'save'})}</div></header>
    <article class="preview-card studio-preview-card">
    <div class="chart-toolbar"><span class="studio-chart-label">${icon(state.type)}${typeNames[state.type]}</span><div class="actions">
    ${button('样式','style',{style:'ghost'})}${button('导出','export',{style:'ghost',glyph:'export'})}</div></div>
    ${studioFigure(source)}
    <div class="saved-views"><span class="small">备选视图</span>${views || '<span class="muted small">暂无</span>'}
    ${button('保存当前视图','save-view',{style:'ghost',glyph:'plus'})}</div>
    <div class="chart-meta"><span>${source.name} · 合成样例</span>
    <div class="actions">${button(state.details ? '收起数据依据' : '查看数据依据','details',{style:'ghost', pressed:state.details})}</div></div>
    ${state.details ? `<section aria-label="数据依据">${state.detailLabel ? `<p class="small muted" style="padding:0 18px 6px">${escape(state.detailLabel)}的参与记录</p>` : ''}${dataTable(source,true,state.detailLabel)}</section>` : ''}
  </article>`
}

function assetTile(asset, owner = '') {
  if (asset.kind === 'board') return `<article class="tile"><header class="tile-head"><div><h2>${escape(asset.title)}</h2>
    <small>${asset.items.length} 个内容块</small></div>${icon('board')}</header>
    <div class="table-wrap"><table class="summary-table"><tbody>${asset.items.map(item => `<tr><td>${escape(item.title)}</td><td>${assetKinds[item.kind]}</td></tr>`).join('')}</tbody></table></div>
    <footer class="tile-foot">${button('打开看板','open-collection',{style:'ghost',value:asset.id})}</footer></article>`
  if (asset.kind === 'group') {
    const layout = asset.layoutSpec ?? findGroupLayout(asset.layoutId,asset.items.length)
    const context = owner === 'board' && !asset.boardFrames ? registerGroup('board-' + asset.slot,asset.items,asset.links) : null
    const content = owner === 'board' && asset.boardFrames ? renderEmbeddedGroupLayout(asset) : context
      ? `${groupLinkStatus(context)}<div class="group-plots" ${layout ? `data-templated style="${layoutStyle(layout)}"` : ''}>
        ${asset.items.map(item => `<section class="group-plot" ${layout ? `style="grid-area:${item.slot}"` : ''}><h3>${escape(item.title)}</h3>
          ${groupAreaLinkLabel(item,context)}${renderGroupChart(item,context)}</section>`).join('')}</div>`
      : `<div class="table-wrap"><table class="summary-table"><tbody>${asset.items.map(item => `<tr><td>${escape(item.title)}</td><td>${typeNames[item.type]}</td></tr>`).join('')}</tbody></table></div>`
    return `<article class="tile ${owner==='board' ? 'board-group' : ''}"><header class="tile-head"><div><h2>${escape(asset.title)}</h2><small>${layout ? escape(layout.name) + ' · ' : ''}${asset.items.length} 张图</small></div>${icon('group')}</header>
      ${content}${owner ? '' : assetDescription(asset)}
      <footer class="tile-foot">${owner ? button('移除','remove',{style:'ghost',value:asset.slot}) : button('打开图组','open-collection',{style:'ghost',value:asset.id})}</footer></article>`
  }
  return `<article class="tile"><header class="tile-head"><div><h2>${escape(asset.title)}</h2><small>${sources[asset.source].name}${asset.views?.length ? ' · ' + asset.views.length + ' 个视图' : ''}</small></div></header>
    ${renderChartBody(asset.source,asset.type,asset.palette,'',asset.appearance)}
    ${owner ? '' : assetDescription(asset)}
    <footer class="tile-foot">${owner ? `${asset.views?.length > 1 ? button('切换视图','slot-view',{style:'ghost',value:asset.slot}) : ''}
      ${button('移除','remove',{style:'ghost',value:asset.slot})}` : button('打开','open-chart',{style:'ghost',value:asset.id})}</footer></article>`
}

function assetDescription(asset) {
  if (!asset.description?.user && !asset.description?.ai) return ''
  return `<details class="asset-description"><summary>${asset.kind === 'group' ? '图组说明' : '图表说明'}</summary><dl>
    ${asset.description.user ? `<dt>我的说明</dt><dd>${escape(asset.description.user)}</dd>` : ''}
    ${asset.description.ai ? `<dt>AI 说明</dt><dd>${escape(asset.description.ai)}</dd>` : ''}
    ${asset.kind === 'chart' ? `<dt>数据口径</dt><dd>${escape(sources[asset.source].scope)}</dd>` : ''}</dl></details>`
}

function groupTemplateCard(option) {
  return `<button type="button" class="group-template" data-act="group-template" data-value="${option.id}"
    aria-pressed="${state.groupLayout === option.id}">
    <span class="group-template-diagram" aria-hidden="true" style="${layoutStyle(option)}">
      ${layoutAreas(option).map(area => `<i style="grid-area:${area}"></i>`).join('')}</span>
    <strong>${escape(option.name)}</strong><small>${layoutAreas(option).length} 张图</small></button>`
}

function groupEditor() {
  const layout = findGroupLayout(state.groupLayout,state.groupLegacyCount)
  if (!layout || state.groupChoosing) {
    return `<main class="collection group-editor">
      <header class="collection-head"><div><h1>制作图组</h1><p>选择一个模板，再为每个区域添加图表。</p></div>
        <div class="actions">${layout ? button('返回填图','group-layout-close') : ''}
        ${button('自定义布局','custom-layout-start',{style:'primary',glyph:'group'})}</div></header>
      ${customTemplates.length ? `<section class="my-group-templates" aria-label="我的模板"><h2>我的模板</h2>
        <div class="group-template-library">${customTemplates.map(groupTemplateCard).join('')}</div></section>` : ''}
      <section aria-label="图组模板库" class="group-template-library">${groupLayouts.map(groupTemplateCard).join('')}</section></main>`
  }
  const areas = layoutAreas(layout)
  const context = registerGroup('editor',state.group,state.groupLinks)
  const active = state.group.find(item => item.slot === state.groupTarget)
  const areaLabel = '区域 ' + (areas.indexOf(state.groupTarget) + 1)
  const slots = areas.map((area,index) => {
    const item = state.group.find(entry => entry.slot === area)
    const label = '区域 ' + (index + 1)
    const selected = state.groupTarget === area
    return `<section class="group-slot" aria-label="${label}" data-area="${area}" data-active="${selected}" data-filled="${Boolean(item)}" style="grid-area:${area}">
      ${item ? `<header><div>${button(label,'select-group-slot',{style:'ghost group-area-control',value:area,pressed:selected})}
        <h2>${escape(item.title)}</h2><small>${escape(sources[item.source].name)}</small>
        ${groupAreaLinkLabel(item,context)}</div>
        <div class="actions">${item.views?.length > 1 ? button('切换视图','slot-view',{style:'ghost',value:area}) : ''}
          ${button('清空','remove',{style:'ghost',value:area})}</div></header>
        ${renderGroupChart(item,context)}`
      : `${button(label,'select-group-slot',{glyph:'plus',value:area,pressed:selected})}
        ${button('选已有图','group-slot',{style:'ghost',glyph:'library',value:area})}`}</section>`
  }).join('')
  const complete = state.group.length === areas.length
  return `<main class="collection group-editor">
    <header class="collection-head"><div><h1>制作图组</h1><p>${layout.name} · 已填 ${state.group.length}/${areas.length} 个区域</p></div>
      <div class="actions">${button('数据联动','group-links',{glyph:'link'})}
        ${button('调整布局','custom-layout-start',{glyph:'group'})}${button('更换模板','group-layout-open')}
        <button type="button" data-act="save-group" class="btn primary" ${complete ? '' : 'disabled'}>${icon('save')}保存图组</button></div></header>
    <label class="group-name">图组名称<input id="group-title" maxlength="96" value="${escape(state.groupTitle)}" placeholder="${layout.name}"></label>
    <section class="studio-library group-library" aria-labelledby="group-library-title"><header>
      <div><h2 id="group-library-title">组件库</h2><p role="status">当前编辑 ${areaLabel}${active ? ' · ' + escape(sources[active.source].name) : ' · 选择一个组件'}</p></div>
      <div class="actions">${active ? `${button('样式','group-style',{style:'ghost',value:state.groupTarget})}
      ${button('更换数据','group-component-data',{style:'ghost',glyph:'source',value:state.groupTarget + '|' + active.type})}` : ''}
      ${button('从我的数图选图','group-slot',{glyph:'library',value:state.groupTarget})}</div></header>
      ${componentCards(active,'group-component')}</section>
    ${groupLinkStatus(context)}<div class="group-stage" style="${layoutStyle(layout)}">${slots}</div></main>`
}

function collection() {
  const library = state.page === 'library'
  const needle = state.assetQuery.trim().toLowerCase()
  const entries = library ? state.assets.filter(asset => asset.kind === state.library
    && [asset.title,asset.description?.user,asset.description?.ai,sources[asset.source]?.name].join(' ').toLowerCase().includes(needle)) : state.board
  const kind = assetKinds[state.library]
  const title = library ? '我的数图' : '制作一个看板'
  const subtitle = library ? '' : '把单图和图组排成一页。'
  const start = entryActions.find(entry => entry.route === createScreen[state.library])
  const actions = library ? button(start.title,'go',{style:'primary',glyph:'plus',value:start.route})
    : `${button('从我的数图添加','add',{style:'primary',glyph:'plus'})}
       ${button('保存看板','save-collection',{glyph:'save'})}
       ${button('打印或保存 PDF','print',{glyph:'export'})}`
  const filters = library ? `<div class="asset-tabs" role="group" aria-label="成果类别">${Object.entries(assetKinds).map(([id,label]) =>
    button(label,'library-kind',{pressed:state.library === id,value:id})).join('')}
    <form id="asset-search" class="asset-search"><input type="search" aria-label="搜索我的数图" name="query" value="${escape(state.assetQuery)}"
      placeholder="${state.library === 'chart' ? '搜索图名、说明或数据集' : '搜索名称或说明'}"><button type="submit" class="btn">搜索</button></form></div>` : ''
  const empty = `<div class="collection-empty"><span class="large-icon">${icon(library ? 'library' : 'board')}</span>
    <h2>${library ? needle ? '未找到符合条件的' + kind : '暂无已保存的' + kind : '添加内容到看板'}</h2>
    ${library ? '' : '<p class="muted">可以选已保存的图，也可以先试试人力示例。</p>'}
    ${library ? '' : button('加入人力示例','add-sample',{glyph:'plus'})}</div>`
  return `<main class="collection" data-mode="${library ? 'library' : 'board'}"><header class="collection-head"><div><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}</div><div class="actions">${actions}</div></header>${filters}
    ${entries.length ? `<div class="tile-grid">${entries.map(entry => assetTile(entry,library ? '' : 'board')).join('')}</div>` : empty}</main>`
}

function render() {
  for (const chart of charts.values()) chart.dispose()
  charts.clear()
  renderedGroups.clear()
  document.getElementById('toast').textContent = ''
  document.body.dataset.theme = state.theme
  document.body.dataset.screen = state.page
  document.title = '数图工作台 · ' + (state.page === 'welcome' ? directionNames[direction] : screenNames[state.page])
  document.getElementById('app').innerHTML = `<div class="shell">
    <aside class="rail" aria-label="数图导航"><div class="brand"><svg class="mark" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="8" height="8" rx="2" fill="#2879ef"/><rect x="13" y="3" width="8" height="5" rx="2" fill="#00b6a5"/>
      <rect x="13" y="10" width="8" height="11" rx="2" fill="#00c653"/><rect x="3" y="13" width="8" height="8" rx="2" fill="#ff9d00"/>
    </svg>数图工作台</div>
      <nav>${navItems.map(([page,label,glyph]) => `<button type="button" class="nav ${state.page === page ? 'active' : ''}" data-act="go" data-value="${page}"
        ${state.page === page ? 'aria-current="page"' : ''}>${icon(glyph)}${label}</button>`).join('')}
        <div class="rail-assets" aria-label="我的数图分类">${Object.entries(assetKinds).map(([id,label]) => `<button type="button" class="nav ${state.page === 'library' && state.library === id ? 'active' : ''}"
          ${state.page === 'library' && state.library === id ? 'aria-current="page"' : ''} data-act="library-kind" data-value="${id}">${label}</button>`).join('')}</div></nav>
      <div class="rail-end"><span class="rail-note">智询 · 设计预览</span></div></aside>
    <div class="main"><header class="top"><div class="actions">${state.page === 'welcome' ? '<strong>数图工作台</strong>' : `<button class="btn icon-only ghost" type="button" aria-label="返回欢迎页" data-act="go" data-value="welcome">${icon('home')}</button>${state.page === 'single' ? '<h1 class="studio-title">制图</h1>' : `<strong>${screenNames[state.page]}</strong>`}`}</div>
      <div class="top-end"><button type="button" class="btn icon-only ghost mobile-only" aria-label="我的数图" data-act="go" data-value="library">${icon('library')}</button>
        <select id="direction" aria-label="设计方案">${Object.entries(directionNames).map(([key,label]) => `<option value="${key}" ${key===direction ? 'selected' : ''}>${label}</option>`).join('')}</select>
        <button type="button" class="btn icon-only" aria-label="切换深浅主题" data-act="theme" aria-pressed="${state.theme==='dark'}">${icon('moon')}</button>
      </div></header>${state.page === 'welcome' ? welcome() : state.page === 'single' ? studio() : state.page === 'group' ? groupEditor()
    : state.page === 'board' && !state.boardLegacy ? boardPage() : collection()}
    </div></div>`
  const log = document.querySelector('.studio-ai .chat-log')
  if (log) log.scrollTop = log.scrollHeight
  requestAnimationFrame(drawCharts)
}

function getTheme(element = document.body) {
  const css = getComputedStyle(element)
  const color = key => css.getPropertyValue(key).trim()
  return { line:color('--line'), muted:color('--muted'), ink:color('--ink'), chart:color('--chart'), green:color('--green'), amber:color('--amber') }
}

function chartColors(theme, palette) {
  const color = palette === 'green' ? theme.green : palette === 'neutral' ? '#6b7c97' : theme.chart
  const secondary = palette === 'green' ? theme.chart : theme.green
  return [color,secondary,theme.amber,'#879ad1','#58a6bc','#8b788e']
}

function drawCharts() {
  for (const node of document.querySelectorAll('[data-chart]')) {
    if (charts.has(node) || !node.clientWidth) continue
    const scope = node.dataset.linkScope
    const slot = node.dataset.linkArea
    const context = renderedGroups.get(scope)
    const source = context?.data.get(slot) ?? sources[node.dataset.chart] ?? dashboardExample[node.dataset.chart]
    const type = node.dataset.type
    const theme = getTheme(node)
    const colors = chartColors(theme,node.dataset.palette)
    const color = colors[0]
    const component = node.dataset.hero === 'component'
    const mini = node.dataset.hero === 'mini' || component
    const trend = node.dataset.hero === 'trend'
    const dashboard = node.dataset.hero === 'dashboard'
    const compact = mini || dashboard || node.closest('.tile')
    const narrow = node.clientWidth < 500
    const horizontal = type === 'horizontal'
    const stacked = type === 'stacked'
    const base = { color:colors, animation:false,
      textStyle:{fontFamily:'Microsoft YaHei UI, Microsoft YaHei, sans-serif',color:theme.ink},
      tooltip:{show:!dashboard && !component,trigger:type==='pie' ? 'item' : 'axis', confine:true} }
    const categoryAxis = {
      type:'category',data:source.summary.map(([name])=>name),show:!mini,inverse:horizontal,
      axisLine:{lineStyle:{color:theme.line}},axisTick:{show:false},
      axisLabel:{color:theme.muted,fontSize:compact ? 10 : 12,hideOverlap:true,interval:0,rotate:!horizontal && narrow && !compact ? 28 : 0},
    }
    const valueAxis = {
      type:'value',show:!mini,minInterval:1,...(trend ? {min:35,max:50,interval:5} : {}),
      ...(dashboard && type === 'line' ? {min:210,max:250,interval:20} : {}),
      splitNumber:dashboard ? 2 : compact ? 3 : 5,axisLabel:{color:theme.muted,fontSize:dashboard ? 9 : 11},splitLine:{lineStyle:{color:theme.line}},
      ...(compact || horizontal ? {} : {name:source.unit,nameTextStyle:{color:theme.muted,padding:[0,22,0,0]}}),
    }
    const option = type === 'metric' ? { ...base, tooltip:{show:false}, graphic:[{
      type:'group',left:'center',top:'center',children:[
        {type:'text',style:{text:source.total + ' ' + source.unit,fill:color,fontSize:mini ? 19 : Math.min(68,node.clientWidth / 5),
          fontWeight:700,textAlign:'center',y:mini ? 0 : -24}},
        ...(!mini ? [{type:'text',style:{text:'在职总人数',fill:theme.muted,fontSize:14,textAlign:'center',y:54}}] : []),
      ],
    }] } : type === 'pie' ? { ...base, series:[{
      type:'pie', radius:compact ? ['37%','68%'] : ['40%','73%'], center:['50%','49%'],
      label:{show:!compact && !node.dataset.externalLegend, formatter:node.dataset.appearance === 'numbers' ? '{b}\n{c} 人' : narrow ? '{b}' : '{b}\n{c} 人 · {d}%',color:theme.ink,fontSize:12},
      data:source.summary.map(([name,value])=>({name,value})),
    }] } : { ...base,
      grid:{left:mini ? 8 : horizontal ? 84 : dashboard ? 33 : compact ? 46 : 52,right:mini ? 8 : dashboard ? 10 : 30,
        top:mini ? 7 : dashboard ? 12 : 31,bottom:mini ? 7 : stacked ? narrow ? 66 : 56 : dashboard ? 24 : narrow && !compact && !horizontal ? 51 : 35},
      xAxis:horizontal ? valueAxis : categoryAxis,
      yAxis:horizontal ? categoryAxis : valueAxis,
      ...(stacked && !compact ? {legend:{type:'scroll',bottom:4,textStyle:{color:theme.ink},pageTextStyle:{color:theme.muted}}} : {}),
      series:stacked ? departmentStack(source).map(dept => ({type:'bar',name:dept.name,data:dept.values,stack:'headcount',barMaxWidth:46}))
        : [{type:horizontal ? 'bar' : type,data:source.summary.map(([,value])=>value), name:source.value,
        ...(trend || type === 'line' && (dashboard || node.dataset.appearance === 'area') ? {areaStyle:{color,opacity:.14},lineStyle:{width:dashboard ? 2 : 3}} : {}),
        barMaxWidth:dashboard ? 19 : compact ? 42 : 52,itemStyle:{color,borderRadius:type==='bar' ? [3,3,0,0] : 0},symbol:'circle',symbolSize:dashboard ? 4 : 7,
        label:{show:!compact,position:horizontal ? 'right' : 'top',color:theme.ink,fontSize:12}}],
    }
    const chart = echarts.init(node,null,{renderer:'svg'})
    chart.setOption(option)
    if (context?.links.some(link => link.source === slot)) chart.on('click','series', item => {
      applyGroupSelection(scope,slot,item.name,stacked ? item.seriesName : undefined)
    })
    if (node.dataset.inspect) chart.on('click', item => {
      state.detailLabel = item.name
      state.details = true
      render()
    })
    charts.set(node,chart)
  }
}

function notify(message) {
  window.clearTimeout(toastTimer)
  const toast = document.getElementById('toast')
  toast.textContent = message
  toastTimer = window.setTimeout(() => { toast.textContent = '' }, 3300)
}

function chooseSource(key, type = state.type) {
  if (!sources[key]) return
  if (key !== state.source) {
    state.source = key
    state.editId = ''
    state.chartTitle = ''
    state.description = {}
    state.selectedView = ''
    state.views = []
    state.details = false
    state.detailLabel = ''
  }
  const nextType = sources[key].types.includes(type) ? type : sources[key].types[0]
  if (state.type !== nextType) state.appearance = 'plain'
  state.type = nextType
  state.selectedView = state.views.find(matchesCurrentView)?.id ?? ''
  state.proposal = null
  state.messages.push({ side:'assistant',text:'已使用' + sources[key].name + '。' + sources[key].recordNote })
  closeDialog()
  render()
}

function matchesCurrentView(view) {
  return view.type === state.type && view.palette === state.palette && (view.appearance ?? 'plain') === state.appearance
}

function saveView() {
  const existing = state.views.find(matchesCurrentView)
  const entry = existing ?? {id:String(nextId++),type:state.type,palette:state.palette,appearance:state.appearance}
  if (!existing) state.views.push(entry)
  state.selectedView = entry.id
  return entry
}

function saveChart(form) {
  const data = new FormData(form)
  const title = String(data.get('title')).trim()
  const description = { user:String(data.get('user')).trim(), ai:String(data.get('ai')).trim() }
  if (!title || (!description.user && !description.ai)) {
    form.querySelector('[role=alert]').textContent = !title ? '请填写图表名称。' : '请填写自己的说明，或生成一份 AI 说明。'
    return
  }
  const view = saveView()
  const id = state.editId || 'chart-' + nextId++
  const chart = {id,kind:'chart',title,description,source:state.source,type:view.type,palette:view.palette,appearance:view.appearance,views:copy(state.views),selected:view.id}
  if (!saveAsset(chart)) {
    form.querySelector('[role=alert]').textContent = '无法写入本地存储，成果尚未保存。'
    return
  }
  state.editId = id
  state.chartTitle = title
  state.description = description
  state.library = 'chart'
  state.assetQuery = ''
  closeDialog()
  render()
  notify('已保存到「我的数图」')
}

function saveCollection(form) {
  const kind = state.page
  const items = state[kind]
  const layout = kind === 'group' ? findGroupLayout(state.groupLayout,state.groupLegacyCount) : null
  if (layout ? items.length !== layoutAreas(layout).length : items.length === 0) {
    notify(layout ? '请先填满所有区域。' : '先添加一张图或一个图组。')
    return
  }
  const id = state.collectionId || kind + '-' + nextId++
  const ordered = layout ? layoutAreas(layout).map(slot => items.find(item => item.slot === slot)) : items
  const data = form ? new FormData(form) : null
  const title = layout ? String(data.get('title')).trim() || layout.name : '人力看板'
  const description = layout ? {user:String(data.get('user')).trim(),ai:String(data.get('ai')).trim()} : undefined
  const layoutSpec = layout?.id.startsWith('custom-') ? copy(layout) : undefined
  if (!saveAsset({id,kind,title,items:copy(ordered),...(layout ? {
    layoutId:layout.id,layoutSpec,description,links:compatibleGroupLinks(items,state.groupLinks),
  } : {})})) {
    if (form) form.querySelector('[role=alert]').textContent = '无法写入本地存储，成果尚未保存。'
    return
  }
  if (layout) Object.assign(state,{groupTitle:title,groupDescription:description})
  Object.assign(state,{library:kind,assetQuery:'',collectionId:id})
  closeDialog()
  render()
  notify('已保存到「我的数图」')
}

function openChart(id) {
  const chart = state.assets.find(item => item.id === id && item.kind === 'chart')
  if (!chart) return
  Object.assign(state,{page:'single',editId:id,source:chart.source,type:chart.type,palette:chart.palette,views:copy(chart.views),
    chartTitle:chart.title,description:chart.description ?? {},appearance:chart.appearance ?? 'plain',selectedView:chart.selected,details:false,detailLabel:'',messages:[],prompt:'',proposal:null})
  render()
}

function newScreen(page) {
  groupSelections.clear()
  if (page === 'single') Object.assign(state,{source:'',type:'bar',palette:'blue',appearance:'plain',selectedView:'',views:[],editId:'',chartTitle:'',description:{},details:false,detailLabel:'',messages:[],prompt:'',proposal:null})
  if (page === 'group' || page === 'board') Object.assign(state,{[page]:[],collectionId:''})
  if (page === 'group') Object.assign(state,{groupLayout:'',groupChoosing:false,groupTitle:'',groupDescription:{},
    groupLegacyCount:0,groupTarget:'',groupCustomLayout:null,groupLinks:[]})
  if (page === 'board') {
    Object.assign(state,{boardPlan:null,boardDraft:null,boardTarget:'',boardTitle:'',boardLegacy:false,
      boardMode:'quick',boardGroupFocus:'',boardGroupTarget:''})
    boardLayoutUndo.length = 0
  }
  state.page = page
  render()
  window.scrollTo(0,0)
}

function sourceRow(title, label, action, value, glyph = 'source') {
  return `<button type="button" class="source-row" data-act="${action}" data-value="${escape(value)}">${icon(glyph)}<span><strong>${escape(title)}</strong><small>${escape(label)}</small></span>${icon('arrow','action-arrow')}</button>`
}

function openDialog(kind, value = '') {
  const node = document.getElementById('dialog')
  for (const [element,chart] of charts) {
    if (node.contains(element)) { chart.dispose(); charts.delete(element) }
  }
  document.getElementById('toast').textContent = ''
  let title, content
  if (kind.startsWith('board-')) {
    ({title,content} = boardDialog(kind,value))
  } else if (kind === 'custom-layout') {
    title = '自定义布局'
    const areas = layoutAreas(layoutDraft)
    content = `<div class="custom-layout">
      <label>模板名称<input id="custom-layout-name" maxlength="64" value="${escape(layoutDraft.name)}"></label>
      <div class="custom-layout-diagram" style="${layoutStyle(layoutDraft)}" aria-label="布局预览">
        ${areas.map((area,index) => {
          const current = state.group.find(item => item.slot === area)
          return `<button type="button" style="grid-area:${area}" data-act="custom-layout-select" data-value="${area}"
            aria-pressed="${layoutDraft.selected === area}">区域 ${index + 1}${current ? `<small>${escape(current.title)}</small>` : ''}</button>`
        }).join('')}</div>
      <div class="custom-layout-fields">
        <label>左右宽度<select id="custom-layout-balance">${[[-2,'右侧更宽'],[-1,'右侧略宽'],[0,'版式原宽'],[1,'左侧略宽'],[2,'左侧更宽']]
          .map(([number,label]) => `<option value="${number}" ${number === layoutDraft.balance ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
        <label>新增区域<select id="custom-layout-add">
          <option value="">选择位置</option><option value="top|1">顶部加一格</option><option value="top|2">顶部加两格</option>
          <option value="bottom|1">底部加一格</option><option value="bottom|2">底部加两格</option></select></label>
        <label>交换当前区域<select id="custom-layout-swap">
          <option value="">选择另一区域</option>${areas.map((area,index) => area === layoutDraft.selected ? '' : `<option value="${area}">区域 ${index + 1}</option>`).join('')}</select></label>
      </div>
      <div class="actions">${button('删除选中区域','custom-layout-remove',{style:'ghost'})}<span class="muted">${areas.length} 个区域</span></div>
      <p class="chart-save-error" role="alert">${escape(layoutDraft.error)}</p>
      <div class="actions custom-layout-actions">${button('取消','close',{style:'ghost'})}
        ${button('另存为我的模板','custom-layout-apply',{value:'template'})}
        ${button('应用布局','custom-layout-apply',{style:'primary'})}</div>
    </div>`
  } else if (kind === 'save-chart' || kind === 'save-group') {
    const group = kind === 'save-group'
    const name = group ? state.groupTitle || findGroupLayout(state.groupLayout,state.groupLegacyCount).name : state.chartTitle || suggestedTitle(sources[state.source],state.type)
    const description = group ? state.groupDescription : state.description
    title = group ? '保存图组' : '保存数图'
    content = `<form id="${group ? 'group-save' : 'chart-save'}" class="chart-save-form">
      <label>${group ? '图组名称' : '图表名称'}<input name="title" maxlength="96" value="${escape(name)}" required></label>
      <p class="muted">${group ? '可补充这组图的用途，便于查找和复用。' : '说明会随图保存，便于查找和复用。至少填写一份。'}</p>
      <label>我的说明<textarea name="user" rows="3" maxlength="1200" placeholder="${group ? '例如，供人力月报综合查看人数和工时' : '例如，供每月人力例会比较各部门编制'}">${escape(description.user)}</textarea></label>
      <div class="chart-description-head"><label for="chart-ai-description">AI 说明</label>
        ${button(description.ai ? '重新生成说明' : '生成说明','generate-description',{style:'ghost',glyph:'assistant'})}</div>
      <textarea id="chart-ai-description" name="ai" rows="3" maxlength="1200" placeholder="${group ? '根据图组版式和图表生成，可编辑' : '根据当前图的内容和数据口径生成，可编辑'}">${escape(description.ai)}</textarea>
      <p class="chart-save-error" role="alert"></p>
      <div class="actions">${button('取消','close',{style:'ghost'})}<button class="btn primary" type="submit">确认保存</button></div></form>`
  } else if (kind === 'data') {
    title = '选择数据'
    content = Object.entries(sources).map(([key, source]) => sourceRow(source.name, source.grain + ' · 合成样例', 'source', key)).join('')
      + button('导入表格', 'import', {style:'ghost',glyph:'plus'})
  } else if (kind === 'import') {
    title = '导入表格'
    content = '<p>正式版可在这里导入自己的表格。设计预览提供可交互的人力样例。</p>' + button('试用员工名册','source',{style:'primary',value:'roster'})
  } else if (kind === 'style' || kind === 'group-style') {
    const group = kind === 'group-style'
    const chart = group ? state.group.find(item => item.slot === value) : state
    title = '图表样式'
    const appearance = Object.entries(chartAppearances[chart.type] ?? {})
    content = (appearance.length ? '<h3 class="chart-style-heading">显示方式</h3>' + appearance.map(([key,label]) =>
      sourceRow(label,key === (chart.appearance ?? 'plain') ? '正在使用' : '用于当前视图',
        'chart-appearance',value + '|' + key,chart.type)).join('') : '')
      + '<h3 class="chart-style-heading">配色</h3>' + Object.entries(themes).map(([key,label]) =>
        sourceRow(label,key === chart.palette ? '正在使用' : '用于当前视图','palette',value + '|' + key,'bar')).join('')
  } else if (kind === 'compatibility') {
    title = ({line:'月末趋势需要月份字段',pie:'选择适合占比的数据',metric:'选择在职人数数据',
      stacked:'堆叠柱状图需要月份和部门'})[value] ?? '选择适合的数据'
    content = value === 'line'
      ? '<p>选择「月末在职快照」，以月末人数绘制折线图。</p>' + sourceRow(sources.monthly.name,sources.monthly.grain,'source-for-type','monthly|line','line')
      : value === 'pie' ? '<p>可以用员工名册查看各部门在职人数占比。</p>' + sourceRow(sources.roster.name,sources.roster.grain,'source-for-type','roster|pie','pie')
      : Object.entries(sources).filter(([,source]) => source.types.includes(value)).map(([key,source]) =>
        sourceRow(source.name,source.grain,'source-for-type',key + '|' + value,value)).join('')
  } else if (kind === 'add') {
    title = '从我的数图添加'
    const candidates = state.assets.filter(asset => asset.kind === 'chart' || state.page === 'board' && asset.kind === 'group')
    content = candidates.map(item => sourceRow(item.title,item.kind==='group'?'图组':typeNames[item.type],'insert',item.id,item.kind==='group'?'group':item.type)).join('')
      + (candidates.length ? '' : '<p>保存单图或图组后，会显示在这里。</p>')
      + button('加入人力示例','add-sample',{style:'ghost',glyph:'plus'})
  } else if (kind === 'group-slot') {
    const layout = findGroupLayout(state.groupLayout,state.groupLegacyCount)
    title = '从我的数图为区域 ' + (layoutAreas(layout).indexOf(value) + 1) + ' 选图'
    const saved = state.assets.filter(asset => asset.kind === 'chart')
    content = saved.length ? `<input id="group-chart-search" class="group-picker-search" type="search" aria-label="搜索已有图"
      placeholder="搜索图名、说明或数据集"><div id="group-chart-options">${saved.map(asset => {
        const name = sources[asset.source].name
        const description = asset.description?.user || asset.description?.ai || ''
        const search = [asset.title,name,asset.description?.user,asset.description?.ai].join(' ').toLowerCase()
        return `<div data-chart-search="${escape(search)}">${sourceRow(asset.title,[name,description.slice(0,70)].filter(Boolean).join(' · '),
          'fill-saved-chart',value + '|' + asset.id,asset.type)}</div>`
      }).join('')}</div><p id="group-picker-empty" role="status" hidden>没有符合条件的图。</p>`
      : '<p>暂无已保存的图。可以返回组件库，选组件后用人力样例出图。</p>'
  } else if (kind === 'group-links') {
    title = '数据联动'
    content = groupLinkConfiguration()
  } else if (kind === 'group-component-data') {
    const [slot,type] = value.split('|')
    const layout = findGroupLayout(state.groupLayout,state.groupLegacyCount)
    const current = state.group.find(item => item.slot === slot)
    title = '为区域 ' + (layoutAreas(layout).indexOf(slot) + 1) + ' 选择数据'
    const compatible = Object.entries(sources).filter(([,source]) => source.types.includes(type))
    content = `<p>${typeNames[type]} · ${current && !sources[current.source].types.includes(type)
      ? '当前数据不适用，请选一份适合的数据。' : '选择一份数据后即出图。'}</p>`
      + compatible.map(([key,source]) => sourceRow(source.name,source.grain + ' · 合成样例',
        'fill-sample-chart',slot + '|' + key + '|' + type)).join('')
  } else if (kind === 'slot-view') {
    title = '选择这个位置使用的视图'
    const item = state[state.page].find(entry => entry.slot === value)
    content = item.views.map(view => sourceRow(typeNames[view.type],
      [chartAppearances[view.type]?.[view.appearance],themes[view.palette]].filter(Boolean).join(' · '),
      'apply-slot',value+'|'+view.id,view.type)).join('')
  } else {
    title = '导出当前视图'
    content = button('打印或保存 PDF','print',{glyph:'export'})
      + (state.type !== 'table' ? ' ' + button('下载 PNG','png',{glyph:'export'}) : '')
  }
  node.innerHTML = `<header class="dialog-header"><h2 id="dialog-title">${title}</h2><button class="btn icon-only ghost" type="button" aria-label="关闭" data-act="close">${icon('close')}</button></header>
    <div class="dialog-body">${content}</div>`
  if (!node.open) node.showModal()
  if (kind === 'board-preview') requestAnimationFrame(drawCharts)
}

function closeDialog() {
  const node = document.getElementById('dialog')
  if (node.open) node.close()
}

function groupAreaName(layout, slot) {
  return '区域 ' + (layoutAreas(layout).indexOf(slot) + 1)
}

function editGroupLink(slot, field) {
  const item = state.group.find(chart => chart.slot === slot)
  const from = (item && groupSourceFields(item).length ? item : null)
    ?? state.group.find(chart => groupSourceFields(chart).length)
  const existing = state.groupLinks.find(rule => rule.source === from?.slot)
  const selectedField = field ?? existing?.field ?? (from ? groupSourceFields(from)[0] : '')
  linkDraft = {source:from?.slot ?? '',field:selectedField,targets:existing?.field === selectedField ? existing.targets : [],error:''}
  openDialog('group-links')
}

function groupLinkConfiguration() {
  const layout = findGroupLayout(state.groupLayout,state.groupLegacyCount)
  const source = state.group.find(item => item.slot === linkDraft.source)
  const candidates = state.group.filter(item => groupSourceFields(item).length)
  const targets = state.group.filter(item => item.slot !== linkDraft.source && linkableFields[item.source].includes(linkDraft.field))
  const itemLabel = item => escape(groupAreaName(layout,item.slot) + ' · ' + item.title)
  if (!source || state.group.length < 2) return '<p>先填好至少两个区域，再指定点击哪张图、筛选哪些区域。</p>'
  const rules = state.groupLinks.map(rule =>
    `<li><span>${groupAreaName(layout,rule.source)} → ${rule.targets.map(slot => groupAreaName(layout,slot)).join('、')} · ${escape(rule.field)}</span>
      ${button('移除此规则','remove-group-link',{style:'ghost',value:rule.source})}</li>`).join('')
  return `<p>点击来源图中的类别，用同一个字段筛选目标区域。</p>
    <form id="group-link-form" class="group-link-form">
      <label>来源区域<select id="group-link-source">${candidates.map(item => `<option value="${item.slot}" ${source.slot === item.slot ? 'selected' : ''}>${itemLabel(item)}</option>`).join('')}</select></label>
      <label>匹配字段<select id="group-link-field">${groupSourceFields(source).map(field =>
        `<option value="${escape(field)}" ${field === linkDraft.field ? 'selected' : ''}>${escape(field)}</option>`).join('')}</select></label>
      <fieldset><legend>目标区域</legend>${targets.length ? targets.map(item => `<label>
        <input type="checkbox" name="target" value="${item.slot}" ${linkDraft.targets.includes(item.slot) ? 'checked' : ''}>
        <span>${itemLabel(item)}</span></label>`).join('') : '<p>其他区域还没有可匹配的字段。</p>'}</fieldset>
      <p class="chart-save-error" role="alert">${escape(linkDraft.error)}</p>
      <div class="actions">${button('取消','close',{style:'ghost'})}
        <button class="btn primary" type="submit" ${targets.length ? '' : 'disabled'}>启用联动</button></div></form>
    ${rules ? `<section class="group-link-rules"><h3>已启用的联动</h3><ul>${rules}</ul></section>` : ''}`
}

function saveGroupLink(form) {
  const targets = new FormData(form).getAll('target')
  if (!targets.length) {
    form.querySelector('[role=alert]').textContent = '请至少选择一个目标区域。'
    return
  }
  const rule = {source:linkDraft.source,field:linkDraft.field,targets}
  state.groupLinks = compatibleGroupLinks(state.group,[...state.groupLinks.filter(link => link.source !== rule.source),rule])
  groupSelections.get('editor')?.delete(rule.source)
  closeDialog()
  render()
  notify('联动已启用，点击来源图试一下。')
}

function refreshGroupLinks() {
  const previous = state.groupLinks.reduce((count,link) => count + link.targets.length,0)
  state.groupLinks = compatibleGroupLinks(state.group,state.groupLinks)
  groupSelections.delete('editor')
  return state.groupLinks.reduce((count,link) => count + link.targets.length,0) < previous
}

function changeGroupLayout(id, customLayout) {
  const layout = customLayout ?? findGroupLayout(id)
  const slots = layoutAreas(layout)
  if (slots.length < state.group.length) {
    notify('这个模板只有 ' + slots.length + ' 个区域。请先返回填图页清空多余的区域。')
    return
  }
  const previous = findGroupLayout(state.groupLayout,state.groupLegacyCount)
  if (previous && previous.id !== id) {
    const ordered = layoutAreas(previous).map(slot => state.group.find(item => item.slot === slot)).filter(Boolean)
    const preserved = customLayout ? ordered.filter(item => slots.includes(item.slot)) : []
    const available = slots.filter(slot => !preserved.some(item => item.slot === slot))
    const placement = new Map(preserved.map(item => [item.slot,item.slot]))
    ordered.filter(item => !preserved.includes(item)).forEach((item,index) => placement.set(item.slot,available[index]))
    state.group = ordered.map(item => ({...item,slot:placement.get(item.slot)}))
    state.groupLinks = state.groupLinks.map(rule => ({...rule,source:placement.get(rule.source),
      targets:rule.targets.map(slot => placement.get(slot))}))
    refreshGroupLinks()
  }
  state.groupLayout = id
  state.groupCustomLayout = id.startsWith('custom-') ? layout : null
  state.groupChoosing = false
  state.groupTarget = slots.find(slot => !state.group.some(item => item.slot === slot)) ?? slots[0]
  closeDialog()
  render()
}

function startCustomLayout() {
  const from = findGroupLayout(state.groupLayout,state.groupLegacyCount) ?? groupLayouts[0]
  const areas = layoutAreas(from)
  if (areas.length > 8) { notify('自定义模板最多支持 8 个区域。'); return }
  const aliases = areas.every(area => /^[a-z]$/.test(area)) ? areas : [...'abcdefgh'].slice(0,areas.length)
  layoutDraft = {
    name:from.id.startsWith('custom-') ? from.name : from.name + ' · 自定义',
    rows:from.rows.map(row => [...row].map(area => aliases[areas.indexOf(area)]).join('')),
    balance:from.balance ?? 0,selected:aliases[0],error:'',
  }
  openDialog('custom-layout')
}

function updateCustomLayout(rows, selected = layoutDraft.selected) {
  layoutDraft.rows = rows
  layoutDraft.selected = selected
  layoutDraft.error = ''
  openDialog('custom-layout')
}

function addCustomLayoutRow(value) {
  const [side,count] = value.split('|')
  const available = [...'abcdefgh'].filter(area => !layoutAreas(layoutDraft).includes(area))
  if (available.length < Number(count)) {
    layoutDraft.error = '最多可以添加 8 个区域。'
    openDialog('custom-layout')
    return
  }
  const row = count === '2' ? available[0].repeat(3) + available[1].repeat(3) : available[0].repeat(6)
  const rows = side === 'top' ? [row,...layoutDraft.rows] : [...layoutDraft.rows,row]
  updateCustomLayout(rows,available[0])
}

function removeCustomLayoutArea() {
  const selected = layoutDraft.selected
  const remaining = layoutAreas(layoutDraft).filter(area => area !== selected)
  if (remaining.length < 2) {
    layoutDraft.error = '图组至少需要两个区域。'
    openDialog('custom-layout')
    return
  }
  const rows = layoutDraft.rows.filter(row => row !== selected.repeat(6))
  if (!rows.some(row => row.includes(selected))) {
    updateCustomLayout(rows,remaining[0])
    return
  }
  for (const adjacent of remaining) {
    const next = rows.map(row => row.replaceAll(selected,adjacent))
    const cells = next.flatMap((row,y) => [...row].flatMap((area,x) => area === adjacent ? [{x,y}] : []))
    const xs = cells.map(cell => cell.x)
    const ys = cells.map(cell => cell.y)
    if ((Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1) === cells.length) {
      updateCustomLayout(next,adjacent)
      return
    }
  }
  layoutDraft.error = '这个区域无法与单一相邻区域合并。可以先调整其他区域。'
  openDialog('custom-layout')
}

function applyCustomLayout(saveTemplate) {
  const name = layoutDraft.name.trim()
  if (!name || layoutAreas(layoutDraft).length < state.group.length) {
    layoutDraft.error = !name ? '请填写模板名称。' : '区域少于已填的图。请保留足够区域，或先返回画布清空多余的图。'
    openDialog('custom-layout')
    return
  }
  const layout = {id:'custom-' + nextId++,name,rows:layoutDraft.rows,balance:layoutDraft.balance}
  if (saveTemplate) {
    const templates = [layout,...customTemplates]
    try { localStorage.setItem(groupTemplateStorage,JSON.stringify(templates)) }
    catch {
      layoutDraft.error = '无法写入本地模板库。可以先应用布局。'
      openDialog('custom-layout')
      return
    }
    customTemplates = templates
  }
  changeGroupLayout(layout.id,layout)
  if (saveTemplate) notify('已加入我的模板')
}

function openCollection(id) {
  const asset = state.assets.find(item => item.id === id && (item.kind === 'group' || item.kind === 'board'))
  if (!asset) return
  groupSelections.clear()
  Object.assign(state,{page:asset.kind,[asset.kind]:copy(asset.items),collectionId:asset.id})
  if (asset.kind === 'group') {
    const legacy = groupLayouts.find(layout => layoutAreas(layout).length === Math.max(2,asset.items.length))?.id ?? 'legacy'
    const layout = asset.layoutSpec ?? findGroupLayout(asset.layoutId || legacy,asset.items.length)
    const slots = layoutAreas(layout)
    state.group = state.group.map((item,index) => ({...item,slot:asset.layoutId ? item.slot : slots[index]}))
    Object.assign(state,{groupTitle:asset.title,groupDescription:asset.description ?? {},groupLayout:layout.id,groupChoosing:false,
      groupLegacyCount:asset.items.length,groupTarget:slots[0],groupCustomLayout:asset.layoutSpec ?? null,
      groupLinks:compatibleGroupLinks(state.group,asset.links ?? [])})
  } else {
    Object.assign(state,{boardPlan:asset.plan ? copy(asset.plan) : null,boardDraft:null,boardTitle:asset.title,
      boardTarget:'',boardLegacy:!asset.plan,boardMode:'quick',boardGroupFocus:'',boardGroupTarget:''})
    boardLayoutUndo.length = 0
    if (state.boardPlan) setBoardTarget()
  }
  render()
}

function fillGroupSlot(slot, chart) {
  const layout = findGroupLayout(state.groupLayout,state.groupLegacyCount)
  if (!layout || !layoutAreas(layout).includes(slot) || !chart) return
  const replacing = state.group.some(item => item.slot === slot)
  state.group = [...state.group.filter(item => item.slot !== slot),{...copy(chart),slot}]
  state.groupTarget = replacing ? slot : layoutAreas(layout).find(area => !state.group.some(item => item.slot === area)) ?? slot
  const invalidated = refreshGroupLinks()
  closeDialog()
  render()
  if (invalidated) notify('已移除与新图字段不匹配的联动。')
}

function selectGroupSlot(slot) {
  if (state.groupTarget === slot) return
  state.groupTarget = slot
  render()
  document.querySelector('.group-slot[data-active=true] [data-act=select-group-slot]')?.focus({preventScroll:true})
}

function addSample() {
  const entries = state[state.page]
  const usedSources = new Set(entries.flatMap(item => item.kind === 'group'
    ? item.items.map(chart => chart.source) : [item.source]))
  const keys = ['roster','monthly','hours'].filter(key => !usedSources.has(key))
  entries.push(...keys.map(key => ({
    kind:'chart',slot:String(nextId++),title:sources[key].title,source:key,type:key==='roster'?'bar':'line',palette:'blue',views:[],
  })))
  closeDialog()
  render()
  if (keys.length === 0) notify('已包含这三张人力示例图。')
}

function submitPrompt() {
  const prompt = state.prompt.trim()
  if (!prompt) return
  state.messages.push({side:'user',text:prompt})
  state.prompt = ''
  const type = /堆叠/u.test(prompt) ? 'stacked' : /横向|条形/u.test(prompt) ? 'horizontal' : /指标卡/u.test(prompt) ? 'metric'
    : /饼|环|占比/u.test(prompt) ? 'pie' : /表格|明细/u.test(prompt) ? 'table' : /折线|趋势/u.test(prompt) ? 'line' : /柱状/u.test(prompt) ? 'bar' : ''
  const key = /加班|工时/u.test(prompt) ? 'hours' : /月末|趋势/u.test(prompt) ? 'monthly' : /部门|在职|员工/u.test(prompt) ? 'roster' : state.source
  state.proposal = null
  if (!key || !type && !/部门|在职|员工|加班|工时|月末/u.test(prompt)) {
    state.messages.push({side:'assistant',text:'可以试试「看各部门在职人数」「看月末在职趋势」或「改成环形图」。'})
  } else if (type && !sources[key].types.includes(type)) {
    state.messages.push({side:'assistant',text:`「${sources[key].name}」当前不支持${typeNames[type]}。请在「数据」中选择适合这个图型的数据。`})
  } else {
    state.proposal = {source:key,type:type || sources[key].types[0]}
    state.messages.push({side:'assistant',text:sources[key].scope})
  }
  render()
}

async function downloadPng() {
  const node = document.querySelector('[data-inspect]')
  const chart = charts.get(node)
  if (!chart) return
  const source = state.source
  const svg = chart.renderToSVGString()
  const url = URL.createObjectURL(new Blob([svg], {type:'image/svg+xml;charset=utf-8'}))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width * 2
    canvas.height = image.height * 2
    const context = canvas.getContext('2d')
    context.fillStyle = getComputedStyle(node).getPropertyValue('--surface')
    context.fillRect(0,0,canvas.width,canvas.height)
    context.drawImage(image,0,0,canvas.width,canvas.height)
    const link = document.createElement('a')
    link.download = sources[source].title + '.png'
    link.href = canvas.toDataURL('image/png')
    link.click()
    closeDialog()
  } catch { notify('图片未生成，请重新导出。') } finally { URL.revokeObjectURL(url) }
}

document.addEventListener('click', event => {
  const target = event.target.closest('[data-act]')
  if (!target) {
    const slot = event.target.closest('.group-slot')
    if (slot && !event.target.closest('[data-chart]')) selectGroupSlot(slot.dataset.area)
    return
  }
  const { act, value } = target.dataset
  if (act.startsWith('board-')) { handleBoardAction(act,value); return }
  switch (act) {
    case 'go': newScreen(value); break
    case 'library-kind': state.library = value; state.assetQuery = ''; newScreen('library'); break
    case 'theme': state.theme = state.theme === 'light' ? 'dark' : 'light'; render(); break
    case 'data': case 'style': case 'group-style': case 'add': case 'group-component-data': case 'slot-view': case 'export': case 'import': case 'save-chart': case 'save-group': openDialog(act,value); break
    case 'group-slot': selectGroupSlot(value); openDialog(act,value); break
    case 'group-links': editGroupLink(state.groupTarget); break
    case 'remove-group-link': {
      state.groupLinks = state.groupLinks.filter(link => link.source !== value)
      groupSelections.get('editor')?.delete(value)
      render()
      editGroupLink(linkDraft.source)
      break
    }
    case 'group-filter-value': applyGroupSelection(...JSON.parse(value)); break
    case 'group-filter-clear': groupSelections.delete(value); render(); break
    case 'close': closeDialog(); break
    case 'source': chooseSource(value); break
    case 'source-for-type': {
      const [key,type] = value.split('|')
      chooseSource(key,type)
      break
    }
    case 'type': {
      if (!state.source) { state.type = value; openDialog('data'); break }
      if (!sources[state.source].types.includes(value)) { openDialog('compatibility',value); break }
      state.proposal = null
      if (state.type !== value) state.appearance = 'plain'
      state.type = value
      state.selectedView = state.views.find(matchesCurrentView)?.id ?? ''
      render()
      document.querySelector('.studio-components [aria-pressed=true]')?.focus({preventScroll:true})
      break
    }
    case 'palette': case 'chart-appearance': {
      const [slot,style] = value.split('|')
      const target = slot ? state.group.find(item => item.slot === slot) : state
      target[act === 'palette' ? 'palette' : 'appearance'] = style
      if (!slot) state.selectedView = state.views.find(matchesCurrentView)?.id ?? ''
      closeDialog()
      render()
      break
    }
    case 'save-view': saveView(); render(); notify('已添加到备选视图'); break
    case 'generate-description': {
      const field = document.getElementById('chart-ai-description')
      if (state.page === 'group') {
        const layout = findGroupLayout(state.groupLayout,state.groupLegacyCount)
        const names = layoutAreas(layout).map(slot => state.group.find(item => item.slot === slot).title)
        field.value = `此图组采用「${layout.name}」版式，${names.length} 个区域依次展示${names.map(name => '「' + name + '」').join('、')}。`.slice(0,1200)
      } else {
        const source = sources[state.source]
      field.value = `此图展示「${suggestedTitle(source,state.type)}」，数据来自${source.name}（合成样例）。统计口径为${source.scope.replaceAll(' · ','，')}。`
      }
      field.dispatchEvent(new Event('input',{bubbles:true}))
      field.focus()
      break
    }
    case 'details': state.details = !state.details; state.detailLabel = ''; render(); break
    case 'detail-group': state.details = true; state.detailLabel = value; render(); break
    case 'view': {
      const view = state.views.find(entry => entry.id === value)
      if (view) {
        Object.assign(state,{type:view.type,palette:view.palette,appearance:view.appearance ?? 'plain',selectedView:view.id})
        render()
      }
      break
    }
    case 'open-chart': openChart(value); break
    case 'open-collection': openCollection(value); break
    case 'group-layout-open': state.groupChoosing = true; render(); break
    case 'group-layout-close': state.groupChoosing = false; render(); break
    case 'group-template': changeGroupLayout(value); break
    case 'custom-layout-start': startCustomLayout(); break
    case 'custom-layout-select': updateCustomLayout(layoutDraft.rows,value); break
    case 'custom-layout-remove': removeCustomLayoutArea(); break
    case 'custom-layout-apply': applyCustomLayout(value === 'template'); break
    case 'select-group-slot': selectGroupSlot(value); break
    case 'group-component': {
      const slot = state.groupTarget
      const current = state.group.find(item => item.slot === slot)
      if (!current || !sources[current.source].types.includes(value)) {
        openDialog('group-component-data',slot + '|' + value)
      } else if (current.type !== value) {
        const source = sources[current.source]
        const title = current.title === suggestedTitle(source,current.type) ? suggestedTitle(source,value) : current.title
        fillGroupSlot(slot,{...current,type:value,title,appearance:'plain'})
        document.querySelector('.group-library .chart-tab[aria-pressed=true]')?.focus({preventScroll:true})
      }
      break
    }
    case 'example-prompt': state.prompt = value; submitPrompt(); break
    case 'cancel-proposal': state.proposal = null; render(); break
    case 'apply-proposal': {
      const proposal = state.proposal
      if (!proposal) break
      chooseSource(proposal.source,proposal.type)
      break
    }
    case 'add-sample': addSample(); break
    case 'fill-saved-chart': {
      const [slot,id] = value.split('|')
      fillGroupSlot(slot,state.assets.find(item => item.kind === 'chart' && item.id === id))
      break
    }
    case 'fill-sample-chart': {
      const [slot,source,type] = value.split('|')
      fillGroupSlot(slot,{kind:'chart',title:suggestedTitle(sources[source],type),source,type,palette:'blue',views:[]})
      break
    }
    case 'insert': {
      const asset = state.assets.find(item => item.id === value)
      if (asset) state[state.page].push({ ...copy(asset),slot:String(nextId++) })
      closeDialog(); render(); break
    }
    case 'remove': {
      state[state.page] = state[state.page].filter(item => item.slot !== value)
      const editingGroup = state.page === 'group'
      if (editingGroup) state.groupTarget = value
      else {
        groupSelections.delete('board-' + value)
        if (state.boardPlan && state.boardTarget === value) setBoardTarget()
      }
      const invalidated = editingGroup && refreshGroupLinks()
      render()
      if (invalidated) notify('已移除这个区域对应的联动。')
      break
    }
    case 'apply-slot': {
      const [slot, id] = value.split('|')
      const item = state[state.page].find(entry => entry.slot === slot)
      const view = item?.views.find(entry => entry.id === id)
      if (view) Object.assign(item,{type:view.type,palette:view.palette,appearance:view.appearance ?? 'plain'})
      const invalidated = Boolean(view && state.page === 'group' && refreshGroupLinks())
      closeDialog(); render()
      if (invalidated) notify('已移除与当前视图字段不匹配的联动。')
      break
    }
    case 'save-collection': saveCollection(); break
    case 'print': closeDialog(); window.print(); break
    case 'png': void downloadPng(); break
  }
})

document.addEventListener('submit', event => {
  if (event.target.id === 'composer') { event.preventDefault(); submitPrompt() }
  if (event.target.id === 'chart-save') { event.preventDefault(); saveChart(event.target) }
  if (event.target.id === 'group-save') { event.preventDefault(); saveCollection(event.target) }
  if (event.target.id === 'group-link-form') { event.preventDefault(); saveGroupLink(event.target) }
  if (event.target.id === 'board-quick-layout-form') { event.preventDefault(); applyQuickBoardLayouts(event.target) }
  if (event.target.id === 'board-frame-form') { event.preventDefault(); commitBoardFrameForm(event.target) }
  if (event.target.id === 'board-canvas-size-form') { event.preventDefault(); applyBoardCanvasSize(event.target) }
  if (event.target.id === 'asset-search') {
    event.preventDefault()
    state.assetQuery = String(new FormData(event.target).get('query'))
    render()
    document.querySelector('#asset-search input').focus()
  }
})
document.addEventListener('input', event => {
  if (event.target.id === 'prompt') state.prompt = event.target.value
  if (event.target.id === 'group-title') state.groupTitle = event.target.value
  if (event.target.id === 'board-title') state.boardTitle = event.target.value
  if (event.target.id === 'board-template-name') state.boardDraft.name = event.target.value
  if (event.target.form?.id === 'board-quick-layout-form' && event.target.name === 'layout') {
    const count = new FormData(event.target.form).getAll('layout').length
    document.getElementById('board-quick-count').textContent = '已选 ' + count + ' 个区块'
  }
  if (event.target.classList.contains('board-section-name')) {
    state.boardDraft.sections.find(section => section.id === event.target.dataset.section).name = event.target.value
  }
  if (event.target.id === 'custom-layout-name') layoutDraft.name = event.target.value
  if (event.target.id === 'group-chart-search') {
    const query = event.target.value.trim().toLowerCase()
    const options = [...document.querySelectorAll('#group-chart-options > [data-chart-search]')]
    for (const option of options) option.hidden = !option.dataset.chartSearch.includes(query)
    document.getElementById('group-picker-empty').hidden = options.some(option => !option.hidden)
  }
  const error = event.target.form?.querySelector('.chart-save-error')
  if (error) error.textContent = ''
})
document.addEventListener('change', event => {
  if (event.target.id === 'direction' && directionNames[event.target.value]) location.href = event.target.value + '.html'
  if (event.target.id === 'group-link-source') editGroupLink(event.target.value)
  if (event.target.id === 'group-link-field') editGroupLink(linkDraft.source,event.target.value)
  if (event.target.id === 'board-draft-orientation') {
    state.boardDraft.orientation = event.target.value
    render()
    document.getElementById('board-draft-orientation')?.focus({preventScroll:true})
  }
  if (event.target.classList.contains('board-section-balance')) {
    const section = state.boardDraft.sections.find(entry => entry.id === event.target.dataset.section)
    section.layout.balance = Number(event.target.value)
    render()
    document.querySelector(`.board-section-balance[data-section="${section.id}"]`)?.focus({preventScroll:true})
  }
  if (event.target.id === 'custom-layout-balance') {
    layoutDraft.balance = Number(event.target.value)
    updateCustomLayout(layoutDraft.rows)
  }
  if (event.target.id === 'custom-layout-add' && event.target.value) addCustomLayoutRow(event.target.value)
  if (event.target.id === 'custom-layout-swap' && event.target.value) {
    const first = layoutDraft.selected
    const second = event.target.value
    const rows = layoutDraft.rows.map(row => [...row].map(area => area === first ? second : area === second ? first : area).join(''))
    updateCustomLayout(rows)
  }
})
window.addEventListener('resize', () => {
  for (const chart of charts.values()) chart.resize()
  drawCharts()
})
if ((query.get('screen') ?? document.body.dataset.entry) === 'single') {
  const sample = query.get('sample') ?? document.body.dataset.sample
  newScreen('single')
  if (Object.hasOwn(sources,sample)) chooseSource(sample)
} else if ((query.get('screen') ?? document.body.dataset.entry) === 'group') newScreen('group')
else if ((query.get('screen') ?? document.body.dataset.entry) === 'board') newScreen('board')
else render()
