import { unzipSync } from 'fflate'
import { SaxesParser } from 'saxes'

const normalize = (name: string): string => name.trim().toLowerCase()

/**
 * Kit lists declarations, including styles never used on any page. Only remove a
 * notice when the rendered DOCX accounts for that family in inactive metadata.
 * @param bytes - Original package, after the converter's archive checks.
 * @param missing - The converter's unavailable family names, in display order.
 * @returns The original report when the optional scan is inconclusive.
 */
export function previewMissingFonts(bytes: Uint8Array, missing: string[]): string[] {
  if (bytes.length > 8 * 1024 * 1024) return missing
  try {
    let budget = 4 * 1024 * 1024
    const seen = new Set<string>()
    const parts = unzipSync(bytes, { filter: entry => {
      if (!/^word\/.*\.xml$/iu.test(entry.name) || entry.name === 'word/stylesWithEffects.xml') return false
      budget -= entry.originalSize
      if (budget < 0 || seen.size >= 256 || seen.has(entry.name)) throw new Error('Ambiguous or large Word package')
      seen.add(entry.name)
      return true
    } })
    if (!parts['word/document.xml']) return missing

    const declared = new Set<string>()
    const used = new Set<string>()
    const active = new Set<string>()
    const styles = new Map<string, { fonts: Set<string>; parents: Set<string> }>()
    for (const [path, data] of Object.entries(parts)) {
      const xml = new TextDecoder('utf-8', { fatal: true }).decode(data)
      if (/<!DOCTYPE|<!ENTITY/iu.test(xml)) return missing
      const table = path === 'word/fontTable.xml'
      let style: string | undefined
      const parser = new SaxesParser({ xmlns: true })
      parser.on('opentag', tag => {
        const name = tag.local
        if (!['style', 'pStyle', 'rStyle', 'tblStyle', 'basedOn', 'link', 'styleLink', 'numStyleLink',
          'rFonts', 'font', 'sym'].includes(name) && !tag.attributes.typeface) return
        const attr: Record<string, string> = Object.create(null)
        for (const item of Object.values(tag.attributes)) attr[item.local] = item.value
        if (path === 'word/styles.xml' && name === 'style') {
          style = attr.styleId
          if (!style || styles.has(style)) throw new Error('Ambiguous Word style')
          styles.set(style, { fonts: new Set(), parents: new Set() })
          if (/^(1|true|on)$/i.test(attr.default ?? '')) active.add(style)
        }
        const owner = style && styles.get(style)
        const value = attr.val
        if (value && name !== 'style') {
          if (owner) owner.parents.add(value)
          else active.add(value)
        }
        if (name === 'rFonts' || name === 'font' || name === 'sym' || attr.typeface) {
          for (const [key, family] of Object.entries(attr)) {
            if (!['ascii', 'hAnsi', 'eastAsia', 'cs', 'name', 'font', 'typeface'].includes(key)) continue
            const font = normalize(family)
            declared.add(font)
            if (!table) (owner ? owner.fonts : used).add(font)
          }
        }
      })
      parser.on('closetag', tag => { if (tag.local === 'style') style = undefined })
      parser.write(xml).close()
    }
    // Set iteration visits newly discovered ancestors once, even with cyclic links.
    for (const id of active) {
      const style = styles.get(id)
      if (!style) continue
      for (const font of style.fonts) used.add(font)
      for (const parent of style.parents) active.add(parent)
    }
    return missing.filter(name => !declared.has(normalize(name)) || used.has(normalize(name)))
  } catch {
    return missing
  }
}
