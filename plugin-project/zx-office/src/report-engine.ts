import {reuseReference} from './reference-deck.ts'
import {buildSheet,type Sheet} from './free-page.ts'
import {buildGroupDeck,type Codec} from './group-template.ts'
import {parseReport,fillSlots} from './group-plan.ts'
import {composeReport,type Canvas} from './report-compose.ts'

// The host derives every shape again. No caller-supplied paths, XML or image URLs.
export async function renderReport(source:Uint8Array,plan:string,codec:Codec,stats:{adjusted:number},
  build:(pages:Canvas[])=>Promise<Uint8Array>,reference?:Uint8Array,selected:number[]=[]){
  const {mode='standard',styleHint,sheets}=JSON.parse(plan)
  if(sheets){
    if(!Array.isArray(sheets)||!sheets.length||sheets.length>60||!['brand','free','reference'].includes(mode))throw Error('无效页面规格')
    if(mode==='reference'){
      if(!reference||sheets.some(s=>!Array.isArray(s?.text)||!s.text.length||s.text.length>32||s.text.some((t:unknown)=>typeof t!=='string'||t.length>180)))throw Error('参考模板内容无效')
      return reuseReference(reference,sheets,codec,selected)
    }
    const brand=mode==='brand'
    const cover=brand&&sheets.length>1&&sheets[0]?.boxes?.length===0?fillSlots({layout:'cover',text:sheets[0].text}):undefined
    const specs=sheets.slice(cover?1:0).map((s:Sheet,i:number)=>{
      try{return buildSheet(s,brand,String(styleHint||''),stats)}
      catch(e){throw Error('第'+(i+1)+'页'+(e as Error).message)}
    })
    const bytes=await build(specs)
    if(!brand)return bytes
    const files=codec.unzipSync(bytes)
    const overlays=specs.map((_,i)=>files['ppt/slides/slide'+(i+1)+'.xml'])
    if(overlays.some(s=>!s))throw Error('页面缺失')
    return buildGroupDeck(source,plan,codec,stats,cover?[undefined,...overlays]:overlays,sheets.map((s,i)=>!i&&cover?cover:{index:3,slots:{},title:s.title,label:'自主构图'}))
  }
  if(mode==='standard')return buildGroupDeck(source,plan,codec,stats)
  if(mode!=='brand'&&mode!=='free')throw Error('未知演示文稿模式')
  const designs=composeReport(parseReport(plan),mode,typeof styleHint==='string'?styleHint.slice(0,16):'')
  const dynamic=designs.flatMap(d=>d.spec?[d.spec]:[])
  if(mode==='free')return build(dynamic)
  if(!dynamic.length)return buildGroupDeck(source,plan,codec,stats)
  const files=codec.unzipSync(await build(dynamic))
  let j=0
  const overlays=designs.map((d,i)=>{
    if(!d.spec)return undefined
    const slide=files['ppt/slides/slide'+(++j)+'.xml']
    if(!slide)throw Error('第'+(i+1)+'页缺少动态构图')
    return slide
  })
  return buildGroupDeck(source,plan,codec,stats,overlays)
}
