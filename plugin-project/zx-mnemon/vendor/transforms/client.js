import { replaceOne } from '../../scripts/replace-one.mjs'

export function memoryStatusTone(status, loading, error, notice, layers = [], storageAreas = []) {
  if (error != null || notice?.tone === 'error') return 'error'
  if (status == null && loading) return 'ongoing'
  if (status?.healthy !== true || status.memorySystem?.serving !== true) return 'error'
  if (notice != null || layers.some(layer => layer.state !== 'on') ||
      storageAreas.some(area => area.status === 'invalid' || area.issue != null)) return 'warning'
  return 'done'
}

export function memoryLayerState(enabled, running, serving, storageIssue = false) {
  if (!enabled) return 'off'
  if (!serving) return 'memory-off'
  if (!running) return 'stopped'
  return storageIssue ? 'storage-fault' : 'on'
}

export function memoryStorageAreas(catalog) {
  const local = catalog?.scopes.find(scope => scope.kind === catalog.activeKind)
  const personal = catalog?.scopes.find(scope => scope.kind === 'global')?.areas.find(area => area.kind === 'runtime')
  const workspaceAreas = local?.areas.filter(area => area.kind === 'runtime' || area.kind === 'documents') ?? []
  if (personal == null || local?.kind === 'global') return workspaceAreas
  return [{ ...personal, kind: 'personal', itemCount: personal.details.userEntries ?? 0 }, ...workspaceAreas]
}

function replaceSection(source, startText, endText, replacement) {
  const start = source.indexOf(startText)
  const end = source.indexOf(endText, start)
  if (start === -1 || end <= start) throw new Error('Could not identify the pinned status section: ' + startText)
  return replaceOne(source, source.slice(start, end), replacement)
}

function transformStatusPage(source) {
  const start = source.indexOf('\n\t\tfunction StatusPage(props) {')
  const end = source.indexOf('\n\t\t/** Mnemon Native is one Provider', start)
  if (start === -1 || end <= start) throw new Error('Could not identify the upstream status page')
  const original = source.slice(start, end)
  let page = replaceSection(original, 'const [resumedUpdate,', 'const storage =', 'const status = props.status;\n\t\t\t')
  page = replaceOne(page, 'className: MnemonView_module_css_default.page,',
    'className: MnemonView_module_css_default.page, "data-testid": "zx-memory-overview",')
  page = replaceSection(page, 'meta: status === null', '\n\t\t\t\t\t}),\n', [
    'meta: t(props.overallTone === "ongoing" ? "common.loading" : props.overallTone === "done" ? "status.nominal" : "status.checkRequired"),',
    '...props.loading ? { loadingLabel: t("status.rechecking") } : {}'
  ].join('\n\t\t\t\t\t\t'))
  const dot = '/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: '
  page = replaceSection(page,
    'children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("article", { children: [',
    ', /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [',
    'children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("article", { "data-memory-component": "engine", children: [' + dot + 'props.engineTone })')
  page = replaceOne(page, 'status === null ? t("status.pluginChecking") : t("status.pluginReady")',
    't(props.engineTone === "ongoing" ? "status.pluginChecking" : props.engineTone === "done" ? "status.pluginReady" : "status.engineUnavailable")')
  const sourceIndicator = page.match(/children: \[\/\* @__PURE__ \*\/ \(0, react_jsx_runtime.jsx\)\("span", \{ className: .+?note === void 0.+?\}\),/u)?.[0]
  if (!sourceIndicator) throw new Error('Could not identify the upstream component indicator')
  page = replaceOne(page, sourceIndicator,
    'children: [' + dot + 'card.state === "on" ? "done" : card.state === "off" ? "idle" : "warning" }),')
  page = replaceOne(page, '"data-component": card.packageName,',
    '"data-component": card.packageName, "data-memory-component": card.key,')
  page = replaceOne(page, 'const idle = (state) => state === "on" ? void 0 :',
    'const idle = (state) => state === "on" ? void 0 : state === "storage-fault" ? { title: t("status.storageInvalid"), detail: t("status.checkRequired") } :')
  const providerBlock = page.match(/\t{5}\/\* @__PURE__ \*\/ \(0, react_jsx_runtime.jsx\)\("div", \{\n\s*className: MnemonView_module_css_default.asyncStatusBlock,\n\s*children: status !== null[^]*?onOpenConfiguration: props.onOpenConfiguration\n\s*\}\)\n\s*\}\),\n/u)?.[0]
  if (!providerBlock) throw new Error('Could not identify the upstream provider status block')
  page = replaceOne(page, providerBlock, '')
  page = replaceSection(page, ',\n\t\t\t\t\tversionsOpen &&', '\n\t\t\t\t]\n', '')
  page = replaceOne(page, 'selectedKind: selectedScopeKind,', 'selectedKind: selectedScopeKind, areas: memoryStorageAreas(storage),')
  return replaceOne(source, original, '\n\t\t' + memoryStorageAreas.toString() + page)
}

