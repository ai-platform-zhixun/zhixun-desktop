'use strict'

const boardFrameMinimum = {width:144,height:112}
const boardLayoutUndo = []
let boardDrag = null

function frameGrid(layout, bounds, gap) {
  const rows = layout.rows.map(row => [...row])
  const balance = Number(layout.balance) || 0
  const weights = [1,1,1,-1,-1,-1].map(side => 1 + side * balance / 5)
  const unit = (bounds.width - gap * 5) / 6
  const rowHeight = (bounds.height - gap * (rows.length - 1)) / rows.length
  return layoutAreas(layout).map(area => {
    const cells = rows.flatMap((row,y) => row.flatMap((key,x) => key === area ? [{x,y}] : []))
    const xs = cells.map(cell => cell.x)
    const ys = cells.map(cell => cell.y)
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys)
    return [area,{
      x:bounds.x + weights.slice(0,left).reduce((sum,weight) => sum + weight * unit + gap,0),
      y:bounds.y + top * (rowHeight + gap),
      width:weights.slice(left,right + 1).reduce((sum,weight) => sum + weight * unit,0) + (right - left) * gap,
      height:(bottom - top + 1) * rowHeight + (bottom - top) * gap,
    }]
  })
}

function layoutCanvasSize(plan) {
  const defaults = orientationOf(plan) === 'portrait' ? {width:1080,height:1920} : {width:1920,height:1080}
  return {...defaults,heightMode:'fixed',...plan.canvas}
}

function canvasFrameBounds(frame, size, floor = boardFrameMinimum) {
  const bound = (value, minimum, maximum) => Math.max(minimum,Math.min(maximum,Math.round(value)))
  const width = bound(frame.width,floor.width,size.width)
  const height = bound(frame.height,floor.height,size.heightMode === 'auto' ? 6000 : size.height)
  return {
    ...frame,width,height,x:bound(frame.x,0,size.width - width),
    y:bound(frame.y,0,size.heightMode === 'auto' ? 12000 - height : size.height - height),
  }
}

function boardLayoutModel(items = state.board) {
  const plan = state.boardPlan
  const size = layoutCanvasSize(plan)
  const rows = plan.sections.reduce((sum,section) => sum + section.layout.rows.length,0)
  const gap = 24
  const pad = 24
  const rowHeight = (size.height - pad * 2 - (rows - 1) * gap) / Math.max(rows,1)
  let y = pad
  const frames = []
  for (const section of plan.sections) {
    const slots = items.filter(item => item.sectionId === section.id)
    const whole = slots.find(item => item.area === 'all')
    const height = section.layout.rows.length * rowHeight + (section.layout.rows.length - 1) * gap
    const bounds = {x:pad,y,width:size.width - pad * 2,height}
    const defaults = whole ? [['all',bounds]] : frameGrid(section.layout,bounds,gap)
    for (const [area,frame] of defaults) {
      const slot = boardSlot(section,area)
      const item = slots.find(entry => entry.slot === slot)
      const name = item?.title ?? boardTargetName(slot)
      frames.push({slot,item,name,frame:canvasFrameBounds(plan.frames?.[slot] ?? frame,size,plan.frames?.[slot] ? boardFrameMinimum : {width:1,height:1})})
    }
    y += height + gap
  }
  const height = size.heightMode === 'auto' ? Math.max(size.height,...frames.map(({frame}) => frame.y + frame.height + pad)) : size.height
  return {size:{...size,height},frames}
}

function innerGroupLayoutModel(item) {
  const layout = item.layoutSpec ?? findGroupLayout(item.layoutId,item.items.length) ?? findGroupLayout('legacy',item.items.length)
  const size = {width:1200,height:Math.max(720,layout.rows.length * 160),heightMode:'fixed'}
  const context = registerGroup('board-' + item.slot,item.items,item.links)
  const defaults = frameGrid(layout,{x:12,y:12,width:size.width - 24,height:size.height - 24},12)
  const frames = defaults.map(([slot,frame],index) => {
    const chart = item.items.find(chart => chart.slot === slot) ?? item.items[index]
    return {slot:chart.slot,item:chart,name:chart.title,frame:canvasFrameBounds(item.boardFrames?.[chart.slot] ?? frame,size)}
  })
  return {size,frames,context}
}

