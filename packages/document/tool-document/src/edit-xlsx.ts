/** Bounded XLSX revision for the managed Desktop workspace. */
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { link, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join } from 'node:path'
import { promisify } from 'node:util'
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { FsError } from '@deepseek-ai/dsh-fs'
import { createUserMessage, type UserMessage } from '@deepseek-ai/dsh-llm'
import { brandString } from '@deepseek-ai/dsh-brand'
import { OfficeKitError } from '@deepseek-ai/dsh-office-kit'
import type { OfficeSourceKey } from '@deepseek-ai/dsh-office-kit/types'
import type {} from '@deepseek-ai/dsh-sandbox-policy'
import { isModelInvocable, renderSkillContent } from '@deepseek-ai/dsh-skill'
import type {} from '@deepseek-ai/dsh-system-prompt'
import type {} from '@deepseek-ai/dsh-tool-present/types'
import { defineTool, type ToolExecution } from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-working-directory'
import { extensionOf } from './formats.ts'

const run = promisify(execFile)
const maxWorkbookBytes = 32 * 1024 * 1024
const cellTypes = [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }, { type: 'null' }] as const
type CellValue = string | number | boolean | null

const parameters = {
  input: { type: 'string', required: true, description: 'Source XLSX path relative to the workspace or absolute.' },
  output: { type: 'string', required: true, description: 'New XLSX filename in the workspace, with no directories.' },
  sheet: { type: 'string', required: true, description: 'Exact worksheet name from the selection.' },
  range: { type: 'string', required: true, description: 'Exact sidebar A1 cell or rectangular range, such as C3 or B2:C3.' },
  edits: {
    type: 'array', required: true, description: 'From 1 to 200 existing cells in the selection.',
    items: {
      type: 'object', additionalProperties: false, properties: {
        cell: { type: 'string', required: true, description: 'An A1 cell address.' },
        before: { oneOf: cellTypes, description: 'Exact current value when supplied by the user or selection. Omit when unavailable to read it inside the tool.' },
        after: { oneOf: cellTypes, required: true, description: 'New value, or the new formula including its leading equals sign.' },
      },
    },
  },
  recalculate: { type: 'boolean', description: 'Enable when the user asks to refresh calculated results. Formula edits always recalculate automatically.' },
  final: {
    type: 'boolean',
    description: 'For a single fixed sidebar edit, set true when the revised file and its verification receipt fully satisfy the request. '
      + 'Leave unset when the user also wants analysis, other tasks, or a separate written response.',
  },
} as const

interface EditRequest {
  input: string
  output: string
  sheet: string
  range: string
  edits: readonly { cell: string; before?: CellValue; after: CellValue }[]
  recalculate?: boolean
  final?: boolean
}

interface SidebarSelection {
  file: string
  sheet: string
  range: string
}

interface EditReceipt {
  changes: { cell: string; before: CellValue; after: CellValue }[]
}

interface CalculationReceipt {
  verified: number
  errors: number
  unverified: number
  selectedResults: { cell: string; status: string; type?: string; value?: string }[]
}

interface EditResult extends EditReceipt {
  file: string
  recalculation: 'skipped' | 'complete' | 'partial' | 'failed'
  calculations?: CalculationReceipt
}

function sidebarSelection(message: UserMessage | undefined): SidebarSelection | undefined {
  if (message?.content.length !== 1 || message.content[0]?.type !== 'text') return
  const [heading, location, instruction] = message.content[0].text.split('\n', 3)
  const prefix = '指定位置（JSON）：'
  if (!heading?.startsWith('使用随包 Office 指定位置修订工具。')
    || !location?.startsWith(prefix) || !instruction?.startsWith('修改要求：')) return
  try {
    const target = JSON.parse(location.slice(prefix.length))
    const { sheet, range } = target?.region ?? {}
    if (target?.kind !== 'xlsx' || typeof target.file !== 'string' || extensionOf(target.file) !== 'xlsx'
      || typeof sheet !== 'string' || typeof range !== 'string') return
    return { file: target.file, sheet, range }
  } catch {
    return undefined
  }
}

