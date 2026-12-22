import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { link, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, extname, isAbsolute, join } from 'node:path'
import { promisify } from 'node:util'
import type { Context } from '@deepseek-ai/cordis'
import type { FileAttachmentRef } from '@deepseek-ai/dsh-attachment'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { FsError } from '@deepseek-ai/dsh-fs'
import { brandString } from '@deepseek-ai/dsh-brand'
import { OfficeKitError } from '@deepseek-ai/dsh-office-kit'
import type { OfficeSourceKey } from '@deepseek-ai/dsh-office-kit/types'
import type {} from '@deepseek-ai/dsh-sandbox-policy'
import type {} from '@deepseek-ai/dsh-tool-present/types'
import { AgentToolRegistry } from '@deepseek-ai/dsh-tools/pipeline'
import { defineTool, type ToolExecution } from '@deepseek-ai/dsh-tools'

const run = promisify(execFile)
const maxBytes = 32 * 1024 * 1024
const input = { type: 'string', description: 'Workspace path or exact attachment filename. Omit to read the most recent matching upload.' } as const
const result = {
  schema: { type: 'object', additionalProperties: false, properties: { data: { type: 'string', required: true } } },
  render: (_args: unknown, value: { data: string }) => [{ type: 'text' as const, text: value.data }],
} as const

function uploadedFile(exec: ToolExecution, extension: string, name?: string): FileAttachmentRef | undefined {
  const messages = exec.agent?.session.deriveMessages() ?? []
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]!
    if (message.role !== 'user' || message.source?.kind !== 'user') continue
    const candidates = message.content.flatMap(part => part.type === 'file'
      && extname(part.attachment.name).toLowerCase() === extension
      && (name === undefined || name === part.attachment.name) ? [part.attachment] : [])
    if (candidates.length > 1) throw new Error('Multiple matching attachments. Specify the exact uploaded file or workspace path.')
    if (candidates.length === 1) return candidates[0]
  }
  return undefined
}

async function sourceFile(ctx: Context, exec: ToolExecution, extension: string, path?: string) {
  if (exec.agent === undefined) throw new Error('Office reading requires an Agent session')
  const cwd = await ctx.workingDirectory.ensure(exec.agent, exec.signal)
  const ref = uploadedFile(exec, extension, path)
  if (ref !== undefined) {
    const attachments = ctx.get('attachments')
    if (ref.bytes > maxBytes) throw new Error('The attachment exceeds 32 MiB')
    if (attachments === undefined) throw new Error('The attachment provider is unavailable')
    const chunks: Uint8Array[] = []
    let received = 0
    for await (const chunk of attachments.readFileStream(ref, exec.signal)) {
      received += chunk.length
      if (received > ref.bytes || received > maxBytes) throw new Error('The attachment exceeds its declared size')
      chunks.push(chunk)
    }
    if (received !== ref.bytes) throw new Error('The stored attachment is incomplete')
    return { cwd, name: ref.name, bytes: Buffer.concat(chunks, received) }
  }
  if (path === undefined || extname(path).toLowerCase() !== extension) throw new Error(`Choose a ${extension} attachment or workspace file`)
  const options = { cwd, signal: exec.signal }
  const file = await ctx.fs.resolve(path, options)
  const original = await ctx.fs.stat(file, exec.signal)
  if (original?.type !== 'file') throw new Error('The source file was not found')
  const bytes = await ctx.fs.readBytes(file, exec.signal, maxBytes)
  if ((await ctx.fs.stat(file, exec.signal))?.version !== original.version) throw new Error('The source changed during the read')
  return { cwd, name: basename(path), bytes }
}

async function invoke(exec: ToolExecution, executable: string, args: readonly string[]): Promise<string> {
  try {
    const { stdout } = await run(executable, args, { signal: exec.signal, timeout: 55_000,
      windowsHide: true, encoding: 'utf8', maxBuffer: 3 * 1024 * 1024 })
    return stdout
  } catch (error) {
    exec.signal.throwIfAborted()
    if (error instanceof Error && 'stderr' in error && typeof error.stderr === 'string' && error.stderr.trim()) {
      throw new Error(error.stderr.trim().slice(0, 600), { cause: error })
    }
    throw error
  }
}