function frameCss(frame, size) {
  return `--frame-x:${frame.x/size.width*100}%;--frame-y:${frame.y/size.height*100}%;
    --frame-width:${frame.width/size.width*100}%;--frame-height:${frame.height/size.height*100}%`
}

function renderLayoutSurface(model,{editing = false,previewSlot = '',target = '',showScale = true} = {}) {
  const content = model.frames.map(({slot,item,name,frame}) => {
    const selected = slot === target
    return `<article class="board-frame" data-frame="${escape(slot)}" data-selected="${selected}" data-preview-slot="${slot === previewSlot}"
      data-locked="${Boolean(frame.locked)}" style="${frameCss(frame,model.size)}">
      ${editing ? `<button type="button" class="board-frame-handle" data-act="board-layout-select" data-drag="move" data-value="${escape(slot)}"
        aria-pressed="${selected}">${escape(name)}</button>` : ''}
      <div class="board-frame-content">${item ? model.context ? `${editing ? '' : `<h3>${escape(name)}</h3>`}${renderGroupChart(item,model.context)}`
        : assetTile(item,'board') : `<div class="board-frame-empty">${escape(name)} · 待填内容</div>`}</div>
      ${editing && selected && !frame.locked ? '<button type="button" class="board-frame-resize" data-drag="resize" aria-label="拖拽调整尺寸"></button>' : ''}</article>`
  }).join('')
  return `<div class="board-layout-viewport">${showScale ? `<p class="board-layout-size">${model.size.width} × ${model.size.height} px</p>` : ''}
    <div class="board-layout-surface" data-editing="${editing}" style="aspect-ratio:${model.size.width}/${model.size.height};--canvas-width:${model.size.width}px;--canvas-ratio:${model.size.width/model.size.height}">
      ${content}</div></div>`
}

function renderEmbeddedGroupLayout(item) {
  const model = innerGroupLayoutModel(item)
  return groupLinkStatus(model.context) + renderLayoutSurface(model,{showScale:false})
}

function currentBoardEditor() {
  const group = state.board.find(item => item.slot === state.boardGroupFocus && item.kind === 'group')
  const model = group ? innerGroupLayoutModel(group) : boardLayoutModel()
  const target = group ? state.boardGroupTarget : state.boardTarget
  const selected = model.frames.find(item => item.slot === target) ?? model.frames[0]
  return {model,selected,group}
}

function boardLayoutEditor() {
  const {model,selected,group} = currentBoardEditor()
  const frame = selected.frame
  return `<div class="board-layout-workspace">
    <section class="board-layout-workarea" aria-label="拖拽画布">
      <div class="actions board-layout-tools">${group ? button('返回看板布局','board-layout-exit-group',{style:'ghost'}) : ''}
        ${group ? '' : button('画布尺寸','board-canvas-size')}
        <button type="button" class="btn" data-act="board-layout-undo" ${boardLayoutUndo.length ? '' : 'disabled'}>撤销</button>
        <small>拖区域顶部移动，拖右下角调整大小。</small></div>
      ${renderLayoutSurface(model,{editing:true,target:selected.slot})}</section>
    <aside class="board-layout-properties" aria-label="区域属性"><h2>${escape(selected.name)}</h2>
      <form id="board-frame-form"><div class="board-frame-fields">
        ${[['x','横向位置'],['y','纵向位置'],['width','宽度'],['height','高度']].map(([key,label]) =>
          `<label>${label}<input name="${key}" type="number" min="${boardFrameMinimum[key] ?? 0}" max="12000"
            value="${Math.round(frame[key])}" ${frame.locked ? 'disabled' : ''} required></label>`).join('')}</div>
        <button type="submit" class="btn" ${frame.locked ? 'disabled' : ''}>应用位置与尺寸</button></form>
      <div class="actions">${button(frame.locked ? '解锁区域' : '锁定区域','board-layout-lock',{style:'ghost'})}
        ${!group && selected.item?.kind === 'group' ? button('编辑图组内部','board-layout-enter-group',{style:'ghost',value:selected.slot}) : ''}</div>
    </aside></div>`
}

