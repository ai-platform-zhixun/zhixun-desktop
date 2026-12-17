import {posix} from 'node:path'
import {randomUUID} from 'node:crypto'
import type {Codec} from './group-template.ts'
import type {Sheet} from './free-page.ts'
import {fitText} from './group-fit.ts'

const P='http://schemas.openxmlformats.org/presentationml/2006/main'
const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const nodes=(v:Element|Document,name:string)=>Array.from(v.getElementsByTagName(name))
const drop=(e:Element)=>e.parentNode?.removeChild(e)
const xml=(e:Element,name:string)=>nodes(e,name)[0]
const rels=(s:string)=>posix.join(posix.dirname(s),'_rels',posix.basename(s)+'.rels')
const target=(part:string,path:string)=>posix.normalize(path.startsWith('/')?path.slice(1):posix.join(posix.dirname(part),path))
const text=(e:Element)=>nodes(e,'a:t').map(t=>t.textContent).join('').trim()
type Slot={sp:Element;x:number;y:number;w:number;h:number;size:number;heading:boolean}
const fail=(message:string):never=>{throw Error('参考模板'+message)}
function archive(bytes:Uint8Array,codec:Codec){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>24*1024*1024)fail('须为不超过24 MB的PPTX或POTX')
  let count=0,size=0
  const seen=new Set<string>()
  const filter=({name,originalSize}:{name:string;originalSize:number})=>{
    if(++count>4200||(size+=originalSize)>90*1024*1024||originalSize>24*1024*1024)fail('展开后过大')
    if(seen.has(name)||/\\|:|(^|\/)\.\.?\/|^\/|[\x00-\x1f]|vbaProject|activeX|oleObject|\.bin$/i.test(name))fail('含不支持的嵌入对象或路径')
    seen.add(name)
    return !name.endsWith('/')
  }
  const files=(codec.unzipSync as (v:Uint8Array,config:{filter:typeof filter})=>Record<string,Uint8Array>)(bytes,{filter})
  const read=(k:string)=>{
    if(!Object.hasOwn(files,k))fail('缺少文稿部件')
    const s=Buffer.from(files[k]).toString('utf8')
    if(/<!DOCTYPE|<!ENTITY/i.test(s))fail('包含不受支持的 XML 声明')
    return new codec.DOMParser().parseFromString(s,'application/xml')
  }
  return {files,read}
}
function scan(doc:Document,layout?:Document){
  const list:Slot[]=[]
  for(const sp of nodes(doc,'p:sp')){
    const ph=xml(sp,'p:ph')
    const role=ph?.getAttribute('type')||''
    if(role==='sldNum'||xml(sp,'a:fld')?.getAttribute('type')==='slidenum')continue
    const body=xml(sp,'p:txBody')
    if(!body||(!text(sp)&&!ph))continue
    const base=layout&&ph?nodes(layout,'p:sp').find(s=>xml(s,'p:ph')?.getAttribute('idx')===ph.getAttribute('idx')&&
      (xml(s,'p:ph')?.getAttribute('type')||'')===role):undefined
    const t=xml(sp,'a:xfrm')||(base&&xml(base,'a:xfrm'))
    const ext=t&&xml(t,'a:ext'),off=t&&xml(t,'a:off')
    const w=Number(ext?.getAttribute('cx'))/12700-16,h=Number(ext?.getAttribute('cy'))/12700-8
    const x=Number(off?.getAttribute('x'))/12700,y=Number(off?.getAttribute('y'))/12700
    const size=Number(xml(sp,'a:rPr')?.getAttribute('sz'))/100||18
    if(y<65&&x>760&&/^\d{1,3}$/.test(text(sp)))continue
    if(w>38&&h>15&&!Number(t?.getAttribute('rot'))&&!/^(dt|ftr|hdr)$/.test(role))
      list.push({sp,w,h,x,y,size,heading:/^(title|ctrTitle)$/.test(role)})
  }
  list.sort((a,b)=>Number(b.heading)-Number(a.heading)||(Math.abs(a.y-b.y)<6?a.x-b.x:a.y-b.y))
  return list
}
function fit(slot:Slot,s:string){
  for(let pt=Math.min(46,Math.max(slot.size,15));pt>=13;pt--){
    try{
      const result=fitText(s,slot.w,slot.h,pt)
      if(result.size>=12)return result
    }catch{}
  }
}
function allocate(slots:Slot[],values:string[]){
  const result=new Map<Element,NonNullable<ReturnType<typeof fit>>>()
  // Pack consecutive paragraphs while keeping reading order and the title separate.
  const failed=new Set<string>()
  function place(i:number,j:number):boolean{
    if(j===values.length)return true
    if(i>=slots.length||failed.has(i+':'+j))return false
    const slot=slots[i]
    // Skip a narrow label or a secondary header if that leaves room for a full-width point.
    if(j>0&&i+1<slots.length&&slots.length-i>values.length-j&&
      (slot.w<120||slot.y<110&&slots[i+1].y>=110)&&place(i+1,j))return true
    const options=Math.min(j===0?1:8,values.length-j)
    const ideal=Math.ceil((values.length-j)/(slots.length-i))
    const counts=Array.from({length:options},(_,k)=>k+1).sort((a,b)=>Math.abs(a-ideal)-Math.abs(b-ideal))
    for(const n of counts){
      const lines=fit(slot,values.slice(j,j+n).join('\n'))
      if(!lines)continue
      if(place(i+1,j+n)){result.set(slot.sp,lines);return true}
    }
    failed.add(i+':'+j)
    return place(i+1,j)
  }
  return place(0,0)?result:undefined
}
// A chart may have been flattened into rectangles. Its bars would silently retain old values.
function drawing(sp:Element){
  const transform=xml(sp,'a:xfrm')
  if(!transform)return
  const off=xml(transform,'a:off'),extent=xml(transform,'a:ext')
  if(!off||!extent)return
  return {sp,x:Number(off.getAttribute('x'))/12700,y:Number(off.getAttribute('y'))/12700,
    w:Number(extent.getAttribute('cx'))/12700,h:Number(extent.getAttribute('cy'))/12700}
}
function hasBarSeries(doc:Document){
  const bars=nodes(doc,'p:sp').flatMap(sp=>{
    const b=drawing(sp)
    if(!b||text(sp)||!/^(rect|roundRect)$/.test(xml(sp,'a:prstGeom')?.getAttribute('prst')||'')||
      Math.min(b.w,b.h)<6||Math.max(b.w,b.h)<Math.min(b.w,b.h)*1.6)return []
    return [b]
  })
  return bars.some((a,i)=>bars.slice(i+1).some(b=>
    (Math.abs(a.h-b.h)<1&&Math.abs(a.x-b.x)<2&&Math.abs(a.w-b.w)>4&&Math.abs(a.y-b.y)>a.h*.9)||
    (Math.abs(a.w-b.w)<1&&Math.abs(a.y+a.h-b.y-b.h)<2&&Math.abs(a.h-b.h)>4&&Math.abs(a.x-b.x)>a.w*.9)))
}
function cleanPanels(doc:Document,values:NonNullable<ReturnType<typeof allocate>>){
  const shapes=nodes(doc,'p:sp').flatMap(sp=>{
    const b=drawing(sp)
    return b&&sp.parentNode?.nodeName==='p:spTree'?[b]:[]
  })
  const labels=shapes.filter(b=>text(b.sp))
  for(const b of shapes){
    if(text(b.sp)||b.w<20||b.h<20||!xml(b.sp,'a:solidFill'))continue
    const contained=labels.filter(t=>t.x+t.w/2>b.x&&t.y+t.h/2>b.y&&t.x+t.w/2<b.x+b.w&&t.y+t.h/2<b.y+b.h)
    if(!contained.length||contained.some(t=>values.has(t.sp)))continue
    drop(b.sp)
    for(const line of shapes)if(!text(line.sp)&&Math.abs(line.x-b.x)<1&&Math.abs(line.y-b.y)<1&&
      Math.abs(line.w-b.w)<1&&line.h<8)drop(line.sp)
  }
}
function replace(doc:Document,values:ReturnType<typeof allocate>,n:number){
  if(values)cleanPanels(doc,values)
  for(const tag of ['a:hlinkClick','a:hlinkHover','p:transition'])nodes(doc,tag).forEach(drop)
  for(const shape of nodes(doc,'p:cNvPr')){
    shape.removeAttribute('descr')
    shape.removeAttribute('title')
  }
  for(const sp of nodes(doc,'p:sp')){
    const field=xml(sp,'a:fld')
    if(field?.getAttribute('type')==='slidenum'){
      nodes(sp,'a:t').forEach((t,k)=>{t.textContent=k?'':String(n)})
      continue
    }
    const body=xml(sp,'p:txBody')
    if(!body)continue
    const style=xml(body,'a:rPr'),para=xml(body,'a:pPr')
    const value=values?.get(sp)
    nodes(body,'a:p').forEach(drop)
    for(const line of value?.lines??['']){
      const p=doc.createElementNS(P.replace('presentationml','drawingml'),'a:p')
      if(para)p.appendChild(para.cloneNode(true))
      if(line){
        const r=doc.createElementNS(p.namespaceURI,'a:r')
        const props=style?style.cloneNode(true) as Element:doc.createElementNS(p.namespaceURI,'a:rPr')
        props.setAttribute('sz',String(Math.round(value!.size*100)))
        r.appendChild(props)
        const t=doc.createElementNS(p.namespaceURI,'a:t')
        t.textContent=line;r.appendChild(t);p.appendChild(r)
      }
      body.appendChild(p)
    }
  }
  nodes(doc,'a16:creationId').forEach(el=>el.setAttribute('id','{'+randomUUID().toUpperCase()+'}'))
  nodes(doc,'p14:creationId').forEach(el=>el.setAttribute('val',String(n+10000)))
  nodes(doc,'p:timing').forEach(drop)
  doc.documentElement.removeAttribute('show')
}

