import test from 'node:test'
import assert from 'node:assert/strict'
import {sheetAuthority,permitsSheetBatch} from '../src/sheet-authority.ts'
import {chartPlan} from '../src/sheet-chart.ts'
import {scanSheet} from '../src/sheet-scan.ts'
import {queryTable,queryCsv} from '../src/sheet-query.ts'
import {OfficeRun} from '../src/office-run.ts'
const plan=(text,values)=>chartPlan(text,{sheet:"销售 明细",range:"A1:C6",values,top:0,left:0})
const rows=[['区域','状态','销售额'],['华东','完成',120],['华南','完成',60],['华东','取消',300],['华东','完成',30],['华南','完成',40]]
const plot='把销售明细里已完成的订单按区域画张图。'
test('按区域汇总由当前选区生成，合计排除，公式与期望独立',()=>{
  const result=plan(plot,rows.concat([['合计','完成',550]]))
  assert.deepEqual(result.expected,[['华东',150],['华南',100]])
  assert.match(result.table.matrix[1][1].f,/SUMIFS.*'销售 明细'/)
  assert.equal(result.visual.chartType,'column')
  assert.equal(sheetAuthority(plot).kind,'analysis')
  assert.ok(!permitsSheetBatch(sheetAuthority(plot),[{op:'add_sheet'}],new Set(),'s',''))
  assert.throws(()=>plan(plot,[...rows,['华西','完成',null]]),/空|缺|数值/)
})
test('图种、顺序、缺期、负数、单位、坐标对、零目标',()=>{
  const data=[['项目','金额'],['甲',22],['乙',41],['丙',36]]
  assert.deepEqual(plan('按金额从高到低画横向排名图',data).expected,[['乙',41],['丙',36],['甲',22]])
  const line=plan('画一季度月度趋势图',[['月份','新增'],['3月',40],['1月',10],['2月',null]])
  assert.match(line.message,/2月/)
  assert.deepEqual(line.expected,[['1月',10],['3月',40]])
  assert.deepEqual(plan('用面积图看累计交付量',[['月份','新增'],['1月',10],['2月',20],['3月',5]]).expected,[['1月',10],['2月',30],['3月',35]])
  assert.throws(()=>plan('画饼图',[...data,['丁',-1]]),/负/)
  assert.throws(()=>plan('画环形图',[['状态','元'],['已用',0],['剩余',0]]),/零|正/)
  assert.equal(plan('画环形图',[['状态','元'],['已用',70],['剩余',30],['总额',100]]).expected.length,2)
  assert.deepEqual(plan('画散点图',[['成本','工时'],[10,8],[30,2],[20,5],[40,null]]).expected,[[10,8],[30,2],[20,5]])
  assert.throws(()=>plan('画雷达图',[['维度','组1','组2'],['质量（分）',80,70],['交期（天）',2,5],['服务（分）',75,76]]),/尺度|单位/)
  const combo=[['月份','实收','目标'],['1月',80,100],['2月',150,300]]
  assert.deepEqual(plan('用柱形和折线一起画实收和完成率组合图',combo).expected,[['1月',80,0.8],['2月',150,0.5]])
  assert.throws(()=>plan('画组合图',[...combo,['3月',4,0]]),/目标/)
})
test('只读、越权和跨范围拒绝，导出只限明确指令',()=>{
  for(const question of ['先不要画饼图','只读，画条形图','如何画占比图','可以导出本次差异吗？','暂不导出本次差异']){
    assert.equal(sheetAuthority(question).kind,'read',question)
  }
  for(const text of ['全表合计差异分钟','仅华东','仅三月','回看上次范围']){
    const run=new OfficeRun({kind:'sheets'},text)
    assert.equal(run.readOnly,true)
    assert.deepEqual(run.offer([{name:'analyze_sheet'},{name:'propose_operations'}]),[{name:'analyze_sheet'}])
  }
})
test('大表逐层筛选、最后一行、差异回溯和安全导出',()=>{
  const source={sheet:'明细',id:'d',values:[['区域','日期','差异分钟','工号'],['华东','2026-03-01',-3,'001'],['华东','2026-01-01',7,'002'],['华南','2026-03-01',4,'003'],['华东','2026-03-02',0,'004'],['华东','2026-03-02',5,'=A1']]}
  const all=queryTable(source,'全表合计差异分钟')
  assert.equal(all.total,13)
  const east=queryTable(source,'仅华东',all.scope)
  const march=queryTable(source,'仅三月',east.scope)
  assert.deepEqual([east.total,march.total,march.count],[9,2,3])
  const diff=queryTable(source,'导出本次差异',march.scope)
  assert.deepEqual(diff.selected,[1,5])
  assert.match(queryCsv(source,diff),/'=A1/)
  assert.throws(()=>queryTable({...source,id:'s'},'仅三月',east.scope),/工作表/)
  assert.throws(()=>queryTable(source,'仅华东'),/全表/)
})
test('分页边界、编辑覆盖、撤销授权与未建完索引',async()=>{
  const reads=[]
  const options={rows:50002,cols:2,edits:[{row:1,column:1,value:9,hasValue:true}],
    check:()=>{},restricted:()=>false,read:async(start,end)=>{
      reads.push([start,end])
      return {cells:[{row:end,column:1,value:end}],indexedThroughRow:end}
    }}
  const result=await scanSheet(options)
  assert.deepEqual(reads,[[0,24999],[25000,49999],[50000,50001]])
  assert.equal(result[1][1],9)
  assert.equal(result.at(-1)[1],50001)
  await assert.rejects(scanSheet({...options,rows:3,restricted:()=>true}),/受限/)
  await assert.rejects(scanSheet({...options,rows:3,read:async()=>({indexingComplete:true,indexedThroughRow:1,cells:[]})}),/索引/)
  await assert.rejects(scanSheet({...options,rows:3,check(){throw Error('已停止')}}),/停止/)
  await assert.rejects(scanSheet({...options,rows:200002}),/最多/)
})
test('口语请求只在明确授权时生成，异单位、合计与不支持的图形安全退出',()=>{
  assert.equal(sheetAuthority('按区域比较已完成订单的成交金额，做张图。').kind,'analysis')
  for(const ask of ['看三类费用各占多少','看成本和工时有没有关系','禁止画饼图','如何生成排名图'])assert.equal(sheetAuthority(ask).kind,'read')
  assert.throws(()=>plan('画饼图',[['项目','数值'],['甲（元）',20],['乙（万元）',4]]),/单位/)
  assert.throws(()=>plan('按金额画瀑布图',[['项目','金额'],['甲',20]]),/不支持/)
  assert.throws(()=>queryTable({sheet:'表',id:'1',values:[['项目','数量'],['甲',5],['总计',5]]},'全表合计数量'),/汇总行/)
})
test('不复用旧结果，重读变更并拒绝同标识下已改表头',()=>{
  const data={id:'current',sheet:'记录',values:[['日期','区域','差异分钟'],['2026-03-02','东北',5],['2026-03-01','东北',-6]]}
  const q=queryTable(data,'全表合计')
  data.values[1][2]=2
  const m=queryTable(data,'仅三月',q.scope)
  assert.equal(m.total,-4)
  const e=queryTable(data,'仅东北',m.scope)
  assert.deepEqual(queryTable(data,'绘制按日趋势',e.scope).daily,[['2026-03-01',-6],['2026-03-02',2]])
  data.values[0][1]='地区'
  assert.throws(()=>queryTable(data,'导出本次差异',e.scope),/表头/)
})
test('工具不接受模型指定数据区、附件或写出路径',async()=>{
  const {createMergeSkill}=await import('../src/sheet-source-tools.ts')
  const skill=createMergeSkill({getAttachments(){assert.fail('无需附件')},run(paths,key){
    assert.deepEqual(paths,[])
    assert.equal(key,'analysis')
    return {message:'已核对',importedSheets:0}
  }})
  for(const input of [{range:'A1'},{indexes:[0]},{path:'elsewhere'}])
    assert.equal((await skill.executeTool({name:'analyze_sheet',input})).isError,true)
  assert.equal((await skill.executeTool({name:'analyze_sheet',input:{}})).zxSourceReceipt,'已核对')
})
