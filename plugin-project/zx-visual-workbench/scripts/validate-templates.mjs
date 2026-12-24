/**
 * Template validation gate: every bundled workbench template must reference
 * registered component ids, map only declared field keys, use real data-source
 * columns, and wire interactions between existing blocks.
 */

import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

const pluginRoot = resolve(import.meta.dirname, '..')
const require = createRequire(import.meta.url)
const { registry } = require(join(pluginRoot, '.tmp-test/registry.cjs'))

const errors = []
const templatesDir = join(pluginRoot, 'src/assets/templates')
const files = readdirSync(templatesDir).filter(file => file.endsWith('.json'))

for (const file of files) {
  const doc = JSON.parse(readFileSync(join(templatesDir, file), 'utf8'))
  const at = message => errors.push(`${file}: ${message}`)
  const blockIds = new Set()
  const sources = new Map((doc.dataSources ?? []).map(source => [source.id, source]))
  if (sources.size !== (doc.dataSources ?? []).length) at('duplicate data source id')
  for (const page of doc.pages ?? []) {
    for (const block of page.blocks ?? []) {
      if (blockIds.has(block.id)) at(`duplicate block id ${block.id}`)
      blockIds.add(block.id)
      const definition = registry.get(block.componentId)
      if (definition === undefined) {
        at(`unknown componentId ${block.componentId} in ${block.id}`)
        continue
      }
      const source = sources.get(block.binding.sourceId)
      if (!source) {
        at('block ' + block.id + ' references unknown source ' + block.binding.sourceId)
        continue
      }
      const pending = source.classification === 'pending'
      if (pending !== Boolean(block.binding.pending)) at('inconsistent binding state for ' + block.id)
      if (pending && (source.rows.length || Object.keys(block.binding.mapping).length)) {
        at('pending block ' + block.id + ' contains bound data')
      }
      // A draft keeps its synthetic rows and role mapping separate from the empty data source.
      const example = pending ? block.draftExample : undefined
      if (pending && (!example?.rows?.length || !example.mapping)) {
        at('pending block ' + block.id + ' has no complete example')
        continue
      }
      const mapping = example?.mapping ?? block.binding.mapping
      const rows = example?.rows ?? source.rows
      const fields = new Set(definition.fields.map(field => field.key))
      const columns = new Set(rows.flatMap(row => Object.keys(row)))
      if (!pending) for (const key of source.fields ?? []) columns.add(key)
      for (const [role, column] of Object.entries(mapping)) {
        if (column === undefined) continue
        if (!fields.has(role)) at(`block ${block.id} maps undeclared field key "${role}" for ${block.componentId} (declared: ${[...fields].join(',')})`)
        for (const name of String(column).split(/[,，、]/u)) {
          if (name !== '' && !columns.has(name)) at(`block ${block.id} maps ${role} to missing column "${name}" of ${block.binding.sourceId}`)
        }
      }
      for (const field of definition.fields) {
        if (field.required && !String(mapping[field.key] ?? '').trim()) {
          at(`block ${block.id} misses required field "${field.key}" for ${block.componentId}`)
        }
      }
      for (const step of block.binding.transforms ?? []) {
        const named = ['field', 'groupField', 'valueField'].filter(key => typeof step[key] === 'string')
        for (const key of named) {
          if (!columns.has(step[key])) at(`block ${block.id} transform ${step.op} references missing column "${step[key]}"`)
        }
      }
    }
  }
  for (const link of doc.interactions ?? []) {
    if (!blockIds.has(link.source)) at(`interaction ${link.id} source ${link.source} missing`)
    if (!blockIds.has(link.target)) at(`interaction ${link.id} target ${link.target} missing`)
    const source = (doc.pages ?? []).flatMap(page => page.blocks).find(block => block.id === link.source)
    if (source !== undefined) {
      const definition = registry.get(source.componentId)
      if (definition !== undefined && !definition.events.some(event => event.type === link.event)) {
        at(`interaction ${link.id}: ${source.componentId} does not declare event "${link.event}"`)
      }
    }
    if (!['filter', 'selection', 'drilldown', 'refresh', 'navigate'].includes(link.action?.kind)) {
      at(`interaction ${link.id} has invalid action kind`)
    }
  }
  for (const [id, version] of Object.entries(doc.dependencies ?? {})) {
    if (registry.get(id) === undefined) at(`dependency ${id} not registered`)
    if (typeof version !== 'string') at(`dependency ${id} version must be a string`)
  }
  console.log(`${file}: ${((doc.pages ?? []).reduce((n, page) => n + page.blocks.length, 0))} blocks, ${(doc.interactions ?? []).length} interactions checked`)
}

if (errors.length > 0) {
  console.error(`TEMPLATE VALIDATION FAILED (${errors.length})`)
  for (const error of errors) console.error(' -', error)
  process.exit(1)
}
console.log('all templates valid')
