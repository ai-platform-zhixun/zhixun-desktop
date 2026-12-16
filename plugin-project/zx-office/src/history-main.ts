// Appended to the pinned Docs main module. Only the editor IPC sees DOCX bytes.
import { safeStorage as zxProtection } from 'electron'
import { stat as zxStat } from 'node:fs/promises'

let zxStore: WordHistory | undefined
function zxHistory() {
  if (!zxStore) {
    zxStore = new WordHistory(userDataPath('zx-versions.sqlite'),historyProtection(zxProtection,zxDesktopManifest))
    app.once('will-quit',()=>{ zxStore?.close(); zxStore = undefined })
  }
  return zxStore
}

async function zxTrackFile(file: string, hash: string) {
  try {
    const info = await zxStat(file,{bigint:true})
    if (!info.ino || info.nlink !== 1n) return
    const identity = [info.dev,info.ino,info.birthtimeNs].join('-')
    const old = zxHistory().known(identity)
    let moved: string | undefined
    // Never infer a rename from identical contents alone, e.g. two copies of a template.
    if (old?.hash === hash && typeof old.path === 'string' && old.path !== file) {
      const absent = await zxStat(old.path).then(()=>false,err=>err.code === 'ENOENT')
      if (absent) {
        moved = old.path
        const store = getProjectStore()
        const target = store.resolveChatForFile(file)
        if (!store.loadChat(target.projectId,target.chatId,1).length) projectFileRenamed(moved,file)
      }
    }
    zxHistory().remember(identity,file,hash,moved)
  } catch { /* A failed identity lookup must not change the outcome of the file operation. */ }
}

function zxForkChat(wcId: number, file: unknown, target: string) {
  if (typeof file !== 'string' || !canDocWrite(wcId,file) || file === target) return
  const store = getProjectStore()
  const from = store.resolveChatForFile(file)
  const to = store.resolveChatForFile(target)
  if (store.loadChat(to.projectId,to.chatId,1).length) return
  for (const message of store.loadChat(from.projectId,from.chatId,200))
    store.appendChatMessage(to.projectId,to.chatId,message)
}

function zxRegisterHistory() {
  ipcMain.handle('docs:zx-history', async (event, request) => {
    const wc = event.sender.id
    if (tornDownWcIds.has(wc) || !request) throw Error('文档已关闭。')
    const {op,file} = request
    if (file !== null && (typeof file !== 'string' || !canDocWrite(wc,file))) throw Error('文档已切换。')
    const history = zxHistory()
    if (op === 'review-turns') {
      const hash = docDiskStates.get(wc)?.get(file)?.hash
      if (!hash || (request.hash && request.hash !== hash)) return []
      return history.reviewTurns(file, hash, request.spans)
    }
    throw Error('不支持的文档请求。')
  })
}
