type Cell={value:unknown;formula?:string}
type Plan={
  cellChanges:readonly {sheetId:string; address:string; before:Cell; after:Cell}[]
  formatChanges:readonly {sheetId:string; range:string; label:string}[]
  structuralChanges:readonly {op:object;label:string}[]
  sheetRenames:readonly {sheetId:string; before:string; after:string}[]
}
export type SheetChange={sheetId?:string;sheet?:string;address?:string;label:string;before?:string;after?:string}

function display(cell:Cell){
  return cell.formula|| (cell.value==null?'空白':String(cell.value))
}
export function sheetChanges(plan:Plan,getName:(id:string)=>string|undefined):SheetChange[]{
  const names=new Map<string,string>()
  function at(sheetId:string|undefined,address?:string){
    if(!sheetId)return {}
    if(!names.has(sheetId))names.set(sheetId,getName(sheetId)||'')
    return {sheetId,sheet:names.get(sheetId),address}
  }
  const changes:SheetChange[]=[]
  for(const c of plan.cellChanges)changes.push({...at(c.sheetId,c.address),label:c.address,before:display(c.before),after:display(c.after)})
  for(const c of plan.formatChanges)changes.push({...at(c.sheetId,c.range),label:c.label})
  for(const c of plan.structuralChanges){
    const op=c.op as {sheetId?:string;target?:unknown;range?:unknown}
    const range=op.target??op.range
    changes.push({...at(op.sheetId,typeof range==='string'?range:undefined),label:c.label})
  }
  for(const c of plan.sheetRenames)changes.push({...at(c.sheetId),label:'工作表改名',before:c.before,after:c.after})
  return changes
}

/** Draw exact cells or rectangular writes. Never outline the untouched gap between two changes. */
export function sheetMarks(changes:SheetChange[]){
  const marks:{sheet:string;range:string;label:string}[]=[]
  const seen=new Set<string>()
  for(const {sheet,address} of changes){
    if(!sheet||!address||!/^[A-Z]+[1-9]\d*(?::[A-Z]+[1-9]\d*)?$/i.test(address))continue
    const key=sheet+'!'+address
    if(seen.has(key))continue
    seen.add(key)
    marks.push({sheet,range:address,label:marks.some(m=>m.sheet===sheet)?'':'智询正在修改'})
    if(marks.length===100)break
  }
  return marks
}
