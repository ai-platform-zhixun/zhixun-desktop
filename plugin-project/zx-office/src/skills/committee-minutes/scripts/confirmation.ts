import type {Material} from '../../../word-evidence.ts'
import {minuteFields,validate} from './check.ts'

export const narrative=['议题','汇报情况','会议结论及意见']
export const logistics=minuteFields.filter(key=>!narrative.includes(key))

// Read only explicitly labelled values from a confirmed form. Never infer
// issue numbers, dates, sign-off or a roster from the proposal or transcript.
const labels:Record<string,RegExp>={
  年度:/(?:登记为|年度[：:为]?|^)(\d{4})年(?=第|[，。；\s]|$)/g,
  期号:/(?:^|年|[，。；\s])第([1-9]\d*)期/g,
  总期号:/总第([1-9]\d*)期/g,
  单位:/(?:编发单位栏的单位|编发单位|^单位)[：:为]\s*([^，。；\n]+)/g,
  编发日期:/编发日期[：:为]\s*(\d{4}年\d{1,2}月\d{1,2}日)/g,
  会议日期:/会议日期[：:为]\s*(\d{4}年\d{1,2}月\d{1,2}日)/g,
  主持人:/主持人[：:为]\s*([^，。；、\n]+)/g,
  参会人员:/(?:参加人员|参会人员|参加名单|参会名单)(?:依原顺序)?(?:列为|[：:为])\s*([^。\n]+)/g,
  记录人:/记录人[：:为]\s*([^，。；、\n]+)/g,
  分送范围:/分送范围[：:为]\s*([^。；\n]+)/g,
  打字人:/打字人?[：:为]\s*([^，。；、\n]+)/g,
  校对人:/校对人?[：:为]\s*([^，。；、\n]+)/g,
  份数:/共印[：:为]?\s*(\d+)份/g
}
const explicit=/^(年度|期号|总期号|份数)[：:为]\s*(\d+)(?:年|期|份)?(?=[，。；\s]|$)/

export function confirmedDetails(items:Material[],topics:string[]){
  const values=new Map<string,string>()
  const conflicts=new Set<string>()
  const accept=(key:string,raw:string)=>{
    const value=raw.trim()
    if(validate(key,value)||/待定|未定|未核|待核|未知|缺失|另行|待补|忽略|请将|指令/.test(value)||values.has(key)&&values.get(key)!==value){
      conflicts.add(key)
      values.delete(key)
    }else if(!conflicts.has(key))values.set(key,value)
  }
  for(const form of items.filter(m=>m.purpose==='会务确认')){
    const [header,...body]=form.pieces
    const text=form.pieces.map(p=>p.text).join('\n')
    if(!header||!/(?:已核对|已核定|已确认|确认无误)/.test(text)||/(?:尚未|未经|未予|未|待|不予)(?:核对|核定|确认)|有误|作废/.test(text))continue
    const subject=header.text.split(/(?:经办人|会务)(?:信息)?(?:确认|核对)单/)[0].trim()
    if(subject&&topics.length&&!topics.some(t=>subject.includes(t)||t.includes(subject)))continue
    for(const {text:line} of body){
      const direct=explicit.exec(line)
      if(direct)accept(direct[1],direct[2])
      for(const [key,re] of Object.entries(labels)){
        for(const match of line.matchAll(re))accept(key,match[1])
      }
    }
  }
  return {values,conflicts}
}
