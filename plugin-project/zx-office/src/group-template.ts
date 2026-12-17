import {randomUUID} from 'node:crypto'
import {fitText} from './group-fit.ts'
import {fillSlots,parseReport,type FilledSlide} from './group-plan.ts'

type Files=Record<string,Uint8Array>
export type Codec={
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

function resizeTable(doc:Document,rows:string[][]){
  const resize=(items:Element[],count:number,attr:string)=>{
    const total=items.reduce((sum,el)=>sum+Number(el.getAttribute(attr)),0)
    items.forEach((el,i)=>{
      if(i>=count)drop(el)
      else el.setAttribute(attr,String(Math.round(total/count)))
    })
  }
  resize(descendants(doc,'a:gridCol'),rows[0].length,'w')
  resize(descendants(doc,'a:tr'),rows.length,'h')
  for(const row of descendants(doc,'a:tr'))descendants(row,'a:tc').slice(rows[0].length).forEach(drop)
}

const C='http://schemas.openxmlformats.org/drawingml/2006/chart'
const X='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
function chartData(doc:Document,rows:string[][]){
  const data=rows.slice(1)
  const pct=rows[0].slice(1).every(s=>/[%％]|百分/.test(s))
  const format=pct?'0.##"%"':'General'
  for(const e of descendants(doc,'c:numFmt'))e.setAttribute('formatCode',format)
  for(const e of descendants(doc,'c:formatCode'))e.textContent=format
  const max=Math.max(...data.flatMap(r=>r.slice(1).map(Number)))
  for(const e of descendants(doc,'c:max'))e.setAttribute('val',String(max*1.28||1))
  descendants(doc,'c:ser').forEach((ser,j)=>{
    const col=String.fromCharCode(66+j)
    const cache=(tag:string,formula:string,values:string[])=>{
      const root=descendants(ser,tag)[0]
      descendants(root,'c:f')[0].textContent='Sheet1!'+formula
      const count=descendants(root,'c:ptCount')[0]
      count.setAttribute('val',String(values.length))
      descendants(root,'c:pt').forEach(drop)
      values.forEach((value,i)=>{
        const point=doc.createElementNS(C,'c:pt')
        point.setAttribute('idx',String(i))
        const v=doc.createElementNS(C,'c:v')
        v.textContent=value
        point.appendChild(v)
        count.parentNode!.appendChild(point)
      })
    }
    cache('c:tx','$'+col+'$1',[rows[0][j+1]])
    cache('c:cat','$A$2:$A$'+rows.length,data.map(r=>r[0]))
    cache('c:val','$'+col+'$2:$'+col+'$'+rows.length,data.map(r=>r[j+1]))
  })
}

// Rebuild the workbook as well as the display cache. Each slide owns a separate workbook.
function workbook(template:Uint8Array,rows:string[][],codec:Codec){
  const files=codec.unzipSync(template)
  const xml=(tag:string)=>new codec.DOMParser().parseFromString('<'+tag+' xmlns="'+X+'"/>','application/xml')
  const sheet=xml('worksheet')
  const data=sheet.createElementNS(X,'sheetData')
  sheet.documentElement.appendChild(data)
  rows.forEach((row,i)=>{
    const tr=sheet.createElementNS(X,'row')
    tr.setAttribute('r',String(i+1))
    data.appendChild(tr)
    row.forEach((s,j)=>{
      const c=sheet.createElementNS(X,'c')
      c.setAttribute('r',String.fromCharCode(65+j)+(i+1))
      tr.appendChild(c)
      const numeric=i>0&&j>0
      const value=sheet.createElementNS(X,numeric?'v':'is')
      if(numeric)value.textContent=s
      else{
        c.setAttribute('t','inlineStr')
        const t=sheet.createElementNS(X,'t')
        t.textContent=s
        value.appendChild(t)
      }
      c.appendChild(value)
    })
  })
  const serialize=(doc:Document)=>Buffer.from(new codec.XMLSerializer().serializeToString(doc))
  files['xl/worksheets/sheet1.xml']=serialize(sheet)
  files['xl/sharedStrings.xml']=serialize(xml('sst'))
  return codec.zipSync(files,{level:1})
}

function renderPage(doc:Document,page:FilledSlide,number:number){
  let adjusted=0
  const slots=new Map<string,Element>()
  for(const sp of descendants(doc,'p:sp')){
    const name=descendants(sp,'p:cNvPr')[0].getAttribute('name')!
    if(page.index>12&&descendants(sp,'a:t').length){
      slots.set('Slot'+String(slots.size+1).padStart(2,'0'),sp)
      continue
    }
    if(/^(Slot\d+|Lead)$/.test(name))slots.set(name,sp)
  }
  if(page.index>12&&slots.size!==Object.keys(page.slots).length)throw Error('第'+number+'页字段与模板不一致')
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
    if(page.index>12)resizeTable(doc,page.rows)
    descendants(doc,'a:tr').forEach((row,i)=>descendants(row,'a:tc').forEach((cell,j)=>{
      const size=(e:Element,attr:string)=>Number(e.getAttribute(attr))/12700
      if(page.index>12||i||j)try{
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
export function buildGroupDeck(source:Uint8Array,plan:string,codec:Codec,stats={adjusted:0},overlays:(Uint8Array|undefined)[]=[],direct?:FilledSlide[]){
  const pages=direct??parseReport(plan).map(fillSlots)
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
    if(path?.startsWith('/ppt/slides/')||path?.startsWith('/ppt/charts/'))drop(item)
    if(path==='/ppt/presentation.xml')item.setAttribute('ContentType','application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml')
  }
  for(const key of Object.keys(files))if(/^ppt\/(slides|charts|embeddings)\//.test(key))delete files[key]
  pages.forEach((page,i)=>{
    const n=i+1,id='rIdS'+n,part='slides/slide'+n+'.xml'
    // Keep the approved header, margin and page number from the body slide's layout.
    const overlay=overlays[i],index=overlay?3:page.index
    const doc=read('ppt/slides/slide'+index+'.xml')
    if(overlay){
      const xml=new codec.DOMParser().parseFromString(Buffer.from(overlay).toString('utf8'),'application/xml')
      const tree=descendants(xml,'p:spTree')[0],target=descendants(doc,'p:spTree')[0]
      if(!tree||!target||!descendants(tree,'a:t').length)throw Error('第'+n+'页缺少可编辑内容')
      target.parentNode!.replaceChild(doc.importNode(tree,true),target)
      for(const id of descendants(doc,'p14:creationId'))id.setAttribute('val',String(100000+n))
    }else stats.adjusted+=renderPage(doc,page,n)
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
    const refs=read('ppt/slides/_rels/slide'+index+'.xml.rels')
    if(page.chart){
      const link=descendants(refs,'Relationship').find(el=>el.getAttribute('Type')?.endsWith('/chart'))!
      const chartName=link.getAttribute('Target')!.split('/').at(-1)!
      const chart=read('ppt/charts/'+chartName)
      const deps=read('ppt/charts/_rels/'+chartName+'.rels')
      const embed=descendants(deps,'Relationship')[0]
      const book=original['ppt/embeddings/'+embed.getAttribute('Target')!.split('/').at(-1)]
      chartData(chart,page.chart)
      link.setAttribute('Target','../charts/chart'+n+'.xml')
      embed.setAttribute('Target','../embeddings/sheet'+n+'.xlsx')
      files['ppt/embeddings/sheet'+n+'.xlsx']=workbook(book,page.chart,codec)
      save('ppt/charts/chart'+n+'.xml',chart)
      save('ppt/charts/_rels/chart'+n+'.xml.rels',deps)
      const partType=ct.createElementNS(ct.documentElement.namespaceURI,'Override')
      partType.setAttribute('PartName','/ppt/charts/chart'+n+'.xml')
      partType.setAttribute('ContentType','application/vnd.openxmlformats-officedocument.drawingml.chart+xml')
      ct.documentElement.appendChild(partType)
    }
    save('ppt/slides/_rels/slide'+n+'.xml.rels',refs)
  })
  save(pres,p);save(rel,r);save(types,ct)
  return codec.zipSync(files,{level:1})
}
