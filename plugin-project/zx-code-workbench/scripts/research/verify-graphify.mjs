import { join,resolve } from 'node:path'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const lab=resolve(import.meta.dirname,'../../../../../../AI_Project_Dev/RepoWiki-research')
const require=createRequire(join(lab,'.engine/package.json'))
const {Client}=require('@modelcontextprotocol/sdk/client/index.js')
const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js')

export async function verifyGraphify(root) {
  const transport=new StdioClientTransport({
    command:join(lab,'runtimes/graphify-0.9.131/Scripts/python.exe'),cwd:root,
    args:['-I','-X','utf8','-m','graphify.serve','--transport','stdio','--graph',join(root,'graphify-out/graph.json')],
    env:{GRAPHIFY_BACKEND:'none',DO_NOT_TRACK:'1',GRAPHIFY_NO_TIPS:'1',PYTHONUTF8:'1'},stderr:'pipe'
  })
  const client=new Client({name:'zx-graphify-research',version:'1.0.0'})
  try {
    await client.connect(transport)
    const {tools}=await client.listTools()
    for(const name of ['graph_stats','get_neighbors']) assert(tools.some(t=>t.name===name))
    const call=async(name,args={})=>{
      const result=await client.callTool({name,arguments:args})
      assert(!result.isError)
      return result.content.map(c=>c.text).join(' ')
    }
    const stats=await call('graph_stats')
    assert.match(stats,/411/)
    const neighbors=await call('get_neighbors',{label:'loadSessionWorkbench()',relation_filter:'calls'})
    for(const symbol of ['isWorkbenchDoc','readWorkbenchReceipt','DraftPreview','openLatest']) assert(neighbors.includes(symbol),symbol)
    console.log('Graphify MCP stdio PASS',tools.length,'tools, statistics and direct neighbors checked')
  } finally {
    await client.close()
    await transport.close()
  }
}