async function exportDirectory(ctx: Context, exec: ToolExecution, cwd: string, output: string) {
  if (exec.agent === undefined || !/^[^\\/:*?"<>|\x00-\x1f]{1,160}\.(xlsx|csv)$/iu.test(output)
    || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])\./iu.test(output)) throw new Error('Choose a new .xlsx or .csv filename')
  const policy = ctx.get('sandboxPolicy')?.resolve({ session: exec.agent.session })
  if (policy === undefined || policy.mode === 'read-only') throw new FsError('The workspace is read-only', 'FS_SANDBOX_DENIED')
  const options = { cwd, signal: exec.signal }
  const [directory, workspace] = await Promise.all([ctx.fs.resolve(cwd, options), ctx.fs.resolve(policy.workspaceRoot, options)])
  const absolute = ctx.fs.processPath(directory)
  if (!isAbsolute(absolute) || ctx.fs.processPathFromHostPath(absolute) !== absolute || !ctx.fs.contains(workspace, directory)) {
    throw new FsError('Choose a local workspace for export', 'FS_SANDBOX_DENIED')
  }
  if (await ctx.fs.lstat(output, { cwd }, exec.signal) !== undefined) throw new Error('Choose a new output filename')
  return { absolute, targetKey: directory.targetKey }
}

async function inStaging<T>(ctx: Context, root: string, run: (directory: string) => Promise<T>): Promise<T> {
  const directory = await mkdtemp(join(root, '.dsh-office-read-'))
  try {
    return await run(directory)
  } finally {
    await rm(directory, { recursive: true, force: true }).catch(error => ctx.logger.warn('office reader cleanup: %s', String(error)))
  }
}

interface WorkbookReport extends Record<string, unknown> {
  formulaCheck?: { status: string; locations: string[]; message?: string }
}

/** Only the private snapshot already authorized by sourceFile may be recalculated. */
async function querySnapshot(ctx: Context, exec: ToolExecution, python: string, command: string[],
  sourceKey: string, workbook: string, size: number, stage: string): Promise<WorkbookReport> {
  const result = JSON.parse(await invoke(exec, python, command)) as WorkbookReport
  if (result.formulaCheck?.status !== 'needsRecalculation') return result
  const kit = ctx.get('officeKit')
  if (kit !== undefined) {
    try {
      const bytes = await kit.recalculateForQuery({
        key: brandString<OfficeSourceKey>(sourceKey), version: sourceKey, bytes: size,
        async read(signal, limit) {
          if (size > limit) throw new OfficeKitError('input-too-large', 'Workbook exceeds the calculation limit')
          return { bytes: await readFile(workbook, { signal }), version: sourceKey }
        },
      }, exec.signal)
      const calculated = join(stage, 'recalculated.xlsx')
      await writeFile(calculated, bytes, { signal: exec.signal, flag: 'wx' })
      return JSON.parse(await invoke(exec, python, [...command, '--calculated', calculated])) as WorkbookReport
    } catch (error) {
      exec.signal.throwIfAborted()
      ctx.logger.warn('Workbook formula verification failed (%s)', error instanceof Error ? error.name : 'unknown')
    }
  }
  result.formulaCheck.status = 'blocked'
  result.formulaCheck.message = '无法核验公式结果，未统计或导出。请在 Excel 中检查所列位置。'
  return result
}

interface Segment { location: string; text: string; truncated?: boolean; status?: 'no-text-layer' }
interface ScopeFilter { column: string; value: string | number }

