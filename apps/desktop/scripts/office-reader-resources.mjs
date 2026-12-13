import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const readerDirectory = fileURLToPath(new URL('../resources/office-reader/', import.meta.url))
const previewManifest = fileURLToPath(new URL('../../../packages/client/ui-sidebar-documentpreview/package.json', import.meta.url))
const requirePreview = createRequire(previewManifest)
const target = 'runtime/primary-runtime/dependencies/office-reader'

/** Package the existing PDF.js dependency's text readers and its redistribution notices. */
export function officeReaderResources() {
  const pdf = dirname(realpathSync(requirePreview.resolve('pdfjs-dist/package.json')))
  return [
    { from: readerDirectory, to: target, filter: ['read-office.py', 'read-office.mjs', 'query-workbook.py', 'edit-office-region.py', 'workflow.md'] },
    { from: pdf, to: target + '/pdfjs', filter: [
      'legacy/build/pdf.mjs', 'legacy/build/pdf.worker.mjs', 'cmaps/**/*', 'standard_fonts/**/*', 'LICENSE', 'package.json',
    ] },
  ]
}
