import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

const snapshot = resolve(import.meta.dirname, '../vendor/echarts-examples')
const { commit } = JSON.parse(await readFile(join(snapshot, 'manifest.json'), 'utf8'))
const files = JSON.parse(await readFile(join(snapshot, 'downloads.json'), 'utf8'))
const digest = data => createHash('sha256').update(data).digest('hex')
const missing = []
for (const item of files) {
  try {
    if (digest(await readFile(join(snapshot, item.file))) === item.sha256) continue
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  missing.push(item)
}

console.log(`${missing.length} missing or changed ECharts example files (${missing.reduce((sum, file) => sum + file.bytes, 0)} bytes)`)
const errors = []
await Promise.all(Array.from({ length: 8 }, async () => {
  while (missing.length) {
    const item = missing.shift()
    const path = join(snapshot, item.file)
    const staging = `${path}.sync-${process.pid}`
    const relative = `public/${item.file}`
    const mirrors = item.url ? [item.url, item.url.replace('://cdn.jsdelivr.net/', '://fastly.jsdelivr.net/')]
      : [
          `https://raw.githubusercontent.com/apache/echarts-examples/${commit}/${relative}`,
          `https://cdn.jsdelivr.net/gh/apache/echarts-examples@${commit}/${relative}`,
          `https://echarts.apache.org/examples/${item.file}`,
        ]
    try {
      let failure
      for (const url of new Set(mirrors)) {
        try {
          const response = await fetch(url, { signal: AbortSignal.timeout(30000) })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const buffer = Buffer.from(await response.arrayBuffer())
          if (buffer.length !== item.bytes || digest(buffer) !== item.sha256) throw new Error('Checksum mismatch')
          await mkdir(dirname(path), { recursive: true })
          await writeFile(staging, buffer)
          await rename(staging, path)
          failure = undefined
          break
        } catch (error) {
          failure = error
        }
      }
      if (failure) errors.push(`${item.file} ${failure.message}`)
    } finally {
      await rm(staging, { force: true })
    }
  }
}))
if (errors.length) throw new Error(`Could not synchronize ${errors.length} ECharts example files:\n${errors.join('\n')}`)
