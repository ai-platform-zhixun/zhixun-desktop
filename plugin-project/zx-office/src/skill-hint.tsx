import React,{useEffect,useState} from 'react'
import {askOffice,type Catalog} from './skill-request.ts'
import {guides,recommend} from './skill-suggestions.ts'

const action:React.CSSProperties={
  background:'transparent',border:0,font:'inherit',color:'inherit',cursor:'pointer',
  padding:'2px 4px',flexShrink:0,borderRadius:4
}

export function SkillHint({kind,draft,selected,toggle}:{
  kind:'docs'|'slides'|'sheets';draft:string;selected:readonly string[];toggle:(name:string)=>void
}){
  const [catalog,setCatalog]=useState<Catalog>()
  const [dismissed,dismiss]=useState('')
  const [revision,refresh]=useState(0)
  useEffect(()=>{
    const changed=()=>{setCatalog(undefined);refresh(n=>n+1)}
    window.addEventListener('zx-office-skills-changed',changed)
    return ()=>window.removeEventListener('zx-office-skills-changed',changed)
  },[])
  const ready=!!draft.trim()||selected.length>0
  useEffect(()=>{
    if(!ready){dismiss('');setCatalog(undefined);return}
    let active=true
    const id=setTimeout(()=>{void askOffice<Catalog>({}).then(c=>{if(active)setCatalog(c)}).catch(()=>{})},260)
    return ()=>{active=false;clearTimeout(id)}
  },[ready,revision])
  if(!catalog||!ready)return null
  const attached=selected.length>0
  const choice=attached?undefined:recommend(kind,draft,catalog)
  if(!attached&&(!choice||choice.name===dismissed))return null
  const purpose=(name:string)=>guides.find(g=>g.name===name&&g.editor===kind)?.reason??
    catalog.entries.find(e=>e.name===name)?.description.replace(/^技能库 · /,'')??'该技能已不可用，请重新选择'
  return <div className="zx-skill-hint" style={{padding:'6px 9px',marginBottom:4,fontSize:12,lineHeight:1.55,color:'var(--text-secondary)',borderLeft:'2px solid var(--accent,currentColor)',overflowWrap:'anywhere'}}>
    <div style={{display:'flex',alignItems:'center',gap:8}}>
      <strong style={{color:'var(--text-primary)',flex:1}}>{choice?'建议使用 · '+choice.name:'本次使用'}</strong>
      {choice&&<>
        <button type="button" style={{...action,fontWeight:600,color:'var(--text-primary)',textDecoration:'underline',textUnderlineOffset:3}} onClick={()=>{dismiss(choice.name);toggle(choice.name)}}>使用</button>
        <button type="button" style={action} onClick={()=>dismiss(choice.name)}>忽略</button>
      </>}
    </div>
    <div style={{maxHeight:'4.7em',overflowY:'auto'}}>
      {choice?purpose(choice.name):selected.map(name=><div key={name}>{name} · {purpose(name)}</div>)}
    </div>
  </div>
}
