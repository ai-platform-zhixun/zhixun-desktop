import { describe, expect, test } from 'vitest'
import { strToU8, zipSync } from 'fflate'
import { LargeXlsx } from '../src/client/excel/large-xlsx.ts'

const workbook = zipSync({
  'xl/workbook.xml': strToU8('<workbook xmlns:r="urn:test"><sheets><sheet name="月报" sheetId="1" r:id="r1"/></sheets></workbook>'),
  'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="r1" Type="urn:test/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
  'xl/worksheets/sheet1.xml': strToU8('<worksheet><sheetData>'
    + '<row r="1"><c r="A1" t="inlineStr"><is><t>&#21333;&#21495; &amp; &#x2713;</t></is></c></row>'
    + '<row r="50000"><c r="D50000" t="n"><v>0</v></c><c r="E50000" t="b"><v>0</v></c></row>'
    + '</sheetData></worksheet>'),
})

describe('paged XLSX', () => {
  test('preserves source coordinates, Unicode, zeros and booleans across sparse rows', () => {
    const preview = LargeXlsx.open(workbook, 249_999)
    expect(preview?.sheets).toEqual([{ name: '月报', rows: 50_000, columns: 5 }])
    expect(preview?.page(0, 1, 1).values[0]?.[0]).toBe('单号 & ✓')
    expect(preview?.page(0, 50_000, 4)).toEqual({ firstRow: 50_000, firstColumn: 4, values: [['0', 'FALSE']] })
  })

  test('leaves workbooks within the existing budget in the standard preview', () => {
    expect(LargeXlsx.open(workbook, 250_000)).toBeUndefined()
  })
})