function deliveryDescription(result: EditResult): string {
  const cells = result.changes.slice(0, 3).map(({ cell, after }) => {
    const calculation = result.calculations?.selectedResults.find(item => item.cell === cell && item.status === 'verified')
    const value = calculation?.value === undefined ? '' : `，计算结果 ${calculation.value.slice(0, 80)}`
    return `${cell} 改为 ${String(after ?? '空白').slice(0, 80)}${value}`
  })
  if (result.changes.length > cells.length) cells.push(`共修改 ${result.changes.length} 个单元格`)
  if (result.recalculation === 'failed' || result.recalculation === 'partial') cells.push('部分公式结果待核对')
  return cells.join('；')
}

/** Use the same Session delivery event as `present`, after the edited file has been committed. */
export function registerXlsxEdit(ctx: Context, runtime: string): void {
  const prompt = ctx.get('systemPrompt')
  prompt?.section({
    name: 'office:xlsx-edit-delivery',
    order: prompt.getSectionOrder('DELIVERABLE_FILE_REFERENCES') + 1,
    text: 'For a fixed Excel sidebar selection, Office instructions are loaded in the current step. Call office_edit_xlsx '
      + 'directly. Use final:true when the file and verified receipt complete the whole request. The tool publishes '
      + 'the file card and can end such a turn. Additional user requests still need a response. Do not re-open the '
      + 'saved file, invoke the shell, or call present solely to verify or deliver a successful edit.',
  })
  const selections = new WeakMap<Agent, { turn: number; selection: SidebarSelection }>()
  ctx.on('agent/pre-step', async ({ agent, messages, turn, signal }, next) => {
    const userMessages = messages.filter(message => message.source.kind === 'user')
    const decision = await next()
    if (decision.kind === 'reject') return decision
    if (userMessages.length === 0) return decision
    selections.delete(agent)
    const selection = sidebarSelection(userMessages.length === 1 ? userMessages[0] : undefined)
    if (selection === undefined || ctx.tools.get('office_edit_xlsx', agent) !== tool) return decision
    const cwd = await ctx.workingDirectory.ensure(agent, signal)
    const skill = await ctx.get('skills')?.get('office', { cwd, signal, scope: agent })
    signal.throwIfAborted()
    if (skill === undefined || !isModelInvocable(skill)) return decision
    selections.set(agent, { turn, selection })
    return {
      ...decision,
      messages: [...decision.messages, createUserMessage({
        source: { kind: 'skill-invocation', name: 'office', form: 'instructions' },
        content: [{ type: 'text', text: renderSkillContent(skill) }],
      })],
    }
  })
  const pending = new WeakMap<ToolExecution, EditResult>()
  const tool = defineTool({
    name: 'office_edit_xlsx',
    description: 'Edit and deliver an XLSX selection in one call. Use the supplied sheet, range and changes directly. '
      + 'Reads missing original cell values itself. Recalculates formula edits and saves verified values for the sidebar. '
      + 'Ordinary edits skip recalculation. The finished file is automatically presented.',
    parameters,
    timeoutMs: 120_000,
    output: {
      schema: {
        type: 'object', additionalProperties: false, properties: {
          file: { type: 'string', required: true },
          recalculation: { type: 'string', enum: ['skipped', 'complete', 'partial', 'failed'], required: true },
          changes: {
            type: 'array', required: true, items: {
              type: 'object', additionalProperties: false, properties: {
                cell: { type: 'string', required: true },
                before: { oneOf: cellTypes, required: true },
                after: { oneOf: cellTypes, required: true },
              },
            },
          },
          calculations: {
            type: 'object', additionalProperties: false, properties: {
              verified: { type: 'integer', required: true },
              errors: { type: 'integer', required: true },
              unverified: { type: 'integer', required: true },
              selectedResults: {
                type: 'array', required: true, items: {
                  type: 'object', additionalProperties: false, properties: {
                    cell: { type: 'string', required: true },
                    status: { type: 'string', required: true },
                    type: { type: 'string' },
                    value: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
      render: (_args, value) => [{
        type: 'text', text: `Presented ${value.file}\n${JSON.stringify(value)}`,
      }],
    },
    isConcurrencySafe: () => false,
    async execute(args, exec): Promise<EditResult> {
      const result = await editXlsx(ctx, runtime, args, exec)
      pending.set(exec, result)
      const agent = exec.agent
      const current = agent === undefined ? undefined : selections.get(agent)
      if (args.final === true && agent !== undefined && current !== undefined
        && ctx.agents.turnBoundaryOf(agent.session).lastTurn === current.turn
        && args.input === current.selection.file && args.sheet === current.selection.sheet && args.range === current.selection.range
        && (result.recalculation === 'complete' || result.recalculation === 'skipped')) {
        exec.concludeTurn()
      }
      return result
    },
    presentCall: args => ({ card: 'generic', title: `Edit ${args.sheet} · ${args.range}`, kind: 'other', locations: [{ path: args.input }] }),
  })
  ctx.tools.register(tool)
  ctx.on('tools/result', (exec, result) => {
    const delivery = pending.get(exec)
    pending.delete(exec)
    if (delivery === undefined || exec.agent === undefined || result.isError) return
    const session = exec.agent.session
    const boundary = ctx.agents.turnBoundaryOf(session)
    if (boundary.openTurnStartSeq === null) return
    session.append('deliverables/presented', {
      turn: boundary.lastTurn, callId: exec.callId,
      files: [{ path: delivery.file, description: deliveryDescription(delivery) }],
    })
  })
}

async function editXlsx(ctx: Context, runtime: string, args: EditRequest, exec: ToolExecution): Promise<EditResult> {
  const { agent, signal } = exec
  const policyService = ctx.get('sandboxPolicy')
  if (agent === undefined || policyService === undefined) throw new Error('XLSX editing requires a managed workspace session')
  if (extensionOf(args.input) !== 'xlsx' || extensionOf(args.output) !== 'xlsx'
    || /[\\/:*?"<>|\x00-\x1f]/u.test(args.output)
    || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])\./iu.test(args.output)
    || args.output.length > 180 || args.edits.length < 1 || args.edits.length > 200) {
    throw new Error('Use an XLSX source, a new XLSX filename, and 1 to 200 selected cells')
  }
  const policy = policyService.resolve({ session: agent.session })
  if (policy.mode === 'read-only') throw new FsError('The workspace is read-only', 'FS_SANDBOX_DENIED')
  const cwd = await ctx.workingDirectory.ensure(agent, signal)
  const options = { cwd, signal }
  const fs = ctx.fs
  const directory = await fs.resolve(cwd, options)
  const workspace = await fs.resolve(policy.workspaceRoot, options)
  const directoryPath = fs.processPath(directory)
  if (!isAbsolute(directoryPath) || fs.processPathFromHostPath(directoryPath) !== directoryPath
    || !fs.contains(workspace, directory)) {
    throw new FsError('Choose a local Session workspace for XLSX editing', 'FS_SANDBOX_DENIED')
  }
  const target = await fs.resolve(args.input, options)
  const original = await fs.stat(target, signal)
  if (original?.type !== 'file') throw new Error('The source workbook is not an existing regular file')
  if (await fs.lstat(args.output, { cwd }, signal) !== undefined) throw new Error('Choose a new output filename')
  const destination = join(directoryPath, args.output)
  const bytes = await fs.readBytes(target, signal, maxWorkbookBytes)
  if ((await fs.stat(target, signal))?.version !== original.version) throw new Error('The source workbook changed during reading')
  const plan = JSON.stringify({ sheet: args.sheet, range: args.range, edits: args.edits, inspectMissingBefore: true })
  if (Buffer.byteLength(plan) > 256 * 1024) throw new Error('The edit plan exceeds 256 KiB')

  const dependencies = join(runtime, 'dependencies')
  const python = join(dependencies, 'python', ...(process.platform === 'win32' ? ['python.exe'] : ['bin', 'python3']))
  const editor = join(dependencies, 'office-reader', 'edit-office-region.py')
  const invoke = async (...params: string[]): Promise<unknown> => {
    try {
      const { stdout } = await run(python, ['-I', '-X', 'utf8', editor, ...params], {
        signal, timeout: 30_000, windowsHide: true, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
      })
      return JSON.parse(stdout)
    } catch (error) {
      signal.throwIfAborted()
      if (error instanceof Error && 'stderr' in error && typeof error.stderr === 'string' && error.stderr.trim()) {
        throw new Error(error.stderr.trim().slice(0, 400), { cause: error })
      }
      throw error
    }
  }
  const staging = await mkdtemp(join(directoryPath, '.office-edit-'))
  try {
    const originalCopy = join(staging, 'source.xlsx')
    const edited = join(staging, 'edited.xlsx')
    const specification = join(staging, 'edits.json')
    await Promise.all([writeFile(originalCopy, bytes, { signal }), writeFile(specification, plan, { signal })])
    const receipt = await invoke(originalCopy, edited, specification) as EditReceipt
    const result: EditResult = { file: destination, changes: receipt.changes, recalculation: 'skipped' }
    let revised = edited
    if (args.recalculate === true || receipt.changes.some(change => typeof change.after === 'string' && change.after.startsWith('='))) {
      try {
        const kit = ctx.get('officeKit')
        if (kit === undefined) throw new OfficeKitError('unavailable', 'The workbook calculator is unavailable')
        const size = (await stat(edited)).size
        const output = await kit.recalculate({
          extension: 'xlsx', format: 'xlsx',
          output: { owner: agent.session.id, name: 'calculated.xlsx' },
          source: {
            key: brandString<OfficeSourceKey>(randomUUID()), version: '1', bytes: size,
            async read(conversionSignal, limit) {
              if (size > limit) throw new OfficeKitError('input-too-large', 'The revised workbook exceeds the calculation limit')
              return { version: '1', bytes: await readFile(edited, { signal: conversionSignal }) }
            },
          },
        }, signal)
        const merged = join(staging, 'verified.xlsx')
        const { verified, errors, unverified, selectedResults } =
          await invoke('--formula-cache', edited, output.path, merged, args.sheet, args.range) as CalculationReceipt
        result.calculations = { verified, errors, unverified, selectedResults }
        result.recalculation = errors || unverified ? 'partial' : 'complete'
        revised = merged
      } catch (error) {
        signal.throwIfAborted()
        ctx.logger.warn('office_edit_xlsx: recalculation did not complete: %s', error instanceof Error ? error.message : String(error))
        result.recalculation = 'failed'
      }
    }
    const currentPolicy = policyService.resolve({ session: agent.session })
    const currentWorkspace = await fs.resolve(currentPolicy.workspaceRoot, options)
    const currentDirectory = await fs.resolve(dirname(destination), options)
    if (currentPolicy.mode === 'read-only' || currentDirectory.targetKey !== directory.targetKey
      || !fs.contains(currentWorkspace, currentDirectory)) {
      throw new FsError('The workspace changed before XLSX delivery', 'FS_SANDBOX_DENIED')
    }
    if ((await fs.stat(target, signal))?.version !== original.version) throw new Error('The source workbook changed before delivery')
    signal.throwIfAborted()
    // Publish a complete file atomically without replacing an existing destination.
    await link(revised, destination)
  return result
  } finally {
    await rm(staging, { recursive: true, force: true }).catch(error => {
      ctx.logger.warn('office_edit_xlsx: temporary files could not be removed: %s', String(error))
    })
  }
}
