'use strict'

const boardTemplateKey = 'zx-design-board-templates-v1'
const boardOrientations = {landscape:'横版',portrait:'纵版'}
const boardPresets = [
  {name:'业务总览', orientation:'landscape', sections:[['核心指标','three-across'],['趋势与对比','wide-left'],['明细','full-width']]},
  {name:'四图概览', orientation:'landscape', sections:[['核心图表','four-grid']]},
  {name:'六图监测', orientation:'landscape', sections:[['进度与状态','six-grid']]},
  {name:'双区对照', orientation:'landscape', sections:[['主题一','side-by-side'],['主题二','side-by-side']]},
  {name:'多部门对比', orientation:'landscape', sections:[['部门排名','full-width'],['部门明细','six-grid']]},
  {name:'趋势与细分', orientation:'landscape', sections:[['走势及变化','main-left'],['分组趋势','three-across']]},
  {name:'趋势矩阵', orientation:'landscape', sections:[['整体走势','wide-right'],['项目走势','six-grid']]},
  {name:'重点分析', orientation:'landscape', sections:[['主要发现','main-left'],['补充说明','full-width']]},
  {name:'项目进度汇报', orientation:'landscape', sections:[['项目概况','wide-left'],['任务与风险','one-three-side']]},
  {name:'指标快报', orientation:'portrait', sections:[['关键指标','side-by-side'],['主要变化','full-width']]},
  {name:'总览加专题', orientation:'portrait', sections:[['整体概况','main-top'],['专题分析','stacked']]},
  {name:'两组数据对照', orientation:'portrait', sections:[['整体差异','stacked'],['分项明细','side-by-side']]},
  {name:'结果与目标', orientation:'portrait', sections:[['结果与目标','side-by-side'],['差异分析','stacked']]},
  {name:'单项趋势', orientation:'portrait', sections:[['趋势主图','full-width'],['相关指标','stacked']]},
  {name:'前后期变化', orientation:'portrait', sections:[['变化趋势','stacked'],['前后对照','full-width']]},
  {name:'月报', orientation:'portrait', sections:[['主要指标','side-by-side'],['月度变化','main-top'],['汇总明细','full-width']]},
  {name:'多主题周报', orientation:'portrait', sections:[['本周概况','four-grid'],['下周关注','full-width'],['补充追踪','stacked']]},
  {name:'专题与明细', orientation:'portrait', sections:[['专题发现','full-width'],['分项证据','four-grid'],['记录明细','full-width']]},
]
let boardOrientation = 'landscape'
const orientationOf = plan => plan?.orientation === 'portrait' ? 'portrait' : 'landscape'
let boardPending = null
let savedBoardTemplates = []
try {
  const stored = JSON.parse(localStorage.getItem(boardTemplateKey) ?? '[]')
  if (Array.isArray(stored)) savedBoardTemplates = stored.filter(entry => entry && Array.isArray(entry.sections))
} catch { }

function boardLayout(id) {
  return id === 'full-width' ? {id,name:'通栏区块',rows:['aaaaaa']} : findGroupLayout(id)
}

function boardSection(name, layout) {
  return {id:'section-' + nextId++,name,layout:copy(layout)}
}

function boardSlot(section, area) {
  return section.id + ':' + area
}

function boardTargets(plan = state.boardPlan) {
  return plan.sections.flatMap(section => {
    if (state.board.some(item => item.slot === boardSlot(section,'all'))) return [boardSlot(section,'all')]
    return layoutAreas(section.layout).map(area => boardSlot(section,area))
  })
}

function boardTargetName(target) {
  const [id,area] = target.split(':')
  const section = state.boardPlan.sections.find(entry => entry.id === id)
  if (!section) return ''
  return section.name + (area === 'all' ? ' · 整个区块' : ' · 区域 ' + (layoutAreas(section.layout).indexOf(area) + 1))
}

function boardDiagram(layout) {
  return `<span class="board-diagram" aria-hidden="true" style="${layoutStyle(layout)}">
    ${layoutAreas(layout).map(area => `<i style="grid-area:${area}"></i>`).join('')}</span>`
}

