import {useEffect,useRef,useState} from 'react'
import {FileHome,useFileSearch,type FileHomeProps} from './file-home'
import {Icon,Doc} from './home-icons'
import {Sheet,cells} from './home-art'
import {blank,instruction,templates} from './home-tasks'

const sheetSamples=[cells,
  [['账单号','应收','实收','差额'],['A001','200','180','20'],['A002','150','150','0'],['A003','130','125','5'],['合计','480','455','25']],
  [['项目','负责人','节点','进度'],['调研','林晓','12/01','100%'],['方案','周宁','12/08','90%'],['试点','沈安','12/18','50%'],['验收','陈言','12/30','10%']],
  [['科目','预算','已用','结余'],['研发','200','148','52'],['运营','150','132','18'],['管理','130','95','35'],['合计','480','375','105']]]

export function SheetPreview({index}:{index:number}){
  return <Sheet data={sheetSamples[index]}/>
}

const catalog=templates.sheets.map(([title,description],index)=>({title,description,index}))
const starKey='zx-office.sheet-template-stars.v1'
function readStars():string[]|null{
  try{
    const data:unknown=JSON.parse(localStorage.getItem(starKey)??'[]')
    return Array.isArray(data)?catalog.map(t=>t.title).filter(title=>data.includes(title)):null
  }catch{return null}
}

export function SheetsHome(p:FileHomeProps){
  const state=useFileSearch()
  const [stars,setStars]=useState(readStars)
  const [error,warn]=useState('')
  const [selected,preview]=useState<typeof catalog[number]>()
  const dialog=useRef<HTMLDialogElement>(null)
  const current=p.drafts.sheets
  const blocked=p.busy||p.starting||!p.ready
  useEffect(()=>{
    const item=catalog[current.template]
    if(item){current.template=-1;preview(item)}
  },[current])
  useEffect(()=>{
    if(selected)dialog.current?.showModal()
    else dialog.current?.close()
  },[selected])
  function toggle(title:string){
    if(!stars)return
    const next=stars.includes(title)?stars.filter(t=>t!==title):[...stars,title]
    try{
      localStorage.setItem(starKey,JSON.stringify(next))
      setStars(next)
      warn('')
    }catch{warn('无法保存模板收藏，请检查本地存储。')}
  }
  function create(index:number){
    preview(undefined)
    p.enter('new','sheets',undefined,instruction('sheets',{...blank(),mode:3,template:index}))
  }
  const results=catalog.filter(({title,description})=>
    (state.tab!==2||stars?.includes(title))&&(title+description).includes(state.query.trim()))
  return <FileHome p={p} state={state} hasResults={!!results.length}
    issue={error||p.error||(stars?'':'无法读取模板收藏，请检查本地存储。')}
    reload={()=>{warn('');setStars(readStars());p.reload()}}
    quick={catalog.slice(0,2).map(({title,index})=><button key={title} disabled={blocked}
      title={'新建工作簿并预填建表要求 · '+title} onClick={()=>create(index)}><Doc kind="sheets"/>{title}</button>)}>
    {state.tab!==1&&!!results.length&&<div className="wh-gallery">
      {results.map(item=>{
        const starred=!!stars?.includes(item.title)
        return <div key={item.title}>
          <button className="wh-preview" aria-label={'预览'+item.title} onClick={()=>preview(item)}>
            <div className="wh-mat zx-sample" aria-hidden="true"><SheetPreview index={item.index}/></div>
            <span>{item.title}</span>
          </button>
          <button className="zx-star" aria-pressed={starred} disabled={!stars}
            aria-label={(starred?'取消收藏模板 ':'收藏模板 ')+item.title} onClick={()=>toggle(item.title)}><Icon id="star"/></button>
        </div>
      })}
    </div>}
    <dialog className="wh-dialog" ref={dialog} onCancel={()=>preview(undefined)} aria-label="模板预览">
      {selected&&<>
        <h2>{selected.title}</h2>
        <p>{selected.description}</p>
        <div className="zx-sample"><SheetPreview index={selected.index}/></div>
        <p>示例数据仅供预览。新建后在助手中核对并发送建表要求。</p>
        <footer><button onClick={()=>preview(undefined)}>取消</button>
          <button disabled={blocked} onClick={()=>create(selected.index)}>使用模板</button></footer>
      </>}
    </dialog>
  </FileHome>
}
