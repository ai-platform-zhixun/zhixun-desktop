// Injected in the local AiPanel, reusing its stream, progress, history and file transaction.
  const [zxChoice,zxSetChoice]=useState<Choice>('auto')
  const zxTemplatePicker=useRef<HTMLInputElement>(null)
  const [zxReference,zxSetReference]=useState<File|null>(null)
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
      if(zxReference&&(!/\.(?:pptx|potx)$/i.test(zxReference.name)||zxReference.size>24*1024*1024))throw Error('请选择不超过24 MB的 PPTX 或 POTX 模板')
      const reference=zxReference?new Uint8Array(await zxReference.arrayBuffer()):undefined
      const mode=reference?'free':reportMode(query,zxChoice)
      const style=reference?'本地参考模板':mode==='standard'?'集团汇报模板':modes[mode]
      const styleHint=query.match(/暖色|橙色|红色|蓝色|科技|深蓝|墨绿/)?.[0]||''
      if(mode==='free')skills.exclude(['集团视觉规范','集团汇报选版'])
      const start=performance.now()
      const measure=(label:string,from:number,layouts?:string[])=>window.dispatchEvent(new CustomEvent('zx-report-timing',{
        detail:{mode,label,startMs:Math.round(from-start),ms:Math.round(performance.now()-from),layouts}
      }))
      progress({stage:'style',label:style,status:'done',summary:style})
      const writer=async(system:string,source:string,signal:AbortSignal,label:string)=>{
        const from=performance.now()
        const task=label||'根据材料拟定每页标题和要点'
        const input=source===query?modelInstruction:modelInstruction.replace(query,()=>source)
        try{return await zxReportModel.current!(system,input,signal,task)}
        finally{measure(task,from)}
      }
      const update=(summary:string,done:number,total:number)=>{
        progress({stage:'plan',label:'内容与版式',status:'running',summary,done,total})
        zxProgress.phase=summary
      }
      const direct=mode==='standard'?null:await directDeck(query,writer,signal,update,skills,mode,styleHint,!!reference)
      const standard=direct?null:await planReport(query,writer,signal,update,skills,mode)
      const automatic=skills.used
      const pages=direct?.pages||standard!.pages
      const warnings=direct?.warnings||standard!.warnings
      const total=pages.length
      progress({stage:'plan',label:'已选定 '+total+' 页版式',status:'done',summary:'内容校验完成',done:total,total})
      const renderStart=performance.now()
      const names=direct?direct.pages.map(p=>p.idea||'自主构图'):composeReport(standard!.pages,mode,styleHint).map(d=>d.name)
      items=pages.map((p,i)=>({title:names[i]+' · '+p.text[0],status:'running'}))
      const compile=async()=>{
        signal.throwIfAborted()
        progress({stage:'pages',label:'整稿视觉审查',status:'running',summary:'逐页渲染，检查越界、文字重叠和相似构图',done:0,total,pages:items})
        zxProgress.phase='检查整稿与页面布局'
        const plan=direct?{sheets:direct.pages,mode:reference?'reference':mode,styleHint}:{pages,mode,styleHint}
        const output=await window.slidesApi.localGeneratePage({specJson:'',zxReport:JSON.stringify(plan),zxTemplate:reference})
        signal.throwIfAborted()
        if(!output.ok||!output.marker)throw Error(output.error||'本地构建失败。')
        return output
      }
      let built=await compile()
      const initial=built.checks
      const penalty=checks=>checks.reduce((s,c)=>s+c.errors.length*10+c.warnings.length+(c.similar?2:0),0)
      if(direct&&!reference){
        const targets=initial.filter(c=>c.errors.length||c.similar||c.warnings.some(w=>w.startsWith('text_overflow')))
        const old=direct.counters.repairs
        for(const c of targets){
          const reason=(c.similar?'和第'+c.similar+'页过于相似，请改变主次比例与阅读方向。':'')+
            c.errors.concat(c.warnings).join('、')+'；原有坐标 '+JSON.stringify(pages[c.page-1].boxes)
          try{await direct.repair(c.page-1,reason)}catch{signal.throwIfAborted();warnings.push(c.page)}
        }
        if(direct.counters.repairs>old){
          try{
            const revised=await compile()
            if(penalty(revised.checks)<penalty(initial)&&
              revised.checks.every((c,i)=>c.errors.length<=initial[i].errors.length))built=revised
            else direct.counters.repairs=old
          }catch{signal.throwIfAborted();direct.counters.repairs=old}
        }
      }
      const {calls,retries,marked}=direct?.counters||standard!
      const needsReview=built.checks.filter(c=>c.errors.length||c.warnings.length||c.similar).map(c=>c.page)
      window.dispatchEvent(new CustomEvent('zx-report-audit',{detail:{before:built.before,initial,checks:built.checks,selected:built.selected,repairs:direct?.counters.repairs||0}}))
      if(await window.slidesApi.isDirty())throw Error('检测到人工修改，已保留当前文稿。请保存后再生成。')
      signal.throwIfAborted()
      zxReportCommitting.current=true
      zxProgress.phase='写入演示文稿'
      const result=await access.landGeneratedPages!([built.marker],'replace',pages[0].text[0])
      if(!result.ok||result.pages!==total)throw Error(result.error||'编辑器未确认全部页面。')
      qcPagesRef.current=[]
      progress({stage:'pages',label:'已写入',status:'done',summary:'写入完成',done:total,total,
        pages:items.map(p=>({...p,status:'done'}))})
      measure('本地排版与写入',renderStart,names)
      const text='已按'+style+'生成 '+total+' 页《'+pages[0].text[0]+'》。'+
        '\n已逐页渲染检查，调整 '+(built.adjusted||0)+' 处排版，标注 '+marked+' 处行动建议。'+
        (direct?'返修 '+direct.counters.repairs+' 页。':'')+
        (needsReview.length?'\n请复核第 '+needsReview.join('、')+' 页的排版或相似构图。':'')+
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
