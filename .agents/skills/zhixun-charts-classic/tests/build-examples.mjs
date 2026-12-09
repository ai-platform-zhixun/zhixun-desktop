import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeScopedSkin, renderComponent, renderDashboard } from '../scripts/render-dashboard.mjs'
import { makeContextStyles, renderContextComponent, renderContextDashboard } from '../../zhixun-charts-compact/scripts/render-dashboard.mjs'

const skill = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const contextSkill = resolve(skill, '../zhixun-charts-compact')
const root = resolve(skill, '../../..')
const out = join(root, '.local/zhixun-dshell-demos')
const requirePlugin = createRequire(join(root, 'plugin-project/dsh-worktable/01_content/package.json'))
const { buildSync } = requirePlugin('esbuild')
mkdirSync(out, { recursive: true })
const tableSections = JSON.parse(readFileSync(join(skill, 'examples/data/table-components.json'), 'utf8'))
const catalog = JSON.parse(readFileSync(join(root, '.agents/shared/chart-catalog/catalog.json'), 'utf8'))
const catalogLinks = []
for (const [name, label, render] of [
  ['classic', '传统风格', renderDashboard], ['compact', '紧凑风格', renderContextDashboard],
]) {
  for (const [theme, mode] of [['dark', '深色'], ['light', '浅色']]) {
    const file = `catalog-${name}-${theme}.html`
    const variant = `${label} · ${mode}`
    writeFileSync(join(out, file), render({ ...catalog, theme, subtitle: `${variant} · ${catalog.subtitle}` }), 'utf8')
    catalogLinks.push([file, `完整组件 · ${variant}`, '8 类图形和 7 类展示组件。'])
  }
}

for (const name of ['hiring', 'delivery', 'policy', 'context-charts']) {
  const page = JSON.parse(readFileSync(join(skill, 'examples/data', name + '.json'), 'utf8'))
  if (name === 'context-charts') page.sections.push(...tableSections)
  writeFileSync(join(out, name + '.html'), renderDashboard(page), 'utf8')
  if (name === 'context-charts') {
    writeFileSync(join(out, 'context-charts-light.html'), renderDashboard({ ...page, theme: 'light' }), 'utf8')
  }
}

function bundleExample(example, source = skill) {
  return buildSync({
    entryPoints: [join(source, 'examples', example)],
    nodePaths: [join(root, 'apps/web/node_modules')],
    bundle: true, write: false, minify: true, jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
  }).outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
}

const base = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
  + '<meta name="viewport" content="width=device-width,initial-scale=1">'
const ringData = JSON.parse(readFileSync(join(skill, 'examples/data/donut.json'), 'utf8'))
const ringVariants = [
  ['dShell · 深色', 'dshell-scope', renderComponent(ringData)],
  ['dsh-context · 深色', 'context-scope', renderContextComponent(ringData)],
  ['dShell · 浅色', 'dshell-scope dshell-theme-light', renderComponent(ringData)],
  ['dsh-context · 浅色', 'context-scope context-theme-light', renderContextComponent(ringData)],
]
const ringSamples = ringVariants.map(([label, classes, markup]) =>
  `<figure class="ring-sample${classes.endsWith('-light') ? ' ring-sample-light' : ''}"><figcaption>${label}</figcaption>`
  + `<div class="${classes}">${markup}</div></figure>`,
).join('\n')
const ringPreviewStyles = [
  'body{margin:0;background:#18191d;color:#f4f4f6;font:14px/1.45 "Segoe UI","Microsoft YaHei",sans-serif}',
  '.ring-preview{max-width:1120px;padding:16px;margin-inline:auto}',
  '.ring-preview h1{margin:0 0 10px;font-size:18px}',
  '.ring-preview-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
  '.ring-sample{margin:0;padding:9px;border-radius:10px;min-width:0;background:#19191a}',
  '.ring-sample-light{color:#242731;background:#f4f6fa}',
  '.ring-sample figcaption{font:600 13px/1.45 "Segoe UI","Microsoft YaHei",sans-serif;margin:0 0 6px}',
  '@media(max-width:680px){.ring-preview-grid{grid-template-columns:minmax(0,1fr)}}',
].join('\n')
writeFileSync(join(out, 'donut-preview.html'), base + '<title>环形图组件样式</title><style>'
  + makeScopedSkin() + makeContextStyles() + ringPreviewStyles
  + '</style></head><body><main class="ring-preview"><h1>环形图组件样式</h1>'
  + `<div class="ring-preview-grid">${ringSamples}</div></main></body></html>`, 'utf8')

const skin = readFileSync(join(skill, 'assets/dshell.css'), 'utf8')
const layout = readFileSync(join(skill, 'assets/dashboard.css'), 'utf8')
const asset = (name) => readFileSync(join(skill, 'assets', name), 'utf8')
const gallery = asset('components.html').replace(
  /<link rel="stylesheet" href="\.\/dshell\.css" \/>\s*<link rel="stylesheet" href="\.\/dashboard\.css" \/>/,
  '<style>\n' + skin + '\n' + layout + '</style>',
)
writeFileSync(join(out, 'components.html'), gallery, 'utf8')
writeFileSync(join(out, 'react-dashboard.html'), base + '<title>交付事项管理 · React</title>'
  + '<style>body{margin:0;background:#181e29}.dshell-scope{min-height:100vh}\n' + makeScopedSkin()
  + '</style></head><body><div id="app"></div><script>' + bundleExample('react-dashboard.tsx') + '</script></body></html>', 'utf8')


