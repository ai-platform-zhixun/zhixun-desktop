import {fileURLToPath} from 'node:url'
const modulePath=JSON.stringify(fileURLToPath(new URL('../src/catalog.ts',import.meta.url)).replaceAll('\\','/'))
export function withCatalog(file,source,replace){
  const change=(a,b)=>{source=replace(source,a,b)}
  if(file.endsWith('/apps/docs/src/main/docs-main.ts')){
    source='import {catalog as zxCatalog,chooseFile as zxPick,resolveFile as zxResolve,noteRecent as zxNote} from '+modulePath+'\n'+source
    const start='function pushRecent(filePath: string): void {'
    change(start,start+"\n  zxNote(app.getPath('userData'),filePath)")
    const hook="  ipcMain.handle('docs:recent', () => readJson<string[]>(RECENT_PATH(), []))"
    change(hook,hook+`
  ipcMain.handle('docs:zx-catalog',()=>zxCatalog(app.getPath('userData')))
  ipcMain.handle('docs:zx-resolve',(_,key:string)=>zxResolve(app.getPath('userData'),'docs',key))
  ipcMain.handle('docs:zx-pick',async event=>{
    const picked=await openDialog(event,{
      title:'打开本地文件', properties:['openFile'],
      filters:[{name:'办公文档',extensions:['docx','xlsx','pptx']}]
    })
    return picked.canceled||!picked.filePaths.length?null:zxPick(picked.filePaths[0])
  })`)
  }
  if(file.endsWith('/apps/slides/src/main/slides-main.ts')){
    source='import {resolveFile as zxResolve,noteRecent as zxNote} from '+modulePath+'\n'+source
    const write="    await writeFile(RECENT_PATH(), JSON.stringify(next), 'utf8')"
    change(write,write+"\n    zxNote(app.getPath('userData'),path)")
    const hook="  ipcMain.handle('slides:recent', () => readRecent())"
    change(hook,hook+"\n  ipcMain.handle('slides:zx-resolve',(_,key:string)=>zxResolve(app.getPath('userData'),'slides',key))")
  }
  if(file.endsWith('/apps/sheets/src/main/sheets-main.ts')){
    source='import {resolveFile as zxResolve,noteRecent as zxNote} from '+modulePath+'\n'+source
  }
  return source
}
