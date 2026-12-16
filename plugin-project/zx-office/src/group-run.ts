// Injected in the local AiPanel, reusing its stream, progress, history and file transaction.
  const zxReportAbort = useRef<AbortController | null>(null)
  const zxReportCommitting = useRef(false)
  useEffect(()=>()=>zxReportAbort.current?.abort(),[])
  const zxReportModel=useRef<(prompt:string,query:string,signal:AbortSignal,label:string)=>Promise<{
    ok:boolean;text?:string;error?:string
  }>>()
  const zxRunReport=async (query:string,loop:AgentLoop,controller:AbortController)=>{
    const {signal}=controller
    const access=accessRef.current!
    const progress=access.onProgress!
    const expected=requestedCount(query)
    let items:PageProgressItem[]=[]
    try{
      progress({stage:'style',label:'集团汇报模板',status:'done',summary:'集团汇报模板'})
      let pages:GroupPage[]=[]
      let correction=''
      for(let attempt=0;attempt<2;attempt++){
        signal.throwIfAborted()
        const summary=attempt?'重新校验内容与版式':'规划内容并选择版式'
        progress({stage:'plan',label:'内容与版式',status:'running',summary,done:0,total:expected||0})
        zxProgress.phase=summary
        const response=await zxReportModel.current!(planningPrompt+correction,query,signal,attempt?'第 2 次尝试':'')
        signal.throwIfAborted()
        if(!response.ok)throw Error(response.error||'模型未能完成内容规划。')
        try{pages=parseReport(response.text||'',expected);break}
        catch(error){
          const reason=(error as Error).message
          if(attempt)throw Error('版式校验失败，'+reason+'。')
          correction='\n上一版未通过本地校验，'+reason+'。请重新输出完整 JSON，保持原有事实并压缩文字。'
        }
      }
      const total=pages.length
      progress({stage:'plan',label:'已选定 '+total+' 页版式',status:'done',summary:'内容校验完成',done:total,total})
      items=pages.map(p=>{
        const {label,title}=fillSlots(p)
        return {title:label+' · '+title,status:'running'}
      })
      progress({stage:'pages',label:'本地排版',status:'running',summary:'正在填充集团模板',done:0,total,pages:items})
      const built=await window.slidesApi.localGeneratePage({specJson:'',zxReport:JSON.stringify({pages})})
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
      const text='已按集团汇报模板生成 '+total+' 页《'+pages[0].text[0]+'》。请核对内容后保存。'
      progress({stage:'done',summary:'完成',total})
      patchLastAssistant({streaming:false,text})
      persistMessage('assistant',text,[])
      loop.restore([{role:'user',text:query},{role:'assistant',text}])
    }catch(err){
      const stopped=signal.aborted
      const message=stopped?'已停止生成':(err as Error).message||'集团汇报生成失败'
      if(!stopped&&!items.length)progress({stage:'plan',label:'内容与版式',status:'error',summary:message,done:0,total:expected||0})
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
