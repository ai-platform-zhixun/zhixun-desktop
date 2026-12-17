/** GenOffice page-draft feed with the pinned KW renderer and local page builder. */
export function canvasDraft(file,code,replace){
  const change=(a,b)=>{code=replace(code,a,b)}
  if(file.endsWith('/apps/slides/src/main/slides-main.ts')){
    code="import {draftPageSpecJson,withPicturePlaces} from 'zx:spec'\n"+code
    const hook="  ipcMain.handle(\n    'slides:local-page-generate',"
    change(hook,`  ipcMain.handle('slides:local-page-draft',async (_e,op)=>{
    if(typeof op?.partial!=='string'||op.partial.length>300000)return null
    const draft=draftPageSpecJson(op.partial)
    if(!draft||draft.elements<=op.have||draft.elements>200)return null
    try{
      const parsed=parsePageSpec(draft.json)
      if(!parsed.ok)return null
      const {bytes}=await buildPagePptx(withPicturePlaces(parsed.spec),{
        fontMetrics:getFontMetrics(),fetchImage:async()=>null
      })
      const opened=await openPptx(bytes)
      const page=opened.deck.slides[0]
      if(!page)return null
      promoteSlideBackground(page,opened.deck.size)
      autofitGeneratedTextBoxes(page)
      return {slide:buildRenderSlide(page,opened.deck.size,{fitWidthPx:1280,metrics:getFontMetrics()}),elements:draft.elements}
    }catch{return null}
  })
`+hook)
  }
  if(file.endsWith('/apps/slides/src/renderer/App.tsx')){
    const hook='  const [current, setCurrent] = useState(0)'
    change(hook,hook+`
  const [zxDraft,setZxDraft]=useState<{slide:RenderSlide;at?:number}|null>(null)
  const [zxPeek,setZxPeek]=useState(false)
  useEffect(()=>{if(!zxDraft)setZxPeek(false)},[zxDraft])`)
    change('                zxMark={setZxMark}', '                zxMark={setZxMark} onPageDraft={setZxDraft}')
    change('                        onContextMenu={(e) => onGapContextMenu(e)}\n                      >',`                        onContextMenu={(e) => onGapContextMenu(e)}
                      >
                        {zxDraft&&<button type="button" className="zx-live-thumb" onClick={()=>setZxPeek(v=>!v)}>
                          <SlideThumb slide={zxDraft.slide} images={images} width={Math.max(60,thumbsW-24)}/>
                          {zxPeek?'查看':'收起'}第 {zxDraft.at} 页草稿
                        </button>}`)
    change('                            <SlideCanvas',`                            {zxDraft&&!zxPeek&&<div className="zx-live-page" onPointerDown={e=>e.stopPropagation()}
                              onMouseDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
                              <SlideThumb slide={zxDraft.slide} images={images} width={slide.widthPx}/>
                              <button type="button" onClick={()=>setZxPeek(true)}>第 {zxDraft.at} 页草稿 · 返回编辑</button>
                            </div>}
                            <SlideCanvas`)
  }
  if(file.endsWith('/apps/slides/src/renderer/styles.css'))code+=`
.zx-live-page{position:absolute;inset:0;z-index:30;background:white;overflow:hidden;display:grid;place-items:center}
.zx-live-page>button,.zx-live-thumb{background:var(--color-bg-primary,Canvas);color:var(--color-text-primary,CanvasText);font:inherit;font-size:13px;cursor:pointer;border:1px solid #688dc9;border-radius:6px;padding:5px 9px}
.zx-live-page>button{position:absolute;right:10px;top:10px;z-index:2;box-shadow:0 1px 5px #2222}
.zx-live-thumb{display:block;max-width:100%;overflow:hidden;padding:2px;margin-bottom:8px}
.zx-live-thumb>*{pointer-events:none}
`
  if(file.endsWith('/apps/slides/src/renderer/ai/AiPanel.tsx')){
    code="import {createPageDraftBoard,createPageDraftFeed,type PageDraft} from 'zx:feed'\n"+code
    change('  zxSnapshots:number[]','  onPageDraft:(draft:PageDraft|null)=>void\n  zxSnapshots:number[]')
    change('  zxSnapshots,zxMark,zxCanRollback,zxLocate,','  onPageDraft,zxSnapshots,zxMark,zxCanRollback,zxLocate,')
    change('  const zxBefore=useRef<RenderSlide[]>([])',`  const [zxBoard]=useState(()=>createPageDraftBoard(onPageDraft))
  useEffect(()=>{if(!busy)zxBoard.clear()},[busy,zxBoard])
  useEffect(()=>()=>zxBoard.clear(),[zxBoard])
  const zxBefore=useRef<RenderSlide[]>([])`)
    change('        zxProgress.begin(requestId,label)',`        zxProgress.begin(requestId,label)
        const page=Number(/^第 (\\d+) 页/.exec(label)?.[1])
        if(page)zxBoard.drop(page)
        const feed=page?createPageDraftFeed({
          build:(partial,have)=>window.slidesApi.localPageDraft({partial,have}),
          show:slide=>{if(!signal?.aborted)zxBoard.show(page,{slide,at:page})},intervalMs:160
        }):null`)
    change("          if (chunk.type === 'delta') buf += chunk.text ?? ''","          if (chunk.type === 'delta') {buf += chunk.text ?? '';feed?.push(buf)}")
    change('          zxProgress.end(requestId)',`          feed?.close()
          if(page){if(r.ok)zxBoard.written(page);else zxBoard.drop(page)}
          zxProgress.end(requestId)`)
    change('            const appendedFrom =','            zxBoard.dropWritten()\n            const appendedFrom =')
    change('  const cancel = () => {','  const cancel = () => {\n    zxBoard.clear()')
  }
  return code
}