export function transformClient(source) {
  let output = replaceOne(source, '"tab.label": "记忆系统"', '"tab.label": "智询记忆管理"')
  output = replaceOne(output, '"tab.label": "Memory System"', '"tab.label": "Zhixun Memory"')
  output = replaceOne(output, '"header.connected": "已连接"', '"header.connected": "运行中"')
  output = replaceOne(output, '"header.connected": "Connected"', '"header.connected": "Running"')
  const statusTone = 'const statusTone = status === null && statusLoading ? "ongoing" : statusError !== null || notice?.tone === "error" || status?.healthy === false && notice === void 0 ? "error" : notice !== void 0 ? "warning" : "done";'
  output = replaceOne(output, statusTone, '')
  output = replaceOne(output,
    'const connectionLabel = status === null && statusLoading ? t("header.checking") : notice?.tone === "error" ? t("status.memoryOff") : status?.healthy !== true ? t("header.unavailable") : t("header.connected");',
    '')
  output = replaceOne(output,
    'className: MnemonView_module_css_default.compositionStatus,',
    'className: MnemonView_module_css_default.compositionStatus, "data-testid": "zx-memory-status",')
  output = replaceOne(output,
    'const layerState = (sourceTypeId) => disabledTypes.has(sourceTypeId) ? "off" : !stoppedTypes.has(sourceTypeId) ? "on" : memoryOff ? "memory-off" : "stopped";',
    `const layerState = (sourceTypeId) => (${memoryLayerState.toString()})(
      !disabledTypes.has(sourceTypeId),
      status?.memorySystem?.sources.some(source => source.sourceTypeId === sourceTypeId) === true,
      status?.memorySystem?.serving === true,
      storageAreas.some(area => (area.kind === "personal" ? "runtime" : area.kind) === sourceTypeId &&
        (area.status === "invalid" || area.issue != null))
    );`)
  output = replaceOne(output, 'const layerState = (sourceTypeId)', 'const storageAreas = memoryStorageAreas(status?.storage);\n\t\t\tconst layerState = (sourceTypeId)')
  output = replaceSection(output, 'const sourceComponents = (dashboard?.entries ?? [])', 'const renderCard = (card)', [
    'const statusColor = ' + memoryStatusTone.toString() + ';',
    'const statusTone = statusColor(status, statusLoading, statusError, notice, headerLayers, storageAreas);',
    'const engineTone = statusColor(status, statusLoading, statusError);',
    'const connectionLabel = t(statusTone === "ongoing" ? "header.checking" : notice?.tone === "error" ? "status.memoryOff" : statusTone === "error" ? "header.unavailable" : statusTone === "warning" ? "status.checkRequired" : "header.connected");',
    'const componentCards = headerLayers.map(layer => ({ key: layer.id, packageName: "dsh-mnemon-source-" + layer.id, label: layer.label, enabled: layer.state !== "off", state: layer.state }));',
    ''
  ].join('\n\t\t\t'))
  output = replaceOne(output, 'attention: notice !== void 0,', 'overallTone: statusTone, engineTone,')
  output = replaceOne(output, 'onOpen: openConfiguration\n\t\t\t\t\t\t\t\t\t\t}),', 'onOpen: () => openTab("status")\n\t\t\t\t\t\t\t\t\t\t}),')
  output = replaceOne(output, 'const layerDot = (state) => state === "on" ? "done" : state === "stopped" ? "warning" : "idle";',
    'const layerDot = (state) => state === "on" ? "done" : state === "off" ? "idle" : "warning";')
  output = replaceOne(output, 'const layerNote = (state) => state === "on" ? void 0 :',
    'const layerNote = (state) => state === "storage-fault" ? t("status.storageInvalid") : state === "on" ? void 0 :')
  output = replaceOne(output, 'if (active) loadStatus();\n\t\t\t}, [active, loadStatus]);', [
    'if (!active) return;',
    'void loadStatus();',
    'let checking = false;',
    'const poll = setInterval(async () => {',
    '  if (document.visibilityState !== "visible" || checking) return;',
    '  checking = true;',
    '  try { await loadStatus(); } finally { checking = false; }',
    '}, 15000);',
    'return () => clearInterval(poll);',
    '}, [active, loadStatus]);'
  ].join('\n\t\t\t\t'))
  output = replaceOne(output, '"data-state": layerDot(layer.state),',
    '"data-state": layerDot(layer.state), "data-memory-layer": layer.id,')
  output = replaceOne(output,
    '!focused && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(BackgroundWorkflowNotice, { workflows: status?.memorySystem?.workflows }),',
    '')
  output = replaceOne(output, '"nav.runtime": "运行时"', '"nav.runtime": "个人记忆"')
  output = replaceOne(output, '"nav.runtime": "Runtime"', '"nav.runtime": "Personal memory"')
  output = replaceOne(output, '"nav.documents": "档案"', '"nav.documents": "项目记忆"')
  output = replaceOne(output, '"nav.documents": "Documents"', '"nav.documents": "Project memory"')
  output = replaceOne(output, '"status.nominal": "系统正常",',
    '"status.nominal": "系统正常", "budget.summary": "个人记忆存储上限 {storage} KiB · 每轮自动注入上限 {projection} 字符",')
  output = replaceOne(output, '"status.nominal": "System nominal",',
    '"status.nominal": "System nominal", "budget.summary": "Personal storage limit {storage} KiB · Automatic injection limit {projection} characters per turn",')
  output = replaceOne(output,
    'memoryOff\n\t\t\t\t\t\t}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {\n\t\t\t\t\t\t\tclassName: appearanceClass(MnemonView_module_css_default.canvas,',
    'memoryOff\n\t\t\t\t\t\t}), activeSourcePage?.sourceTypeId === "runtime" && status?.personalMemoryLimits !== void 0 && (0, react_jsx_runtime.jsx)("p", {\n' +
    '  className: MnemonView_module_css_default.storageFootnote, style: { margin: "0", padding: "6px 24px" }, "data-testid": "zx-memory-limits", children: t("budget.summary", {\n' +
    '    storage: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(status.personalMemoryLimits.storageBytes / 1024),\n' +
    '    projection: new Intl.NumberFormat(locale).format(status.personalMemoryLimits.projectionCharacters)\n' +
    '  })\n' +
    '}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {\n\t\t\t\t\t\t\tclassName: appearanceClass(MnemonView_module_css_default.canvas,')
  output = replaceOne(output, '"status.description": "dsh-mnemon、记忆 Provider 与各层存储的运行状态。"',
    '"status.description": "本地记忆引擎、记忆来源和存储域的运行状态。"')
  output = replaceOne(output, '"status.description": "How dsh-mnemon, memory Providers and each storage layer are running."',
    '"status.description": "Status of the local memory engine, memory sources and storage."')
  output = replaceOne(output, '"status.storageDomainsText": "运行时记忆、记忆空间与项目档案共用的存储位置。"',
    '"status.storageDomainsText": "个人记忆按本机用户保存，工作记忆和项目档案按工作区保存。"')
  output = replaceOne(output, '"status.storageDomainsText": "Where runtime memory, Memory Spaces and Project Documents are stored."',
    '"status.storageDomainsText": "Personal memory is stored per local user. Working memory and project documents are stored per workspace."')
  output = replaceOne(output, '"status.storageState": "后台状态",',
    '"status.storageState": "后台状态", "status.storagePersonal": "个人记忆", "status.storageWorking": "工作记忆", "status.storageOverviewHint": "点击查看系统状态。",')
  output = replaceOne(output, '"status.storageState": "Background State",',
    '"status.storageState": "Background State", "status.storagePersonal": "Personal memory", "status.storageWorking": "Working memory", "status.storageOverviewHint": "Open system status.",')
  output = replaceOne(output, 't("header.compositionHint")', 't("status.storageOverviewHint")')
  output = replaceOne(output, 'props.selected.areas.filter((area) => area.kind !== "state").map((area)',
    'props.areas.map((area)')
  output = replaceOne(output, '"data-status": area.status,',
    '"data-status": area.status, "data-memory-storage": area.kind,')
  output = replaceOne(output, 'props.areaName(area.kind)',
    'area.kind === "personal" ? t("status.storagePersonal") : area.kind === "runtime" ? t("status.storageWorking") : props.areaName(area.kind)')
  output = replaceOne(output, 'className: MnemonView_module_css_default.storagePath,\n\t\t\t\t\t\t\t\t\tchildren: area.path',
    'className: MnemonView_module_css_default.storagePath, title: area.path,\n\t\t\t\t\t\t\t\t\tchildren: area.path')
  output = replaceOne(output, '("code", { children: props.selected.root })',
    '("code", { title: props.selected.root, children: props.selected.root })')
  output = replaceOne(output, 'storageAreaDetails(t, area) })',
    'area.kind === "personal" || area.kind === "runtime" ? void 0 : storageAreaDetails(t, area) })')
  output = replaceSection(output, ',\n\t\t\t\t\tprops.catalog !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {\n\t\t\t\t\t\tclassName: MnemonView_module_css_default.storageFootnote,',
    '\n\t\t\t\t]\n', '')
  output = transformStatusPage(output)
  output = replaceOne(output,
    'const sourceName = (0, react.useCallback)((sourceTypeId, fallback) => {',
    `const sourceName = (0, react.useCallback)((sourceTypeId, fallback) => {
      if (sourceTypeId === "runtime") return t("nav.runtime");
      if (sourceTypeId === "documents") return t("nav.documents");`)
  output = replaceOne(output, 'headerActions,\n',
    `headerActions,
    (0, react_jsx_runtime.jsxs)("details", {
      children: [
        (0, react_jsx_runtime.jsx)("summary", { children: t("config.packTitle") }),
        (0, react_jsx_runtime.jsx)(MnemonPackSection, {
          connection, sessionId, workspaceId, target: status, onImported: refreshPage, t
        })
      ]
    }),
    `)
  const start = output.indexOf('function apply(rawContext) {')
  const end = output.indexOf('//#endregion\n\t\texports.Callout', start)
  if (start === -1 || end === -1) throw new Error('Could not identify the pinned Client entry')
  return output.slice(0, start) + `function apply(ctx) {
    const settings = new MnemonSettingsScope(ctx.connection, MNEMON_SETTINGS_NAMESPACE);
    const namespace = "mnemon";
    const seats = {
      configuration: new MnemonActionSeat(), workspace: new MnemonActionSeat(),
      components: new MnemonChangeSignal(),
      skills: { scope: undefined, panel: new SkillsPanelSeat() }
    };
    ctx.effect(() => ctx.locale.register(namespace, { zh, en }), "zx-mnemon: locale");
    ctx.effect(() => mountSidebarMemoryView(ctx, settings, namespace, ctx.locale.bind(namespace), seats),
      "zx-mnemon: sidebar");
  }
  ` + output.slice(end)
}
