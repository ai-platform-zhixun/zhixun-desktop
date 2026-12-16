import {randomUUID} from 'node:crypto'
import {fitText} from './group-fit.ts'
import {fillSlots,parseReport,type FilledSlide} from './group-plan.ts'

type Files=Record<string,Uint8Array>
type Codec={
  unzipSync:(data:Uint8Array)=>Files
  zipSync:(files:Files,options:{level:1})=>Uint8Array
  DOMParser:new()=>DOMParser
  XMLSerializer:new()=>XMLSerializer
}
const P='http://schemas.openxmlformats.org/presentationml/2006/main'
const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const descendants=(el:Document|Element,tag:string)=>Array.from(el.getElementsByTagName(tag))
const drop=(el:Element)=>el.parentNode!.removeChild(el)

function writeText(el:Element,value:string,cellSize?:[number,number]){
  const paragraphs=descendants(el,'a:p')
  const parent=paragraphs[0].parentNode!
  const samples=paragraphs.filter(p=>descendants(p,'a:t').length)
  const body=descendants(el,'a:bodyPr')[0]
  const ext=descendants(el,'a:ext').find(e=>e.hasAttribute('cx'))
  const font=Math.max(0,...descendants(el,'a:rPr').map(p=>Number(p.getAttribute('sz'))/100))||18
  const [w,h]=cellSize??[Number(ext?.getAttribute('cx'))/12700,Number(ext?.getAttribute('cy'))/12700]
  const inset=(side:string,fallback:number)=>body?.hasAttribute(side)?Number(body.getAttribute(side))/12700:fallback
  const result=fitText(value,w-inset('lIns',7.2)-inset('rIns',7.2),h-inset('tIns',3.6)-inset('bIns',3.6),font)
  paragraphs.forEach(drop)
  result.lines.forEach((line,i)=>{
    const p=samples[Math.min(i,samples.length-1)].cloneNode(true) as Element
    descendants(p,'a:t').forEach((t,k)=>{t.textContent=k?'':line})
    if(result.size!==font)for(const style of descendants(p,'a:rPr')){
      const old=Number(style.getAttribute('sz'))||font*100
      style.setAttribute('sz',String(Math.round(old*result.size/font)))
    }
    parent.appendChild(p)
  })
  return result.changed
}

function renderPage(doc:Document,page:FilledSlide,number:number){
  let adjusted=0
  const slots=new Map<string,Element>()
  for(const sp of descendants(doc,'p:sp')){
    const name=descendants(sp,'p:cNvPr')[0].getAttribute('name')!
    if(/^(Slot\d+|Lead)$/.test(name))slots.set(name,sp)
  }
  if(page.chapters){
    const images=descendants(doc,'p:pic')
    for(let i=0;i<5;i++){
      const title=slots.get('Slot'+String(4+i*2).padStart(2,'0'))!
      const code=slots.get('Slot'+String(3+i*2).padStart(2,'0'))!
      for(const el of [images[i+1],images[i+7],code,title]){
        if(i>=page.chapters){drop(el);continue}
        const position=descendants(el,'a:off')[0]
        position.setAttribute('y',String(Number(position.getAttribute('y'))+(5-page.chapters)*428625))
      }
      for(const color of descendants(title,'a:srgbClr'))color.setAttribute('val',page.active===i+1?'C60000':'153C64')
    }
  }
  for(const [name,shape] of slots){
    if(!shape.parentNode)continue
    if(!page.slots[name])throw Error('模板字段缺失')
    try{if(writeText(shape,page.slots[name]))adjusted++}
    catch{throw Error('第'+number+'页 '+page.label+' '+name+' 文字过长，请精简')}
  }
  if(page.rows){
    descendants(doc,'a:tr').forEach((row,i)=>descendants(row,'a:tc').forEach((cell,j)=>{
      const size=(e:Element,attr:string)=>Number(e.getAttribute(attr))/12700
      if(i||j)try{
        if(writeText(cell,page.rows![i][j],[size(descendants(doc,'a:gridCol')[j],'w'),size(row,'h')]))adjusted++
      }catch{throw Error('第'+number+'页表格第'+(i+1)+'行第'+(j+1)+'列文字过长')}
    }))
  }
  for(const field of descendants(doc,'a:fld')){
    if(field.getAttribute('type')!=='slidenum')continue
    field.setAttribute('id','{'+randomUUID().toUpperCase()+'}')
    descendants(field,'a:t')[0].textContent=String(number)
  }
  // Repeated layouts need independent creation ids after duplication.
  for(const id of descendants(doc,'a16:creationId'))id.setAttribute('id','{'+randomUUID().toUpperCase()+'}')
  for(const id of descendants(doc,'p14:creationId'))id.setAttribute('val',String(100000+number))
  return adjusted
}

/** Only the trusted, build-pinned resource reaches the XML parser. Model fields are text nodes. */
export function buildGroupDeck(source:Uint8Array,plan:string,codec:Codec,stats={adjusted:0}){
  const pages=parseReport(plan).map(fillSlots)
  const original=codec.unzipSync(source)
  const files={...original}
  const read=(key:string)=>new codec.DOMParser().parseFromString(Buffer.from(original[key]).toString('utf8'),'application/xml')
  const save=(key:string,doc:Document)=>{files[key]=Buffer.from(new codec.XMLSerializer().serializeToString(doc))}
  const pres='ppt/presentation.xml', rel='ppt/_rels/presentation.xml.rels', types='[Content_Types].xml'
  const p=read(pres), r=read(rel), ct=read(types)
  const list=descendants(p,'p:sldIdLst')[0]
  descendants(list,'p:sldId').forEach(drop)
  for(const item of descendants(r,'Relationship'))if(item.getAttribute('Type')?.endsWith('/slide'))drop(item)
  for(const item of descendants(ct,'Override')){
    const path=item.getAttribute('PartName')
    if(path?.startsWith('/ppt/slides/'))drop(item)
    if(path==='/ppt/presentation.xml')item.setAttribute('ContentType','application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml')
  }
  for(const key of Object.keys(files))if(key.startsWith('ppt/slides/'))delete files[key]
  pages.forEach((page,i)=>{
    const n=i+1,id='rIdS'+n,part='slides/slide'+n+'.xml'
    const doc=read('ppt/slides/slide'+page.index+'.xml')
    stats.adjusted+=renderPage(doc,page,n)
    const ref=p.createElementNS(P,'p:sldId')
    ref.setAttribute('id',String(256+i))
    ref.setAttributeNS(R,'r:id',id)
    list.appendChild(ref)
    const relationship=r.createElementNS(r.documentElement.namespaceURI,'Relationship')
    relationship.setAttribute('Id',id)
    relationship.setAttribute('Type',R+'/slide')
    relationship.setAttribute('Target',part)
    r.documentElement.appendChild(relationship)
    const override=ct.createElementNS(ct.documentElement.namespaceURI,'Override')
    override.setAttribute('PartName','/ppt/'+part)
    override.setAttribute('ContentType','application/vnd.openxmlformats-officedocument.presentationml.slide+xml')
    ct.documentElement.appendChild(override)
    save('ppt/'+part,doc)
    files['ppt/slides/_rels/slide'+n+'.xml.rels']=original['ppt/slides/_rels/slide'+page.index+'.xml.rels']
  })
  save(pres,p);save(rel,r);save(types,ct)
  return codec.zipSync(files,{level:1})
}
