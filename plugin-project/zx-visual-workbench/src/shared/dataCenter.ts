/** A catalog entry describes one immutable table, never the rows themselves. */
export interface TableRef {
  datasetId: string
  version: string
}

export interface TableSummary extends TableRef {
  name: string
  rowCount: number
  columnCount: number
  savedAt: string
}

export interface TableSnapshot extends TableSummary {
  fields: string[]
  rows: Record<string, unknown>[]
}

/** Each provider is bound to a trusted host scope. Reads must enforce that scope again. */
export interface TableReader {
  list(signal: AbortSignal): Promise<TableSummary[]>
  read(ref: TableRef, signal: AbortSignal): Promise<TableSnapshot>
}

export interface LocalTables extends TableReader {
  keep(name: string, rows: unknown): Promise<TableSummary>
  remove(ref: TableRef): Promise<void>
}
