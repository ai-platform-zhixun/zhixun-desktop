/** Browser lifetime for the isolated spreadsheet parser. */
import workerSource from './worker.ts?raw'
import type { ExcelFormat } from './format.ts'
import type { LargePage, LargeSheet } from './large-xlsx.ts'
import { EXCEL_UNSUPPORTED_FEATURES, type ExcelLimits, type ExcelPreview } from './model.ts'

export interface PagedWorkbook {
  readonly sheets: readonly LargeSheet[]
  readonly firstPage: LargePage
  page: (sheet: number, row: number, column: number) => Promise<LargePage>
}

/**
 * Parse workbook bytes in a disposable Worker, copying the retained preview buffer.
 * @param bytes - Borrowed complete file bytes.
 * @param format - Format selected by the registered filename suffix.
 * @param limits - File, matrix, and elapsed-time limits.
 * @param signal - Document body's lifetime.
 * @returns Parsed sheets; rejects with a locale key on parser failures.
 */
export function parseExcel(bytes: Uint8Array<ArrayBuffer>, format: ExcelFormat, limits: ExcelLimits, signal: AbortSignal): Promise<ExcelPreview>
export function parseExcel(bytes: Uint8Array<ArrayBuffer>, format: ExcelFormat, limits: ExcelLimits, signal: AbortSignal, paged: true): Promise<ExcelPreview | PagedWorkbook>
export function parseExcel(
  bytes: Uint8Array<ArrayBuffer>, format: ExcelFormat, limits: ExcelLimits, signal: AbortSignal, paged?: true,
): Promise<ExcelPreview | PagedWorkbook> {
  signal.throwIfAborted()
  if (bytes.byteLength > limits.maxBytes) return Promise.reject(new Error('tooLarge'))
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }))
    let worker: Worker
    try {
      worker = new Worker(url, { name: 'dsh-excel' })
    } catch (error) {
      URL.revokeObjectURL(url)
      reject(new Error('invalid', { cause: error }))
      return
    }
    let nextId = 0
    let waiting: { id: number; resolve: (page: LargePage) => void; reject: (error: Error) => void } | undefined
    let timer: ReturnType<typeof setTimeout>
    const finish = (): void => {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      worker.onmessage = null
      worker.onerror = null
      worker.onmessageerror = null
      worker.terminate()
      URL.revokeObjectURL(url)
    }
    const stop = (error: Error): void => { waiting?.reject(error); waiting = undefined; finish(); reject(error) }
    const abort = (): void => { stop(new DOMException('Excel preview closed', 'AbortError')) }
    const fail = (): void => { stop(new Error('invalid')) }
    const timeout = (): void => { stop(new Error('timeout')) }
    timer = setTimeout(timeout, limits.timeoutMs)
    worker.onerror = fail
    worker.onmessageerror = fail
    worker.onmessage = (event: MessageEvent<unknown>) => {
      const message = event.data
      if (typeof message !== 'object' || message === null || !('ok' in message)) { fail(); return }
      if ('requestId' in message) {
        if (waiting === undefined || message.requestId !== waiting.id) return
        const pending = waiting
        waiting = undefined
        clearTimeout(timer)
        if (message.ok === true && 'page' in message && validPage(message.page)) pending.resolve(message.page)
        else pending.reject(new Error('invalid'))
      } else if (paged && message.ok === true && 'page' in message && validPage(message.page)
        && 'large' in message && Array.isArray(message.large) && message.large.length > 0) {
        const sheets = message.large as LargeSheet[]
        clearTimeout(timer)
        resolve({ sheets, firstPage: message.page, page: (sheet, row, column) => {
          if (signal.aborted || waiting !== undefined) return Promise.reject(new Error('invalid'))
          return new Promise((resolve, reject) => {
            waiting = { id: ++nextId, resolve, reject }
            timer = setTimeout(timeout, limits.timeoutMs)
            try { worker.postMessage({ sheet, row, column, requestId: nextId }) }
            catch { fail() }
          })
        } })
      } else if (message.ok === true && 'value' in message && validPreview(message.value)) {
        finish()
        resolve(message.value)
      } else if (message.ok === false && 'code' in message && ['invalid', 'tooLarge', 'timeout', 'encoding'].includes(String(message.code))) {
        finish()
        reject(new Error(String(message.code)))
      } else fail()
    }
    signal.addEventListener('abort', abort, { once: true })
    try {
      const copy = bytes.slice()
      worker.postMessage({ bytes: copy, format, limits, ...(paged ? { paged } : {}) }, [copy.buffer])
    } catch (error) { finish(); reject(new Error('invalid', { cause: error })) }
  })
}

function validPage(value: unknown): value is LargePage {
  return typeof value === 'object' && value !== null && 'firstRow' in value && 'firstColumn' in value
    && Number.isSafeInteger(value.firstRow) && Number.isSafeInteger(value.firstColumn)
    && 'values' in value && Array.isArray(value.values)
}

function validPreview(value: unknown): value is ExcelPreview {
  if (typeof value !== 'object' || value === null || !('sheets' in value) || !('missingResults' in value)) return false
  return typeof value.missingResults === 'number' && Number.isSafeInteger(value.missingResults) && value.missingResults >= 0
    && 'unsupportedFeatures' in value && Array.isArray(value.unsupportedFeatures)
    && value.unsupportedFeatures.every((feature: unknown) => EXCEL_UNSUPPORTED_FEATURES.some(known => known === feature))
    && Array.isArray(value.sheets) && value.sheets.length > 0
    && value.sheets.every((sheet: unknown) => typeof sheet === 'object' && sheet !== null && 'name' in sheet && typeof sheet.name === 'string'
      && 'celldata' in sheet && Array.isArray(sheet.celldata))
}
