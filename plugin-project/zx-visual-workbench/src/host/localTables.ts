import { createHash, randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import type { DatabaseSync } from 'node:sqlite'
import type { LocalTables, TableRef, TableSummary } from '../shared/dataCenter'
import { StoreError } from './projects'
import { validateRows } from './session-tables'
import type { StorageRoot } from './storage'

const columns = 'datasetId, version, name, rowCount, columnCount, savedAt'
const missing = () => new StoreError('table-missing', '这份本机数据已移除，请重新选择。')

// Only bounded, validated workbench imports belong here. Large analytical sources need a query provider.
export function localTables(storage: StorageRoot): LocalTables {
  async function run<T>(operation: (db: DatabaseSync) => T): Promise<T> {
    const { DatabaseSync } = await import('node:sqlite')
    await mkdir(storage.resolve('data-center'), { recursive: true })
    const db = new DatabaseSync(storage.resolve('data-center/tables.sqlite'))
    try {
      db.exec(`CREATE TABLE IF NOT EXISTS snapshots (
        datasetId TEXT PRIMARY KEY, version TEXT NOT NULL, name TEXT NOT NULL,
        rowCount INTEGER NOT NULL, columnCount INTEGER NOT NULL, savedAt TEXT NOT NULL,
        payload TEXT NOT NULL, UNIQUE(name,version)
      )`)
      return operation(db)
    } finally {
      db.close()
    }
  }

  return {
    list(signal) {
      return run(db => {
        signal.throwIfAborted()
        return db.prepare(`SELECT ${columns} FROM snapshots ORDER BY savedAt DESC, rowid DESC`).all() as unknown as TableSummary[]
      })
    },
    async keep(name, value) {
      if (!name.trim() || name.length > 255 || /[\\/\u0000-\u001f]/u.test(name)) {
        throw new StoreError('table-name', '请使用有效的表格名称。')
      }
      const { fields, rows } = validateRows(value)
      const payload = JSON.stringify(rows)
      const version = createHash('sha256').update(payload).digest('hex')
      return run(db => {
        // Return the existing identity for concurrent saves of the same file and contents.
        const row = db.prepare(`INSERT INTO snapshots (${columns}, payload) VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(name,version) DO UPDATE SET name=excluded.name RETURNING ${columns}`)
          .get('local-' + randomUUID(), version, name, rows.length, fields.length, new Date().toISOString(), payload)
        return row as unknown as TableSummary
      })
    },
    read({datasetId, version}: TableRef, signal) {
      return run(db => {
        signal.throwIfAborted()
        const row = db.prepare(`SELECT ${columns}, payload FROM snapshots WHERE datasetId=? AND version=?`).get(datasetId, version)
        if (!row) throw missing()
        const { payload, ...summary } = row
        if (typeof payload !== 'string' || createHash('sha256').update(payload).digest('hex') !== version) {
          throw new StoreError('table-invalid', '本机数据校验失败，请重新上传。')
        }
        return { ...summary as unknown as TableSummary, ...validateRows(JSON.parse(payload)) }
      })
    },
    remove({datasetId, version}) {
      return run(db => {
        if (!db.prepare('DELETE FROM snapshots WHERE datasetId=? AND version=?').run(datasetId, version).changes) throw missing()
      })
    },
  }
}
