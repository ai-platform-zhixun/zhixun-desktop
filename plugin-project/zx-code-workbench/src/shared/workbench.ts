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

export interface ProjectView {
  generation: string
  files: number
  symbols: number
  calls: number
  topics: Topic[]
  notes: Note[]
}

export interface SourceExcerpt {
  symbol: CodeSymbol
  text: string
  endLine: number
}

export type WorkbenchRequest =
  | { action: 'project' | 'refresh' }
  | { action: 'search'; question: string; sessionId?: string }
  | { action: 'inspect'; generation: string; uid: string; direction: Direction; depth: Depth }
  | { action: 'save'; generation: string; uid: string; title: string; text: string }

export type WorkbenchResponse = ProjectView | { candidates: CodeSymbol[]; generation: string; expanded: boolean; topic?: Topic }
  | { graph: CallGraph; source: SourceExcerpt } | { note: Note }

export type Exchange = <T extends WorkbenchResponse>(body: WorkbenchRequest, signal?: AbortSignal) => Promise<T>
