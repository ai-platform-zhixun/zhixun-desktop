import { readFile } from 'node:fs/promises'

export async function fixture() {
  const rows = JSON.parse(await readFile(new URL('./selection-rates.json', import.meta.url), 'utf8'))[0].rows
  const ratio = {op:'ratioOfSums', numerator:'气泡件数',denominator:'烧制件数',as:'气泡率'}
  const common = { x: 0, y: 0, w: 10, h: 9, props: {}, style: {} }
  return { id: 'kilns', name: '生产质量', version:'1', description:'', updatedAt:'', dependencies:{}, interactions:[],
    theme:{mode:'light',accent:'#306de7',density:'compact'},
    dataSources:[{ id:'input', name:'炉次质量', kind:'inline', classification:'internal', rows,
      dataset:{ datasetId:'quality', version:'v1', keyFields:['炉号','批次'], grain:'批次' } }],
    pages:[{id:'p',name:'质量',filters:[],positioning:'freeform',layout:'grid',blocks:[
      {...common, id:'bar', componentId:'chart.bar',title:'炉级气泡率',width:540,height:304,
        props:{showValues:true,orientation:'vertical',colorMode:'accent'},
        binding:{sourceId:'input',mapping:{category:'炉号',value:'气泡率'},transforms:[{...ratio,groupField:'炉号'}]}},
      {...common,id:'metric',componentId:'ui.metric-card',title:'总气泡率',x:558,width:210,height:154,
        props:{label:'总气泡率'},binding:{sourceId:'input',mapping:{value:'气泡率'},transforms:[ratio]}},
      {...common,id:'detail',componentId:'ui.table',title:'批次明细',y:322,width:768,height:284,
        binding:{sourceId:'input',mapping:{},transforms:[]}},
    ]}] }
}

// Run in Chromium, where the computed color may use the CSS color() function.
export function buttonContrast(button) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently:true })
  function paint(color) {
    context.fillStyle = color
    context.fillRect(0,0,1,1)
    const [r,g,b] = Array.from(context.getImageData(0,0,1,1).data.slice(0,3), channel => {
      const v = channel / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const layers = []
  for (let el = button; el; el = el.parentElement) layers.unshift(getComputedStyle(el).backgroundColor)
  const bg = layers.map(paint).at(-1)
  const fg = paint(getComputedStyle(button).color)
  return (Math.max(bg,fg) + 0.05) / (Math.min(bg,fg) + 0.05)
}
