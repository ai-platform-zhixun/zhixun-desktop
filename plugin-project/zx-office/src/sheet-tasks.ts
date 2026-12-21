// The assistant owns the draft. These examples never initiate a model request.
export const sheetTasks = [
  ['汇总分析', '按部门汇总实收金额，计算目标完成率，单独列出异常记录。'],
  ['清洗数据', '检查空值、重复记录和日期格式，保留编号前导零，标出需要确认的行。'],
  ['核对差异', '按账单号核对应收与实收，列出差额、重复编号和未匹配记录。'],
  ['智能建表', '建立项目进度台账，包含项目、负责人、节点日期、完成进度和风险。'],
] as const

export const sheetRule = '保留源数据，在新工作表给出可复算的公式与结果。'
export const sourceRule = '以已提供的事实为准，不虚构数字或人名。'
export function sheetExample(index:number){
  const [title,request]=sheetTasks[index]
  return [title,request,sheetRule,sourceRule].join('\n')
}
