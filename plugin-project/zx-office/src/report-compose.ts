import {fillSlots,type GroupPage} from './group-plan.ts'
import {paletteFor,type ReportMode} from './report-style.ts'
import {fitText} from './group-fit.ts'

type Block={label:string,value:string,note:string}
const names={hero:'主数拆解',ledger:'分行举证',split:'双向对照',columns:'纵栏并列',sequence:'顺序节点',branches:'中心分支',quadrants:'交叉矩阵',cover:'主题封面',end:'结语',evidence:'证据与解读',table:'数据表',bars:'数值比较'}
type Form=keyof typeof names
type Paragraph={runs:{text:string,sizePt:number,bold:boolean,color:string,font:string}[],align:'left'|'center'|'right'}
type Box={x:number,y:number,w:number,h:number}
type Element=Box&({type:'shape',shape:string,fill:string}|{type:'text',valign:'middle',paragraphs:Paragraph[]})
export type Canvas={elements:Element[],background?:string}
type Content={blocks:Block[],closing:string,lead:string}

function content(page:GroupPage):Content{
  const {layout:k,text:t}=page
  const blocks:Block[]=[]
  let lead=t[1]??'',closing=''
  const add=(label:string,value='',note='')=>blocks.push({label,value,note})
  const series=(n:number,size:number,offset=2)=>{
    for(let j=0;j<n;j++){
      const i=offset+j*size
      add(t[i],t[i+1],t.slice(i+2,i+size).join(' · '))
    }
  }
  switch(k){
    case 'cover':case 'end':break
    case 'agenda':lead='';t.slice(1).forEach((s,i)=>add(String(i+1).padStart(2,'0'),s));break
    case 'metrics':for(let i=2;i<14;i+=3)add(t[i+1],t[i],t[i+2]);break
    case 'share':series(3,2);closing=t[8];break
    case 'layers':add(t[2],t[3]);add(t[4],t[5],t[6]);add(t[7],t[8],t.slice(9,11).join(' · '));closing=t[11];break
    case 'annual':add('总体规划',t[2]);add('现状',t[3],t[4]);add('目标',t[5]);add('任务',t[6],t[7]);closing=t[8];break
    case 'change':add(t[2],t[3],t[4]);add('前后对照',t[5]+' → '+t[6],t[7]);add(t[10],t[11],t[12]);add(t[13],t[14],t[15]);closing=t[8]+' · '+t[9];break
    case 'grid':series(4,3);closing=t[14];break
    case 'lanes':series(3,4);closing=t[14];break
    case 'steps':series(3,3);closing=t[11];break
    case 'path':series(4,3);closing=t[14];break
    case 'mirror':series(2,4);closing=t.slice(10).join('。');break
    case 'focus':add(t[2],t[3],t[4]);series(3,2,5);closing=t[11];break
    case 'branch':series(3,2,3);closing=t[2]+' · '+t.slice(9).join(' · ');break
    case 'pair':case 'roles':series(2,2);closing=t[6]||'';break
    case 'overview':series(3,4,3);closing=t[2]+' · '+t[15];break
    case 'action':add(t[2],t[3]);add(t[4],t[5],t[6]);break
    case 'stages':series(3,2,3);closing=t[2];break
    case 'evidence':series(3,2);closing=t[8];break
    case 'matrix':case 'table':case 'bars':case 'rank':case 'grouped':
      closing=t.slice(2).join(' · ');break
    case 'request':t.slice(2).forEach(s=>add('请示',s));break
    default:{
      const size=Math.ceil((t.length-2)/4)
      for(let i=2;i<t.length;i+=size)add(t[i],t.slice(i+1,i+size).join(' · '))
    }
  }
  return {blocks,lead,closing}
}

function options(page:GroupPage,blocks:Block[]):Form[]{
  if(page.layout==='cover'||page.layout==='end')return [page.layout]
  if(page.layout==='evidence')return ['evidence']
  if(blocks.length===0&&page.rows)return page.layout==='bars'||page.layout==='rank'?['bars']:['table']
  const n=blocks.length
  if(page.layout==='stages'||page.layout==='path'||page.layout==='steps')return ['sequence','ledger']
  if(page.layout==='branch')return ['branches','ledger','columns']
  if(page.layout==='action')return ['split','ledger']
  const forms:Form[]=n===2?['split','ledger']:n===4?['quadrants','ledger','columns']:['columns','ledger','branches']
  if(n>1&&blocks.some(b=>/^\d/.test(b.value)&&b.value.length<=10))forms.unshift('hero')
  return forms
}

