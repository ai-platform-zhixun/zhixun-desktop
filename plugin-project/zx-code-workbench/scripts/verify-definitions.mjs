import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// Fixed from declarations in the source trees, independently of search output.
const desktop = 'apps/desktop/src/'
const visual = 'plugin-project/zx-visual-workbench/src/'
const office = 'src/'
const knowledge = 'plugin-project/zx-code-workbench/src/host/'
const workspace = 'plugin-project/dsh-worktable/01_content/src/client/'
const examples = [
  [
    [desktop, 'desktop-pilot', 'assertDesktopPilotDrive'],
    [desktop, 'web-document', 'forwardWebRequest'],
    [desktop, 'single-instance', 'claimDesktopSingleInstance'],
    [desktop, 'preload-browser', 'createDesktopBrowserBridge'],
    [desktop, 'crash-report', 'crashReportFileName'],
    [visual, 'host/draft-aggregation', 'aggregateDraftRows'],
    [visual, 'client/app/canvasSession', 'applyCanvasResult'],
    [visual, 'client/components/charts/special/mapRealData', 'arcControl'],
    [visual, 'client/app/galleryChartLibrary', 'availableGalleryFacets'],
    [visual, 'host/workbench-tool-schema', 'batchDraftToolSchema'],
    [knowledge, 'graph', 'loadCallGraph'],
    [knowledge, 'project-index', 'indexServer'],
    [knowledge, 'projects', 'projectCatalog'],
    [knowledge, 'retrieval', 'createSymbolSearch'],
    [knowledge, 'sessions', 'resolveSessionModel'],
    [workspace, 'hostInput', 'appendHostInput'],
    [workspace, 'sessionDetails', 'blankSessionNeedsWorkspace'],
    [workspace, 'sessionDetails', 'createHostSession'],
    [workspace, 'sessionCompat', 'createSessionSnapshotAdapter'],
    [workspace, 'hostTransport', 'hostPreviewUrl'],
  ],
  [
    ['src/', 'admin-login-page', 'adminLoginPage'],
    ['src/', 'release-version', 'compareSoftwareVersions'],
    ['src/', 'employee-keys', 'createEmployeeKeys'],
    ['src/', 'server', 'createMarketServer'],
    ['src/', 'resources', 'loadApprovedResources'],
  ],
  [
    [office, 'skill-request', 'askOffice'],
    [office, 'recovery-dialog', 'askRecovery'],
    [office, 'skill-request', 'bindWordTemplates'],
    [office, 'office-policy', 'boundProfile'],
    [office, 'word-evidence', 'evidenceScope'],
    [office, 'conversation-history', 'conversationHistory'],
    [office, 'history-match', 'match'],
  ],
]

export async function verifyDefinitions(i, root, request) {
  for (const [dir, file, name] of examples[i]) {
    const path = dir + file + '.ts'
    const lines = (await readFile(join(root, path), 'utf8')).split(/\r?\n/)
    const pattern = new RegExp('^export (?:async )?function ' + name + '\\b')
    const line = 1 + lines.findIndex(text => pattern.test(text))
    assert.ok(line, 'Check fixture against current source ' + path)
    const result = await request(name + ' 在哪里定义，谁调用它？')
    const first = result.candidates[0]
    assert.deepEqual([first?.name, first?.relativePath, first?.startLine], [name, path, line], name)
    assert.ok(result.answer.includes(path) && result.answer.includes('第 ' + line + ' 行'), name)
  }
  console.log('PASS', examples[i].length, 'first definitions, source paths and line numbers')

  if (i === 0) {
    const duplicates = ['answerQuestion', 'invalidFields', 'layoutTree', 'replacePage', 'signedBytes', 'truncateLabel']
    for (const name of duplicates) {
      const {answer, candidates} = await request(name + ' 在哪里定义？')
      assert.match(answer, /同名/, name)
      assert.ok(new Set(candidates.map(s=>s.relativePath)).size > 1, name)
      assert.ok(candidates.every(s=>s.name===name), name)
    }
    const scoped = await request('谁调用 answerQuestion？', 'plugin-project/zx-code-workbench')
    assert.equal(scoped.candidates[0].relativePath, knowledge + 'answer.ts')
    assert.ok(scoped.answer.includes(knowledge + 'answer.ts'))
    console.log('PASS', duplicates.length, 'ambiguous definitions and module disambiguation')
  }
  const absent = i === 0 ? ['zxqpnopqrva', 'zxqpnopqrvb', 'authenticateWebHost'] :
    ['zxqpnopqrvc', 'projectCatalog', 'claimDesktopSingleInstance']
  for (const name of absent) {
    const {answer, candidates, topic} = await request(name)
    assert.equal(topic, undefined)
    assert.ok(candidates.every(s=>s.name!==name))
    assert.match(answer, /未找到依据|不足以直接确认/, name)
  }
  console.log('PASS', absent.length, 'unknown or other-project definitions')
}
