// Injected in the local AiPanel, reusing its stream, progress, history and file transaction.
  const [zxChoice,zxSetChoice]=useState<Choice>('auto')
  const zxReportAbort = useRef<AbortController | null>(null)
  const zxReportCommitting = useRef(false)
  useEffect(()=>()=>zxReportAbort.current?.abort(),[])
  const zxReportModel=useRef<(prompt:string,query:string,signal:AbortSignal,label:string)=>Promise<{
    ok:boolean;text?:string;error?:string;errKind?:string
  }>>()
  const zxRunReport=async (query:string,loop:AgentLoop,controller:AbortController,modelInstruction:string,skills:OfficeSkillAccess)=>{
    const {signal}=controller
    const access=accessRef.current!
    const progress=access.onProgress!
    let items:PageProgressItem[]=[]
    try{
      const mode=reportMode(query,zxChoice)
      const style=mode==='standard'?'集团汇报模板':modes[mode]
      const styleHint=query.match(/暖色|橙色|红色|蓝色|科技|深蓝|墨绿/)?.[0]||''
      if(mode==='free')skills.exclude(['集团视觉规范','集团汇报选版'])
      const start=performance.now()
      const measure=(label:string,from:number,layouts?:string[])=>window.dispatchEvent(new CustomEvent('zx-report-timing',{
        detail:{mode,label,startMs:Math.round(from-start),ms:Math.round(performance.now()-from),layouts}
      }))
      progress({stage:'style',label:style,status:'done',summary:style})
      const report=await planReport(query,async(system,source,signal,label)=>{
        const from=performance.now()
        const task=label||'根据材料拟定每页标题和要点'
        const input=source===query?modelInstruction:modelInstruction.replace(query,()=>source)
        try{return await zxReportModel.current!(system,input,signal,task)}
        finally{measure(task,from)}
      },signal,(summary,done,total)=>{
        progress({stage:'plan',label:'内容与版式',status:'running',summary,done,total})
        zxProgress.phase=summary
      },skills,mode)
      const automatic=skills.used
      const {pages,calls,retries,marked,warnings}=report
      const total=pages.length
      progress({stage:'plan',label:'已选定 '+total+' 页版式',status:'done',summary:'内容校验完成',done:total,total})
      const renderStart=performance.now()
      const designs=composeReport(pages,mode,styleHint)
      items=pages.map((p,i)=>{
        const {title}=fillSlots(p)
        return {title:designs[i].name+' · '+title,status:'running'}
      })
      progress({stage:'pages',label:'本地排版',status:'running',summary:mode==='standard'?'正在填充集团模板':'正在按内容安排正文与图表',done:0,total,pages:items})
      zxProgress.phase='检查文本框并调整换行'
      const built=await window.slidesApi.localGeneratePage({specJson:'',zxReport:JSON.stringify({pages,mode,styleHint})})
      signal.throwIfAborted()
      if(!built.ok||!built.marker)throw Error(built.error||'集团模板填充失败。')
      if(await window.slidesApi.isDirty())throw Error('检测到人工修改，已保留当前文稿。请保存后再生成。')
      signal.throwIfAborted()
      zxReportCommitting.current=true
      zxProgress.phase='写入演示文稿'
      const result=await access.landGeneratedPages!([built.marker],'replace',pages[0].text[0])
      if(!result.ok||result.pages!==total)throw Error(result.error||'编辑器未确认全部页面。')
      qcPagesRef.current=[]
      progress({stage:'pages',label:'已写入',status:'done',summary:'写入完成',done:total,total,
        pages:items.map(p=>({...p,status:'done'}))})
      measure('本地排版与写入',renderStart,designs.map(d=>d.name))
      const text='已按'+style+'生成 '+total+' 页《'+pages[0].text[0]+'》。'+
        '\n检查了数字来源和文字框，调整 '+(built.adjusted||0)+' 处排版，标注 '+marked+' 处行动建议。'+
        (automatic.length?'\n自动使用 '+automatic.join('、')+'。':'')+
        '\n写稿模型请求 '+calls+' 次，其中重试 '+retries+' 次。'+
        (warnings.length?'\n请复核第 '+warnings.join('、')+' 页的判断或安排。':'\n请核对结论和建议后保存。')
      progress({stage:'done',summary:'完成',total})
      patchLastAssistant({streaming:false,text})
      persistMessage('assistant',text,[])
      loop.restore([{role:'user',text:query},{role:'assistant',text}])
    }catch(err){
      const stopped=signal.aborted
      const message=stopped?'已停止生成':(err as Error).message||'演示文稿生成失败'
      if(!stopped&&!items.length)progress({stage:'plan',label:'内容与版式',status:'error',summary:message,done:0,total:requestedCount(query)||0})
      if(items.length&&!stopped)progress({stage:'pages',label:'写入失败',status:'error',summary:message,done:0,total:items.length,
        pages:items.map(p=>({...p,status:'error'}))})
      progress({stage:'done',total:0,summary:message,outcome:stopped?'cancelled':'failed'})
      patchLastAssistant({streaming:false,...(stopped?{text:message}:{error:message})})
    }finally{
      zxReportCommitting.current=false
      zxReportAbort.current=null
      qcPagesRef.current=[]
      try{await finishHistoryBatch()}finally{runStartingRef.current=false;setBusy(false)}
    }
  }