const contextPage = JSON.parse(readFileSync(join(contextSkill, 'examples/delivery.json'), 'utf8'))
contextPage.sections.push(...tableSections)
writeFileSync(join(out, 'context-compact.html'), renderContextDashboard(contextPage), 'utf8')
writeFileSync(join(out, 'context-compact-light.html'), renderContextDashboard({ ...contextPage, theme: 'light' }), 'utf8')

const contextSource = join(root, 'plugin-project/dsh-context')
const contextStyles = readFileSync(join(contextSource, 'src/client/styles/stats.css'), 'utf8')
const compactStyles = readFileSync(join(contextSkill, 'assets/context-charts.css'), 'utf8')
const contextLicense = readFileSync(join(contextSource, 'LICENSE'), 'utf8')
const contextFrame = [
  'body{margin:0;background:#19191a}',
  '.context-react-demo{--dsw-alias-label-secondary:var(--context-muted);--dsw-alias-interactive-bg-hover:var(--context-tile)}',
  '.context-react-demo .lc-sl{overflow:visible}.context-react-demo .lc-sl-row{margin:0}',
  '.context-react-demo button{cursor:pointer;color:inherit;font-family:inherit}',
  '.context-react-demo button.lc-sl-row{padding:4px 6px;color:inherit;text-align:left;border:0;background:transparent}',
  '.context-react-demo button.lc-sl-row-on{background:var(--context-tile)}',
  '.context-react-demo button[aria-pressed=true]{box-shadow:inset 0 0 0 1px var(--context-blue)}',
  '.context-linked-header{display:flex;align-items:center;justify-content:space-between;gap:6px}',
  '.context-linked-group{border:1px solid var(--context-border);border-radius:6px}',
  '.context-linked-group h3{margin:0;font-size:13px}',
  '.context-linked-group h3 button{display:flex;gap:6px;align-items:center;width:100%;text-align:left;font:inherit;padding:5px 8px;border:0;border-radius:5px;background:color-mix(in srgb,var(--series) 10%,var(--context-tile))}',
  '.context-linked-group h3 button span{margin-inline-start:auto;color:var(--context-muted)}',
  '.context-react-demo .fill-none{fill:none}.context-react-demo .stroke-4{stroke-width:4}',
  '.context-react-demo a{color:var(--context-muted)}',
].join('\n')
writeFileSync(join(out, 'context-donut.html'), base + '<title>项目交付构成 · dsh-context 验证</title>'
  + '<!--\n' + contextLicense + '\n--><style>' + compactStyles + contextStyles + contextFrame
  + '</style></head><body><div id="app"></div><script>' + bundleExample('context-donut.tsx', contextSkill) + '</script></body></html>', 'utf8')

const links = [
  ...catalogLinks,
  ['donut-preview.html', '环形图组件样式', '用同一组数据查看两种风格和深浅主题。'],
  ['context-charts.html', '多图组合 · 深色 dShell', '传统风格。五类图表、项目明细表、键值明细与空数据表。'],
  ['context-compact.html', 'dsh-context · 深色', '紧凑风格。使用同一批图表与表格数据。'],
  ['context-charts-light.html', '多图组合 · 浅色 dShell', '传统风格的浅色图表与表格。'],
  ['context-compact-light.html', 'dsh-context · 浅色', '紧凑风格的浅色图表与表格。'],
  ['context-donut.html', '项目交付构成 · 跨卡片联动', '点击状态筛选右侧明细，点「全部」恢复。'],
  ['components.html', '组件示例', '查看统计卡片、状态、进度、列表、按钮和输入样式。'],
  ['hiring.html', '招聘与人员概览', '用指标、招聘进度和岗位明细核对招聘工作。'],
  ['delivery.html', '项目交付看板', '用里程碑、项目明细和待办跟进交付。'],
  ['policy.html', '制度复核工作台', '用键值信息、复核清单和意见区审阅制度。'],
  ['react-dashboard.html', '交付事项管理', 'React 交互示例，可切换状态、筛选表格和填写备注。'],
]
const cards = links.map(([file, title, description]) => '<a class="dshell-card demo-card" href="' + file + '">'
  + '<h2 class="dshell-panelTitle">' + title + '</h2><p class="dshell-sub">' + description + '</p></a>').join('\n')
writeFileSync(join(out, 'index.html'), base + '<title>智询 dShell 示例</title><style>' + skin + layout
  + '.demo-card{text-decoration:none;color:inherit}.demo-card:hover{border-color:#4f8ef7}</style></head><body>'
  + '<main class="dshell dshell-page"><header class="dshell-pageHeader"><h1 class="dshell-title">智询 dShell 示例</h1>'
  + '<p class="dshell-sub">打开一个页面，查看同一套组件在不同任务中的组合。</p></header><section class="dshell-panels">'
  + cards + '</section></main></body></html>', 'utf8')
console.log('Generated dShell examples in ' + out)

