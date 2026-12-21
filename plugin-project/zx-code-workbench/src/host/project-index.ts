import { createHash } from 'node:crypto'
import { lstat, open, readdir, realpath } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import ts from 'typescript'
import { WorkbenchError } from './errors.ts'
import type { CodeSymbol, IndexedSymbol } from '../shared/contracts.ts'
import type { Topic, Site, EngineInfo } from '../shared/workbench.ts'
import { engines } from './engines.ts'
import { cachedStructure } from './knowledge.ts'
import { createSymbolSearch } from './retrieval.ts'
import { desktopTopics, serverTopics, type TopicDefinition } from './topics.ts'

const indexable = /\.(?:[cm]?[jt]s|[jt]sx)$/iu
const excludedFile = /(?:^|\.)(?:d|tests?|spec|e2e|stories|generated|bench|config|local|secrets?|credentials|min)\./iu
const excludedDirectory = /^(?:node_modules|dist|build|out|target|release|coverage|vendor|tests?|test-support|__tests__|__mocks__|fixtures|__fixtures__|e2e|benchmarks?|local-data)$/iu
const maxSourceBytes = 2 * 1024 * 1024
const maxProjectBytes = 64 * 1024 * 1024
const maxFiles = 8000
type ProjectKind = 'desktop' | 'server' | 'generic'

function within(root: string, file: string) {
  const path = relative(root, file)
  return path !== '' && !isAbsolute(path) && !path.split(sep).includes('..')
}

async function readSource(root: string, file: string) {
  const entry = await lstat(file)
  if (!entry.isFile() || entry.isSymbolicLink() || !within(root, await realpath(file))) return undefined
  if (entry.size > maxSourceBytes) throw new WorkbenchError(422,'源文件超过本项目的索引大小上限。')
  const handle = await open(file, 'r')
  try {
    const opened = await handle.stat()
    const current = await lstat(file)
    if (!current.isFile() || opened.ino !== current.ino || opened.dev !== current.dev
      || !within(root, await realpath(file))) throw new WorkbenchError(422,'索引期间的源码位置发生变化。')
    const buffer = Buffer.alloc(Math.min(maxSourceBytes + 1, opened.size + 1))
    let bytesRead = 0
    while (bytesRead < buffer.length) {
      const result = await handle.read(buffer, bytesRead, buffer.length - bytesRead, bytesRead)
      if (result.bytesRead === 0) break
      bytesRead += result.bytesRead
    }
    const after = await handle.stat()
    if (bytesRead !== opened.size || after.size !== opened.size || after.mtimeMs !== opened.mtimeMs) {
      throw new WorkbenchError(422,'索引期间有源码改动，请重新建立索引。')
    }
    return buffer.subarray(0, bytesRead).toString('utf8')
  } finally {
    await handle.close()
  }
}

function declarationName(node: ts.Node): string | undefined {
  if ((ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) && !node.body) return undefined
  if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isClassDeclaration(node)
    || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
    return node.name && (ts.isIdentifier(node.name) || ts.isPrivateIdentifier(node.name)) ? node.name.text : undefined
  }
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer
    && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) return node.name.getText()
  return undefined
}

