interface Entry { id: string; name: string }

const titleBytes = 80
const encoder = new TextEncoder()
export const splitGallerySessionTitle = (name: string): { base: string; suffix?: string } => {
  const match = /^(.*?) (\((?:[2-9]|[1-9]\d+)\))$/u.exec(name)
  return match ? { base: match[1], suffix: match[2] } : { base: name }
}
const keyOf = (name: string) => name.normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase()

function numberedTitle(base: string, number: number): string {
  const suffix = ` (${number})`
  let remaining = titleBytes - suffix.length
  let head = ''
  for (const character of base) {
    remaining -= encoder.encode(character).length
    if (remaining < 0) break
    head += character
  }
  return head.trimEnd() + suffix
}

/** Keep the first title in input order and reserve existing numbered names before assigning new ones. */
export function uniqueGallerySessionTitles(sessions: readonly Entry[]): Map<string, string> {
  const occupied = new Set(sessions.map(({ name }) => keyOf(name)))
  const seen = new Set<string>()
  const nextNumber = new Map<string, number>()
  return new Map(sessions.map(({ id, name }) => {
    const key = keyOf(name)
    if (!key || !seen.has(key)) {
      seen.add(key)
      return [id, name]
    }
    const { base } = splitGallerySessionTitle(name.trim().normalize('NFKC'))
    const family = keyOf(base)
    let number = nextNumber.get(family) ?? 2
    let candidate = numberedTitle(base, number)
    while (occupied.has(keyOf(candidate))) candidate = numberedTitle(base, ++number)
    occupied.add(keyOf(candidate))
    nextNumber.set(family, number + 1)
    return [id, candidate]
  }))
}