// A plan selects relationships and emphasis. Coordinates depend on count and text density.
export function composeReport(pages:GroupPage[],mode:ReportMode,styleHint=''){
  const colors=paletteFor(mode,styleHint),group=mode==='brand'
  const uses=new Map<Form,number>()
  let prior:Form|undefined
  return pages.map((p,i)=>{
    const filled=fillSlots(p)
    if(mode==='standard'||(group&&(filled.chart||filled.rows||p.layout==='cover'||p.layout==='agenda'||p.layout==='end'))){
      prior=undefined
      return {name:filled.label,spec:null}
    }
    const data=content(p)
    const [requested,emphasis]=String(p.composition||'').split(/[:：]/)
    const candidates=options(p,data.blocks)
    const score=(f:Form)=>(uses.get(f)||0)*2+(prior===f?8:0)-(f===requested?1.4:0)
    for(const form of candidates.sort((a,b)=>score(a)-score(b))){
      try{
        const spec=draw(p,form,data,colors,group,i,Number(emphasis)-1)
        prior=form
        uses.set(form,(uses.get(form)||0)+1)
        return {name:names[form],spec}
      }catch(e){
        if(form!==candidates.at(-1))continue
        if(group)return {name:filled.label,spec:null}
        throw Error('第'+(i+1)+'页动态排版失败，'+(e as Error).message)
      }
    }
    throw Error('第'+(i+1)+'页未找到合适版式')
  })
}

