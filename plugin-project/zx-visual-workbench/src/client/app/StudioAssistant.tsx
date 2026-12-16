import { useState } from 'react'
import type { ReactElement } from 'react'
import type { Lang } from '../i18n'
import type { StudioComponent } from './StudioData'

const shortcuts = [
  ['pie',/环形|饼图|donut|pie/iu],['horizontal',/横向|条形|horizontal/iu],
  ['stacked',/堆叠|stacked/iu],['bar',/柱状|column|\bbar\b/iu],
  ['line',/折线|\bline\b/iu],['metric',/指标卡|metric card/iu],['table',/表格|table/iu],
] as const

export function StudioAssistant({lang,choices,fields,onUse,onConversation,onSuggest}: {
  lang:Lang; choices:StudioComponent[]; fields:string[]; onUse:(component:StudioComponent)=>void;
  onConversation?:()=>void; onSuggest?:(brief:string)=>Promise<string>
}): ReactElement {
  const zh = lang === 'zh'
  const [request,setRequest] = useState('')
  const [suggestion,setSuggestion] = useState<StudioComponent>()
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  return <section className="zx-studio-assistant" aria-label={zh ? 'AI 制图助手' : 'Chart assistant'}>
    <div className="zx-studio-section-heading"><h2>{zh ? 'AI 制图助手' : 'Chart assistant'}</h2>
      {onConversation && <button type="button" className="zx-studio-text-action" onClick={onConversation}>
        {zh ? '打开 AI 制图会话' : 'Open AI chart conversation'}</button>}
    </div>
    <form onSubmit={async event=>{
      event.preventDefault()
      if (!request.trim() || busy) return
      setSuggestion(undefined);setMessage('')
      const key = shortcuts.find(([,pattern])=>pattern.test(request))?.[0]
      const match = choices.find(component=>component.key === key)
      if (match) { setSuggestion(match);return }
      if (!onSuggest) { setMessage(zh ? '可输入具体图型，例如「改成环形图」。' : 'Try asking for a chart type, such as “use a donut chart”.');return }
      setBusy(true)
      try {
        const result = await onSuggest(JSON.stringify({request:request.trim(),fields,choices:choices.map(item=>({id:item.key,name:item.name}))}))
        const selected = choices.find(item=>item.key === result)
        if (selected) setSuggestion(selected)
        else setMessage(zh ? '暂时无法匹配图型，请补充你想比较的内容。' : 'Describe what you want to compare to get a chart suggestion.')
      } catch {
        setMessage(zh ? '助手暂时不可用，可直接从组件库选图。' : 'The assistant is unavailable. You can still choose from the library.')
      } finally { setBusy(false) }
    }}>
      <textarea aria-label={zh ? '制图要求' : 'Chart request'} placeholder={zh ? '例如，改成环形图' : 'For example, use a donut chart'}
        rows={2} maxLength={500} value={request} onChange={event=>setRequest(event.target.value)} />
      <button type="submit" className="vw-gallery-button" disabled={busy || !request.trim()}>{zh ? '发送' : 'Send'}</button>
    </form>
    {message && <p role="status">{message}</p>}
    {suggestion && <div className="zx-studio-suggestion"><span>{zh ? '建议图型' : 'Suggested type'} · {suggestion.name}</span>
      <button type="button" className="vw-gallery-button" onClick={()=>{onUse(suggestion);setSuggestion(undefined)}}>{zh ? '应用建议' : 'Apply suggestion'}</button>
    </div>}
  </section>
}
