import ts from 'typescript'
import type { EngineDescriptor } from '../shared/workbench.ts'
import { structure, type Relation } from './structure.ts'
import { WorkbenchError } from './errors.ts'

interface StructureAdapter extends EngineDescriptor {
  capability: 'structure'
  state: 'active'
  version: string
  analyze(sources: Map<string,string>, storage: string): Promise<{ files:number; nodes:number; calls:Relation[] }>
}

// Only trusted, bundled implementations can register. No module paths or commands from HTTP.
const primary: StructureAdapter = {
  id:'codegraph', name:'CodeGraph', version:'1.6.7', capability:'structure', state:'active', analyze:structure,
}
const extensions = [
  { id:'gitnexus', name:'GitNexus', capability:'path', state:'reserved' },
  { id:'codewiki', name:'CodeWiki', capability:'wiki', state:'reserved' },
] as const

export const engines = {
  pipeline: ['knowledge-v4', 'topics-v2', primary.id, primary.version, ts.version].join(':'),
  list(): EngineDescriptor[] {
    const { analyze: _analyze, ...info } = primary
    return [info, ...extensions.map(entry => ({...entry}))]
  },
  require(id: EngineDescriptor['id'] = primary.id) {
    if (id !== primary.id) throw new WorkbenchError(409, '该引擎尚未接入。')
    return primary
  },
}

type Scope = { projectId:string; generation:string; symbols:ReadonlySet<string> }
type Extension = typeof extensions[number]
export interface SuggestionAdapter {
  id: Extension['id']
  version: string
  suggest(input: Pick<Scope,'projectId'|'generation'>): Promise<{
    projectId:string; generation:string; refs:string[]; text:string; kind:Extension['capability']
  }>
}

// Extension results are review material. No spread of provider-supplied fields into the graph.
export async function reviewSuggestion(adapter: SuggestionAdapter, scope: Scope) {
  const descriptor = extensions.find(item => item.id === adapter.id)
  const item = await adapter.suggest({projectId:scope.projectId, generation:scope.generation})
  if (!descriptor || !adapter.version || item.kind !== descriptor.capability ||
      scope.projectId !== item.projectId || scope.generation !== item.generation ||
      typeof item.text !== 'string' || !item.text.trim() || item.text.length > 12000 ||
      !Array.isArray(item.refs) || item.refs.length < (item.kind === 'path' ? 2 : 1) ||
      item.refs.length > 100 || item.refs.some(id => !scope.symbols.has(id))) {
    throw new WorkbenchError(409,'增强结果缺少本项目当前版本的有效依据。')
  }
  return { state:'review' as const, engine:adapter.id, version:adapter.version,
    projectId:item.projectId, generation:item.generation, kind:item.kind, refs:[...item.refs], text:item.text }
}
