/**
 * Minimal dependency-free ZIP writer (store method, no compression) used for
 * exporting React plugin projects from the browser.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = (c & 1) === 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function u16(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff]
}

function u32(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff]
}

/** Builds an uncompressed ZIP archive of the given text files. */
export function buildZip(files: Record<string, string>): Blob {
  const encoder = new TextEncoder()
  const localParts: number[] = []
  const centralParts: number[] = []
  let offset = 0
  const entries: { name: Uint8Array; bytes: Uint8Array; crc: number }[] = []
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name)
    const bytes = encoder.encode(content)
    entries.push({ name: nameBytes, bytes, crc: crc32(bytes) })
  }
  for (const entry of entries) {
    const local = [
      ...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
      ...u32(entry.crc), ...u32(entry.bytes.length), ...u32(entry.bytes.length),
      ...u16(entry.name.length), ...u16(0),
    ]
    localParts.push(...local, ...entry.name, ...entry.bytes)
    centralParts.push(
      ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
      ...u32(entry.crc), ...u32(entry.bytes.length), ...u32(entry.bytes.length),
      ...u16(entry.name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
      ...u32(0), ...u32(offset),
      ...entry.name,
    )
    offset += local.length + entry.name.length + entry.bytes.length
  }
  const centralSize = centralParts.length
  const end = [
    ...u32(0x06054b50), ...u16(0), ...u16(0),
    ...u16(entries.length), ...u16(entries.length),
    ...u32(centralSize), ...u32(offset), ...u16(0),
  ]
  return new Blob([new Uint8Array([...localParts, ...centralParts, ...end])], { type: 'application/zip' })
}

/** Triggers a browser download of the archive. */
export function downloadZip(filename: string, files: Record<string, string>): void {
  const blob = buildZip(files)
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