function draw(p:GroupPage,form:Form,{blocks,lead,closing}:Content,c:ReturnType<typeof paletteFor>,brand:boolean,index:number,emphasis:number):Canvas{
  const elements:Element[]=[]
  const shape=(x:number,y:number,w:number,h:number,fill:string,shape='rect')=>elements.push({type:'shape',shape,x,y,w,h,fill})
  const text=(s:string,x:number,y:number,w:number,h:number,pt:number,color:string=c.ink,bold=false,align:Paragraph['align']='left')=>{
    if(!s)return
    const fit=fitText(s,w*.72,h*.71,pt)
    const paragraphs=fit.lines.map(line=>({align,runs:[{text:line,font:c.font,color,bold,sizePt:fit.size}]}))
    elements.push({type:'text',x,y,w,h,valign:'middle',paragraphs})
  }
  const white='#FFFFFF',accent=brand?c.accent:'#F1C661'
  const pageNo=String(index+1).padStart(2,'0')
  if(form==='cover'||form==='end'){
    shape(868,0,412,720,c.accent)
    for(let j=0;j<4;j++)shape(904+j*75,460-j*82,53,260+j*82,j===3?accent:c.mist)
    shape(72,195,76,7,accent)
    text(p.text[0],70,222,770,154,47,white,true)
    text(p.text.slice(1).join('   /   '),73,418,766,80,21,c.mist)
    return {background:c.deep,elements}
  }
  if(!brand){
    shape(0,0,16,720,c.accent)
    text(pageNo,1124,24,88,56,18,c.accent,true,'right')
    shape(72,99,1136,2,c.accent)
  }
  text(form==='sequence'||p.layout!=='agenda'?p.text[0]:'目录',brand?120:72,brand?24:19,948,54,28,c.deep,true)
  text(lead,72,113,1136,78,23,c.ink,true)
  const top=lead?216:140,bottom=closing?572:652,h=bottom-top,n=blocks.length
  const row=(b:Block,x:number,y:number,w:number,rh:number)=>{
    const numeric=/^\d/.test(b.value)&&b.value.length<=10
    const labelW=Math.min(w*.34,Math.max(130,b.label.length*25+18))
    shape(x,y,w,2,c.mist)
    text(b.label,x+6,y+4,labelW-16,rh-8,17,c.accent,true)
    const rw=w-labelW-12
    if(numeric&&b.note){
      text(b.value,x+labelW,y+4,rw*.4,rh-8,24,c.deep,true)
      text(b.note,x+labelW+rw*.41,y+4,rw*.59,rh-8,16,c.muted)
    }else text([b.value,b.note].filter(Boolean).join(' · '),x+labelW,y+4,rw,rh-8,18,c.ink)
  }
  if(form==='hero'||form==='branches'){
    const pick=(blocks[emphasis]&&/^\d/.test(blocks[emphasis].value)?blocks[emphasis]:undefined)||blocks.find(b=>/^\d/.test(b.value))||blocks[0]
    const side=form==='hero'?416:330
    shape(72,top,side,h,c.deep)
    if(form==='hero'){
      text(pick.label,104,top+28,side-64,60,21,c.mist)
      text(pick.value,104,top+88,side-64,h-190,44,white,true)
      text(pick.note,104,bottom-98,side-64,80,17,white)
    }else text(p.text[0],104,top+30,side-64,h-60,29,white,true)
    const right=form==='hero'?blocks.filter(b=>b!==pick):blocks
    const rh=h/right.length
    right.forEach((b,j)=>{
      if(form==='branches')shape(72+side,top+rh*(j+.5)-2,38,4,c.accent)
      row(b,112+side,top+j*rh,1096-side,rh)
    })
  }else if(form==='ledger')blocks.forEach((b,j)=>row(b,72,top+j*h/n,1136,h/n))
  else if(form==='sequence'){
    const w=1136/n
    shape(100,top+73,1080,4,c.accent)
    blocks.forEach((b,j)=>{
      const x=72+j*w
      shape(x+10,top+44,60,60,c.deep,'ellipse')
      text(String(j+1),x+10,top+44,60,60,20,white,true,'center')
      text(b.label,x+10,top+124,w-24,64,21,c.accent,true)
      text([b.value,b.note].filter(Boolean).join('\n'),x+10,top+192,w-24,h-198,17)
    })
  }else if(form==='quadrants'){
    blocks.forEach((b,j)=>{
      const x=72+j%2*574,y=top+Math.floor(j/2)*h/2,deep=j===0||j===3
      shape(x,y,560,h/2-10,deep?c.deep:c.mist)
      text(b.label,x+20,y+12,236,54,18,deep?white:c.accent,true)
      text(b.value,x+267,y+12,270,54,22,deep?white:c.deep,true,'right')
      text(b.note,x+20,y+70,518,h/2-92,16,deep?c.mist:c.ink)
    })
  }else if(form==='evidence'){
    const rows=p.rows!
    const rh=h/rows.length
    rows.forEach((r,j)=>{
      const y=top+j*rh,w=528/r.length
      shape(72,y,528,rh-2,j%2?c.mist:j?c.paper:c.deep)
      r.forEach((s,col)=>text(s,78+w*col,y+1,w-12,rh-3,15,j?c.ink:white,!j||!col,'center'))
    })
    blocks.forEach((b,j)=>{
      const y=top+j*h/3
      shape(646,y+5,5,h/3-18,c.accent)
      text(b.label,672,y,536,39,17,c.accent,true)
      text(b.value,672,y+39,536,h/3-42,16)
    })
  }else if(form==='bars'||form==='table'){
    const rows=p.rows!
    if(form==='bars'){
      const scale=Math.max(1,...rows.slice(1).map(r=>Number(r[1])))
      text(rows[0].join(' · '),72,top,1136,46,16,c.muted)
      const rh=(h-54)/(rows.length-1)
      rows.slice(1).forEach(([label,count],j)=>{
        const y=top+54+j*rh,w=700*Number(count)/scale
        text(label,72,y,202,rh,18,c.deep,true)
        if(w>0)shape(290,y+rh*.27,w,rh*.46,j===0?c.deep:c.accent)
        text(count,315+w,y,173,rh,20,c.ink,true)
      })
    }else rows.forEach((r,j)=>{
      const rh=h/rows.length,y=top+j*rh,w=1136/r.length
      shape(72,y,1136,rh-2,j%2?c.mist:j?c.paper:c.deep)
      r.forEach((s,col)=>text(s,80+w*col,y+1,w-16,rh-3,15,j?c.ink:white,!j||!col,'center'))
    })
  }else{
    const w=1152/n
    blocks.forEach((b,j)=>{
      const x=72+j*w,dark=form==='split'&&!j
      const valueIsNumber=/^\d/.test(b.value)&&b.value.length<=10
      shape(x,top,w-16,h,dark?c.deep:c.mist)
      shape(x,top,w-16,6,dark?accent:c.accent)
      text(b.label,x+22,top+19,w-60,58,20,dark?c.mist:c.accent,true)
      const size=valueIsNumber?34:18
      const height=b.note?Math.min(h*.42,154):h-112
      text(b.value,x+22,top+82,w-60,height,size,dark?white:c.ink,valueIsNumber)
      text(b.note,x+22,top+94+height,w-60,h-height-111,16,dark?white:c.muted)
    })
  }
  if(closing){
    shape(72,594,6,74,c.accent)
    text(closing,98,584,1110,94,17,c.deep,true)
  }
  return {elements,...(brand?{}:{background:c.paper})}
}
