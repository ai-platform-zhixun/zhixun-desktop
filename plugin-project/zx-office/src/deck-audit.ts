import type {Codec} from './group-template.ts'
type Rect={x:number;y:number;w:number;h:number}
type Node={box:Rect;decoration?:boolean;text?:{lines:{runs:{text:string}[]}[]}}
type Finding={code:string;level:string;box:Rect;overflowPx?:number}
type Scene={nodes:Node[];findings:Finding[]}
type Render=(bytes:Uint8Array)=>Promise<Scene[]>
export type Check={page:number;similar?:number;score:number;errors:string[];warnings:string[]}
const W=40,H=22
// Rasterise the actual rendered content bounds. Exclude the master and title band from repetition scores.
function silhouette(nodes:Node[]){
  const tile=new Uint8Array(W*H)
  for(const node of nodes){
    const b=node.box
    if(node.decoration||b.w*b.h>1280*720*.72||b.w<8||b.h<6)continue
    const ink=node.text?.lines.some(l=>l.runs.some(r=>r.text.trim()))?3:1
    for(let y=3;y<H-1;y++)for(let x=0;x<W;x++){
      const px=(x+.5)*1280/W,py=(y+.5)*720/H
      if(px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h)tile[y*W+x]=Math.max(tile[y*W+x],ink)
    }
  }
  return tile
}
export function inspectScenes(scenes:Scene[]):Check[]{
  const tiles=scenes.map(scene=>silhouette(scene.nodes))
  return scenes.map((scene,i)=>{
    let similar:number|undefined,score=0
    for(let j=1;j<i;j++){
      let a=0,b=0
      tiles[i].forEach((v,k)=>{a+=Math.min(v,tiles[j][k]);b+=Math.max(v,tiles[j][k])})
      if(b&&a/b>score){score=a/b;similar=j+1}
    }
    const codes=(level:string)=>[...new Set(scene.findings.filter(f=>f.level===level).map(f=>f.code))]
    return {page:i+1,score:Math.round(score*100),similar:score>=.86?similar:undefined,errors:codes('error'),warnings:codes('warning')}
  })
}

// Repair only the matching text frame. Never move artwork, shrink a whole page or change its text.
export async function auditAndFit(bytes:Uint8Array,codec:Codec,render:Render,stats:{adjusted:number}){
  let scenes=await render(bytes)
  const before=inspectScenes(scenes)
  const files=codec.unzipSync(bytes)
  const find=(el:Element|Document,name:string)=>Array.from(el.getElementsByTagName(name))
  let changed=0
  scenes.forEach(({findings},i)=>{
    const overflow=findings.filter(f=>/^text_overflow/.test(f.code)&&Number(f.overflowPx)>0)
    if(!overflow.length)return
    const path='ppt/slides/slide'+(i+1)+'.xml'
    const doc=new codec.DOMParser().parseFromString(Buffer.from(files[path]).toString(),'application/xml')
    for(const sp of find(doc,'p:sp')){
      const off=find(sp,'a:off')[0]
      if(!off)continue
      const hits=overflow.filter(f=>Math.abs(Number(off.getAttribute('x'))/9525-f.box.x)<1&&Math.abs(Number(off.getAttribute('y'))/9525-f.box.y)<1)
      if(!hits.length)continue
      for(const run of find(sp,'a:rPr')){
        const pt=Number(run.getAttribute('sz'))
        if(pt>1200){run.setAttribute('sz',String(Math.max(1200,Math.floor(pt*.9))));changed++}
      }
    }
    files[path]=Buffer.from(new codec.XMLSerializer().serializeToString(doc))
  })
  if(changed){
    const fixed=codec.zipSync(files,{level:1}),again=await render(fixed)
    if(again.every((s,i)=>s.findings.length<=scenes[i].findings.length)&&again.some((s,i)=>s.findings.length<scenes[i].findings.length)){
      stats.adjusted+=changed;bytes=fixed;scenes=again
    }
  }
  return {bytes,before,checks:inspectScenes(scenes)}
}
