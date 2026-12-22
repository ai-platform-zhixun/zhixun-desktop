import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { projectCatalog } from '../src/host/projects.ts'

const { values, positionals } = parseArgs({
  options: { storage: { type:'string' } }, allowPositionals:true,
})
const desktop = fileURLToPath(new URL('../../../', import.meta.url))
const roots = positionals.length ? positionals.map(item=>resolve(item)) : [desktop,resolve(desktop,'../zhixun-server')]
const storage = resolve(values.storage || process.env.ZX_CODE_WORKBENCH_STORAGE || resolve(desktop,'../../AI_Project_Dev/knowledge'))
const service = projectCatalog(roots,storage)
const signal = new AbortController().signal
try {
  const {projects} = await service.dispatch({action:'projects'},signal)
  if (projects.length !== roots.length) throw Error('存在不可访问的目录或重复的项目')
  for (const {id} of projects) {
    const start = Date.now()
    const request = (action, params={})=>service.dispatch({action,projectId:id,...params},signal)
    const {candidate}=await request('prepare')
    const candidateId=candidate.id
    await request('verify',{candidateId})
    const {project}=await request('activate',{candidateId})
    const {name,kind,files,symbols,calls,topics,modules,generation,knowledgeDir}=project
    console.log(JSON.stringify({name,kind,files,symbols,calls,topics:topics.length,modules:modules.length,generation,knowledgeDir,ms:Date.now()-start}))
    if (kind === 'desktop' || kind === 'server') {
      const question = kind === 'desktop' ? '从对话历史找回以前做的图，在哪里校验修订号？' : '员工配置怎么回退？'
      const {answer,candidates}=await request('search',{question})
      console.log(JSON.stringify({question,answer,match:candidates[0]}))
    }
  }
} finally {
  await service.close()
}
