import {buildGroupDeck,type Codec} from './group-template.ts'
import {parseReport} from './group-plan.ts'
import {composeReport,type Canvas} from './report-compose.ts'

// The host derives every shape again. No caller-supplied paths, XML or image URLs.
export async function renderReport(source:Uint8Array,plan:string,codec:Codec,stats:{adjusted:number},
  build:(pages:Canvas[])=>Promise<Uint8Array>){
  const {mode='standard',styleHint}=JSON.parse(plan)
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
