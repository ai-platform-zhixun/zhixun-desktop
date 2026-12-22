export interface CodeSymbol {
  uid: string
  name: string
  relativePath: string
  startLine: number
  endLine: number
}

export interface IndexedSymbol extends CodeSymbol {
  text: string
}

export type Direction = 'upstream' | 'downstream' | 'both'
export type Depth = 1 | 2 | 3

export interface CallEdge {
  sourceUid: string
  targetUid: string
  type: 'CALLS'
  evidenceUid: string
}

export interface CallGraph {
  focusUid: string
  nodes: CodeSymbol[]
  edges: CallEdge[]
  partial: boolean
  truncated: boolean
}
