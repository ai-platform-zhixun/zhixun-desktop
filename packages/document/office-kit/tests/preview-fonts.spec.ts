import { strToU8, zipSync } from 'fflate'
import { expect, it } from 'vitest'
import { previewMissingFonts } from '../src/preview-fonts.ts'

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
  expect(previewMissingFonts(pack('<document/>'), report)).toEqual([])
  expect(previewMissingFonts(pack('<document><rStyle val="Code"/></document>'), report)).toEqual(report)
  expect(previewMissingFonts(pack('<document><rFonts ascii="courier"/></document>'), report)).toEqual(report)
})

it('leaves warnings intact on invalid or unsupported XML and oversized parts', () => {
  for (const xml of ['<document>', '<!DOCTYPE document><document/>', ' '.repeat(4 * 1024 * 1024)]) {
    expect(previewMissingFonts(pack(xml), report)).toEqual(report)
  }
  expect(previewMissingFonts(zipSync({}), report)).toEqual(report)
})
