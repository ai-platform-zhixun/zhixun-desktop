/** Persist each employee's selected release independently of the cached archives. */
import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'

const filename = 'installed-selection.json'
const selectionSchema = z.strictObject({ schemaVersion: z.literal(1), entries: z.array(z.strictObject({
  packageName: z.string(), key: z.string().regex(/^[a-f0-9]{64}$/u), enabled: z.boolean(),
})) }).refine(value => new Set(value.entries.map(entry => entry.packageName)).size === value.entries.length)

export interface InstalledSelection {
  key: string
  enabled: boolean
}

/** An absent file indicates a profile created before release selection was persisted. */
export async function readSelection(directory: string): Promise<Map<string, InstalledSelection> | undefined> {
  const raw = await readFile(join(directory, filename), 'utf8').catch((error: unknown) => {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
    throw error
  })
  if (raw === undefined) return undefined
  const { entries } = selectionSchema.parse(JSON.parse(raw))
  return new Map(entries.map(({ packageName, ...selection }) => [packageName, selection]))
}

/** Replace the entire selection in one rename on the profile's filesystem. */
export async function writeSelection(directory: string, selected: ReadonlyMap<string, InstalledSelection>): Promise<void> {
  const temporary = join(directory, `selection-${randomUUID()}.tmp`)
  const entries = Array.from(selected, ([packageName, entry]) => ({ packageName, ...entry }))
  try {
    await writeFile(temporary, JSON.stringify({ schemaVersion: 1, entries }), { flag: 'wx' })
    await rename(temporary, join(directory, filename))
  } finally { await rm(temporary, { force: true }) }
}
