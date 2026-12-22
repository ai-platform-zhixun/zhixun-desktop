import { parentPort, workerData } from 'node:worker_threads'
import { createWorkbench, WorkbenchError } from './workbench.ts'

const service = createWorkbench(workerData.root, workerData.storage)
const port = parentPort!
const pending = new Map<number, AbortController>()
port.on('message', async ({id, body, cancel, shutdown}) => {
  if(shutdown){
    for(const controller of pending.values()) controller.abort()
    await service.close()
    port.close()
    return
  }
  if (cancel) { pending.get(cancel)?.abort(); return }
  const controller = new AbortController()
  pending.set(id, controller)
  try {
    const result = await service.dispatch(body, controller.signal)
    port.postMessage({ id, result })
  } catch (error) {
    const known = error instanceof WorkbenchError
    port.postMessage({id, status: known ? error.status : 503,
      error: known ? error.message : '读取项目失败，请检查源码范围、目录权限及存储空间。'})
  } finally {
    pending.delete(id)
  }
})
port.on('close', () => service.close())
