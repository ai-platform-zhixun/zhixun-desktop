import {unzipSync} from 'zx:zip'
import {identify,lines,type Material} from './word-evidence.ts'

const word='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const decode=(bytes:Uint8Array)=>new TextDecoder('utf-8',{fatal:true}).decode(bytes)
const children=(root:Element,name:string)=>Array.from(root.children).filter(n=>n.namespaceURI===word&&n.localName===name)

function paragraphs(bytes:Uint8Array){
  const files=unzipSync(bytes,{filter:(f:{name:string;originalSize:number})=>
    f.name==='word/document.xml'&&f.originalSize<=2_000_000})
  if(!files['word/document.xml'])throw Error('无法读取 DOCX 正文。')
  const xml=decode(files['word/document.xml'])
  if(/<!DOCTYPE/i.test(xml))throw Error('不支持此文档结构。')
  const doc=new DOMParser().parseFromString(xml,'application/xml')
  const body=doc.getElementsByTagNameNS(word,'body')[0]
  if(!body||doc.querySelector('parsererror'))throw Error('请检查 DOCX 是否完整。')
  const pieces:{text:string;location:string}[]=[]
  let para=0,table=0
  function add(p:Element,location:string){
    let text=''
    for(const n of p.getElementsByTagNameNS(word,'*')){
      if(['del','ins','fldChar','fldSimple','txbxContent','drawing','object','vanish'].includes(n.localName))
        throw Error('材料含修订、域或复杂对象，请提供纯文本副本。')
      if(n.localName==='t')text+=n.textContent
      if(['tab','br','cr'].includes(n.localName))text+=' '
    }
    if(text.trim())pieces.push({text:text.trim(),location})
  }
  for(const node of body.children){
    if(node.namespaceURI!==word)continue
    if(node.localName==='p')add(node,'第 '+(++para)+' 段')
    else if(node.localName==='tbl'){
      table++
      children(node,'tr').forEach((row,r)=>children(row,'tc').forEach((cell,c)=>{
        if(children(cell,'tbl').length)throw Error('请将嵌套表格转成文字后添加。')
        children(cell,'p').forEach((p,i)=>add(p,'表 '+table+' 第 '+(r+1)+' 行第 '+(c+1)+' 列第 '+(i+1)+' 段'))
      }))
    }else if(node.localName!=='sectPr')throw Error('不支持此正文结构。')
  }
  return pieces
}

// Embedded web editors receive a browser File capability, never a path to open for writing.
export async function readMaterial(file:File,target?:string|null):Promise<Material>{
  if(file.name.toLowerCase()===target?.split(/[\\/]/).pop()?.toLowerCase())throw Error('请勿将当前文档作为依据。')
  if(!file.size||file.size>4*1024*1024)throw Error('请添加不超过 4 MB 的非空材料。')
  const bytes=new Uint8Array(await file.arrayBuffer())
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
  const content=/\.docx$/i.test(file.name)?paragraphs(bytes):/\.txt$/i.test(file.name)?lines(decode(bytes)):[]
  const text=content.map(p=>p.text).join('\n')
  if(!text||text.includes('\0'))throw Error('请检查正文或文件编码。')
  if(text.length>120000||content.length>6000)throw Error('材料超出 12 万字或 6000 段，未添加，请节选后重试。')
  return {name:file.name,digest,purpose:identify(file.name,text),
    pieces:content.map((p,i)=>({...p,id:digest.slice(0,12)+'-'+(i+1)}))}
}
