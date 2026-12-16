import { createHash, randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { StoreError } from './projects'
import { DraftAreaError } from './draft-view'
import { isRecord } from '../shared/schema'
import { uniqueGallerySessionTitles } from '../shared/gallerySessionTitles'
import { hasBusinessData } from '../shared/datasetSnapshot'
import { describesAreaQuestion, isDraftBatchFill } from '../shared/designFlow'
import type { SessionCanvasContext } from '../shared/project-conversation'
import type { CreationComponent, SessionArtifactReceipt, WorkbenchDoc } from '../shared/types'
import { readJson, writeJson, type StorageRoot } from './storage'
import type { DraftTurnIntent } from './gallery-draft-intent'
import type { SessionArtifactStore } from './session-artifacts'

const WORKSPACE_NAME = '数图工作区'
const RECORD_PATH = 'gallery-workspace/binding.json'
const WORKSPACE_PATH = 'gallery-workspace/workspace'

export interface GallerySession {
  id: string
  name: string
  updatedAt?: string
}

export interface GalleryWorkspaceState {
  workspace?: { id: string; name: string }
  sessions: GallerySession[]
  activeSessionId?: string
}

export type GalleryDraftTarget = Pick<SessionCanvasContext, 'artifactId' | 'revisionId' | 'pageId'>

export interface GalleryTurnScope {
  canvas?: SessionCanvasContext
  reviewed?: GalleryDraftTarget
  latest?: GalleryDraftTarget
  unresolved?: true
}

export function latestGalleryDraft(store: SessionArtifactStore, sessionId: string) {
  for (const receipt of store.list(sessionId)) {
    const { doc } = store.get(sessionId, receipt.artifactId, receipt.revisionId)
    if (doc.pages[0] && !hasBusinessData(doc)) {
      return { receipt, pageId: doc.pages[0].id }
    }
  }
  return undefined
}

interface GalleryDraftTurn {
  id: number
  intent: DraftTurnIntent
  target?: GalleryDraftTarget
  namedTemplate?: WorkbenchDoc
  reviewed: boolean
  fingerprint: string
  abort: AbortController
  result?: { receipt: SessionArtifactReceipt; doc: WorkbenchDoc }
  pending?: Promise<{ receipt: SessionArtifactReceipt; doc: WorkbenchDoc }>
  error?: string
  exampleValidationFailed?: true
  state: 'running' | 'failed' | 'cancelled' | 'done'
  fallback?: { input: Record<string, unknown>; operation: DraftOperation }
  attempted?: { input: Record<string, unknown>; operation: DraftOperation }
  repair?: { input: Record<string, unknown>; areaId: string; batch: boolean }
  local?: { signal: AbortSignal; dispatched: boolean }
  choice?: DraftChoice & { callId?: string; accept: (requirement: string) => void }
  choiceAnswered?: true
  confirmedFocus?: string
  modelQuestion?: string
  semanticRepair?: true
}

export interface DraftChoice {
  question: string
  options: readonly { label: string; description?: string; requirement: string }[]
}

type DraftOperation = (input: Record<string, unknown>, historicalDraft: boolean, signal: AbortSignal) => Promise<{ receipt: SessionArtifactReceipt; doc: WorkbenchDoc }>

function repairDraftArea(input: Record<string, unknown>, repair: GalleryDraftTurn['repair']) {
  if (input.repairAreaId === undefined && !repair?.batch) return input
  if (!repair || input.repairAreaId !== undefined && input.repairAreaId !== repair.areaId) {
    throw new StoreError('bad-request', '本轮没有这个可修复的区域。')
  }
  const { areaId, input: previous } = repair
  const format = previous.views !== undefined ? 'views' : 'charts'
  const original = previous[format] ?? []
  const proposed = input[format]
  const replacement = repair.batch && input.repairAreaId === undefined && Array.isArray(proposed)
    ? proposed.filter(card => isRecord(card) && card.areaId === areaId) : proposed
  const keys = new Set(['kind', 'repairAreaId', format, 'draftExamples'])
  if ((!repair.batch || input.repairAreaId !== undefined) && Object.entries(input).some(([key, value]) => value !== undefined && !keys.has(key)) ||
    !Array.isArray(original) || !Array.isArray(replacement) || !replacement.length ||
    replacement.some(card => !isRecord(card) || card.areaId !== undefined && card.areaId !== areaId)) {
    throw new StoreError('bad-request', '局部修复只需同样格式的组件和该区要用的示意记录。')
  }
  const keep = original.filter(card => isRecord(card) && typeof card.areaId === 'string' && card.areaId !== areaId)
  const samples = Array.isArray(previous.draftExamples) ? previous.draftExamples : []
  const added = input.draftExamples ?? []
  if (!Array.isArray(added)) throw new StoreError('bad-request', '请提供有效的示意记录。')
  const otherSources = new Set(keep.map(card => card.dataset ?? (isRecord(card.example) ? card.example.dataset : undefined)))
  const data = new Map(samples.filter(isRecord).map(sample => [sample.id, sample]))
  for (const sample of added) {
    if (!isRecord(sample) || typeof sample.id !== 'string') throw new StoreError('bad-request', '请提供示意记录 ID。')
    if (otherSources.has(sample.id) && !isDeepStrictEqual(data.get(sample.id), sample)) {
      throw new StoreError('bad-request', '该示意表也被其他区域引用。若此区使用不同口径，请给它新的示意表 ID。')
    }
    data.set(sample.id, sample)
  }
  return { ...previous, [format]: [...keep, ...replacement.map(card => ({ ...card, areaId }))],
    ...(data.size && { draftExamples: [...data.values()] }) }
}

export interface NativeGalleryWorkspace {
  readonly id: string
  readonly name: string
  /** Native members in attachment order, oldest first. */
  readonly sessionIds: readonly string[]
}

export interface NativeGalleryConversations {
  findWorkspace(id: string, path: string): Promise<NativeGalleryWorkspace | undefined>
  createWorkspace(path: string, name: string): Promise<NativeGalleryWorkspace>
  createOrRecoverSession(workspace: NativeGalleryWorkspace, sessionId: string, name?: string): Promise<void>
  listSessions(workspace: NativeGalleryWorkspace, signal: AbortSignal): Promise<GallerySession[]>
  renameSessionTitle(workspace: NativeGalleryWorkspace, id: string, previous: string, title: string): Promise<boolean>
}

interface GalleryBinding {
  workspaceId: string
  activeSessionId?: string
  pending?: { id: string; name?: string }
  names?: Record<string, string>
}

export function sameHostPath(left: string, right: string): boolean {
  const pathKey = (path: string) => process.platform === 'win32' ? resolve(path).toLowerCase() : resolve(path)
  return pathKey(left) === pathKey(right)
}

/** The registry owns membership and titles; this binding records the selected native workspace and active Session. */
export class GalleryWorkspaceStore {
  private operation: Promise<unknown> = Promise.resolve()
  private readonly canvas = new Map<string, SessionCanvasContext>()
  private readonly creation = new Map<string, { components: CreationComponent[]; template?: WorkbenchDoc }>()
  private readonly reviewedDrafts = new Map<string, GalleryDraftTarget>()
  private readonly turnScopes = new Map<string, { id: number; scope: GalleryTurnScope; conflict?: boolean }>()
  private readonly draftTurns = new Map<string, GalleryDraftTurn>()
  private readonly completedDrafts = new Map<string, GalleryDraftTurn>()
  private readonly applyingTitles = new Set<string>()

  constructor(private readonly storage: StorageRoot, private readonly native: NativeGalleryConversations) {}

  state(signal: AbortSignal): Promise<GalleryWorkspaceState> {
    return this.queue(async () => {
      const binding = await this.getBinding()
      const workspace = binding === undefined ? undefined : await this.findWorkspace(binding)
      return binding === undefined || workspace === undefined ? { sessions: [] } : this.snapshot(binding, workspace, signal)
    })
  }

  async titleChanged(id: string, cwd: string | undefined, signal: AbortSignal): Promise<void> {
    if (this.applyingTitles.has(id) || cwd === undefined || !sameHostPath(cwd, this.storage.resolve(WORKSPACE_PATH))) return
    await this.queue(async () => {
      if (signal.aborted) return
      const binding = await this.getBinding()
      const workspace = binding && await this.findWorkspace(binding)
      if (binding && workspace?.sessionIds.includes(id)) await this.snapshot(binding, workspace, signal, id)
    })
  }

  open(name: string | undefined, signal: AbortSignal): Promise<GalleryWorkspaceState> {
    return this.queue(async () => {
      let binding = await this.getBinding()
      let workspace = binding === undefined ? undefined : await this.findWorkspace(binding)
      if (workspace === undefined || binding === undefined) {
        const path = this.storage.resolve(WORKSPACE_PATH)
        await mkdir(path, { recursive: true })
        workspace = await this.native.createWorkspace(path, WORKSPACE_NAME)
        binding = { ...binding, workspaceId: workspace.id }
        await this.persist(binding)
      }
      if (binding.pending !== undefined) binding = await this.finishPending(binding, workspace)
      const current = await this.snapshot(binding, workspace, signal)
      if (name === undefined || current.sessions.length > 0) return current
      return this.addSession(binding, workspace, name, signal)
    })
  }

  createSession(name: string | undefined, signal: AbortSignal): Promise<GalleryWorkspaceState> {
    return this.queue(async () => {
      const { binding, workspace } = await this.requireWorkspace()
      if (binding.pending !== undefined) return this.snapshot(await this.finishPending(binding, workspace), workspace, signal)
      return this.addSession(binding, workspace, name, signal)
    })
  }

  selectSession(sessionId: string, signal: AbortSignal): Promise<GalleryWorkspaceState> {
    return this.queue(async () => {
      const { binding, workspace } = await this.requireWorkspace()
      const current = await this.snapshot(binding, workspace, signal)
      if (!current.sessions.some(session => session.id === sessionId)) throw new StoreError('not-found', '该会话不属于数图工作区。')
      if (binding.activeSessionId !== sessionId) await this.persist({ ...binding, activeSessionId: sessionId })
      return { ...current, activeSessionId: sessionId }
    })
  }

  async ownsSessionDirectory(cwd: string | undefined): Promise<boolean> {
    if (cwd === undefined || !sameHostPath(cwd, this.storage.resolve(WORKSPACE_PATH))) return false
    const binding = await this.getBinding()
    // The native Agent starts before the registry records its workspace membership.
    return binding !== undefined && await this.findWorkspace(binding) !== undefined
  }

  /** Stores the explicitly selected component variants for a native gallery session. */
  async setCreation(sessionId: string, input: unknown, template?: WorkbenchDoc): Promise<void> {
    const { workspace } = await this.requireWorkspace()
    if (!workspace.sessionIds.includes(sessionId)) throw new StoreError('not-found', '该会话不属于数图工作区。')
    if (!Array.isArray(input) || input.length > 12) throw new StoreError('bad-request', '最多选择 12 个组件。')
    const picks: CreationComponent[] = input.map(entry => {
      if (!isRecord(entry) || typeof entry.id !== 'string' || !/^[a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+$/u.test(entry.id) || entry.id.length > 100) {
        throw new StoreError('bad-request', '组件选择格式有误。')
      }
      const props = isRecord(entry.props) ? Object.fromEntries(Object.entries(entry.props).slice(0, 24).filter(([key, value]) =>
        /^[a-z][a-z0-9]{0,48}$/iu.test(key) && (typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value)
          || typeof value === 'string' && value.length <= 120))) as CreationComponent['props'] : undefined
      return { id: entry.id, ...(props ? { props } : {}) }
    })
    const context = { components: picks, ...(template ? { template } : {}) }
    await writeJson(this.storage, this.creationPath(sessionId), context)
    this.creation.set(sessionId, context)
  }

  async containsSession(sessionId: string): Promise<boolean> {
    const binding = await this.getBinding()
    if (!binding) return false
    return (await this.findWorkspace(binding))?.sessionIds.includes(sessionId) === true
  }

  async setCanvas(sessionId: string, context: SessionCanvasContext | undefined, signal?: AbortSignal): Promise<void> {
    const { workspace } = await this.requireWorkspace()
    if (!workspace.sessionIds.includes(sessionId)) throw new StoreError('not-found', '该会话不属于数图工作区。')
    signal?.throwIfAborted()
    if (context) {
      this.canvas.set(sessionId, context)
      this.draftTurns.get(sessionId)?.abort.abort()
    }
    else this.canvas.delete(sessionId)
  }

  canvasFor(sessionId: string): SessionCanvasContext | undefined {
    return this.canvas.get(sessionId)
  }

  canvasForTurn(sessionId: string): SessionCanvasContext | undefined {
    const turn = this.turnScopes.get(sessionId)
    return turn ? turn.scope.canvas : this.canvasFor(sessionId)
  }

  beginTurnScope(sessionId: string, id: number, scope: GalleryTurnScope): void {
    const turn = this.turnScopes.get(sessionId)
    if (turn?.id !== id) this.turnScopes.set(sessionId, { id, scope })
    else if (JSON.stringify(turn.scope) !== JSON.stringify(scope)) turn.conflict = true
  }

  endTurnScope(sessionId: string, id: number): void {
    if (this.turnScopes.get(sessionId)?.id === id) this.turnScopes.delete(sessionId)
  }

  turnScopeConflict(sessionId: string): boolean {
    const turn = this.turnScopes.get(sessionId)
    return turn !== undefined && (turn.scope.unresolved === true || turn.conflict === true || Boolean(turn.scope.canvas) !== this.canvas.has(sessionId))
  }

  async setDraftTarget(sessionId: string, target: GalleryDraftTarget | undefined, signal?: AbortSignal): Promise<void> {
    if (!await this.containsSession(sessionId)) throw new StoreError('not-found', '该会话不属于数图工作区。')
    signal?.throwIfAborted()
    if (target === undefined) this.reviewedDrafts.delete(sessionId)
    else this.reviewedDrafts.set(sessionId, target)
  }

  draftTargetFor(sessionId: string): GalleryDraftTarget | undefined {
    return this.reviewedDrafts.get(sessionId)
  }

  lastSavedDraftEdit(sessionId: string, turnId: number, current?: GalleryDraftTarget): string | undefined {
    if (!current) return undefined
    const previous = this.completedDrafts.get(sessionId)
    if (!previous || previous.id + 1 !== turnId) return undefined
    const receipt = previous?.result?.receipt
    return receipt?.artifactId === current.artifactId && receipt.revisionId === current.revisionId &&
      previous.target?.pageId === current.pageId ? previous.intent.latestRequirement : undefined
  }

  beginDraftTurn(sessionId: string, id: number, intent: DraftTurnIntent, latest?: GalleryDraftTarget, namedTemplate?: WorkbenchDoc): void {
    const existing = this.draftTurns.get(sessionId)
    if (existing?.id === id) return
    existing?.abort.abort()
    const scope = this.turnScopes.get(sessionId)
    const reviewed = scope?.id === id ? scope.scope.reviewed : this.draftTargetFor(sessionId)
    this.draftTurns.set(sessionId, { id, intent, namedTemplate, abort: new AbortController(), reviewed: reviewed !== undefined && !intent.newArtifact,
      target: intent.newArtifact ? undefined : reviewed ?? latest, state: 'running',
      fingerprint: JSON.stringify([intent.latestRequirement.normalize('NFKC').replace(/\s+/gu, ' ').trim(),
        this.creationFor(sessionId), (namedTemplate ?? this.creationTemplateFor(sessionId))?.id]) })
  }

  draftTurnFor(sessionId: string): Pick<GalleryDraftTurn, 'id' | 'intent' | 'target' | 'namedTemplate' | 'result' | 'state' | 'choice' | 'choiceAnswered' | 'confirmedFocus' | 'local'> | undefined {
    return this.draftTurns.get(sessionId)
  }

  draftProgress(sessionId: string): import('../shared/types').DraftProgress | undefined {
    const turn = this.draftTurns.get(sessionId)
    if (!turn || turn.state !== 'running' || turn.result || this.turnScopeConflict(sessionId)) return undefined
    const question = turn.choice?.question ?? turn.modelQuestion
    if (!question && !turn.intent.force && !turn.confirmedFocus) return undefined
    const { subject, focus, supporting } = turn.intent.goal
    return { ...(turn.intent.outlineOnly ? { progressive: true } : {}), subject, focus: turn.confirmedFocus ?? focus, supporting, question }
  }

  setModelDraftQuestion(sessionId: string, id: number, question?: string): void {
    const turn = this.draftTurns.get(sessionId)
    if (turn?.id === id && turn.state === 'running') turn.modelQuestion = question
  }

  draftStatus(sessionId: string) {
    const turn = this.draftTurns.get(sessionId)
    if (!turn?.intent.draft || turn.intent.question || turn.choice) return undefined
    const pageId = turn.target?.pageId
    return { state: turn.state, requestId: turn.id, retry: Boolean(turn.fallback || turn.attempted) && !turn.abort.signal.aborted,
      ...(turn.error ? { error: turn.error } : {}),
      ...(turn.result ? { receipt: { ...turn.result.receipt, ...(pageId ? { pageId } : {}) } } : {}) }
  }

  endDraftTurn(sessionId: string, id: number, outcome: 'cancelled' | 'failed' | 'done', error?: string): void {
    const turn = this.draftTurns.get(sessionId)
    if (turn?.id !== id || turn.state !== 'running') return
    if (this.turnScopeConflict(sessionId)) {
      turn.fallback = undefined
      turn.attempted = undefined
      turn.state = 'failed'
      turn.error = '此轮消息的作用范围不一致。请在当前页面重新提交所需修改。'
      return
    }
    const incomplete = outcome === 'done' && turn.intent.force && !turn.result && (!turn.intent.semantic || !!turn.error)
    turn.state = incomplete ? 'failed' : outcome
    turn.error = error ?? (incomplete ? turn.error ?? (turn.target
      ? '这一轮未保存草稿。请补充要修改的对象或操作后重新提交。'
      : '这一轮未保存草稿，请重试。')
      : outcome === 'failed' ? turn.error : undefined)
  }

  clearDraftTurn(sessionId: string): void {
    this.turnScopes.delete(sessionId)
    this.draftTurns.get(sessionId)?.abort.abort()
    this.draftTurns.delete(sessionId)
    this.completedDrafts.delete(sessionId)
  }

  runDraft(sessionId: string, input: Record<string, unknown>, signal: AbortSignal, operation: DraftOperation, retry = false) {
    signal.throwIfAborted()
    const turn = this.draftTurns.get(sessionId)
    if (!turn || !turn.intent.draft && !turn.intent.semantic || this.canvas.has(sessionId)) throw new StoreError('bad-request', '当前请求未要求在主页生成草稿。')
    input = repairDraftArea(input, turn.repair)
    if (turn.intent.outlineOnly && (!isRecord(input.design) || !['frame','plan'].includes(String(input.design.action)) || input.charts !== undefined || input.views !== undefined)) {
      throw new StoreError('draft-choice-required', '用户希望逐步设计，请先保存画幅或大纲，不要生成组件。')
    }
    if (turn.intent.fullDraft && !turn.intent.outlineOnly && isRecord(input.design)) {
      const design = input.design
      const charts = input.views ?? input.charts
      if (design.action !== 'plan' || !Array.isArray(design.areas) || !design.areas.length || !Array.isArray(charts) ||
        !design.areas.every(area => isRecord(area) && typeof area.id === 'string' && (!area.question || describesAreaQuestion(area)) &&
          charts.some(chart => isRecord(chart) && chart.areaId === area.id))) {
        throw new StoreError('draft-incomplete', '用户要求直接出稿。本轮提交全部 charts 或 views 和配套示意记录。使用 design 时，请同一次 plan 提交所有区域和各区组件。')
      }
    }
    if (turn.intent.choiceOnly) throw new StoreError('draft-choice-required', '本轮只讨论选项，不生成或修改草稿。')
    if (turn.choice || turn.intent.question) throw new StoreError('bad-request', turn.choice?.question ?? turn.intent.question!)
    if (turn.intent.needsUserChoice && !turn.confirmedFocus) throw new StoreError('draft-choice-required', '用户要求先选择。请先提交可点击选项，取得用户选择后再保存草稿。')
    if (this.turnScopeConflict(sessionId)) throw new StoreError('conflict', '此轮消息的作用范围不一致。请在当前页面重新提交所需修改。')
    if (turn.result) return Promise.resolve(turn.result)
    if (turn.pending) return turn.pending
    if (turn.intent.semantic) turn.intent = { ...turn.intent, draft: true, force: true }
    const previous = this.completedDrafts.get(sessionId)
    if (!input.design && previous?.result && turn.id === previous.id + 1 && previous.fingerprint === turn.fingerprint
      && (previous.result.receipt.revisionId === turn.target?.revisionId || previous.target?.revisionId === turn.target?.revisionId)) {
      turn.result = previous.result
      turn.state = 'done'
      this.completedDrafts.set(sessionId, turn)
      return Promise.resolve(turn.result)
    }
    const { artifactId: _artifactId, revisionId: _revisionId, pageId: _pageId, ...requested } = input
    const target = turn.target
    const scopedInput: Record<string, unknown> = target ? { ...requested, ...target } : requested
    const operationSignal = AbortSignal.any([signal, turn.abort.signal])
    const pending = Promise.resolve().then(() => {
      operationSignal.throwIfAborted()
      if (this.draftTurns.get(sessionId) !== turn || this.canvas.has(sessionId)) throw new StoreError('conflict', '草稿请求的会话或编辑范围已更改。')
      const current = this.draftTargetFor(sessionId)
      if ((!retry || turn.intent.semantic || turn.choiceAnswered || turn.intent.regionAnswer) && target && (turn.reviewed || current) &&
        (current?.artifactId !== target.artifactId || current?.revisionId !== target.revisionId || current?.pageId !== target.pageId)) {
        throw new StoreError('conflict', '当前草稿页面或版本已切换，请在当前页面重新提交修改。')
      }
      return operation(scopedInput, turn.reviewed && !turn.choiceAnswered, operationSignal)
    }).then(result => {
      turn.result = result
      turn.state = 'done'
      turn.error = undefined
      turn.exampleValidationFailed = undefined
      turn.repair = undefined
      this.completedDrafts.set(sessionId, turn)
      return result
    }).catch(error => {
      const submissions = scopedInput.views ?? scopedInput.charts
      const batch = Boolean(target && isDraftBatchFill(turn.intent.latestRequirement))
      const firstPage = isRecord(scopedInput.design) && scopedInput.design.action === 'plan' && Array.isArray(submissions)
      if (!operationSignal.aborted && error instanceof DraftAreaError && (batch ||
        firstPage && submissions.some(card => isRecord(card) && card.areaId === error.areaId))) {
        turn.repair = { input: requested, areaId: error.areaId, batch }
        const format = scopedInput.views === undefined ? 'charts' : 'views'
        error = new StoreError(error.code, `${error.message} 已保留其余区域的输入。本轮可用 repairAreaId="${error.areaId}" 和 ${format} 只修这一处。`)
      } else if (!operationSignal.aborted) turn.repair = undefined
      const invalidExample = error instanceof StoreError && ['invalid-draft-relation', 'invalid-draft-example'].includes(error.code)
      const validation = invalidExample || error instanceof StoreError && ['bad-request', 'invalid-fields', 'unknown-component', 'not-found', 'revision-conflict', 'conflict'].includes(error.code)
      if (invalidExample) turn.exampleValidationFailed = true
      if (!validation) turn.attempted = { input: requested, operation }
      turn.error = operationSignal.aborted ? undefined : error instanceof Error ? error.message : String(error)
      if (turn.local?.dispatched) this.endDraftTurn(sessionId, turn.id, operationSignal.aborted ? 'cancelled' : 'failed',
        turn.error)
      throw error
    }).finally(() => { turn.pending = undefined })
    turn.pending = pending
    return pending
  }

  prepareDraftFallback(sessionId: string, input: Record<string, unknown>, operation: DraftOperation): void {
    const turn = this.draftTurns.get(sessionId)
    if (turn?.intent.draft && !turn.result && !this.canvas.has(sessionId)) turn.fallback = { input, operation }
  }

  /** Wait with the turn's captured page and accept only a displayed choice. */
  prepareDraftChoice(sessionId: string, choice: DraftChoice, accept: (requirement: string) => void): void {
    const turn = this.draftTurns.get(sessionId)
    if (turn?.intent.draft && !turn.result) turn.choice = { ...choice, accept }
  }

  draftChoiceFor(sessionId: string, signal: AbortSignal) {
    const turn = this.draftTurns.get(sessionId)
    return !signal.aborted && turn?.local?.signal === signal && !this.canvas.has(sessionId) &&
      !this.turnScopeConflict(sessionId) ? turn.choice : undefined
  }

  answerDraftChoice(sessionId: string, signal: AbortSignal, label?: string): 'accepted' | 'skipped' | 'stale' {
    const turn = this.draftTurns.get(sessionId)
    const choice = this.draftChoiceFor(sessionId, signal)
    if (!turn || !choice) return 'stale'
    turn.choice = undefined
    const current = this.draftTargetFor(sessionId)
    if ((turn.reviewed || current !== undefined) && (current?.artifactId !== turn.target?.artifactId || current?.revisionId !== turn.target?.revisionId ||
      current?.pageId !== turn.target?.pageId)) {
      turn.state = 'failed'
      return 'stale'
    }
    const selected = choice.options.find(option => option.label === label)
    if (!selected) {
      turn.state = 'cancelled'
      return 'skipped'
    }
    turn.choiceAnswered = true
    turn.confirmedFocus = selected.label.slice(0, 200)
    choice.accept(selected.requirement)
    return 'accepted'
  }

  resumeDraftTurn(sessionId: string, id: number, intent: DraftTurnIntent, useModel = false): void {
    const turn = this.draftTurns.get(sessionId)
    if (turn?.id !== id || turn.state !== 'running') return
    turn.intent = useModel ? { ...intent, local: false, semantic: true } : { ...intent, local: true }
    turn.error = undefined
    turn.fingerprint = JSON.stringify([intent.latestRequirement.normalize('NFKC').replace(/\s+/gu, ' ').trim(),
      this.creationFor(sessionId), this.creationTemplateFor(sessionId)?.id])
  }

  confirmModelDraftFocus(sessionId: string, id: number, focus: string): void {
    const turn = this.draftTurns.get(sessionId)
    if (turn?.id !== id || turn.state !== 'running' || this.turnScopeConflict(sessionId)) return
    const { constraints, goal } = turn.intent
    turn.confirmedFocus = [turn.confirmedFocus, focus.slice(0, 200)].filter(Boolean).join(' · ').slice(-2400)
    turn.intent = { ...turn.intent, confirmedFocus: focus, selectionPlan: undefined,
      ...(!turn.intent.outlineOnly ? { goal: { ...goal, focus }, constraints: `${constraints}\n重点展示${focus}。` } : {}) }
    // A preset prepared before the question cannot represent the confirmed scope.
    turn.fallback = undefined
  }

  bindLocalDraft(sessionId: string, id: number, signal: AbortSignal): void {
    const turn = this.draftTurns.get(sessionId)
    if (turn?.id === id && (turn.intent.draft || turn.intent.semantic) && !turn.local) turn.local = { signal, dispatched: false }
  }

  localDraftFor(sessionId: string, signal: AbortSignal, options: { recover?: boolean; toolError?: string } = {}) {
    const turn = this.draftTurns.get(sessionId)
    if (signal.aborted || turn?.local?.signal !== signal || this.canvas.has(sessionId) || this.turnScopeConflict(sessionId)) return undefined
    if (turn.result) return { completed: true, updated: Boolean(turn.target) }
    if (turn.intent.question) return { text: turn.intent.question }
    turn.error ??= options.toolError
    if (turn.repair && !turn.local.dispatched) return undefined
    if (options.toolError && turn.intent.semantic && (!turn.fallback || turn.intent.selectionPlan || turn.exampleValidationFailed)
      && !turn.local.dispatched && !turn.semanticRepair) {
      turn.semanticRepair = true
      return undefined
    }
    if (turn.error && (turn.local.dispatched || !turn.fallback || turn.exampleValidationFailed)) {
      this.endDraftTurn(sessionId, turn.id, 'failed', turn.error)
      return { text: `草稿未保存。${turn.error}` }
    }
    if (!turn.fallback) return undefined
    if (turn.local.dispatched) return { completed: false }
    if (!turn.intent.local && !options.recover && !turn.error) return undefined
    turn.local.dispatched = true
    return { input: turn.fallback.input }
  }

  async retryDraft(sessionId: string, requestId: number, signal: AbortSignal): Promise<void> {
    const turn = this.draftTurns.get(sessionId)
    const retry = turn?.attempted ?? turn?.fallback
    if (turn?.id !== requestId || !retry || this.canvas.has(sessionId) || this.turnScopeConflict(sessionId)) {
      throw new StoreError('conflict', '此草稿请求已更改，请在当前会话重新提交。')
    }
    turn.state = 'running'
    turn.error = undefined
    try {
      await this.runDraft(sessionId, retry.input, signal, retry.operation, true)
    } catch (error) {
      if (signal.aborted || turn.abort.signal.aborted) turn.state = 'cancelled'
      else {
        turn.state = 'failed'
        turn.error = error instanceof Error ? error.message : String(error)
      }
    }
  }

  /** Restores selections written by the gallery before the Agent starts. */
  async loadCreation(sessionId: string): Promise<void> {
    if (this.creation.has(sessionId)) return
    const context = await readJson<CreationComponent[] | { components: CreationComponent[]; template?: WorkbenchDoc }>(this.storage, this.creationPath(sessionId))
    if (this.creation.has(sessionId) || context === undefined) return
    if (Array.isArray(context)) this.creation.set(sessionId, { components: context })
    else if (Array.isArray(context.components)) this.creation.set(sessionId, context)
  }

  creationFor(sessionId: string): readonly CreationComponent[] {
    return this.creation.get(sessionId)?.components ?? []
  }

  creationTemplateFor(sessionId: string): WorkbenchDoc | undefined {
    return this.creation.get(sessionId)?.template
  }

  private creationPath(sessionId: string): string {
    return `gallery-workspace/creation/${createHash('sha256').update(sessionId).digest('hex')}.json`
  }

  private queue<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.operation.then(operation)
    this.operation = next.catch(() => {})
    return next
  }

  private getBinding(): Promise<GalleryBinding | undefined> {
    return readJson<GalleryBinding>(this.storage, RECORD_PATH)
  }

  private persist(binding: GalleryBinding): Promise<void> {
    return writeJson(this.storage, RECORD_PATH, binding)
  }

  private findWorkspace(binding: GalleryBinding): Promise<NativeGalleryWorkspace | undefined> {
    return this.native.findWorkspace(binding.workspaceId, this.storage.resolve(WORKSPACE_PATH))
  }

  private async requireWorkspace(): Promise<{ binding: GalleryBinding; workspace: NativeGalleryWorkspace }> {
    const binding = await this.getBinding()
    const workspace = binding === undefined ? undefined : await this.findWorkspace(binding)
    if (binding === undefined || workspace === undefined) throw new StoreError('not-found', '请先创建数图工作区。')
    return { binding, workspace }
  }

  private async addSession(binding: GalleryBinding, workspace: NativeGalleryWorkspace, name: string | undefined, signal: AbortSignal): Promise<GalleryWorkspaceState> {
    const pending = { id: `session-vw-gallery-${randomUUID()}`, ...(name === undefined ? {} : { name }) }
    const next = { ...binding, pending }
    await this.persist(next)
    return this.snapshot(await this.finishPending(next, workspace), workspace, signal)
  }

  private async finishPending(binding: GalleryBinding, workspace: NativeGalleryWorkspace): Promise<GalleryBinding> {
    const { pending, ...record } = binding
    if (pending === undefined) return binding
    await this.native.createOrRecoverSession(workspace, pending.id, pending.name)
    const completed = {
      ...record, activeSessionId: pending.id,
      ...(pending.name === undefined ? {} : { names: { ...record.names, [pending.id]: pending.name } }),
    }
    await this.persist(completed)
    return completed
  }

  private async snapshot(binding: GalleryBinding, workspace: NativeGalleryWorkspace, signal: AbortSignal, changedTitleId?: string): Promise<GalleryWorkspaceState> {
    const members = new Set(workspace.sessionIds)
    const listed = (await this.native.listSessions(workspace, signal))
      .filter(session => members.has(session.id) && session.id !== binding.pending?.id)
    const byId = new Map(listed.map(session => [session.id, session]))
    const order = changedTitleId === undefined ? workspace.sessionIds
      : [...workspace.sessionIds.filter(id => id !== changedTitleId), changedTitleId]
    const ordered = order.flatMap(id => byId.get(id) ?? [])
    const titles = uniqueGallerySessionTitles(ordered)
    for (const session of ordered) {
      const title = titles.get(session.id)
      if (signal.aborted || !title || title === session.name) continue
      this.applyingTitles.add(session.id)
      try {
        if (await this.native.renameSessionTitle(workspace, session.id, session.name, title)) {
          byId.set(session.id, { ...session, name: title })
        }
      } finally {
        this.applyingTitles.delete(session.id)
      }
    }
    const sessions = listed.map(session => ({ ...session,
      name: byId.get(session.id)?.name || binding.names?.[session.id] || '' }))
    const current = sessions.find(session => session.id === binding.activeSessionId) ?? sessions[0]
    return {
      workspace: { id: workspace.id, name: workspace.name }, sessions,
      ...(current === undefined ? {} : { activeSessionId: current.id }),
    }
  }
}