function boardCanvasSizeDialog() {
  const size = layoutCanvasSize(state.boardPlan)
  return {title:'看板尺寸',content:`<form id="board-canvas-size-form" class="chart-save-form">
    <div class="board-frame-fields"><label>宽度（px）<input name="width" type="number" min="480" max="4096" required value="${size.width}"></label>
    <label>高度（px）<input name="height" type="number" min="480" max="6000" required value="${size.height}"></label></div>
    <label>高度模式<select name="heightMode"><option value="fixed" ${size.heightMode === 'fixed' ? 'selected' : ''}>固定高度</option>
      <option value="auto" ${size.heightMode === 'auto' ? 'selected' : ''}>随内容延伸</option></select></label>
    <div class="actions">${button('取消','close',{style:'ghost'})}<button type="submit" class="btn primary">应用尺寸</button></div></form>`}
}

function rememberBoardLayout() {
  boardLayoutUndo.push(copy({
    canvas:state.boardPlan.canvas,frames:state.boardPlan.frames,
    groups:Object.fromEntries(state.board.filter(item => item.kind === 'group').map(item => [item.slot,{frames:item.boardFrames}])),
  }))
  if (boardLayoutUndo.length > 24) boardLayoutUndo.shift()
}

function undoBoardLayout() {
  const previous = boardLayoutUndo.pop()
  if (!previous) return
  Object.assign(state.boardPlan,{canvas:previous.canvas,frames:previous.frames})
  for (const item of state.board) {
    if (item.kind === 'group' && Object.hasOwn(previous.groups,item.slot)) item.boardFrames = previous.groups[item.slot].frames
  }
  render()
}

function setBoardFrame(slot, frame) {
  const {model,group} = currentBoardEditor()
  const bounded = canvasFrameBounds(frame,model.size)
  rememberBoardLayout()
  if (group) group.boardFrames = {...group.boardFrames,[slot]:bounded}
  else state.boardPlan.frames = {...state.boardPlan.frames,[slot]:bounded}
  render()
}

function commitBoardFrameForm(form) {
  const {selected} = currentBoardEditor()
  if (selected.frame.locked) return
  const numbers = Object.fromEntries([...new FormData(form)].map(([field,value]) => [field,Number(value)]))
  setBoardFrame(selected.slot,{...selected.frame,...numbers})
}

function applyBoardCanvasSize(form) {
  const data = new FormData(form)
  rememberBoardLayout()
  const previous = layoutCanvasSize(state.boardPlan)
  const canvas = {width:Number(data.get('width')),height:Number(data.get('height')),heightMode:data.get('heightMode')}
  const widthRatio = canvas.width/previous.width
  const heightRatio = canvas.height/previous.height
  const frames = Object.entries(state.boardPlan.frames ?? {}).map(([slot,frame]) => [slot,canvasFrameBounds({
    ...frame,x:frame.x*widthRatio,y:frame.y*heightRatio,width:frame.width*widthRatio,height:frame.height*heightRatio,
  },canvas)])
  Object.assign(state.boardPlan,{canvas,frames:Object.fromEntries(frames)})
  closeDialog()
  render()
}

