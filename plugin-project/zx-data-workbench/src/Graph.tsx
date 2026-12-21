import {useMemo,useState} from 'react'
import {ModelGraph} from 'knowflow-graph'
import {type Project} from './domain.ts'

export function Graph({project,raw,select,edit}:{project:Project,raw:boolean,select:(i:number)=>void,edit:()=>void}){
  const {tables,concepts}=project
  const [layout,setLayout]=useState<any>({positions:[]})
  const revision=useMemo(()=>{
    if(!raw){
      const models=concepts.map(c=>({id:c.tables[0],name:c.name,table:c.tables.length+' 张来源表',schema_name:''}))
      const fields=concepts.flatMap(c=>{
        const id=c.tables[0]
        const items=[{id:id+'#summary',model_id:id,name:c.definition||'待补充业务定义',kind:'identifier',keyRole:'primary'}]
        c.roles.forEach((r,i)=>{
          const other=concepts.find(g=>g.tables.includes(r.target))
          items.push({id:id+'#role'+i,model_id:id,name:r.label+' · '+other?.name,kind:'identifier',keyRole:'link'})
        })
        return items
      })
      const relations=concepts.flatMap(c=>c.roles.map((r,i)=>{
        const a=c.tables[0],b=concepts.find(g=>g.tables.includes(r.target))!.tables[0]
        return {id:a+'-'+i,left_model_id:a,right_model_id:b,cardinality:'many_to_one',
          conditions:[{left_field_id:a+'#role'+i,right_field_id:b+'#summary'}]}
      }))
      return {semantic_spec:{models,fields,relations,metrics:[],dimensions:[]}}
    }
    const models=tables.map(t=>({id:t.name,name:t.title,table:t.name,schema_name:''}))
    const fields=tables.flatMap(t=>t.columns.map(f=>({
      id:t.name+'.'+f.name,model_id:t.name,name:f.name+' · '+f.type,kind:f.kind,
      keyRole:f.pk?'primary':t.links.some(l=>l.left.includes(f.name))?'link':undefined,
      identifier_type:f.pk?'primary':'foreign'
    })))
    const relations=tables.flatMap(t=>t.links.filter(l=>l.target!==t.name).map((l,i)=>({
      id:t.name+'-'+i,left_model_id:t.name,right_model_id:l.target,cardinality:'many_to_one',
      conditions:l.left.map((f,j)=>({left_field_id:t.name+'.'+f,right_field_id:l.target+'.'+l.right[j]}))
    })))
    return {semantic_spec:{models,fields,relations,metrics:[],dimensions:[]}}
  },[tables,concepts,raw])
  const open=(id:string)=>select(concepts.findIndex(c=>c.tables.includes(id)))
  return <div className={raw?'kf-board':'kf-board zo-concepts'}><ModelGraph compact pilot query="" revision={revision} layout={layout}
    unconfirmedRelationIds={new Set(raw?[]:revision.semantic_spec.relations.map(r=>r.id))}
    onOpenModel={open} onOpenRelation={(id:string)=>{open(id.split('-')[0]);edit()}}
    onEdit={edit} onCreateRelation={(id:string)=>{open(id);edit()}}
    onSaveLayout={(positions:unknown,viewport:unknown)=>setLayout({positions,viewport})}/></div>
}
