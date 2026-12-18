import {makeIndex} from './impact-model.mjs'
let index
self.onmessage=async ({data})=>{
  try{
    if(data.init){
      const stream=new Blob([Uint8Array.from(atob(data.init),v=>v.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))
      const graph=await new Response(stream).json()
      index=makeIndex(graph)
      self.postMessage({result:index.inspect(graph.metrics.focus,3)})
    }else if(data.query!==undefined){
      self.postMessage({query:data.query,hits:index.search(data.query)})
    }else{
      self.postMessage({result:index.inspect(data.id,data.depth)})
    }
  }catch{self.postMessage({error:'图谱数据无法读取，请重新生成快照。'})}
}