function printBoardLayout() {
  const saved = {boardMode:state.boardMode,boardGroupFocus:state.boardGroupFocus,boardGroupTarget:state.boardGroupTarget}
  Object.assign(state,{boardMode:'layout',boardGroupFocus:'',boardGroupTarget:''})
  render()
  requestAnimationFrame(() => {
    drawCharts()
    try { window.print() }
    finally { Object.assign(state,saved); render() }
  })
}

function beginBoardDrag(event) {
  const handle = event.target.closest('[data-drag]')
  if (!handle || state.boardMode !== 'layout' || event.button !== 0) return
  const element = handle.closest('.board-frame')
  const {model} = currentBoardEditor()
  const slot = element.dataset.frame
  const original = model.frames.find(entry => entry.slot === slot).frame
  if (original.locked) return
  if (state.boardGroupFocus) state.boardGroupTarget = slot
  else state.boardTarget = slot
  const canvas = element.closest('.board-layout-surface').getBoundingClientRect()
  boardDrag = {id:event.pointerId,mode:handle.dataset.drag,slot,original,frame:original,element,handle,
    startX:event.clientX,startY:event.clientY,size:model.size,scaleX:model.size.width/canvas.width,scaleY:model.size.height/canvas.height,
    neighbors:model.frames.filter(entry => entry.slot !== slot).map(entry => entry.frame)}
  handle.setPointerCapture(event.pointerId)
}

function moveBoardDrag(event) {
  if (!boardDrag || event.pointerId !== boardDrag.id) return
  const drag = boardDrag
  const snap = (value,edges) => {
    if (event.altKey) return Math.round(value)
    const edge = edges.reduce((closest,candidate) =>
      Math.abs(candidate - value) < Math.abs(closest - value) ? candidate : closest,value + 13)
    return Math.abs(edge - value) <= 12 ? Math.round(edge) : Math.round(value/8)*8
  }
  const dx = (event.clientX - drag.startX)*drag.scaleX
  const dy = (event.clientY - drag.startY)*drag.scaleY
  if (Math.abs(dx) + Math.abs(dy) < 3 && drag.frame === drag.original) return
  const xEdges = drag.neighbors.flatMap(frame => [frame.x,frame.x + frame.width])
  const yEdges = drag.neighbors.flatMap(frame => [frame.y,frame.y + frame.height])
  const original = drag.original
  const frame = drag.mode === 'resize'
    ? {...original,width:Math.min(snap(original.x + original.width + dx,xEdges) - original.x,drag.size.width - original.x),
      height:Math.min(snap(original.y + original.height + dy,yEdges) - original.y,drag.size.heightMode === 'auto' ? 6000 : drag.size.height - original.y)}
    : {...original,x:snap(original.x + dx,[...xEdges,...xEdges.map(edge => edge - original.width)]),
      y:snap(original.y + dy,[...yEdges,...yEdges.map(edge => edge - original.height)])}
  drag.frame = canvasFrameBounds(frame,drag.size)
  drag.element.setAttribute('style',frameCss(drag.frame,drag.size))
}

function endBoardDrag(event) {
  if (!boardDrag || event.pointerId !== boardDrag.id) return
  const drag = boardDrag
  boardDrag = null
  if (drag.frame !== drag.original && event.type !== 'pointercancel') {
    setBoardFrame(drag.slot,drag.frame)
  } else if (event.type === 'pointercancel') {
    drag.element.setAttribute('style',frameCss(drag.original,drag.size))
  }
}

document.addEventListener('pointerdown',beginBoardDrag)
document.addEventListener('pointermove',moveBoardDrag)
document.addEventListener('pointerup',endBoardDrag)
document.addEventListener('pointercancel',endBoardDrag)
document.addEventListener('dblclick',event => {
  const slot = event.target.closest('.board-frame[data-frame]')?.dataset.frame
  if (slot && state.page === 'board' && state.boardMode === 'layout' && !state.boardGroupFocus) {
    handleBoardAction('board-layout-enter-group',slot)
  }
})