function boardTemplateCard(template, index, action) {
  const count = template.sections.reduce((total,section) => total + layoutAreas(section.layout).length,0)
  return `<button type="button" class="board-template-card" data-act="${action}" data-value="${index}" data-orientation="${orientationOf(template)}">
    <span class="board-template-preview"><span class="board-template-sheet">${template.sections.map(section => boardDiagram(section.layout)).join('')}</span></span>
    <strong>${escape(template.name)}</strong><small>${template.sections.length} 个区块 · ${count} 个位置</small></button>`
}

function boardTemplatePage() {
  const presets = boardPresets.map((template,index) => ({
    index,orientation:template.orientation,name:template.name,sections:template.sections.map(([,id]) => ({layout:boardLayout(id)})),
  })).filter(template => template.orientation === boardOrientation)
  const saved = savedBoardTemplates.map((template,index) => ({template,index}))
    .filter(({template}) => orientationOf(template) === boardOrientation)
  return `<main class="collection board-editor">
    <header class="collection-head"><div><h1>制作看板</h1><p>先选一个模板，或用图组版式搭出自己的看板。</p></div>
      <div class="actions">
        ${button('直接进入布局编辑器','board-start-layout')}
        ${button('用图组模板快速搭建','board-quick-templates',{glyph:'group'})}
        ${button('自定义看板','board-create-template',{style:'primary',glyph:'plus'})}</div></header>
    <div class="board-orientation-switch actions" role="group" aria-label="模板方向">${Object.entries(boardOrientations).map(([id,label]) =>
      button(label,'board-template-orientation',{value:id,pressed:boardOrientation === id})).join('')}</div>
    ${saved.length ? `<section class="board-template-section" aria-label="我的看板模板"><h2>我的模板</h2>
      <div class="board-template-grid">${saved.map(({template,index})=>boardTemplateCard(template,index,'board-use-saved')).join('')}</div></section>` : ''}
    <section class="board-template-section" aria-label="看板模板"><h2>${boardOrientations[boardOrientation]}模板</h2>
      <div class="board-template-grid">${presets.map(template=>boardTemplateCard(template,template.index,'board-use-preset')).join('')}</div></section></main>`
}

