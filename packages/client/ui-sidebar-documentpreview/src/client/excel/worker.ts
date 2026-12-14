/** One workbook per disposable parser Worker; formulas and external links are never executed. */
import { convertExcel } from './convert.ts'
import type { ExcelFormat } from './format.ts'
import { ExcelPreviewError } from './error.ts'
import type { ExcelLimits } from './model.ts'
import { LargeXlsx } from './large-xlsx.ts'

type Request = { bytes: Uint8Array<ArrayBuffer>; format: ExcelFormat; limits: ExcelLimits; paged?: boolean }
  | { sheet: number; row: number; column: number; requestId: number }
let large: LargeXlsx | undefined

globalThis.onmessage = async ({ data }: MessageEvent<Request>) => {
  const requestId = 'requestId' in data ? data.requestId : undefined
  try {
    if ('requestId' in data) {
      if (large === undefined) throw new ExcelPreviewError('invalid')
      globalThis.postMessage({ ok: true, requestId, page: large.page(data.sheet, data.row, data.column) })
      return
    }
    if (data.paged && data.format === 'xlsx' && data.bytes.length <= data.limits.maxBytes) {
      large = LargeXlsx.open(data.bytes, data.limits.maxCells)
      if (large !== undefined) {
        globalThis.postMessage({ ok: true, large: large.sheets, page: large.page(0, 1, 1) })
        return
      }
    }
    const value = await convertExcel(data.bytes, data.format, data.limits)
    globalThis.postMessage({ ok: true, value })
  } catch (error) {
    globalThis.postMessage({ ok: false, ...(requestId === undefined ? {} : { requestId }),
      code: error instanceof ExcelPreviewError ? error.code : 'invalid' })
  }
}
