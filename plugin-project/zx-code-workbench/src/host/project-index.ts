import { createHash } from 'node:crypto'
import { lstat, open, readdir, realpath } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'
import ts from 'typescript'
import type { CodeSymbol, IndexedSymbol } from '../shared/contracts.ts'
import type { Topic } from '../shared/workbench.ts'
import { createSymbolSearch } from './retrieval.ts'
import { serverTopics } from './topics.ts'

const roots = ['src', 'packages/protocol/src']
const indexable = /\.[cm]?[jt]sx?$/iu
const maxSourceBytes = 768 * 1024
const maxProjectBytes = 24 * 1024 * 1024
const maxFiles = 1800

function within(root: string, file: string) {
  const path = relative(root, file)
  return path !== '' && !isAbsolute(path) && !path.split(sep).includes('..')
}

async function readSource(root: string, file: string) {
  const entry = await lstat(file)
  if (!entry.isFile() || entry.isSymbolicLink() || !within(root, await realpath(file))) return undefined
  if (entry.size > maxSourceBytes) throw new Error('源文件超过本项目的索引大小上限。')
  const handle = await open(file, 'r')
  try {
    const opened = await handle.stat()
    const current = await lstat(file)
    if (!current.isFile() || opened.ino !== current.ino || opened.dev !== current.dev
      || !within(root, await realpath(file))) throw new Error('索引期间的源码位置发生变化。')
    const buffer = Buffer.alloc(Math.min(maxSourceBytes + 1, opened.size + 1))
    let bytesRead = 0
    while (bytesRead < buffer.length) {
      const result = await handle.read(buffer, bytesRead, buffer.length - bytesRead, bytesRead)
      if (result.bytesRead === 0) break
      bytesRead += result.bytesRead
    }
    const after = await handle.stat()
    if (bytesRead !== opened.size || after.size !== opened.size || after.mtimeMs !== opened.mtimeMs) {
      throw new Error('索引期间有源码改动，请重新建立索引。')
    }
    return buffer.subarray(0, bytesRead).toString('utf8')
  } finally {
    await handle.close()
  }
}

function declarationName(node: ts.Node): string | undefined {
  if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isClassDeclaration(node)
    || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) return node.name?.getText()
  if (ts.isVariableDeclaration(node) && node.initializer
    && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) return node.name.getText()
  return undefined
}

/**
 * Build a read-only index over the configured Zhixun server source directories.
 * @param configuredRoot - Host-configured repository root.
 * @returns The active symbol index, source snapshot and static calls.
 */
