/** Per-panel activity. Concurrent slide requests share a display, never their timers. */
import {SlideDraft} from './slide-draft.ts'
type Activity = {start:number; last?:number; label:string; draft?:SlideDraft}
type Chunk = {requestId:string; type:string; text?:string; zxActivity?:string}
type Stage = {stage:string; label?:string; status?:string; done?:number; total?:number; summary:string; outcome?:string}
export type SlideEvent = {kind:'model'|'edit'|'done'; label:string; text?:string; duration?:string}

// Only compress a contiguous batch. A retry may contain non-adjacent pages.
function taskLabel(label:string){
  if(label==='大纲')return '安排每页主题和顺序'
  if(label==='大纲 · 重试')return '重新核对标题和页数'
  if(/^第 \d+ 次尝试$/.test(label))return '重新整理文稿 · '+label
  if(!label)return label
  return label.replace(/^第 ([\d、]+) 页/,(_,numbers:string)=>{
    const pages=numbers.split('、').map(Number)
    const range=pages.length>2&&pages.every((page,i)=>page===pages[0]+i)
    const verb=label.includes('次尝试')||label.includes('重试')?'修订':'撰写'
    return verb+'第 '+(range?pages[0]+'–'+pages.at(-1):numbers)+' 页'
  })
}

export function elapsed(ms:number){
  const seconds=Math.max(0,Math.floor(ms/1000))
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}

export class SlideProgress {
  started=Date.now()
  phase='理解需求'
  written=''
  failure=''
  private pauseAt=0
  private requests=new Map<string,Activity>()
  private listeners=new Set<()=>void>()
  log:readonly SlideEvent[]=[]

  private record(event:SlideEvent){
    // Earlier assistant messages retain their own immutable list on reset.
    this.log=[...this.log,event]
    this.changed()
  }

  subscribe(listener:()=>void){
    this.listeners.add(listener)
    return ()=>{this.listeners.delete(listener)}
  }
  private changed(){for(const listener of this.listeners)listener()}

  reset(){
    this.requests.clear()
    this.log=[]
    this.started=Date.now()
    this.pauseAt=0
    this.phase='理解需求'
    this.failure=''
    this.written=''
    this.changed()
  }
  pause(waiting:boolean){
    if(waiting&&!this.pauseAt)this.pauseAt=Date.now()
    if(!waiting&&this.pauseAt){
      this.started+=Date.now()-this.pauseAt
      this.pauseAt=0
    }
  }
  stage(event:Stage){
    if(event.status==='done'&&event.stage!=='pages'&&event.label){
      this.record({kind:'edit',label:event.label})
    }
    if(event.stage==='pages'){
      this.written='已写入 '+event.done+' / '+event.total+' 页'
      this.phase=event.done===event.total?'整理页面':'制作幻灯片'
    }else if(event.stage==='done'){
      this.phase=event.summary
      this.written=''
      if(!event.outcome&&event.total)this.record({kind:'done',label:'已写入 '+event.total+' 页'})
    }else if(event.stage==='plan'){
      this.phase=event.status==='error'?event.summary:'规划大纲'+(event.total?' · '+event.total+' 页':'')
    }else this.phase=event.summary.replace(/…$/,'')
  }
  begin(id:string,label=''){
    // The ordinary chat transport already streams its own text.
    const draft=label?new SlideDraft(label):undefined
    this.requests.set(id,{start:Date.now(),label:taskLabel(label),draft})
    this.changed()
  }
  end(id:string){if(this.requests.delete(id))this.changed()}
  observe(chunk:Chunk){
    const request=this.requests.get(chunk.requestId)
    if(!request)return false
    if(chunk.type==='done'||chunk.type==='error'){
      const text=request.draft?.text.trim()
      if(chunk.type==='done'&&text){
        const page=request.label.match(/第 [\d、–]+ 页/)?.[0]
        const label=page?page+'草稿':/大纲|安排每页|重新核对标题/.test(request.label)?'文稿大纲':'演示文稿草稿'
        const attempt=request.label.match(/第 \d+ 次尝试|重试/)?.[0]
        const ms=Date.now()-request.start
        const duration=ms<1000?'不到 1 秒':ms<60000?Math.floor(ms/1000)+' 秒':elapsed(ms)
        this.record({kind:'model',label:attempt?label+' · '+attempt:label,text,duration})
      }
      this.end(chunk.requestId)
      return false
    }
    const draft=request.draft
    const length=draft?.text.length
    if(chunk.type==='delta'&&chunk.text)draft?.append(chunk.text)
    const content=(chunk.type==='reasoning'||chunk.type==='delta')&&chunk.text?.trim()
    if(!content&&chunk.type!=='tool-call'&&chunk.zxActivity!=='arguments')return false
    const wasWaiting=Date.now()-(request.last??request.start)>=5000
    request.last=Date.now()
    // Only visible text or a resumed stream needs a repaint. The watchdog
    // still consumes every genuine event, including pre-answer activity.
    if(wasWaiting||draft?.text.length!==length)this.changed()
    return true
  }
  details(now:number){
    return Array.from(this.requests.values(),request=>{
      const quiet=now-(request.last??request.start)>=5000
      const text=request.draft?.text.trimEnd()
      const status=quiet?(text?'正在等待下一段内容':'正在等待模型回复'):
        text?'':request.label?'正在'+request.label:'正在思考'
      return {action:request.label,status,...(text?{text}:{})}
    })
  }
}