/** Discover only supported source layouts. No compiler lookup may consult the real file system. */
export async function snapshot(root: string) {
  const sources = new Map<string, string>()
  const directories = new Set<string>(['/repo'])
  const packages = new Map<string, string | undefined>()
  let totalBytes = 0

  async function children(path: string) {
    const directory = join(root, path)
    if (path && !within(root, await realpath(directory))) return []
    const entries = await readdir(directory, { withFileTypes: true })
    return entries.filter(entry => !entry.name.startsWith('.') && !entry.isSymbolicLink()
      && (!entry.isDirectory() || !excludedDirectory.test(entry.name)))
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  async function collect(path: string) {
    const entries = await children(path)
    const dir = '/repo/' + path
    directories.add(dir)
    const files = entries.filter(entry => entry.isFile() && indexable.test(entry.name) && !excludedFile.test(entry.name))
    for (let i = 0; i < files.length; i += 12) {
      const names = files.slice(i, i + 12).map(file => path + '/' + file.name)
      const texts = await Promise.all(names.map(name => readSource(root, join(root, name))))
      texts.forEach((text, j) => {
        if (text === undefined) return
        totalBytes += Buffer.byteLength(text)
        if (sources.size >= maxFiles || totalBytes > maxProjectBytes) throw new WorkbenchError(422,'当前项目超过索引容量上限。')
        sources.set('/repo/' + names[j], text)
      })
    }
    for (const entry of entries) {
      if (entry.isDirectory()) await collect(path + '/' + entry.name)
    }
  }

  async function workspace(path: string, group = false) {
    const entries = await children(path)
    directories.add('/repo/' + path)
    const folders = entries.filter(entry => entry.isDirectory()).map(entry => entry.name)
    if (folders.includes('src')) {
      await collect(path + '/src')
      if (entries.some(entry => entry.isFile() && entry.name === 'package.json')) {
        const manifest = await readSource(root, join(root, path, 'package.json'))
        if (manifest) {
          const name: unknown = JSON.parse(manifest).name
          if (typeof name === 'string' && /^(?:@[\w.-]+\/)?[\w.-]+$/.test(name)) {
            packages.set(name, packages.has(name) ? undefined : '/repo/' + path + '/src')
          }
        }
      }
    } else if (group) {
      for (const folder of folders) await workspace(path + '/' + folder)
    }
    if (path === 'apps/desktop' && folders.includes('renderer')) await collect(path + '/renderer')
    if (path === 'plugin-project/dsh-worktable' && folders.includes('01_content')) {
      await workspace(path + '/01_content')
    }
  }

  const roots = (await children('')).filter(entry => entry.isDirectory()).map(entry => entry.name)
  if (roots.includes('src')) await collect('src')
  const server = sources.has('/repo/src/server.ts')
  if (server && roots.includes('packages')) {
    directories.add('/repo/packages')
    if ((await children('packages')).some(entry => entry.isDirectory() && entry.name === 'protocol')) {
      await workspace('packages/protocol')
    }
  }
  const kind: ProjectKind = server && sources.has('/repo/packages/protocol/src/index.ts') ? 'server'
    : roots.includes('apps') && roots.includes('plugin-project') ? 'desktop' : 'generic'
  if (kind !== 'server') {
    for (const scope of ['apps', 'packages', 'plugin-project']) {
      if (!roots.includes(scope)) continue
      directories.add('/repo/' + scope)
      for (const entry of await children(scope)) {
        if (!entry.isDirectory() || (server && scope === 'packages' && entry.name === 'protocol')) continue
        await workspace(scope + '/' + entry.name, scope === 'packages')
      }
    }
  }
  if (!sources.size) throw new WorkbenchError(422,'未找到可索引的 JS 或 TS 源码，请检查项目目录和源码范围。')
  const paths: Record<string, string[]> = Object.create(null)
  for (const [name, path] of packages) {
    if (!path) continue
    paths[name] = [path + '/index']
    paths[name + '/*'] = [path + '/*']
  }
  const hash = createHash('sha256')
  for (const entry of sources) hash.update(JSON.stringify(entry))
  if (Object.keys(paths).length) hash.update(JSON.stringify(paths))
  return { sources, directories, kind, paths, generation: hash.digest('hex') }
}

/**
 * Build a read-only static index from an authorized JS/TS repository.
 * @param configuredRoot - Host-configured repository root.
 * @returns The active symbol index, source snapshot and static calls.
 */
export async function indexServer(configuredRoot: string, storage?:string) {
  const { sources, directories, kind, paths, generation } = await snapshot(await realpath(configuredRoot))
  if(storage){
    const cached=await cachedStructure(storage,sources,generation,kind)
    if(cached)return cached
  }
  // Only the historical comparison harness runs a bare compiler without the SDK.
  const adapter = engines.require()
  const sdk = storage ? await adapter.analyze(sources,storage) : undefined
  const engine:EngineInfo = {id:adapter.id,name:adapter.name,version:adapter.version,files:sdk?.files??0,
    nodes:sdk?.nodes??0,calls:sdk?.calls.length??0,matched:0,added:0}
  const settings: ts.CompilerOptions = {
    target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    moduleDetection: ts.ModuleDetectionKind.Force, allowJs: true, jsx: ts.JsxEmit.Preserve, noLib: true, types: [], paths,
  }
  const host = ts.createCompilerHost(settings)
  host.getCurrentDirectory = () => '/repo'
  host.getCanonicalFileName = path => path
  host.readFile = path => sources.get(path)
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
  const propertyNames = new Set(['default'])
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
    const start = node === file ? 0 : file.getPositionOfLineAndCharacter(Math.max(0, startLine - 3), 0)
    const text = file.text.slice(start, Math.min(node.end, start + (node === file ? 3000 : 4096)))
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
      if (label) {
        register(file, node, label, scope)
        propertyNames.add(label)
      }
      if (ts.isExportSpecifier(node)) propertyNames.add(node.name.text)
      ts.forEachChild(node, child => collectSymbols(child, label ? scope + label + '.' : scope))
    }
    ts.forEachChild(file, node => collectSymbols(node, ''))
  }
  function resolveCall(node: ts.CallExpression | ts.NewExpression) {
    // Avoid resolving receiver types for member names absent from the entire snapshot.
    const expression = node.expression
    if (ts.isPropertyAccessExpression(expression) && !propertyNames.has(expression.name.text)) return
    const binding = checker.getSymbolAtLocation(expression)
    if (!binding || binding.declarations?.some(ts.isTypeOnlyImportOrExportDeclaration)) return
    const target = binding.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(binding) : binding
    // Overload signatures have no bodies. Multiple distinct implementations remain ambiguous.
    const matches = target.declarations?.filter(declaration => definitions.has(declaration))
    if (matches?.length !== 1) return
    const declaration = matches[0]
    if (ts.isGetAccessorDeclaration(declaration) || ts.isSetAccessorDeclaration(declaration)) return
    if (ts.isClassDeclaration(declaration) && !ts.isNewExpression(node)) return
    return definitions.get(declaration)
  }

  const origins = new Map<string,Set<string>>()
  const review = new Map<string,Site[]>()
  const anchors = new Map<string,CodeSymbol | null>()
  const anchor = (file:string,line:number,name:string)=>JSON.stringify([file,line,name])
  for(const symbol of symbols.values()){
    const key=anchor(symbol.relativePath,symbol.startLine,symbol.name)
    anchors.set(key,anchors.has(key)?null:symbol)
  }
  const bySite = new Map<string,Set<string>>()
  const sdkSources = new Map<string,string>()
  for(const edge of sdk?.calls??[]){
    const to=anchors.get(anchor(edge.to.filePath,edge.to.startLine,edge.to.name))
    const from=anchors.get(anchor(edge.from.filePath,edge.from.startLine,edge.from.name))
    if(!to || !from) continue
    const key=anchor(edge.from.filePath,edge.line,to.name)
    if(!bySite.has(key)) bySite.set(key,new Set())
    bySite.get(key)!.add(to.uid)
    sdkSources.set(key,from.uid)
  }
  function connect(caller:string, target:string, bySdk:boolean) {
    calls.get(caller)!.outgoing.add(target)
    calls.get(target)!.incoming.add(caller)
    if(bySdk){
      if(!origins.has(caller)) origins.set(caller,new Set())
      origins.get(caller)!.add(target)
    }
  }
  for (const file of program.getSourceFiles()) {
    const relativePath=file.fileName.slice(6)
    function visit(node: ts.Node, owner: CodeSymbol, callback?: ts.Node) {
      const named = definitions.get(node)
      let caller = named ?? owner
      if (named) callback = undefined
      // A callback may execute after the enclosing function has returned.
      if ((ts.isArrowFunction(node) || ts.isFunctionExpression(node)) && !definitions.has(node.parent)) {
        callback = node
      }
      const jsx=ts.isJsxSelfClosingElement(node)||ts.isJsxOpeningElement(node)
      if (ts.isCallExpression(node) || ts.isNewExpression(node) || jsx) {
        const expression=jsx?node.tagName:node.expression
        const member=ts.isPropertyAccessExpression(expression)
        const label=member?expression.name:expression
        const name=ts.isIdentifier(label)?label.text:''
        const line=file.getLineAndCharacterOfPosition(label.getStart(file)).line+1
        const key=anchor(relativePath,line,name)
        const matches=bySite.get(key)
        let callee=jsx?undefined:resolveCall(node)
        const confirmed=Boolean(callee && matches?.has(callee.uid))
        if(confirmed) engine.matched++
        // A same-name method on an unknown receiver is not evidence of identity.
        if(!callee && sdk && name && !member && matches?.size===1 && sdkSources.get(key)===owner.uid){
          const binding=checker.getSymbolAtLocation(expression)
          const alias=binding?.declarations?.some(ts.isTypeOnlyImportOrExportDeclaration)
          if(!alias && (jsx || !binding)){
            callee=symbols.get([...matches][0])
            if(callee) engine.added++
          }
        }
        if (callee) {
          if (callback) {
            const point = file.getLineAndCharacterOfPosition(callback.getStart(file))
            const label = owner.name + ' 回调 ' + (point.line + 1) + ':' + (point.character + 1)
            caller = definitions.get(callback) ?? register(file,callback,label,'')
          }
          connect(caller.uid,callee.uid,confirmed || Boolean(matches?.has(callee.uid)))
        } else if(sdk && name && propertyNames.has(name)){
          if(!review.has(name)) review.set(name,[])
          review.get(name)!.push({relativePath,line,owner:owner.uid})
        }
      }
      ts.forEachChild(node, child => visit(child, named ?? owner, callback))
    }
    visit(file, definitions.get(file)!)
  }
  const topics: Topic[] = []
  const topicDefinitions: TopicDefinition[] = []
  const starters = kind === 'server' ? serverTopics : kind === 'desktop' ? desktopTopics : []
  for (const topic of starters) {
    const evidence = topic.refs.map(([path, name]) => {
      const matches = Array.from(symbols.values()).filter(item => item.relativePath === path && item.name === name)
      return matches.length === 1 ? matches[0] : undefined
    })
    if (!evidence.every(item => item !== undefined)) continue
    if (kind === 'desktop' && !calls.get(evidence[0].uid)?.outgoing.has(evidence[1].uid)) continue
    topics.push({ id: topic.id, title: topic.title, summary: topic.summary, evidence })
    topicDefinitions.push(topic)
  }
  const search = createSymbolSearch(searchable)
  return {
    generation, files: sources.size, symbols, lines, calls, topics, search, kind, topicDefinitions, engine, origins, review, cached:false,
    callCount: Array.from(calls.values()).reduce((count, edges) => count + edges.outgoing.size, 0),
  }
}
