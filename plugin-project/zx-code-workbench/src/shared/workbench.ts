import type { CallGraph, CodeSymbol, Depth, Direction } from './contracts.ts'

export const PANEL_ID = 'zx-code-workbench'
export const ROUTE = 'api/zx-code-workbench'

export interface Topic {
  id: string
  title: string
  summary: string
  evidence: CodeSymbol[]
}

export interface Note {
  id: string
  title: string
  text: string
  symbol: CodeSymbol
  generation: string
  savedAt: string
}

export interface ProjectChoice { id: string; name: string; metrics?: { files:number; symbols:number; calls:number; updated:number } }
export interface Explorer { files:string[]; matches:CodeSymbol[] }

export interface EngineDescriptor {
  id: 'codegraph' | 'gitnexus' | 'codewiki'
  name: string
  capability: 'structure' | 'path' | 'wiki'
  state: 'active' | 'reserved'
  version?: string
}

export interface Candidate {
  id: string
  tasks: { label: string; evidence: string }[]
  verified: boolean
  checks: string[]
  cached: boolean
}

export interface Board {
  engines: EngineDescriptor[]
  project?: ProjectView
  candidate?: Candidate
  stale: boolean
}

export interface EngineInfo {
  id: EngineDescriptor['id']
  name: string
  version: string
  files: number
  nodes: number
  calls: number
  matched: number
  added: number
}
export interface Site { relativePath:string; line:number; owner:string }
export interface Impact {
  callers: {symbol:CodeSymbol; depth:number; next:string; origin:string}[]
  review: Site[]
  direct: number
  files: number
  modules: string[]
  checks: string[]
}
export interface Detail {
  graph: CallGraph
  background: CallGraph
  source: SourceExcerpt
  summary: string
  direct: number
  indirect: number
  pending: number
}

export interface ModuleView { name: string; files: number; symbols: number; entry: CodeSymbol }

export interface ProjectView {
  cached:boolean
  engine: EngineInfo
  name: string
  kind: 'desktop' | 'server' | 'generic'
  knowledgeDir: string
  modules: ModuleView[]
  generation: string
  files: number
  symbols: number
  calls: number
  topics: Topic[]
  notes: Note[]
  unreadableNotes: number
}

export interface SourceExcerpt {
  symbol: CodeSymbol
  text: string
  startLine: number
  endLine: number
}

export type GraphView = 'cluster' | 'chord' | 'ripple'
export interface SearchResult {
  answer: string
  candidates: CodeSymbol[]
  generation: string
  expanded: boolean
  topic?: Topic
  view?: GraphView
  path?: string[]
}

export type WorkbenchRequest = { action: 'projects' } | {action:'connect';workspaceId:string} | ({ projectId: string } & (
  | { action: 'conversation'; mode:'build'|'use' }
  | {action:'explore';generation:string;term?:string}
  | { action: 'status' | 'prepare' }
  | { action: 'verify' | 'activate'; candidateId: string }
  | { action: 'project' | 'refresh' }
  | { action: 'search'; question: string; sessionId?: string; module?: string; uid?: string; generation?: string }
  | { action: 'inspect'; generation: string; uid: string; direction: Direction; depth: Depth; line?:number; edge?:string[] }
  | { action: 'impact'|'handoff'; generation: string; uid: string }
  | { action: 'save'; generation: string; uid: string; title: string; text: string }
))

export type WorkbenchResponse = {projects: ProjectChoice[];canConnect?:boolean} | ProjectChoice | Explorer | {sessionId:string} | Board | ProjectView | SearchResult
  | Detail | Impact | { note: Note }

export type Exchange = <T extends WorkbenchResponse>(body: WorkbenchRequest, signal?: AbortSignal) => Promise<T>