/** Register bundled, workspace-authorized readers without depending on a native shell. */
export function registerLargeOfficeReads(ctx: Context, runtime: string): (agent: Agent) => void {
  const readers = new AgentToolRegistry()
  const dependencies = join(runtime, 'dependencies')
  const python = join(dependencies, 'python', ...(process.platform === 'win32' ? ['python.exe'] : ['bin', 'python3']))
  const node = join(dependencies, 'node', 'bin', process.platform === 'win32' ? 'node.exe' : 'node')
  const reader = join(dependencies, 'office-reader')
  const pending = new WeakMap<ToolExecution, string>()
  const scopes = new WeakMap<Agent, { key: string; filters: readonly ScopeFilter[] }>()
  const workbookUploads = new WeakSet<Agent>()
  const pdfUploads = new WeakSet<Agent>()
  const update = (agent: Agent): void => readers.set(agent, [
    ...(workbookUploads.has(agent) ? ['office_workbook_query'] : []),
    ...(pdfUploads.has(agent) ? ['office_pdf_read'] : []),
  ])
  // Claim precedes tool resolution; an uploaded document can use its reader on
  // the first model request, before the Office skill injection enters history.
  ctx.on('agent/inbox/claimed', ({ agent, message }) => {
    if (message.source.kind !== 'user') return
    for (const part of message.content) {
      if (part.type !== 'file') continue
      const extension = extname(part.attachment.name).toLowerCase()
      if (extension === '.xlsx') workbookUploads.add(agent)
      if (extension === '.pdf') pdfUploads.add(agent)
    }
    update(agent)
  })
  ctx.effect(() => readers.register(defineTool({
    name: 'office_workbook_query',
    description: 'Analyze every matching row of an uploaded XLSX. Query the records table with a read-only SQLite SELECT; original headers are column names, _sheet and _row give the exact source location. Omit query for file schema; supply output to deliver a new XLSX/CSV. In follow-ups use the same workbook and carry forward previous filters. If formulaCheck is blocked, report the affected cells and reason. Never answer from saved caches or claim an export.',
    parameters: {
      input,
      headerRow: { type: 'integer', description: 'First row with table headers. Defaults to row 1.' },
      query: { type: 'string', description: 'A single SQLite SELECT, with quoted header names, explicit filters, and optional grouping and ordering. Whole workbook unless filtered by _sheet.' },
      scope: { type: 'array', description: 'Use equality filters the employee wants to carry into the next follow-up. Put the named department, status, and sheet here. When limiting a previous winning department, include that department explicitly.',
        items: { type: 'object', additionalProperties: false, properties: {
          column: { type: 'string', required: true }, value: { oneOf: [{ type: 'string' }, { type: 'number' }], required: true },
        } } },
      resetScope: { type: 'boolean', description: 'Clear earlier filters when the employee starts a new question or explicitly widens the scope.' },
      output: { type: 'string', description: 'New .xlsx or .csv filename. For a detail export select _sheet and _row before the requested source columns.' },
    },
    timeoutMs: 65_000,
    output: result,
    isConcurrencySafe: () => false,
    async execute(args, exec) {
      if (args.query !== undefined && args.query.length > 4000) throw new Error('The query exceeds 4,000 characters')
      if (args.output !== undefined && args.query === undefined) throw new Error('Export requires a query')
      const agent = exec.agent
      if (agent === undefined) throw new Error('Workbook queries require an Agent session')
      const source = await sourceFile(ctx, exec, '.xlsx', args.input)
      const sourceKey = createHash('sha256').update(source.bytes).update(String(args.headerRow ?? 1)).digest('hex')
      const previous = scopes.get(agent)
      const inherited = args.resetScope !== true && previous?.key === sourceKey ? previous.filters : []
      const filters = [...new Map([...inherited, ...(args.scope ?? [])].map(item => [item.column, item])).values()]
      if (filters.length > 16 || filters.some(item => item.column.length > 120
        || (typeof item.value === 'string' && item.value.length > 200))) throw new Error('The filter values exceed the scope limit')
      const destination = args.output === undefined ? undefined : await exportDirectory(ctx, exec, source.cwd, args.output)
      return inStaging(ctx, destination?.absolute ?? tmpdir(), async stage => {
        const workbook = join(stage, 'source.xlsx')
        await writeFile(workbook, source.bytes, { signal: exec.signal })
        const command = ['-I', '-X', 'utf8', join(reader, 'query-workbook.py'), workbook]
        if (args.headerRow !== undefined) command.push('--header-row', String(args.headerRow))
        if (args.query !== undefined) {
          const queryPath = join(stage, 'query.sql')
          await writeFile(queryPath, args.query, { signal: exec.signal })
          command.push('--query-file', queryPath)
        }
        if (filters.length > 0) {
          const scopePath = join(stage, 'scope.json')
          await writeFile(scopePath, JSON.stringify(filters), { signal: exec.signal })
          command.push('--scope-file', scopePath)
        }
        const output = args.output === undefined ? undefined : join(stage, args.output)
        if (output !== undefined) command.push('--export', output)
        const report = await querySnapshot(ctx, exec, python, command, sourceKey, workbook, source.bytes.byteLength, stage)
        report.file = source.name
        if (report.formulaCheck && report.formulaCheck.status !== 'verified') return { data: JSON.stringify(report) }
        if (output !== undefined && destination !== undefined && args.output !== undefined) {
          const current = await exportDirectory(ctx, exec, source.cwd, args.output)
          if (current.targetKey !== destination.targetKey) throw new FsError('The workspace changed during export', 'FS_SANDBOX_DENIED')
          const file = join(current.absolute, args.output)
          exec.signal.throwIfAborted()
          await link(output, file)
          pending.set(exec, file)
          report.export = { ...(report.export as object), path: file }
        }
        if (filters.length > 0) scopes.set(agent, { key: sourceKey, filters })
        else scopes.delete(agent)
        return { data: JSON.stringify(report) }
      })
    },
  })), 'tool-document: workbook reader')

  ctx.effect(() => readers.register(defineTool({
    name: 'office_pdf_read',
    description: 'Read a PDF in one batch with original page numbers. Use for long PDF summaries, fact checks and Q&A. Include keywords for relevant lines across all pages; omit for an excerpt from every page. The result reports actual coverage and pages that may need image reading.',
    parameters: {
      input,
      start: { type: 'integer', description: 'First page. Defaults to page 1.' },
      limit: { type: 'integer', description: 'Pages per batch, up to 128. Defaults to 128.' },
      terms: { type: 'array', items: { type: 'string' }, description: 'Optional keywords; matches any term and preserves source page numbers.' },
    },
    timeoutMs: 65_000,
    output: result,
    async execute(args, exec) {
      const source = await sourceFile(ctx, exec, '.pdf', args.input)
      const start = args.start ?? 1
      const limit = args.limit ?? 128
      if (!Number.isSafeInteger(start) || start < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 128
        || (args.terms?.length ?? 0) > 20 || args.terms?.some(term => term.trim() === '' || term.length > 120)) {
        throw new Error('Provide a valid page range and at most 20 short nonempty keywords')
      }
      return inStaging(ctx, tmpdir(), async stage => {
        const pdf = join(stage, 'source.pdf')
        const index = join(stage, 'pages.jsonl')
        await writeFile(pdf, source.bytes, { signal: exec.signal })
        const coverage = JSON.parse(await invoke(exec, node, [join(reader, 'read-office.mjs'),
          '--start', String(start), '--limit', String(limit), '--index', index, '--', pdf])) as Record<string, unknown>
        delete coverage.index
        const documents = (await readFile(index, { encoding: 'utf8', signal: exec.signal })).trimEnd().split('\n')
          .map(line => JSON.parse(line) as Segment)
        const keywords = args.terms?.map(term => term.trim().toLowerCase()) ?? []
        let budget = 37_000
        const segments = documents.flatMap(segment => {
          const matched = keywords.length === 0 ? segment.text
            : segment.text.split('\n').filter(line => keywords.some(term => line.toLowerCase().includes(term))).join('\n')
          if (matched === '') return []
          const text = matched.slice(0, Math.max(0, Math.min(budget, keywords.length === 0 ? 550 : 2500)))
          budget -= text.length
          return [{ location: segment.location, text, ...(segment.truncated || text.length < matched.length ? { truncated: true } : {}) }]
        })
        return { data: JSON.stringify({ ...coverage, file: source.name, segments, omittedMatchedText: segments.some(segment => segment.truncated) }) }
      })
    },
  })), 'tool-document: pdf reader')

  ctx.on('tools/result', (exec, response) => {
    const file = pending.get(exec)
    pending.delete(exec)
    if (file === undefined || exec.agent === undefined || response.isError) return
    const session = exec.agent.session
    const boundary = ctx.agents.turnBoundaryOf(session)
    if (boundary.openTurnStartSeq !== null) {
      session.append('deliverables/presented', { turn: boundary.lastTurn, callId: exec.callId, files: [{ path: file }] })
    }
  })
  ctx.tools.include(readers)
  return agent => {
    workbookUploads.add(agent)
    pdfUploads.add(agent)
    update(agent)
  }
}
