import { echartsGLResolver } from './echarts-gl-resolver.mjs'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const modules = resolve(root, '../../node_modules/.pnpm')
const require = createRequire(import.meta.url)
const executablePath = process.env.ZX_EDITOR_CHROMIUM
if (!executablePath) throw new Error('Set ZX_EDITOR_CHROMIUM to the installed Chromium or Edge executable')
const { build } = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
const { chromium } = require(join(modules, 'playwright@1.61.1/node_modules/playwright'))

const templateFolder = join(root, 'src/assets/templates')
const templates = readdirSync(templateFolder).filter(file => file.endsWith('.json'))
  .map(file => JSON.parse(readFileSync(join(templateFolder, file), 'utf8')))

const output = await build({
    plugins: [echartsGLResolver],
  stdin: {
    resolveDir: root,
    loader: 'tsx',
    contents: `
      import { getInstanceByDom } from 'echarts/core'
      import { createRoot } from 'react-dom/client'
      import { WorkbenchPage } from './src/client/runtime/WorkbenchPage'
      import { registry } from './src/client/registry'
      import { galleryExampleMeta } from './src/client/app/galleryExamples'
      import { createDatasetTemplates } from './src/shared/datasetTemplates'

      const width = 640
      const months = ['1月','2月','3月','4月','5月','6月','7月','8月']
      const departments = ['产品研发','生产运营','市场销售','技术服务','职能支持']
      const channels = ['线上直销','区域渠道','生态合作','客户续约']
      const groups = ['平台组','交付组','应用组','运营组']
      const pair = (labels, values) => labels.map((name, i) => ({ name, value:values[i] }))
      const donut = (label,w,h,labels,values,unit='') => (
        ['dsh-context.donut',label,w,h,pair(labels,values),{category:'name',value:'value'},{unit}]
      )
      const bar = (label,w,h,labels,values) => (
        ['chart.bar',label,w,h,pair(labels,values),{category:'name',value:'value'},{showLabels:false}]
      )
      const line = (label,w,h,values,comparison,comparisonLabel='目标') => {
        const rows = values.flatMap((value,i) => {
          const actual = { month:months[i], series:'实际', value }
          return comparison ? [actual, { month:months[i], series:comparisonLabel, value:comparison[i] }] : [actual]
        })
        return ['chart.line',label,w,h,rows,{category:'month',series:'series',value:'value'},
          {mode:comparison ? 'multi' : 'single',area:!comparison,smooth:true,showPoints:false}]
      }
      const table = (label,w,h,header,values) => [
        'ui.table',label,w,h,values.map(row => Object.fromEntries(header.map((name,i)=>[name,row[i]]))),
        {label:header[0],detail:header.slice(1).join(',')},{maxRows:3},
      ]
      const metric = (label,w,h,value,previous,unit) => [
        'ui.metric-card',label,w,h,[{value,previous}],{value:'value',detail:'previous'},{label,unit},
      ]
      const radar = (label,w,h,labels,values) => [
        'chart.radar',label,w,h,pair(labels,values),{category:'name',value:'value'}, {},
      ]
      const heat = (label,w,h,labels,values) => [
        'chart.heatmap',label,w,h,labels.flatMap((name,i) => ['一季度','二季度','三季度','四季度'].map((period,j)=>({name,period,value:values[i][j]}))),
        {category:'name',series:'period',value:'value'},{mode:'matrix'},
      ]
      const finish = (label,w,h,labels,values) => [
        'chart.funnel',label,w,h,pair(labels,values),{category:'name',value:'value'}, {},
      ]

      const fixtures = {
        'demo-sales-review': {
          data:'销售运营　·　1–8 月',
          cards:[
            line('营业收入（万元）',8,5,[38,43,41,49,53,61,57,69],[34,35,39,42,45,49,52,57]),
            metric('本月营收',4,5,69,57,'万元'),
            bar('区域贡献（万元）',7,5,['华东','华北','华南','西南','西北'],[22,18,13,11,5]),
            donut('品类收入',5,5,['订阅','专业服务','渠道','其他'],[34,16,13,6],'万'),
            line('月度签约订单（笔）',12,5,[16,19,15,23,24,27,26,31],[15,16,17,19,21,23,24,28]),
            table('重点订单明细',12,5,['项目','区域','合同额（万元）','进度'],[['经营分析看板','华东',12,'已验收'],['指标管理平台','华北',9,'交付中'],['客户服务门户','西南',6,'已签约']]),
          ],
        },
        'demo-retention': {
          data:'人员运营　·　1–8 月',
          cards:[
            line('人员净增（人）',8,4,[4,9,7,11,8,15,13,18],[2,6,5,8,6,10,9,12],'上年同期'),
            metric('本月净增',4,4,18,13,'人'),
            donut('入职来源',6,4,['社会招聘','校园招聘','内部推荐'],[11,4,8],'人'),
            bar('各组新入职',6,4,groups,[5,8,6,4]),
          ],
        },
        'demo-customer-delivery': {
          data:'服务交付　·　本月',
          cards:[
            bar('各阶段交付数量',8,5,['待启动','实施中','待验收','已交付'],[7,13,8,21]),
            metric('已交付',4,5,21,17,'项'),
            table('近期交付计划',12,4,['交付批次','负责人','当前阶段','计划时间'],[['数据标注一期','平台组','验收','11-28'],['应用接入一期','应用组','实施','12-03'],['分析站点上线','交付组','上线','12-08']]),
          ],
        },
        'demo-operations': {
          data:'业务运营　·　月度监测',
          cards:[
            line('业务营收与目标（万元）',8,6,[82,95,91,104,113,119,117,133],[84,87,90,93,99,103,111,121]),
            metric('本月营收',4,6,133,117,'万元'),
            heat('区域达成率（%）',7,5,['华东','华北','华南','西南'],[[72,81,87,95],[64,75,84,89],[60,68,76,92],[63,72,81,84]]),
            donut('收入来源',5,5,channels,[61,26,28,18],'万'),
          ],
        },
      }
      const templates = ${JSON.stringify(templates)}
      for (const doc of templates) {
        const page = doc.pages[0]
        fixtures[doc.id] = {
          data: doc.description,
          cards: page.blocks.map(({componentId, title, w, h, draftExample, props}) =>
            [componentId, title, w, h, draftExample.rows, draftExample.mapping, props]),
        }
      }
      const datasetLayouts = new Map(createDatasetTemplates().map(doc => [doc.id, doc]))
      const root = createRoot(document.getElementById('root'))
      window.datasetLayoutIds = [...datasetLayouts.keys()]
      window.examples = galleryExampleMeta.map(({id,title,ratio}) => ({id,title:title.zh,width,height:Math.round(width/ratio)}))
      window.seriesNames = panel => {
        const chart = panel.querySelector('[_echarts_instance_]')
        return chart ? getInstanceByDom(chart)?.getOption()?.series?.map(series => series.name).join(' ') : panel.textContent
      }
      window.paint = ({id,theme}) => {
        const meta = galleryExampleMeta.find(entry => entry.id === id)
        const fixture = fixtures[id]
        const layout = datasetLayouts.get(id)
        if (!meta || (!fixture && !layout)) throw new Error('Missing sample: '+id)
        const load = fixture?.cards.map(([componentId,title,w,h,rows,mapping,props],i) => {
          const definition = registry.get(componentId)
          if (!definition) throw new Error('Unknown gallery component: '+componentId)
          const sample = rows ? { rows, mapping } : definition.sample()
          const sourceId = 'source-'+i
          const block = { id:'card-'+i,componentId,title,w,h,x:0,y:0,binding:{sourceId,mapping:sample.mapping,transforms:[]},props:props??{},style:{} }
          return {block, source:{id:sourceId,name:title,kind:'inline',rows:sample.rows}}
        })
        const doc = layout ? { ...layout, theme: { ...layout.theme, mode: theme } } : {
          id,name:meta.title.zh,description:'',version:'1.0.0',theme:{mode:theme,accent:'#2879ef',density:'compact'},
          pages:[{id:'page',name:meta.title.zh,layout:'grid',filters:[],blocks:load.map(item=>item.block)}],
          dataSources:load.map(item=>item.source),interactions:[],dependencies:{},updatedAt:'',
        }
        const page = doc.pages[0]
        root.render(<article className={meta.kind === "template" ? "sheet starter" : "sheet"} data-example={id} data-theme={theme} style={{width,height:Math.round(width/meta.ratio)}}>
          <header><div><h1>{meta.title.zh}</h1><p>{layout?.description ?? fixture.data}</p></div><span>模拟数据</span></header>
          <div className="sheet-charts"><WorkbenchPage key={id+':'+theme} doc={doc} page={page}/></div>
        </article>)
      }
    `,
  },
  nodePaths: [join(modules, 'react@18.3.1/node_modules'), join(modules, 'react-dom@18.3.1_react@18.3.1/node_modules')],
  bundle: true, jsx: 'automatic', write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
})
const script = output.outputFiles[0].text

