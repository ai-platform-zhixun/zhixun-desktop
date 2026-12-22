import type {Scalar} from './sheet-sources.ts'
type Cell={row:number;column:number;value:Scalar;formula?:string|null;hasValue?:boolean}
type Scan={
  rows:number;cols:number;edits:Iterable<Cell>
  check:()=>void;restricted:(row:number,column:number)=>boolean
  read:(startRow:number,endRow:number)=>Promise<{cells:readonly Cell[];indexedThroughRow:number|null;indexingComplete?:boolean}>
}

// Bound both the renderer allocation and each IPC response. Never treat an
// unfinished index as an empty tail. Overlay only value edits, including clears.
export async function scanSheet(input:Scan){
  const edits=[...input.edits].filter(c=>c.hasValue)
  let {rows,cols}=input
  for(const cell of edits){
    rows=Math.max(rows,cell.row+1)
    cols=Math.max(cols,cell.column+1)
  }
  if(rows<2||cols<1||rows>200001||rows*cols>2000000)throw Error('全表查询需要表头与明细，最多 20 万条、200 万格，请缩小范围。')
  const values:Scalar[][]=Array.from({length:rows},()=>Array(cols).fill(null))
  const put=(cell:Cell)=>{
    if(input.restricted(cell.row,cell.column))throw Error('范围包含受限单元格，已停止分析。')
    if(cell.formula)throw Error('全表查询暂不包含公式，请用核对后的数值副本。')
    values[cell.row][cell.column]=cell.value
  }
  const step=Math.max(1,Math.floor(50000/input.cols))
  const deadline=Date.now()+90000
  for(let start=0;start<input.rows;start+=step){
    const end=Math.min(input.rows,start+step)-1
    while(true){
      input.check()
      const result=await input.read(start,end)
      input.check()
      if(result.indexedThroughRow!==null&&result.indexedThroughRow>=end){
        for(const cell of result.cells)put(cell)
        break
      }
      if(result.indexingComplete||Date.now()>deadline)throw Error('工作表索引尚未覆盖全部数据，请稍后重试。')
      await new Promise(resolve=>setTimeout(resolve,180))
    }
  }
  for(const cell of edits)put(cell)
  input.check()
  return values
}
