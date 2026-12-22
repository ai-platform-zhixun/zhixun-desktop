import { strToU8, zipSync } from 'fflate'
import { expect, it } from 'vitest'
import { previewFonts } from '../src/preview-fonts.ts'

const report = ['Courier']
const pack = (xml: string) => zipSync({
  'word/document.xml': strToU8(xml),
  'word/fontTable.xml': strToU8('<fonts><font name="Courier"/></fonts>'),
  'word/styles.xml': strToU8(`<styles>
    <style styleId="Macro"><link val="Code"/><rFonts ascii="Courier"/></style>
    <style styleId="Code"><link val="Macro"/></style>
  </styles>`),
})

it('keeps a family as soon as the linked style is used, even with a cycle', () => {
  expect(previewFonts(pack('<document/>'), report).missingFonts).toEqual([])
  expect(previewFonts(pack('<document><rStyle val="Code"/></document>'), report).missingFonts).toEqual(report)
  expect(previewFonts(pack('<document><rFonts ascii="courier"/></document>'), report).missingFonts).toEqual(report)
})

it('leaves warnings intact on invalid or unsupported XML and oversized parts', () => {
  for (const xml of ['<document>', '<!DOCTYPE document><document/>', ' '.repeat(4 * 1024 * 1024)]) {
    expect(previewFonts(pack(xml), report).missingFonts).toEqual(report)
  }
  expect(previewFonts(zipSync({}), report).missingFonts).toEqual(report)
})

it('uses Word family metadata and East Asian text without guessing from an unknown Latin name alone', () => {
  const bytes = zipSync({
    'word/document.xml': strToU8(`<document><rFonts eastAsia="Custom" ascii="Other"/>
      <rFonts ascii="Print"/><rFonts ascii="Code"/><t>中文</t></document>`),
    'word/fontTable.xml': strToU8(`<fonts><font name="Print"><family val="roman"/></font>
      <font name="Code"><family val="modern"/></font></fonts>`),
  })
  const report = previewFonts(bytes, ['Other', 'Custom', 'Print', 'Code'])
  expect(report.preferences.map(group => group.slice(0, 2))).toEqual([
    ['Custom', 'SimSun'], ['Print', 'Times New Roman'], ['Code', 'Courier New'],
  ])
})

it('favors the intended writing style and ignores unreferenced styles', () => {
  const names = ['方正小标宋简体', '汉仪楷体简', '思源黑体 CN', 'FangSong_GB2312']
  const bytes = pack(`<document>${names.map(name => `<rFonts eastAsia="${name}"/>`).join('')}</document>`)
  expect(previewFonts(bytes, [...names, 'Courier']).preferences.map(group => group[1]))
    .toEqual(['SimSun', 'KaiTi', 'Microsoft YaHei', 'FangSong'])
})

it('keeps the original HarmonyOS family and prefers the bundled Simplified Chinese faces for its aliases', () => {
  const { preferences } = previewFonts(pack('<document><rFonts eastAsia="鸿蒙黑体"/><t>正文</t></document>'), ['鸿蒙黑体'])
  expect(preferences[0]?.slice(0, 2)).toEqual(['鸿蒙黑体', 'HarmonyOS Sans SC'])
})

it('selects matching Chinese fallback styles without hiding missing-font warnings', () => {
  const names = ['仿宋体_GB2312', '楷体_GB2312', '方正小标宋简体', '黑体']
  const bytes = pack(`<document>${names.map(name => `<rFonts eastAsia="${name}"/>`).join('')}</document>`)
  const { preferences, missingFonts } = previewFonts(bytes, names)
  expect(missingFonts).toEqual(names)
  expect(preferences[0]?.slice(0, 4)).toEqual([names[0], 'FangSong', 'STFangsong', 'Insomnia FangSong Book'])
  expect(preferences[1]?.slice(0, 5)).toEqual([names[1], 'KaiTi', 'STKaiti', 'Kaiti SC', 'LXGW WenKai GB'])
  expect(preferences[2]).toContain('Source Han Serif SC')
  expect(preferences[3]).toContain('HarmonyOS Sans SC')
})
