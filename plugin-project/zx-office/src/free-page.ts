import {fitText} from './group-fit.ts'
import {paletteFor} from './report-style.ts'
import type {Canvas} from './report-compose.ts'

export type Sheet={title:string; idea:string; text:string[]; boxes:unknown[][]; shapes:unknown[][]; background?:string}
type Rect={x:number;y:number;w:number;h:number}
type Paint=ReturnType<typeof paletteFor>
const inks=['deep','accent','ink','mist','paper','white'] as const
const good=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)
const clamp=(v:number,l:number,h:number)=>Math.min(h,Math.max(l,v))
function rect(row:unknown[],top:number):Rect{
  if(!Array.isArray(row)||row.length<4||!row.slice(0,4).every(good))throw Error('坐标需为四个数字')
  const [a,b,w,h]=row as number[]
  const width=clamp(w,1,1280),height=clamp(h,1,720-top)
  return {x:clamp(a,0,1280-width),y:clamp(b,top,720-height),w:width,h:height}
}
const area=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*
  Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))
const light=(hex:string)=>{
  const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
  return .2126*channels[0]+.7152*channels[1]+.0722*channels[2]
}
const contrast=(a:string,b:string)=>(Math.max(light(a),light(b))+.05)/(Math.min(light(a),light(b))+.05)
const paint=(key:unknown,c:Paint,fallback:string)=>key==='white'?'#FFFFFF':inks.includes(key as never)?c[key as keyof Paint]:fallback

export function validateSheet(p:Sheet){
  if(!p||typeof p.title!=='string'||!p.title.trim()||p.title.length>60||!Array.isArray(p.text)||!p.text.length||
    p.text.length>32||p.text.some(t=>typeof t!=='string'||!t.trim()||t.length>180||/[\x00-\x09\x0b-\x1f]/.test(t)))throw Error('正文必须是 1 到 32 个非空短句')
  if(!Array.isArray(p.boxes)||p.boxes.length!==p.text.length||!Array.isArray(p.shapes)||p.shapes.length>36)throw Error('每段 text 需对应一个 boxes 坐标，装饰图形不超过36个')
}

// Convert compact model coordinates to the native GenOffice PageSpec. Only local paints and editable elements are allowed.
export function buildSheet(p:Sheet,brand:boolean,style:string,stats={adjusted:0}):Canvas{
  validateSheet(p)
  const c=paletteFor(brand?'brand':'free',style)
  const bg=brand?'#FFFFFF':paint(p.background,c,c.paper)
  const elements:Canvas['elements']=[]
  const title=p.text[0]===p.title
  const top=brand?92:0
  for(const row of p.shapes){
    const box=rect(row,top)
    const shape=['ellipse','triangle','roundRect','chevron','rightArrow'].includes(String(row[5]))?String(row[5]):'rect'
    elements.push({type:'shape',shape,...box,fill:paint(row[4],c,c.mist)})
  }
  const placed:Rect[]=[]
  const rows=title?p.boxes:[brand?[120,20,1000,60,28,'deep','left']:[56,20,1168,64,28,'deep','left'],...p.boxes]
  const texts=title?p.text:[p.title,...p.text]
  for(const [i,raw] of rows.entries()){
    const row=brand&&i===0?[120,20,1000,60,28,'deep','left']:raw
    const b=rect(row,i?top:0)
    if(b.w<25||b.h<16)throw Error('文字框过小，扩大第'+(i+1)+'框')
    if(b.x!==row[0]||b.y!==row[1])stats.adjusted++
    // Repair small overlaps by shifting within the same column before asking for a redesign.
    for(const prev of placed){
      if(area(prev,b)<=1)continue
      const y=prev.y+prev.h+5
      if(y-b.y<=32&&y+b.h<=720){b.y=y;stats.adjusted++}
    }
    if(placed.some(prev=>area(prev,b)>1))throw Error('第'+(i+1)+'个文字框与前文重叠，留出行距')
    placed.push(b)
    let base=bg
    for(const el of elements)if(el.type==='shape'&&area(b,el)>.58*b.w*b.h)base=el.fill
    let color=paint(row[5],c,c.ink)
    if(contrast(color,base)<4.3){
      color=[c.ink,'#FFFFFF','#101820'].sort((a,b)=>contrast(b,base)-contrast(a,base))[0]
      stats.adjusted++
    }
    const size=clamp(good(row[4])?row[4]:18,i?15:22,60)
    let fit:ReturnType<typeof fitText>|undefined
    for(let pt=size;pt>=(i?14:20);pt--){
      try{fit=fitText(texts[i],b.w*.71,b.h*.69,pt);if(fit.size>=(i?13:18))break;fit=undefined}catch{}
    }
    if(!fit)throw Error('第'+(i+1)+'个文字框放不下，缩短句子或增大宽高')
    if(fit.size!==size)stats.adjusted++
    const align:'left'|'center'|'right'=row[6]==='center'||row[6]==='right'?row[6]:'left'
    const paragraphs=fit.lines.map(text=>({align,runs:[{text,font:c.font,sizePt:fit.size,bold:fit.size>=23||!i,color}]}))
    elements.push({type:'text',...b,valign:'middle',paragraphs})
  }
  return {background:bg,elements}
}

// A recoverable geometry error must never discard a verified business statement.
export function reflowSheet(p:Sheet,brand:boolean,style:string,variant=0):Sheet{
  const body=p.text[0]===p.title?p.text.slice(1):p.text.slice()
  for(const cols of (variant%2?[2,1,3]:[1,2,3])){
    const n=Math.ceil(body.length/cols)
    const h=538/Math.max(1,n),w=1170/cols
    const boxes:unknown[][]=[[58,20,1160,62,30,'deep']]
    const shapes:unknown[][]=[]
    body.forEach((t,i)=>{
      const x=56+Math.floor(i/n)*w,y=116+i%n*h
      shapes.push([x,y,5,h-12,i===0?'deep':'accent'])
      boxes.push([x+22,y,w-42,h-10,t.length<=12?26:20,i?'ink':'deep'])
    })
    const fixed={...p,text:[p.title,...body],boxes,shapes,background:'paper',idea:cols===1?'分行陈述':cols===2?'双栏陈述':'三栏陈述'}
    try{buildSheet(fixed,brand,style);return fixed}catch{}
  }
  throw Error('本页信息过密，无法安全排入画布')
}