const html = `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; font: 13px/1.45 "Microsoft YaHei UI","Segoe UI",sans-serif; }
  .sheet { color: #f4f4f5; background: #191b20; box-sizing: border-box; overflow: hidden; padding: 13px 13px 12px; }
  .sheet[data-theme="light"] { color: #222a37; background: #edf0f5; }
  .sheet > header { display: flex; align-items: center; justify-content: space-between; min-height: 48px; padding: 0 4px 10px; }
  h1 { margin: 0; font-size: 23px; line-height: 31px; font-weight: 650; }
  p { margin: 0; font-size: 11px; color: #aab6c9; }
  .sheet[data-theme="light"] p { color: #4b5567; }
  header > span { color: #8dbdff; border: 1px solid #394d6e; background: #252c39; border-radius: 5px; padding: 3px 7px; font-size: 10px; }
  .sheet[data-theme="light"] header > span { color: #165ab4; background: #dde9f7; border-color: #cadcf4; }
  .sheet-charts > .zx-compact { padding: 0 !important; background: transparent !important; --zx-gap: 8px !important; }
  .starter .sheet-charts { width: 1076px; transform: scale(.57); transform-origin: top left; }
  .sheet .zx-panel { border-radius: 7px; }
</style><div id="root"></div>`

const browser = await chromium.launch({ executablePath })
try {
  const page = await browser.newPage({ viewport: { width: 680, height: 510 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
  await page.setContent(html)
  await page.addScriptTag({ content: script })
  const onlyTemplates = process.argv.includes('--templates-only')
  const onlyDatasetTemplates = process.argv.includes('--dataset-templates-only')
  const templateId = process.argv.find(arg => arg.startsWith('--template='))?.slice('--template='.length)
  const datasetIds = await page.evaluate(() => window.datasetLayoutIds)
  const previews = {}
  const saved = templateId || onlyTemplates || onlyDatasetTemplates
    ? JSON.parse(readFileSync(join(root, 'src/client/app/galleryPreviews.json'), 'utf8')) : {}
  for (const example of await page.evaluate(() => window.examples)) {
    if (templateId ? example.id !== templateId
      : onlyDatasetTemplates ? !datasetIds.includes(example.id) : onlyTemplates && !example.id.startsWith('template-')) {
      assert.ok(saved[example.id]?.light && saved[example.id]?.dark)
      previews[example.id] = saved[example.id]
      continue
    }
    const variants = {}
    let layout
    for (const theme of ['light', 'dark']) {
      await page.evaluate(descriptor => window.paint(descriptor), { id: example.id, theme })
      const art = page.locator(`article[data-example="${example.id}"][data-theme="${theme}"]`)
      await art.locator('.zx-panel').first().waitFor()
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const state = await art.evaluate(node => {
        const panels = [...node.querySelectorAll('.zx-panel')].map(panel => panel.getBoundingClientRect())
        return {
          background: getComputedStyle(node).backgroundColor,
          clipped: panels.some(panel => panel.bottom > node.getBoundingClientRect().bottom - 3),
          boxes: panels.map(({ x, y, width, height }) => [x, y, width, height]),
          charts: node.querySelectorAll('.zx-panel-body svg, .zx-panel-body table, .zx-panel-body canvas').length,
          errors: /暂无数据|组件渲染失败|未找到组件/u.test(node.innerText),
        }
      })
      assert.ok(!state.clipped && state.charts >= (example.id.startsWith('template-') ? 1 : 2) && !state.errors, JSON.stringify({ id: example.id, theme, ...state }))
      assert.equal(state.background, theme === 'light' ? 'rgb(237, 240, 245)' : 'rgb(25, 27, 32)')
      if (layout) {
        assert.equal(state.boxes.length, layout.length, example.id)
        assert.ok(state.boxes.every((box, index) => box.every((point, axis) => Math.abs(point - layout[index][axis]) <= (datasetIds.includes(example.id) ? 2 : .1))),
          JSON.stringify({ id: example.id, layout, theme, boxes: state.boxes }))
      }
      layout = state.boxes
      if (['demo-sales-review', 'demo-retention', 'demo-operations'].includes(example.id)) {
        const firstChart = art.locator('.zx-panel').first()
        const names = await firstChart.evaluate(node => window.seriesNames(node))
        assert.match(names, /实际/u)
        assert.match(names, /目标|上年同期/u)
      } else if (example.id === 'template-trend') {
        const names = await art.locator('.zx-panel').first().evaluate(node => window.seriesNames(node))
        assert.match(names, /今年/u)
        assert.match(names, /去年/u)
      }
      const png = await art.screenshot({ type: 'png', animations: 'disabled' })
      assert.equal(png.readUInt32BE(16), example.width)
      assert.equal(png.readUInt32BE(20), example.height)
      variants[theme] = 'data:image/png;base64,' + png.toString('base64')
    }
    previews[example.id] = variants
  }
  assert.equal(Object.keys(previews).length, 4 + templates.length + datasetIds.length)
  writeFileSync(join(root, 'src/client/app/galleryPreviews.json'), JSON.stringify(previews, null, 2) + '\n')
  console.log(templateId ? 'Rendered light and dark PNG previews for ' + templateId : 'Rendered light and dark PNG gallery previews')
} finally {
  await browser.close()
}
