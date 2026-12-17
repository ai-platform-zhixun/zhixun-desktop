/** Per-panel activity. Concurrent slide requests share a display, never their timers. */
type Activity = {start:number; last?:number; kind?:string; label:string}
type Chunk = {requestId:string; type:string; text?:string; zxActivity?:string}
type Stage = {stage:string; status?:string; done?:number; total?:number; summary:string; outcome?:string}

// Only compress a contiguous batch. A retry may contain non-adjacent pages.
function taskLabel(label:string){
  if(label==='大纲')return '安排每页主题和顺序'
  if(label==='大纲 · 重试')return '重新核对标题和页数'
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

  reset(){
    this.requests.clear()
    this.started=Date.now()
    this.pauseAt=0
    this.phase='理解需求'
    this.failure=''
    this.written=''
  }
  pause(waiting:boolean){
    if(waiting&&!this.pauseAt)this.pauseAt=Date.now()
    if(!waiting&&this.pauseAt){
      this.started+=Date.now()-this.pauseAt
      this.pauseAt=0
    }
  }
  stage(event:Stage){
    if(event.stage==='pages'){
      this.written='已写入 '+event.done+' / '+event.total+' 页'
      this.phase=event.done===event.total?'整理页面':'制作幻灯片'
    }else if(event.stage==='done'){
      this.phase=event.summary
      this.written=''
    }else if(event.stage==='plan'){
      this.phase=event.status==='error'?event.summary:'规划大纲'+(event.total?' · '+event.total+' 页':'')
    }else this.phase=event.summary.replace(/…$/,'')
  }
  begin(id:string,label=''){
    this.requests.set(id,{start:Date.now(),label:taskLabel(label)})
  }
  end(id:string){this.requests.delete(id)}
  observe(chunk:Chunk){
    const request=this.requests.get(chunk.requestId)
    if(!request)return false
    if(chunk.type==='done'||chunk.type==='error'){
      this.end(chunk.requestId)
      return false
    }
    const kind=chunk.type==='reasoning'&&chunk.text?.trim()?'模型正在思考':
      chunk.type==='delta'&&chunk.text?.trim()?'正在接收内容':
      chunk.type==='tool-call'||chunk.zxActivity==='arguments'?'正在准备操作':''
    if(!kind)return false
    request.last=Date.now()
    request.kind=kind
    return true
  }
  details(now:number){
    return Array.from(this.requests.values(),request=>{
      const seconds=Math.max(0,Math.floor((now-(request.last??request.start))/1000))
      const status=request.last===undefined?'等待模型响应 '+seconds+' 秒':
        seconds>=30?'已 '+seconds+' 秒未收到新数据':
        request.kind+' · '+(seconds?seconds+' 秒前更新':'刚刚更新')
      return {action:request.label,status}
    })
  }
}
