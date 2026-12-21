import { unzipSync } from 'fflate'
import { SaxesParser } from 'saxes'

const normalize = (name: string): string => name.trim().toLowerCase()

/**
 * Kit lists declarations, including styles never used on any page. Only remove a
 * notice when the rendered DOCX accounts for that family in inactive metadata.
 * @param bytes - Original package, after the converter's archive checks.
 * @param missing - The converter's unavailable family names, in display order.
 * @returns Used missing families and local preferences, or the unfiltered report without preferences on scan failure.
 */
export function previewFonts(bytes: Uint8Array, missing: string[]): { missingFonts: string[]; preferences: string[][] } {
  const unchanged = { missingFonts: missing, preferences: [] }
  if (bytes.length > 8 * 1024 * 1024) return unchanged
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
    if (!parts['word/document.xml']) return unchanged

    const declared = new Set<string>()
    const used = new Set<string>()
    const aliases = new Map<string, string>()
    const families = new Map<string, string>()
    const eastAsian = new Set<string>()
    let hasHan = false
    let hasKanaOrHangul = false
    const active = new Set<string>()
    const styles = new Map<string, { fonts: Set<string>; parents: Set<string> }>()
    for (const [path, data] of Object.entries(parts)) {
      const xml = new TextDecoder('utf-8', { fatal: true }).decode(data)
      if (/<!DOCTYPE|<!ENTITY/iu.test(xml)) return unchanged
      const table = path === 'word/fontTable.xml'
      let style: string | undefined
      let familyName: string | undefined
      const parser = new SaxesParser({ xmlns: true })
      if (path === 'word/document.xml') parser.on('text', text => {
        hasHan ||= /\p{Script=Han}/u.test(text)
        hasKanaOrHangul ||= /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text)
      })
      parser.on('opentag', tag => {
        const name = tag.local
        if (!['style', 'pStyle', 'rStyle', 'tblStyle', 'basedOn', 'link', 'styleLink', 'numStyleLink',
          'rFonts', 'font', 'altName', 'family', 'sym'].includes(name) && !tag.attributes.typeface) return
        const attr: Record<string, string> = Object.create(null)
        for (const item of Object.values(tag.attributes)) attr[item.local] = item.value
        if (table && name === 'font') familyName = attr.name
        if (table && familyName && attr.val) {
          if (name === 'altName') aliases.set(normalize(familyName), attr.val)
          if (name === 'family') families.set(normalize(familyName), attr.val)
          return
        }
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
            if (key === 'eastAsia' || name === 'ea') eastAsian.add(font)
            if (!table) (owner ? owner.fonts : used).add(font)
          }
        }
      })
      parser.on('closetag', tag => {
        if (tag.local === 'style') style = undefined
        if (tag.local === 'font') familyName = undefined
      })
      parser.write(xml).close()
    }
    // Set iteration visits newly discovered ancestors once, even with cyclic links.
    for (const id of active) {
      const style = styles.get(id)
      if (!style) continue
      for (const font of style.fonts) used.add(font)
      for (const parent of style.parents) active.add(parent)
    }
    const missingFonts = missing.filter(name => !declared.has(normalize(name)) || used.has(normalize(name)))
    const preferences: string[][] = []
    for (const name of missingFonts) {
      const key = normalize(name)
      if (!used.has(key) || name.length > 128 || preferences.length >= 32) continue
      const similar = localFamilies(name, families.get(key), hasHan && !hasKanaOrHangul && eastAsian.has(key))
      const alias = aliases.get(key)
      const group = new Set([name])
      if (alias?.trim() && alias.length <= 128) group.add(alias)
      for (const candidate of similar) group.add(candidate)
      if (group.size > 1) preferences.push([...group])
    }
    return { missingFonts, preferences }
  } catch {
    return unchanged
  }
}

// Kit resolves each ordered preference against local faces and character coverage.
// Prefer a specific style over its suffix (e.g. FangSong is not a Song face).
function localFamilies(name: string, family: string | undefined, chinese: boolean): string[] {
  const key = name.normalize('NFKC').replace(/[\s_-]/gu, '').toLowerCase()
  if (/^(鸿蒙黑体|鸿蒙字体|harmonyossans)(sc|cn)?$/.test(key)) {
    return ['HarmonyOS Sans SC', 'Microsoft YaHei', 'Source Han Sans SC', 'Noto Sans CJK SC']
  }
  if (/仿宋|fangsong/.test(key)) return ['FangSong', 'STFangsong', 'Insomnia FangSong Book', 'Insomnia FangSong', 'SimSun', 'Source Han Serif SC', 'Noto Serif CJK SC']
  if (/楷|kaiti|stkai|fzkai|lxgwwenkai/.test(key)) return ['KaiTi', 'STKaiti', 'Kaiti SC', 'LXGW WenKai GB', 'SimSun', 'Source Han Serif SC']
  if (/雅黑|yahei|苹方|pingfang|思源黑|sourcehansans(sc|cn)|notosans(cjk)?(sc|cn)/.test(key)) {
    return ['Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', 'SimHei']
  }
  if (/黑|heiti|simhei|fzhei/.test(key)) return ['SimHei', 'Microsoft YaHei', 'STHeiti', 'HarmonyOS Sans SC', 'Noto Sans CJK SC']
  if (/宋|simsun|songti|fz.*song|sourcehanserif(sc|cn)|notoserif(cjk)?(sc|cn)|[简体汉]/.test(key)) {
    return ['SimSun', 'STSong', 'Songti SC', 'Source Han Serif SC', 'Noto Serif CJK SC']
  }
  if (family === 'modern') return ['Courier New', 'Liberation Mono', 'NSimSun']
  if (family === 'swiss') return chinese ? ['Microsoft YaHei', 'SimHei'] : ['Arial', 'Liberation Sans']
  if (chinese) return ['SimSun', 'STSong', 'Source Han Serif SC', 'Noto Serif CJK SC']
  if (family === 'roman') return ['Times New Roman', 'Liberation Serif']
  return []
}