function boardDraftPage() {
  const draft = state.boardDraft
  return `<main class="collection board-editor">
    <header class="collection-head"><div><h1>自定义看板</h1><p>用图组版式定义每个区块的区域布局。</p></div>
      <div class="actions">${button('返回','board-cancel-template')}${button('批量加入图组模板','board-quick-templates',{glyph:'group'})}
        ${button('添加区块','board-add-section',{style:'primary',glyph:'plus'})}</div></header>
    <div class="board-template-metadata"><label class="group-name">模板名称<input id="board-template-name" maxlength="96" value="${escape(draft.name)}"></label>
      <label class="board-balance">版式方向<select id="board-draft-orientation">${Object.entries(boardOrientations).map(([id,label]) =>
        `<option value="${id}" ${orientationOf(draft) === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div>
    ${draft.sections.length ? `<div class="board-structure" data-orientation="${orientationOf(draft)}">${draft.sections.map((section,index) =>
      `<article class="board-structure-section"><header><div><label>区块 ${index + 1}
        <input class="board-section-name" data-section="${section.id}" maxlength="64" value="${escape(section.name)}"></label>
        <small>${escape(section.layout.name)}</small></div><div class="actions">
        ${button('更换版式','board-use-section-template',{style:'ghost',value:section.id})}
        <label class="board-balance">左右宽度
          <select class="board-section-balance" data-section="${section.id}">${[[-2,'右侧更宽'],[-1,'右侧略宽'],[0,'版式原宽'],[1,'左侧略宽'],[2,'左侧更宽']]
            .map(([value,label]) => `<option value="${value}" ${(section.layout.balance ?? 0) === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
        <button type="button" class="btn ghost" data-act="board-section-up" data-value="${index}" ${index === 0 ? 'disabled' : ''}>上移</button>
        <button type="button" class="btn ghost" data-act="board-section-down" data-value="${index}" ${index === draft.sections.length - 1 ? 'disabled' : ''}>下移</button>
        ${button('移除','board-section-remove',{style:'ghost',value:section.id})}</div></header>${boardDiagram(section.layout)}</article>`
    ).join('')}</div>` : `<div class="collection-empty"><h2>添加第一个区块</h2>
      ${button('选择图组版式','board-add-section',{glyph:'plus'})}</div>`}
    <footer class="board-template-actions actions">
      <button type="button" class="btn" data-act="board-apply-saved" ${draft.sections.length ? '' : 'disabled'}>另存为我的模板</button>
      <button type="button" class="btn primary" data-act="board-apply" ${draft.sections.length ? '' : 'disabled'}>使用模板</button>
    </footer></main>`
}

function boardContentPage() {
  const targets = boardTargets()
  const layoutMode = state.boardMode === 'layout'
  const active = state.board.find(item => item.slot === state.boardTarget)
  const filled = targets.filter(slot => state.board.some(item => item.slot === slot)).length
  const sections = layoutMode ? '' : state.boardPlan.sections.map(section => {
    const whole = state.board.find(item => item.slot === boardSlot(section,'all'))
    const partial = state.board.some(item => item.sectionId === section.id && item.area !== 'all')
    const content = whole ? `<div class="board-area" data-active="${state.boardTarget === whole.slot}">
      ${button('整个区块','board-select-area',{style:'ghost board-area-label',value:whole.slot,pressed:state.boardTarget === whole.slot})}
      ${assetTile(whole,'board')}</div>`
      : `<div class="board-section-grid" style="${layoutStyle(section.layout)}">
        ${layoutAreas(section.layout).map((area,index) => {
          const slot = boardSlot(section,area)
          const item = state.board.find(entry => entry.slot === slot)
          const label = '区域 ' + (index + 1)
          const selected = slot === state.boardTarget
          return `<div class="board-area" role="region" aria-label="${label}" data-active="${selected}" style="grid-area:${area}">
            ${button(label,'board-select-area',{style:'ghost board-area-label',value:slot,pressed:selected})}
            ${item ? assetTile(item,'board') : `<div class="board-area-empty">
              ${button('选已有图','board-pick-chart',{style:'ghost',value:slot})}
              ${button('选已有图组','board-pick-group',{style:'ghost',value:slot})}</div>`}</div>`
        }).join('')}</div>`
    return `<section class="board-section" aria-label="${escape(section.name)}"><header>
      <div><h2>${escape(section.name)}</h2><p>${escape(section.layout.name)}</p></div>
      <div class="actions board-ui">${whole ? '' : button('套用图组模板','board-use-section-template',{style:'ghost',value:section.id})}
      ${partial ? '' : button(whole ? '更换整组' : '整块填入图组','board-pick-group',{style:'ghost',glyph:'group',value:boardSlot(section,'all')})}</div>
      </header>${content}</section>`
  }).join('')
  const orientation = orientationOf(state.boardPlan)
  return `<main class="collection board-editor" data-orientation="${orientation}">
    <header class="collection-head"><div><h1>制作看板</h1><p>${boardOrientations[orientation]} · ${escape(state.boardPlan.name)} · 已填 ${filled}/${targets.length} 个位置</p></div>
      <div class="actions board-ui">${button('调整模板','board-edit-template',{glyph:'group'})}
        ${button('预览整体','board-preview')}
        ${button('打印或保存 PDF','board-print',{glyph:'export'})}
        <button type="button" class="btn primary" data-act="board-save" ${filled === targets.length ? '' : 'disabled'}>${icon('save')}保存看板</button></div></header>
    <div class="board-template-metadata board-ui"><label class="group-name">看板名称<input id="board-title" maxlength="96" value="${escape(state.boardTitle)}"></label>
      <div class="board-orientation-switch actions board-mode-switch" role="group" aria-label="看板制作方式">
        ${button('快速添加','board-mode',{value:'quick',pressed:!layoutMode})}
        ${button('布局编辑器','board-mode',{value:'layout',pressed:layoutMode})}</div></div>
    ${layoutMode ? boardLayoutEditor() : `<section class="studio-library group-library board-ui" aria-labelledby="board-library-title">
      <header><div><h2 id="board-library-title">组件库</h2><p role="status">当前编辑 ${escape(boardTargetName(state.boardTarget))}</p></div>
      <div class="actions">${button('从我的数图选图','board-pick-chart',{glyph:'library',value:state.boardTarget})}
        ${button('从我的数图选图组','board-pick-group',{glyph:'group',value:state.boardTarget})}</div></header>
      ${state.boardTarget.endsWith(':all') ? '<p>整块区域已使用图组。可更换图组，或移除后逐区填充。</p>'
        : componentCards(active?.kind === 'chart' ? active : undefined,'board-component')}
    </section>
    <div class="board-stage" data-orientation="${orientation}">${sections}</div>`}</main>`
}

function boardPage() {
  if (state.boardDraft) return boardDraftPage()
  return state.boardPlan ? boardContentPage() : boardTemplatePage()
}

function boardDialog(kind, value) {
  if (kind === 'board-canvas-size') return boardCanvasSizeDialog()
  if (kind === 'board-preview') {
    const candidate = boardPending?.item
    const slot = boardPending?.slot
    const items = candidate ? [...state.board.filter(item => item.slot !== slot),candidate] : state.board
    return {title:'整体预览',content:`<div class="board-overall-preview">
      <header><h3>${escape(state.boardTitle || state.boardPlan.name)}</h3>
        ${candidate ? `<p>正在试放「${escape(candidate.title)}」 · ${escape(boardTargetName(slot))}</p>` : ''}</header>
      ${renderLayoutSurface(boardLayoutModel(items),{previewSlot:slot})}
      ${candidate ? `<div class="actions board-template-actions">
        ${button('返回选择','board-preview-back')}
        ${button('确认添加','board-preview-confirm',{style:'primary'})}</div>` : ''}</div>`}
  }
  if (kind === 'board-quick-templates') {
    const choices = layouts => layouts.map(layout => `<label class="board-layout-check">
      <input type="checkbox" name="layout" value="${layout.id}">
      ${boardDiagram(layout)}<span>${escape(layout.name)}</span></label>`).join('')
    return {
      title:'用图组模板快速搭建',
      content:`<form id="board-quick-layout-form"><p>${boardOrientations[state.boardDraft ? orientationOf(state.boardDraft) : boardOrientation]} · 每选一个图组模板，就添加一个独立区块。</p>
        ${customTemplates.length ? `<h3 class="chart-style-heading">我的图组模板</h3><div class="board-layout-options">${choices(customTemplates)}</div>` : ''}
        <div class="board-layout-options">${choices(groupLayouts)}</div>
        <p class="chart-save-error" role="alert"></p><div class="actions board-template-actions">
          <span class="board-quick-count" id="board-quick-count" role="status">已选 0 个区块</span>
          ${button('取消','close',{style:'ghost'})}
          <button type="submit" class="btn primary">${state.boardDraft ? '加入看板模板' : '开始填充'}</button></div></form>`,
    }
  }
  if (kind === 'board-use-section-template') {
    const plan = state.boardDraft ?? state.boardPlan
    const section = plan.sections.find(entry => entry.id === value)
    const layouts = [boardLayout('full-width'),...groupLayouts,...customTemplates]
    return {
      title:'为区块套用图组模板',
      content:`<p>${escape(section.name)} · ${escape(section.layout.name)}</p><div class="board-layout-options">
        ${layouts.map(layout => `<button type="button" class="group-template" data-act="board-replace-section-layout"
          data-value="${section.id}|${layout.id}" aria-pressed="${section.layout.id === layout.id}">
          ${boardDiagram(layout)}<strong>${escape(layout.name)}</strong></button>`).join('')}</div>
        <p class="chart-save-error" role="alert"></p>`,
    }
  }
  if (kind === 'board-add-section') {
    const layouts = [boardLayout('full-width'),...groupLayouts,...customTemplates]
    const groups = state.assets.filter(asset => asset.kind === 'group')
    return {
      title:'选择区块版式',
      content:`<div class="board-layout-options">${layouts.map(layout =>
        `<button type="button" class="group-template" data-act="board-add-layout" data-value="${layout.id}">
          ${boardDiagram(layout)}<strong>${escape(layout.name)}</strong></button>`).join('')}</div>
        ${groups.length ? '<h3 class="chart-style-heading">从已有图组取版式</h3>' + groups.map(group => sourceRow(
          group.title,'只使用这组图的版式','board-add-group-layout',group.id,'group')).join('') : ''}`,
    }
  }
  if (kind === 'board-component-data') {
    const [slot,type] = value.split('|')
    return {title:'为看板区域选择数据',content:`<p>${escape(boardTargetName(slot))} · ${typeNames[type]}</p>`
      + Object.entries(sources).filter(([,source]) => source.types.includes(type)).map(([key,source]) =>
        boardPickerRow(source.name,source.grain + ' · 合成样例','board-fill-component',slot + '|' + key + '|' + type,
          'source','board-preview-component')).join('')}
  }
  const group = kind === 'board-pick-group'
  const items = state.assets.filter(asset => asset.kind === (group ? 'group' : 'chart'))
  return {title:group ? '从我的数图选图组' : '从我的数图选图',
    content:`<p>${escape(boardTargetName(value))}</p>` + (items.length ? items.map(item => boardPickerRow(item.title,
      group ? item.items.length + ' 张图' : sources[item.source].name,'board-fill-saved',value + '|' + item.id,
      group ? 'group' : item.type,'board-preview-saved')).join('') : `<p>暂无已保存的${group ? '图组' : '图'}。</p>`)}
}

function boardPickerRow(title, description, action, value, glyph, previewAction) {
  return `<div class="board-picker-row">${sourceRow(title,description,action,value,glyph)}
    ${button('预览',previewAction,{value,title:'预览 ' + title})}</div>`
}

function boardItemForSlot(slot, item) {
  const [sectionId,area] = slot.split(':')
  return {...copy(item),sectionId,area,slot}
}

function previewBoardItem(slot,item,from,value) {
  if (!item) return
  boardPending = {slot,item:boardItemForSlot(slot,item),from,value}
  openDialog('board-preview')
}

function boardChartFromSelection(source,type) {
  return {kind:'chart',title:suggestedTitle(sources[source],type),source,type,palette:'blue',views:[]}
}
function setBoardTarget(slot = boardTargets().find(target => !state.board.some(item => item.slot === target)) ?? boardTargets()[0]) {
  state.boardTarget = slot
}

function boardItemsForPlan(plan) {
  if (!state.boardPlan) return state.board
  const result = []
  for (const next of plan.sections) {
    const previous = state.boardPlan.sections.find(section => section.id === next.id)
    const items = state.board.filter(item => item.sectionId === next.id)
    const previousAreas = previous ? layoutAreas(previous.layout) : []
    const newAreas = layoutAreas(next.layout)
    if (previousAreas.join('|') === newAreas.join('|') || items.some(item => item.area === 'all')) {
      result.push(...items)
      continue
    }
    if (items.length > newAreas.length) return null
    const ordered = previousAreas.map(area => items.find(item => item.area === area)).filter(Boolean)
    result.push(...ordered.map((item,index) => ({...item,area:newAreas[index],slot:boardSlot(next,newAreas[index])})))
  }
  return result.length === state.board.length ? result : null
}

function applyBoardPlan(plan, items = boardItemsForPlan(plan)) {
  if (!items) return false
  if (state.board.some(item => !items.includes(item))) groupSelections.clear()
  state.board = items
  const orientation = orientationOf(plan)
  state.boardPlan = {...copy(plan),orientation}
  boardOrientation = orientation
  state.boardDraft = null
  state.boardTitle ||= plan.name
  setBoardTarget()
  closeDialog()
  render()
  return true
}

function applyBoardDraft(saveTemplate) {
  const plan = state.boardDraft
  if (!plan.name.trim() || plan.sections.some(section => !section.name.trim())) {
    notify('请填写模板和各区块的名称。')
    return
  }
  plan.name = plan.name.trim()
  const items = boardItemsForPlan(plan)
  if (!items) { notify('版式的位置少于已填内容。请保留足够的区域。'); return }
  if (saveTemplate) {
    const next = [copy(plan),...savedBoardTemplates]
    try { localStorage.setItem(boardTemplateKey,JSON.stringify(next)) }
    catch { notify('无法写入模板库，可以先使用这个模板。'); return }
    savedBoardTemplates = next
  }
  applyBoardPlan(plan,items)
  if (saveTemplate) notify('已加入我的看板模板')
}

function applyQuickBoardLayouts(form) {
  const layouts = new FormData(form).getAll('layout').map(boardLayout).filter(Boolean)
  if (!layouts.length) {
    form.querySelector('[role=alert]').textContent = '请选择至少一个图组模板。'
    return
  }
  const sections = layouts.map(layout => boardSection(layout.name,layout))
  if (state.boardDraft) {
    state.boardDraft.sections.push(...sections)
    closeDialog()
    render()
  } else applyBoardPlan({name:'图组组合看板',orientation:boardOrientation,sections})
}

function replaceBoardSectionLayout(value) {
  const [sectionId,layoutId] = value.split('|')
  const plan = copy(state.boardDraft ?? state.boardPlan)
  const section = plan.sections.find(entry => entry.id === sectionId)
  section.layout = copy(boardLayout(layoutId))
  if (!boardItemsForPlan(plan)) {
    document.querySelector('#dialog [role=alert]').textContent = '这个版式的区域不足。请改选区域更多的模板，或先移除部分内容。'
    return
  }
  if (state.boardDraft) {
    state.boardDraft = plan
    closeDialog()
    render()
  } else applyBoardPlan(plan)
}

function fillBoardSlot(slot, item) {
  const [sectionId,area] = slot.split(':')
  const section = state.boardPlan.sections.find(entry => entry.id === sectionId)
  if (!section || !item) return
  if (area === 'all' && state.board.some(entry => entry.sectionId === sectionId && entry.area !== 'all')) {
    notify('请先清空这个区块，再整块填入图组。')
    return
  }
  groupSelections.delete('board-' + slot)
  state.board = [...state.board.filter(entry => entry.slot !== slot),boardItemForSlot(slot,item)]
  setBoardTarget()
  closeDialog()
  render()
}

function handleBoardAction(action,value) {
  switch (action) {
    case 'board-start-layout':
      state.boardMode = 'layout'
      applyBoardPlan({name:'自定义看板',orientation:boardOrientation,sections:[boardSection('主图区',boardLayout('full-width'))]})
      break
    case 'board-mode':
      Object.assign(state,{boardMode:value,boardGroupFocus:'',boardGroupTarget:''})
      render()
      break
    case 'board-preview':
      boardPending = null
      openDialog(action)
      break
    case 'board-canvas-size':
      openDialog(action)
      break
    case 'board-print':
      printBoardLayout()
      break
    case 'board-layout-select':
      if (state.boardGroupFocus) state.boardGroupTarget = value
      else setBoardTarget(value)
      render()
      break
    case 'board-layout-enter-group': {
      const group = state.board.find(item => item.slot === value && item.kind === 'group')
      if (!group) break
      Object.assign(state,{boardGroupFocus:group.slot,boardGroupTarget:group.items[0].slot})
      render()
      break
    }
    case 'board-layout-exit-group':
      Object.assign(state,{boardGroupFocus:'',boardGroupTarget:''})
      render()
      break
    case 'board-layout-lock': {
      const {selected} = currentBoardEditor()
      setBoardFrame(selected.slot,{...selected.frame,locked:!selected.frame.locked})
      break
    }
    case 'board-layout-undo':
      undoBoardLayout()
      break
    case 'board-template-orientation':
      boardOrientation = value
      render()
      document.querySelector('.board-orientation-switch [aria-pressed=true]')?.focus({preventScroll:true})
      break
    case 'board-create-template':
      state.boardDraft = {name:'自定义看板',orientation:boardOrientation,sections:[]}
      render()
      break
    case 'board-edit-template':
      state.boardDraft = copy(state.boardPlan)
      render()
      break
    case 'board-cancel-template':
      state.boardDraft = null
      render()
      break
    case 'board-use-preset': {
      const preset = boardPresets[Number(value)]
      applyBoardPlan({name:preset.name,orientation:preset.orientation,sections:preset.sections.map(([name,id]) => boardSection(name,boardLayout(id)))})
      break
    }
    case 'board-use-saved':
      applyBoardPlan(savedBoardTemplates[Number(value)])
      break
    case 'board-add-section': case 'board-pick-chart': case 'board-pick-group':
    case 'board-quick-templates': case 'board-use-section-template':
      openDialog(action,value)
      break
    case 'board-replace-section-layout':
      replaceBoardSectionLayout(value)
      break
    case 'board-add-layout': case 'board-add-group-layout': {
      const group = action === 'board-add-group-layout' ? state.assets.find(asset => asset.id === value) : null
      const layout = group ? group.layoutSpec ?? findGroupLayout(group.layoutId,group.items.length)
        ?? findGroupLayout('legacy',group.items.length) : boardLayout(value)
      const sections = state.boardDraft.sections
      sections.push(boardSection(group?.title ?? '区块 ' + (sections.length + 1),layout))
      closeDialog()
      render()
      break
    }
    case 'board-section-up': case 'board-section-down': {
      const index = Number(value)
      const other = action === 'board-section-up' ? index - 1 : index + 1
      const sections = state.boardDraft.sections
      if (sections[other]) [sections[index],sections[other]] = [sections[other],sections[index]]
      render()
      break
    }
    case 'board-section-remove':
      if (state.board.some(item => item.sectionId === value)) {
        notify('请先返回看板清空这个区块，再移除它。')
        break
      }
      state.boardDraft.sections = state.boardDraft.sections.filter(section => section.id !== value)
      render()
      break
    case 'board-apply': case 'board-apply-saved':
      applyBoardDraft(action === 'board-apply-saved')
      break
    case 'board-select-area':
      setBoardTarget(value)
      render()
      document.querySelector('.board-area[data-active=true] [data-act=board-select-area]')?.focus({preventScroll:true})
      break
    case 'board-component': {
      const slot = state.boardTarget
      const active = state.board.find(item => item.slot === slot)
      if (active?.kind === 'chart' && sources[active.source].types.includes(value)) {
        const source = sources[active.source]
        const title = active.title === suggestedTitle(source,active.type) ? suggestedTitle(source,value) : active.title
        fillBoardSlot(slot,{...active,type:value,title,appearance:active.type === value ? active.appearance : 'plain'})
      } else openDialog('board-component-data',slot + '|' + value)
      break
    }
    case 'board-fill-component': {
      const [slot,source,type] = value.split('|')
      fillBoardSlot(slot,boardChartFromSelection(source,type))
      break
    }
    case 'board-preview-component': {
      const [slot,source,type] = value.split('|')
      previewBoardItem(slot,boardChartFromSelection(source,type),'board-component-data',slot + '|' + type)
      break
    }
    case 'board-preview-saved': {
      const [slot,id] = value.split('|')
      const item = state.assets.find(asset => asset.id === id)
      previewBoardItem(slot,item,item?.kind === 'group' ? 'board-pick-group' : 'board-pick-chart',slot)
      break
    }
    case 'board-preview-back':
      openDialog(boardPending.from,boardPending.value)
      boardPending = null
      break
    case 'board-preview-confirm':
      fillBoardSlot(boardPending.slot,boardPending.item)
      boardPending = null
      break
    case 'board-fill-saved': {
      const [slot,id] = value.split('|')
      fillBoardSlot(slot,state.assets.find(asset => asset.id === id))
      break
    }
    case 'board-save': {
      if (!boardTargets().every(slot => state.board.some(item => item.slot === slot))) {
        notify('请先填满看板的所有位置。')
        break
      }
      const id = state.collectionId || 'board-' + nextId++
      const title = state.boardTitle.trim() || state.boardPlan.name
      if (!saveAsset({id,kind:'board',title,plan:copy(state.boardPlan),items:copy(state.board)})) break
      Object.assign(state,{collectionId:id,boardTitle:title,library:'board',assetQuery:''})
      render()
      notify('已保存到「我的数图」')
      break
    }
  }
}
