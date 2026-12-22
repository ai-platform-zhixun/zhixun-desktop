// Bound in the App.tsx run callback. The model supplies neither a range nor a destination.
const analyze=async()=>{
  const book=runtime.univerAPI.getActiveWorkbook()
  const id=grant.active,state=grant.book
  const sheet=book?.getSheetBySheetId(id)
  const {action,text}=grant.authority
  const check=()=>{
    if(!valid()||signal?.aborted||!sheet||book?.getActiveSheet()?.getSheetId()!==id)throw Error(zxConflict)
  }
  check()
  const session=state.file.sessionId
  if(zxQuery.current?.session!==session)zxQuery.current=undefined
  const restricted=(r,c)=>redactionIndexRef.current?.labelAt(id,r,c)!=null
  const sheetName=sheet.getSheetName()
  const reply=message=>({message,commands:0,importedSheets:0})
  const draw=async plan=>{
    check()
    if(isManualCalculation(runtime))throw Error('请先开启自动计算再制图。')
    return zxWrite({runtime,lazyWorkbookRef,setMessage},[],{
      valid,signal,applying:v=>{run.applying=v},
      local:{table:plan.table,message:plan.message,verify:async sheetId=>{
        const output=book.getSheetBySheetId(sheetId)
        await zxWaitForSaveCalculation(runtime)
        const area=output.getRange(1,0,plan.expected.length,plan.table.columnCount)
        const pending=()=>{
          const actual=area.getRawValues()
          return plan.expected.some((row,i)=>row.some((v,j)=>{
            const a=actual[i]?.[j]
            return v!==a&&!(typeof v==='number'&&typeof a==='number'&&Math.abs(a-v)<1e-8)
          }))
        }
        const deadline=performance.now()+4500
        while(pending()){
          if(!valid()||signal?.aborted)throw Error(zxConflict)
          if(performance.now()>deadline)throw Error('图表数据未核平。')
          await new Promise(resolve=>setTimeout(resolve,80))
        }
        if(!valid()||signal?.aborted)throw Error(zxConflict)
        run.applying=true
        try{book.setActiveSheet(output)}finally{run.applying=false}
        await zxTaskChart(visualContext(),runtime,state,{op:'add_chart',sheetId,...plan.visual},()=>valid()&&!signal?.aborted)
      }}
    })
  }
  if(action==='plot'){
    const range=grant.range
    if(!/^[A-Z]+\d+:[A-Z]+\d+$/i.test(range))throw Error('请先框选包含表头的连续数据区。')
    const area=sheet.getRange(range)
    const {startRow:top,endRow,startColumn:left,endColumn}=area.getRange()
    if(endRow-top>999||endColumn-left>2||endRow<=top||endColumn<=left)
      throw Error('请选择含表头的两至三列、最多 1000 行。')
    const model=sheet.getSheet()
    for(let r=top;r<=endRow;r++)for(let c=left;c<=endColumn;c++){
      if(!model.getRowVisible(r)||!model.getColVisible(c)||restricted(r,c)||model.getMergedCell(r,c))
        throw Error('选区含隐藏、合并或受限单元格，请先核对。')
    }
    await zxWaitForSaveCalculation(runtime)
    check()
    return draw(zxChartPlan(text,{sheet:sheetName,range,top,left,values:area.getRawValues()}))
  }
  if(/回看上次范围/.test(text)){
    const previous=zxQuery.current
    if(!previous)throw Error('请先指定全表合计字段。')
    return reply('上次范围为 '+zxScopeLabel(previous)+'。仅回看条件，未重新计算或切换工作表。')
  }
  const meta=state.file.sheets.find(s=>s.id===id)
  const journal=state.editJournal
  if(!meta||journal.structuralOps.get(id)?.length||journal.bulkConstantFills.get(id)?.length)
    throw Error('请先保存并重新打开工作簿，再查询全表。')
  const values=await zxScanSheet({
    rows:meta.rowCount,cols:meta.columnCount,check,restricted,
    edits:journal.cells.get(id)?.values()??[],
    read:(startRow,endRow)=>window.desktopApi.readWorkbookRange({
      sessionId:state.file.sessionId,sheetId:id,range:{startRow,endRow,startColumn:0,endColumn:meta.columnCount-1}
    })
  })
  const source={id,sheet:sheetName,values}
  const result=zxQueryTable(source,text,zxQuery.current)
  check()
  if(action==='export'){
    const saved=await window.desktopApi.exportCsv({fileName:'筛选明细.csv',content:zxQueryCsv(source,result),hasFormulas:false})
    return reply(saved.canceled?'已取消导出。':result.message+'已导出 CSV，附来源工作表和原始行号。')
  }
  if(action==='daily')return draw(zxDailyPlan(result.scope.metric,result.daily,result.message))
  zxQuery.current={...result.scope,session}
  return reply(result.message)
}
