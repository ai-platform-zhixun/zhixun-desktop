import { readFileSync } from 'node:fs'

const source=name=>readFileSync(new URL('../src/sheets-'+name+'.ts',import.meta.url),'utf8')
const main=source('main')
const editor=source('editor')

/** Build against the pinned KnowWork source without editing its checkout. */
export function withSheets(file,code,replace,brand){
  const change=(from,to)=>{code=replace(code,from,to)}
  if(file.endsWith('/apps/sheets/src/main/sheets-main.ts')){
    change('ipcMain.handle(IPC_CHANNELS.selectWorkbook, async (event) => {',`ipcMain.handle('zx-sheets:list',event=>{
    sessionFor(event)
    return zxBooks().map(({path,...row})=>row)
  })
  ipcMain.handle(IPC_CHANNELS.selectWorkbook, async (event, choice) => {`)
    change('const result = await openSelectedWorkbook(event)','const result = await openSelectedWorkbook(event,await zxSelectBook(choice))')
    change('if (!prepared.unsavedNew) workbookOpenedHook?.(event.sender, path)',`if (!prepared.unsavedNew) {
      zxNoteBook(path)
      workbookOpenedHook?.(event.sender, path)
    }`)
    change('    // The file on disk now carries these edits','    if (!csvInPlace) zxNoteBook(targetPath)\n    // The file on disk now carries these edits')
    return code+'\n'+main
  }
  if(file.endsWith('/apps/sheets/src/renderer/univer-sync.ts')){
    // Univer treats a style-only setValues on a formula cell as a formula deletion.
    // Replay the current formula, including shared-formula IDs, with each style patch.
    change('    // The set-range-values mutation merges style patches',`    const prior=(entry.styleReset||entry.style)?worksheet.getSheet().getCellRaw(entry.row,entry.column):null
    const keepFormula=prior?.f||prior?.si?{f:prior.f,si:prior.si}:{}
    // The set-range-values mutation merges style patches`)
    change('cellRange.setValues([[{ s: null } as unknown as ICellData]])','cellRange.setValues([[{ ...keepFormula, s: null } as unknown as ICellData]])')
    change('cellRange.setValues([[{ s: fromNeutralStyle(entry.style) as IStyleData }]])','cellRange.setValues([[{ ...keepFormula, s: fromNeutralStyle(entry.style) as IStyleData }]])')
    change('cellRange.setValues([[{ custom: { ...existing, ...flags } }]])','cellRange.setValues([[{ ...keepFormula, custom: { ...existing, ...flags } }]])')
  }
  if(file.endsWith('/apps/sheets/src/renderer/App.tsx')){
    const start=code.indexOf('  useEffect(() => {\n    const handlers = mcpSheetHandlersRef')
    const end=code.indexOf('  /// Re-renders the floating visuals',start)
    if(start<0||end<start||!code.slice(start,end).includes('installSheetsMcpBridge'))throw Error('Unknown Sheets bridge')
    change(code.slice(start,end),editor+'\n')
    change('async function handleInspectWorkbook(): Promise<void> {',`async function handleInspectWorkbook(choice?:string): Promise<void> {
    if(lazyWorkbookRef.current && (!await commitActiveEditor()||zxDirtySheet()||agentLoopRef.current?.busy)){
      setMessage('请先停止生成并保存当前工作簿。')
      return
    }`)
    change('let selected = await window.desktopApi.selectWorkbook()', 'let selected = await window.desktopApi.selectWorkbook(choice)')
    change('  const [aiBusy, setAiBusy] = useState(false)',`  const [aiBusy, setAiBusy] = useState(false)
  const zxRun=useRef({active:false,changed:false,applying:false})
  // The inline undo button targets the current top of Univer's shared undo stack.
  // Once another command intervenes, the old batch no longer owns those steps.
  const zxUndo=useRef(false)
  function zxExpireUndo(){
    if(!zxUndo.current)return
    zxUndo.current=false
    setChat(messages=>messages.map(message=>message.autoApplied?.undoSteps
      ?{...message,autoApplied:{...message.autoApplied,undoSteps:0}}:message))
  }
  const zxConflict='工作簿已被手动修改，智询已停止写入。请重新选择单元格后再试。'`)
    change('    runStartingRef.current = true',`    if(workbookOpeningRef.current||!lazyWorkbookRef.current||saveGateRef.current.busy)return
    zxExpireUndo()
    zxRun.current={active:true,changed:false,applying:false}
    runStartingRef.current = true`)
    change('    const applies = aiApplyPromisesRef.current','    zxRun.current.active=false\n    if(zxRun.current.changed)setMessage(zxConflict)\n    const applies = aiApplyPromisesRef.current')
    change('          const finalText = truncated','          const finalText = zxRun.current.changed ? zxConflict : truncated')
    change('  function handleNewChat(): void {',`  function handleNewChat(): void {
    if(zxRun.current.active){setMessage('请先停止生成。');return}`)
    change('        if (SHEET_LIFECYCLE_MUTATIONS.has(event.id)) {',`        if(!zxRun.current.applying)zxExpireUndo()
        if(zxRun.current.active&&!zxRun.current.applying&&event.id!==SET_ZOOM_OPERATION&&event.id!==SET_ZOOM_COMMAND){
          zxRun.current.changed=true
          setMessage(zxConflict)
        }
        if (SHEET_LIFECYCLE_MUTATIONS.has(event.id)) {`)
    change('    const opCount =\n      plan.cellChanges.length',`    if(zxRun.current.changed){
      lazyPreviewRef.current=null
      setPreview(null)
      setMessage(zxConflict)
      return {ok:false,reason:zxConflict}
    }
    const opCount =
      plan.cellChanges.length`)
    change('      const apply = handleLazyApply(state).then((outcome) => {',`      const run=zxRun.current
      const apply = handleLazyApply(state).finally(()=>{run.applying=false}).then((outcome) => {`)
    change('          // Patch last assistant message with inline undo button.',`          if(undoSteps>0)zxUndo.current=true`)
    change('    const fromAiBatch = typeof steps === \'number\'',`    const fromAiBatch = typeof steps === 'number'
    if(fromAiBatch){
      if(!zxUndo.current||editingCellRef.current||zxRun.current.active||saveGateRef.current.busy)return
      zxExpireUndo()
    }`)
    change('      return handleSaveImpl(saveContext(), mode, quiet, explicitTarget, defaultName)',`      const result=await handleSaveImpl(saveContext(), mode, quiet, explicitTarget, defaultName)
      if(mode!=='recovery'&&result.ok)zxExpireUndo()
      return result`)
    change('          if (stillMatches) return null','          if (stillMatches) {zxRun.current.applying=true;return null}')
    change('          if (lazyPreviewRef.current !== stored || lazyWorkbookRef.current !== state) {',`          if(zxRun.current.changed||editingCellRef.current)return {ok:false,reason:zxConflict}
          if (lazyPreviewRef.current !== stored || lazyWorkbookRef.current !== state) {`)
    change("    const gate = saveGateRef.current\n    if (mode === 'recovery'",`    if(zxRun.current.active&&mode!=='recovery'){setMessage('请等待智询完成，或先停止生成。');return {ok:false}}
    const gate = saveGateRef.current
    if (mode === 'recovery'`)
  }
  if(file.endsWith('/apps/sheets/src/renderer/ribbon-icons.tsx')){
    const start=code.indexOf('export function GensparkMark(')
    const end=code.indexOf('\n}',start)
    if(start<0||end<start)throw Error('Unknown spreadsheet logo')
    return code.slice(0,start)+'export function GensparkMark({size=18}:{size?:number}){return <img width={size} height={size} src="'+brand+'" alt="" draggable={false} />}'+code.slice(end+2)
  }
  if(file.endsWith('/apps/sheets/src/renderer/ExcelShell.tsx'))change('<strong>Genspark AI</strong>','<strong>智询</strong>')
  if(file.endsWith('/apps/sheets/src/renderer/ai/AiChatPanel.tsx'))change('          Genspark\n','          智询\n')
  if(file.endsWith('/apps/sheets/src/renderer/i18n/ai/zh.ts'))code=code.replaceAll('Genspark 账号','智询账号').replaceAll('登录 Genspark','登录智询')
  return code
}
