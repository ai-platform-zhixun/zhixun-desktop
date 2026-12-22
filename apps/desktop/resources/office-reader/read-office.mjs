/** Read an explicit workspace file with the shipped document readers. */
import { execFile } from 'node:child_process'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { basename, extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify, parseArgs } from 'node:util'

const timeout = 30_000
const exec = promisify(execFile)
const pdfPath = new URL('./pdfjs/', import.meta.url)
const maxFileBytes = 32 * 1024 * 1024

function positiveInteger(input, maximum, label) {
  const value = Number(input)
  if (!/^[1-9][0-9]*$/u.test(input) || !Number.isSafeInteger(value) || value > maximum) {
    throw new Error(label + ' must be between 1 and ' + maximum)
  }
  return value
}

// Group fragments by visual line. Complex page layouts still need visual review.
export function arrangePdfLines(items) {
  const lines = []
  const fragments = items.filter(item => 'str' in item && item.str.trim() && item.transform?.length === 6)
    .map(item => ({ text: item.str, x: item.transform[4], y: item.transform[5], height: Math.abs(item.height ?? 0), width: Math.abs(item.width ?? 0) }))
    .sort((left, right) => right.y - left.y || left.x - right.x)
  for (const fragment of fragments) {
    const previous = lines.at(-1)
    if (previous && Math.abs(previous.y - fragment.y) <= Math.min(3, Math.max(0.75, fragment.height * 0.2))) {
      previous.fragments.push(fragment)
    } else {
      lines.push({ y: fragment.y, fragments: [fragment] })
    }
  }
  return lines.map(line => {
    const ordered = line.fragments.sort((left, right) => left.x - right.x)
    return ordered.reduce((text, fragment, index) => {
      const previous = ordered[index - 1]
      const gap = previous && fragment.x - previous.x - previous.width
      return text + (gap > Math.max(1, fragment.height * 0.20) ? ' ' : '') + fragment.text
    }, '').trim()
  })
}

async function readPdf(file, start, limit, indexed = false) {
  const { getDocument, VerbosityLevel } = await import(new URL('legacy/build/pdf.mjs', pdfPath))
  // Keep PDF.js in text-only mode. Do not evaluate PDF code, load fonts from the system, or use WASM.
  const task = getDocument({
    data: new Uint8Array(await readFile(file)),
    cMapUrl: fileURLToPath(new URL('cmaps/', pdfPath)).replaceAll(sep, '/'),
    standardFontDataUrl: fileURLToPath(new URL('standard_fonts/', pdfPath)).replaceAll(sep, '/'),
    cMapPacked: true,
    useSystemFonts: false,
    useWasm: false,
    isEvalSupported: false,
    enableXfa: false,
    verbosity: VerbosityLevel.ERRORS,
    stopAtErrors: true,
  })
  const alarm = setTimeout(() => { void task.destroy().catch(() => {}) }, timeout)
  try {
    const document = await task.promise
    if (start > document.numPages) throw new Error('Starting page exceeds the PDF page count')
    const segments = []
    const last = Math.min(start + limit - 1, document.numPages)
    let consumed = 0
    let nextStart = null
    for (let index = start; index <= last; index++) {
      const page = await document.getPage(index)
      const content = await page.getTextContent()
      const lines = arrangePdfLines(content.items)
      const text = lines.join('\n')
      const cap = indexed ? 96_000 : 6000
      const retained = text.slice(0, cap)
      if (segments.length > 0 && consumed + retained.length > (indexed ? 16_000_000 : 48_000)) {
        nextStart = index
        page.cleanup()
        break
      }
      segments.push({ location: 'page ' + index, text: retained,
        ...(text.length > cap ? { truncated: true } : {}),
        ...(text ? {} : { status: 'no-text-layer' }) })
      consumed += retained.length
      nextStart = index < document.numPages ? index + 1 : null
      page.cleanup()
    }
    return { file: basename(file), start, segments, pageCount: document.numPages, nextStart }
  } finally {
    clearTimeout(alarm)
    await task.destroy()
  }
}

async function run() {
  const { values, positionals } = parseArgs({
    options: {
      start: { type: 'string', default: '1' },
      limit: { type: 'string' },
      index: { type: 'string' },
      encoding: { type: 'string', default: 'utf-8-sig' },
    },
    allowPositionals: true,
  })
  if (positionals.length !== 1) {
    throw new Error('Usage: node read-office.mjs [--start 1] [--limit N] [--index output.jsonl] -- <workspace-file>')
  }
  const file = resolve(positionals[0])
  const pdf = extname(file).toLowerCase() === '.pdf'
  const start = positiveInteger(values.start, 10000, 'Start')
  const limit = positiveInteger(values.limit ?? (pdf ? (values.index ? '512' : '128') : '16'), pdf ? 512 : 100, 'Limit')
  const input = await stat(file)
  if (!input.isFile() || input.size > maxFileBytes) throw new Error('Input must be a regular file no larger than 32 MiB')
  if (pdf) {
    const report = await readPdf(file, start, limit, values.index !== undefined)
    if (values.index === undefined) {
      console.log(JSON.stringify(report))
      return
    }
    const output = resolve(values.index)
    if (extname(output).toLowerCase() !== '.jsonl') throw new Error('Choose a .jsonl index output')
    const { segments, ...coverage } = report
    await writeFile(output, segments.map(segment => JSON.stringify(segment)).join('\n') + '\n', { flag: 'wx' })
    console.log(JSON.stringify({ ...coverage, index: output, pagesRead: segments.length,
      scannedPages: segments.filter(segment => segment.status === 'no-text-layer').map(segment => segment.location),
      truncatedPages: segments.filter(segment => segment.truncated).map(segment => segment.location) }))
    return
  }
  if (values.index !== undefined) throw new Error('--index is only available for PDF')
  const python = new URL(process.platform === 'win32' ? '../python/python.exe' : '../python/bin/python3', import.meta.url)
  const reader = new URL('./read-office.py', import.meta.url)
  const { stdout } = await exec(fileURLToPath(python), ['-I', fileURLToPath(reader), file, String(start), String(limit), values.encoding], {
    timeout, maxBuffer: 5 * 1024 * 1024, windowsHide: true,
  })
  console.log(JSON.stringify(JSON.parse(stdout)))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().catch(error => {
    console.error((error.stderr || error.message).trim().slice(0, 1000))
    process.exitCode = 1
  })
}
