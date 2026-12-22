import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import type { StudioPlan, WorkbenchDoc } from '../../shared/types'
import type { Lang } from '../i18n'
import { WorkbenchPage } from '../runtime/WorkbenchPage'

export function StudioStage({ doc, plan, selected, lang, onSlot, onReuse, fitChart }: {
  doc: WorkbenchDoc; plan: StudioPlan; selected?: string; lang: Lang; onSlot?: (id: string) => void
  onReuse?: (id: string) => void; fitChart?: boolean
}): ReactElement {
  const viewport = useRef<HTMLDivElement>(null)
  const [width,setWidth] = useState(1)
  useEffect(() => {
    const node = viewport.current
    if (!node) return
    const resize = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    resize.observe(node)
    return () => resize.disconnect()
  }, [])
  const scale = Math.min(width / plan.width, 1)
  const page = doc.pages[0]
  const frameWidth = fitChart ? Math.max(1,Math.min(width,plan.width)) : plan.width
  const contentHeight = Math.max(plan.height,...page.blocks.map(block => block.y + (block.height ?? 0)))
  const visibleHeight = plan.heightMode === 'fixed' ? plan.height : contentHeight
  const frameHeight = fitChart ? Math.max(260,Math.round(visibleHeight * scale)) : visibleHeight
  const displayScale = fitChart ? 1 : scale
  const chartPage = fitChart ? {...page,blocks:page.blocks.map(block=>({ ...block,x:12,y:12,
    width:Math.max(1,frameWidth-24),height:frameHeight-24 }))} : page
  const overflows = page.blocks.some(block => block.x < 0 || block.y < 0 || block.x + (block.width ?? 0) > plan.width) || visibleHeight < contentHeight
  return <div ref={viewport} className="zx-studio-viewport" data-orientation={plan.orientation}>
    {overflows && <p className="zx-studio-overflow" role="status">{lang === 'zh'
      ? '有组件超出画布边界。可在布局编辑器中移回，或增大画布。'
      : 'Some components extend past the canvas. Move them inside the layout or increase the canvas size.'}</p>}
    <div className="zx-studio-stage-frame" style={{width:frameWidth * displayScale,height:frameHeight * displayScale}}>
      <div className="zx-studio-stage" style={{width:frameWidth,height:frameHeight,transform:`scale(${displayScale})`}}>
        <WorkbenchPage doc={doc} page={chartPage} lang={lang} fixedFrame={{width:frameWidth,height:frameHeight}} />
      </div>
      {plan.slots.map((slot,index) => {
        const blocks = page.blocks.filter(block => block.studioSlot === slot.id)
        const positioned = blocks.length === 1 ? blocks[0] : slot
        const label = lang === 'zh' ? `区域 ${index + 1}` : `Region ${index + 1}`
        if (fitChart && !blocks.length) return <div key={slot.id} className="zx-studio-chart-placeholder">
          {lang === 'zh' ? '选择数据后预览图表' : 'Choose data to preview a chart'}</div>
        const frame = blocks.length ? {top:positioned.y * scale + 4, right:(plan.width - positioned.x - (positioned.width ?? slot.width)) * scale + 4}
          : {top:slot.y * scale,left:slot.x * scale,width:slot.width * scale,height:slot.height * scale}
        if (onSlot && onReuse && !blocks.length) return <div key={slot.id} className="zx-studio-slot zx-studio-empty-slot" style={frame}>
          <button type="button" className="vw-gallery-button" aria-pressed={selected === slot.id} onClick={()=>onSlot(slot.id)}>
            {`${label} · ${lang === 'zh' ? '选组件' : 'Choose component'}`}</button>
          <button type="button" className="zx-studio-text-action" onClick={()=>onReuse(slot.id)}>
            {lang === 'zh' ? '选已有图' : 'Use saved work'}</button>
        </div>
        return onSlot ? <button key={slot.id} type="button" className="zx-studio-slot" style={frame}
          data-filled={blocks.length > 0} aria-pressed={selected === slot.id} onClick={() => onSlot(slot.id)}>
          {blocks.length ? label : lang === 'zh' ? `${label} · 添加内容` : `${label} · Add content`}
        </button> : !blocks.length && <div key={slot.id} className="zx-studio-slot" data-filled={false} style={frame}>
          {plan.kind === 'chart' ? (lang === 'zh' ? '选择数据后在这里预览' : 'Choose data to preview your chart')
            : (lang === 'zh' ? `${label} · 待填充` : `${label} · Empty`)}
        </div>
      })}
    </div>
  </div>
}
