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