// Work on a new package, following only relationships needed by the replacement slides.
export function reuseReference(bytes:Uint8Array,pages:Sheet[],codec:Codec,selected:number[]){
  const {read,files}=archive(bytes,codec)
  const out:Record<string,Uint8Array>=Object.create(null)
  const save=(k:string,d:Document)=>{out[k]=Buffer.from(new codec.XMLSerializer().serializeToString(d))}
  const pres='ppt/presentation.xml',ct='[Content_Types].xml'
  const p=read(pres),refs=read(rels(pres)),types=read(ct)
  const relationships=(doc:Document)=>nodes(doc,'Relationship')
  const source=nodes(p,'p:sldId').map(id=>relationships(refs).find(r=>r.getAttribute('Id')===id.getAttribute('r:id')))
  if(!source.length||source.length>150)fail('支持 1 至 150 页')
  const candidates=source.flatMap((link,index)=>{
    if(!link||!link.getAttribute('Type')?.endsWith('/slide'))return []
    const key=target(pres,link.getAttribute('Target')!)
    const doc=read(key),links=read(rels(key))
    if(['p:graphicFrame','p:oleObj','mc:AlternateContent','p:contentPart'].some(tag=>nodes(doc,tag).length)||
      (hasBarSeries(doc)&&(index!==0||/\d/.test(text(doc.documentElement))))||doc.documentElement.getAttribute('show')==='0')return []
    const layout=relationships(links).find(r=>r.getAttribute('Type')?.endsWith('/slideLayout'))
    const base=layout?read(target(key,layout.getAttribute('Target')!)):undefined
    const slots=scan(doc,base)
    if(slots.length<1||slots.length>90)return []
    return [{index:index+1,key,doc,links,slots}]
  })
  const list=nodes(p,'p:sldIdLst')[0]
  if(!list||!candidates.length)fail('没有可安全替换的文字页，请提供带可编辑文本框的模板')
  nodes(list,'p:sldId').forEach(drop)
  for(const tag of ['p:custShowLst','p:extLst','p:notesMasterIdLst','p:handoutMasterIdLst'])nodes(p,tag).forEach(drop)
  relationships(refs).filter(r=>!r.getAttribute('Type')?.endsWith('/slideMaster')).forEach(drop)
  const used=new Map<number,number>()
  pages.forEach(({text:values},i)=>{
    const score=(c:typeof candidates[number])=>Math.abs(c.slots.length-values.length)+
      (used.get(c.index)||0)*2+(selected.at(-1)===c.index?5:0)+((i===0)!==(c.index===1)?8:0)
    let chosen=false
    for(const c of [...candidates].sort((a,b)=>score(a)-score(b))){
      const doc=c.doc.cloneNode(true) as Document
      const orig=nodes(c.doc,'p:sp'),copies=nodes(doc,'p:sp')
      const slots=c.slots.map(s=>({...s,sp:copies[orig.indexOf(s.sp)]}))
      const valuesByNode=allocate(slots,values)
      if(!valuesByNode)continue
      replace(doc,valuesByNode,i+1)
      const link=c.links.cloneNode(true) as Document
      const part='ppt/slides/slide'+(i+1)+'.xml',id='rIdZX'+(i+1)
      // The original page may have been stored under a different name.
      for(const r of relationships(link))if(!r.getAttribute('TargetMode'))r.setAttribute('Target',posix.relative(posix.dirname(part),target(c.key,r.getAttribute('Target')!)))
      save(part,doc);save(rels(part),link)
      const ref=p.createElementNS(P,'p:sldId')
      ref.setAttribute('id',String(i+256));ref.setAttributeNS(R,'r:id',id);list.appendChild(ref)
      const rel=refs.createElementNS(refs.documentElement.namespaceURI,'Relationship')
      rel.setAttribute('Id',id);rel.setAttribute('Type',R+'/slide');rel.setAttribute('Target',part.slice(4));refs.documentElement.appendChild(rel)
      selected.push(c.index);used.set(c.index,(used.get(c.index)||0)+1);chosen=true;break
    }
    if(!chosen)fail('无法容纳第'+(i+1)+'页，未写入。请选用正文空间更大的参考页')
  })
  save(pres,p);save(rels(pres),refs)
  const roots=read('_rels/.rels')
  relationships(roots).filter(el=>!el.getAttribute('Type')?.endsWith('/officeDocument')).forEach(drop)
  save('_rels/.rels',roots)
  const visited=new Set<string>()
  const copy=(key:string)=>{
    if(visited.has(key))return
    visited.add(key)
    const k=rels(key)
    if(!out[key])out[key]=files[key]||fail('缺少关联部件')
    if(!out[k]&&!files[k])return
    const links=out[k]?new codec.DOMParser().parseFromString(Buffer.from(out[k]).toString(),'application/xml'):read(k)
    for(const r of relationships(links)){
      const kind=r.getAttribute('Type')?.split('/').at(-1)
      if(r.getAttribute('TargetMode')==='External'||!kind||!['slideLayout','slideMaster','image','theme','themeOverride','slide'].includes(kind)||kind==='slide'&&key!==pres){drop(r);continue}
      const dest=target(key,r.getAttribute('Target')!)
      if(!/^ppt\/(slides|slideLayouts|slideMasters|theme|media)\/[^/]+\.(xml|png|jpg|jpeg|gif|emf|wmf|bmp|tiff|svg)$/i.test(dest))fail('含不支持的部件')
      copy(dest)
    }
    save(k,links)
  }
  copy(pres)
  for(const item of nodes(types,'Override')){
    const name=item.getAttribute('PartName')?.slice(1)||''
    if(!out[name]||name.startsWith('ppt/slides/'))drop(item)
    else if(name===pres)item.setAttribute('ContentType','application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml')
  }
  pages.forEach((_,i)=>{
    const entry=types.createElementNS(types.documentElement.namespaceURI,'Override')
    entry.setAttribute('PartName','/ppt/slides/slide'+(i+1)+'.xml')
    entry.setAttribute('ContentType','application/vnd.openxmlformats-officedocument.presentationml.slide+xml')
    types.documentElement.appendChild(entry)
  })
  save(ct,types)
  return codec.zipSync(out,{level:1})
}