export async function indexServer(configuredRoot: string) {
  const root = await realpath(configuredRoot)
  const sources = new Map<string, string>()
  const directories = new Set<string>(['/repo'])
  let totalBytes = 0
  async function collect(dir: string): Promise<void> {
    const entry = await lstat(dir)
    if (!entry.isDirectory() || entry.isSymbolicLink() || !within(root, await realpath(dir))) return
    const relativeDir = '/repo/' + relative(root, dir).split(sep).join('/')
    for (let parent = relativeDir; parent.startsWith('/repo'); parent = dirname(parent).replaceAll('\\', '/')) {
      directories.add(parent)
      if (parent === '/repo') break
    }
    const children = await readdir(dir, { withFileTypes: true })
    for (const child of children.sort((a, b) => a.name.localeCompare(b.name))) {
      if (child.name.startsWith('.') || ['node_modules', 'dist', 'coverage', 'vendor'].includes(child.name) || child.isSymbolicLink()) continue
      const candidate = join(dir, child.name)
      if (child.isDirectory()) await collect(candidate)
      else if (child.isFile() && indexable.test(child.name) && !/\.d\.[cm]?ts$/iu.test(child.name)) {
        const text = await readSource(root, candidate)
        if (text === undefined) continue
        totalBytes += Buffer.byteLength(text)
        if (sources.size >= maxFiles || totalBytes > maxProjectBytes) throw new Error('当前项目超过索引容量上限。')
        sources.set('/repo/' + relative(root, candidate).split(sep).join('/'), text)
      }
    }
  }
  for (const scope of roots) await collect(join(root, scope))
  if (!sources.has('/repo/src/server.ts') || !sources.has('/repo/packages/protocol/src/index.ts')) throw new Error('请选择包含服务端源码和共享协议的智询服务端目录。')
  const hash = createHash('sha256')
  for (const entry of sources) hash.update(JSON.stringify(entry))
  const generation = hash.digest('hex')
  const settings: ts.CompilerOptions = { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext, allowJs: true, noLib: true }
  const host = ts.createCompilerHost(settings)
  host.getCurrentDirectory = () => '/repo'
  host.getCanonicalFileName = path => path
  host.readFile = path => sources.get(path)
    ?? (path === '/repo/package.json' ? '{"type":"module"}' : undefined)
  host.fileExists = path => host.readFile(path) !== undefined
  host.directoryExists = path => directories.has(path)
  host.getDirectories = () => []
  host.realpath = path => path
  host.getSourceFile = (path, version) => {
    const text = sources.get(path)
    return text === undefined ? undefined : ts.createSourceFile(path, text, version, true)
  }
  const program = ts.createProgram([...sources.keys()], settings, host)
  const checker = program.getTypeChecker()
  const definitions = new Map<ts.Node, CodeSymbol>()
  const symbols = new Map<string, CodeSymbol>()
  const searchable: IndexedSymbol[] = []
  const lines = new Map<string, string[]>()
  const calls = new Map<string, { incoming: Set<string>; outgoing: Set<string> }>()
  function register(file: ts.SourceFile, node: ts.Node, name: string, scope: string) {
    const path = file.fileName.slice('/repo/'.length)
    const startLine = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1
    const endLine = file.getLineAndCharacterOfPosition(node.end).line + 1
    const key = path + '#' + scope + name
    const uid = symbols.has(key) ? key + '@' + startLine + ':' + node.pos : key
    const symbol = { uid, name, relativePath: path, startLine, endLine }
    const text = node === file ? file.text.slice(0, 3000) : lines.get(path)!
      .slice(Math.max(0, startLine - 3), Math.min(endLine, startLine + 70)).join('\n')
    definitions.set(node, symbol)
    symbols.set(uid, symbol)
    calls.set(uid, { incoming: new Set(), outgoing: new Set() })
    searchable.push({ ...symbol, text })
    return symbol
  }
  for (const file of program.getSourceFiles()) {
    const path = file.fileName.slice('/repo/'.length)
    lines.set(path, file.text.split(/\r?\n/))
    register(file, file, path.split('/').at(-1)!, '')
    function collectSymbols(node: ts.Node, scope: string) {
      const label = declarationName(node)
      if (label) register(file, node, label, scope)
      ts.forEachChild(node, child => collectSymbols(child, label ? scope + label + '.' : scope))
    }
    ts.forEachChild(file, node => collectSymbols(node, ''))
  }
  for (const file of program.getSourceFiles()) {
    function visit(node: ts.Node, owner: CodeSymbol) {
      const caller = definitions.get(node) ?? owner
      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const declaration = checker.getResolvedSignature(node)?.declaration
        const callee = declaration && (definitions.get(declaration) ?? (declaration.parent && definitions.get(declaration.parent)))
        if (callee) {
          calls.get(caller.uid)!.outgoing.add(callee.uid)
          calls.get(callee.uid)!.incoming.add(caller.uid)
        }
      }
      ts.forEachChild(node, child => visit(child, caller))
    }
    visit(file, definitions.get(file)!)
  }
  const topics: Topic[] = serverTopics.flatMap(({ id, title, summary, refs }) => {
    const evidence = refs.map(([path, name]) => Array.from(symbols.values()).find(item => item.relativePath === path && item.name === name))
    return evidence.every(item => item !== undefined) ? [{ id, title, summary, evidence }] : []
  })
  const search = createSymbolSearch(searchable)
  return {
    generation, files: sources.size, symbols, lines, calls, topics, search,
    callCount: Array.from(calls.values()).reduce((count, edges) => count + edges.outgoing.size, 0),
  }
}
