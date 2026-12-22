/**
 * Minimal, pure-TS PNG `iTXt` metadata chunk injector and reader.
 *
 * Embeds a UTF-8 JSON stack manifest directly before `IEND` so lossless
 * transfers carry structured plugin targets with zero visual footprint.
 */

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder('utf-8', { fatal: false })

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    }
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) {
    c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function hasPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false
  for (let i = 0; i < 8; i += 1) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false
  }
  return true
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset]! << 24) | (bytes[offset + 1]! << 16) | (bytes[offset + 2]! << 8) | bytes[offset + 3]!)
    >>> 0
  )
}

function writeUint32BE(out: Uint8Array, offset: number, value: number): void {
  out[offset] = (value >>> 24) & 0xff
  out[offset + 1] = (value >>> 16) & 0xff
  out[offset + 2] = (value >>> 8) & 0xff
  out[offset + 3] = value & 0xff
}

function buildITextChunk(keyword: string, text: string): Uint8Array {
  // Keyword in PNG iTXt is Latin-1, 1..79 bytes, no NUL.
  const kwBytes = textEncoder.encode(keyword.replace(/\0/g, '').slice(0, 79) || 'Comment')
  const valBytes = textEncoder.encode(text)
  // Layout: keyword + 0x00 + compressionFlag(0) + compressionMethod(0) + langTag("") + 0x00 + translatedKw("") + 0x00 + utf8Text
  const dataLen = kwBytes.length + 5 + valBytes.length
  const chunk = new Uint8Array(4 + 4 + dataLen + 4)
  writeUint32BE(chunk, 0, dataLen)
  chunk[4] = 0x69 // i
  chunk[5] = 0x54 // T
  chunk[6] = 0x58 // X
  chunk[7] = 0x74 // t
  let pos = 8
  chunk.set(kwBytes, pos)
  pos += kwBytes.length
  chunk[pos++] = 0 // keyword NUL
  chunk[pos++] = 0 // uncompressed
  chunk[pos++] = 0 // compression method
  chunk[pos++] = 0 // empty language tag NUL
  chunk[pos++] = 0 // empty translated keyword NUL
  chunk.set(valBytes, pos)

  const crc = crc32(chunk.subarray(4, 8 + dataLen))
  writeUint32BE(chunk, 8 + dataLen, crc)
  return chunk
}

/**
 * Inject an uncompressed UTF-8 `iTXt` chunk directly before `IEND`.
 * Returns the input unchanged if it is not a valid PNG with an `IEND` chunk.
 */
export function injectPngITextChunk(pngBytes: Uint8Array, keyword: string, text: string): Uint8Array {
  if (!hasPngSignature(pngBytes)) return pngBytes
  let offset = 8
  let iendOffset = -1
  while (offset + 12 <= pngBytes.length) {
    const length = readUint32BE(pngBytes, offset)
    const nextOffset = offset + 12 + length
    if (nextOffset > pngBytes.length) return pngBytes
    const isIend = (
      pngBytes[offset + 4] === 0x49
      && pngBytes[offset + 5] === 0x45
      && pngBytes[offset + 6] === 0x4e
      && pngBytes[offset + 7] === 0x44
    )
    if (isIend) {
      iendOffset = offset
      break
    }
    offset = nextOffset
  }
  if (iendOffset < 0) return pngBytes

  const chunk = buildITextChunk(keyword, text)
  const out = new Uint8Array(pngBytes.length + chunk.length)
  out.set(pngBytes.subarray(0, iendOffset), 0)
  out.set(chunk, iendOffset)
  out.set(pngBytes.subarray(iendOffset), iendOffset + chunk.length)
  return out
}

/** Read the first matching uncompressed UTF-8 `iTXt` chunk for `keyword`, or `null`. */
export function extractPngITextChunk(pngBytes: Uint8Array, keyword: string): string | null {
  if (!hasPngSignature(pngBytes)) return null
  let offset = 8
  while (offset + 12 <= pngBytes.length) {
    const length = readUint32BE(pngBytes, offset)
    const nextOffset = offset + 12 + length
    if (nextOffset > pngBytes.length) return null
    const isIText = (
      pngBytes[offset + 4] === 0x69
      && pngBytes[offset + 5] === 0x54
      && pngBytes[offset + 6] === 0x58
      && pngBytes[offset + 7] === 0x74
    )
    if (isIText) {
      const data = pngBytes.subarray(offset + 8, offset + 8 + length)
      const kwEnd = data.indexOf(0)
      if (kwEnd > 0) {
        const kw = textDecoder.decode(data.subarray(0, kwEnd))
        if (kw === keyword && kwEnd + 3 < data.length) {
          const compressionFlag = data[kwEnd + 1]
          if (compressionFlag === 0) {
            const langEnd = data.indexOf(0, kwEnd + 3)
            if (langEnd >= 0) {
              const transEnd = data.indexOf(0, langEnd + 1)
              if (transEnd >= 0) {
                return textDecoder.decode(data.subarray(transEnd + 1))
              }
            }
          }
        }
      }
    }
    offset = nextOffset
  }
  return null
}
