import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync } from 'fflate'

const localArchive = fileURLToPath(new URL('../../../../../AI_Project_Dev/KnowWork-research/fonts/HarmonyOS-Sans.zip', import.meta.url))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const files = ['HarmonyOS_Sans_SC_Regular.ttf', 'HarmonyOS_Sans_SC_Bold.ttf', 'LICENSE.txt']

/** Stage original files only, under the current pilot build. No font downloads or installation. */
export function prepareOfficeFonts(env, buildRoot, fallback = localArchive) {
  const source = env.DSH_DESKTOP_OFFICE_FONT_ARCHIVE ?? fallback
  if (!env.DSH_DESKTOP_OFFICE_FONT_ARCHIVE && !existsSync(source)) return undefined
  const archive = readFileSync(source)
  if (sha256(archive) !== 'fb02c86e358cd9aad8d4dfa957ee502381e7ee2e94499a9133add4324b6ce69a') {
    throw new Error('desktop package: unexpected HarmonyOS Sans archive SHA256')
  }
  const target = 'office-fonts'
  const from = join(buildRoot, target)
  const prefix = 'HarmonyOS Sans/HarmonyOS_Sans_SC/'
  const parts = unzipSync(archive, { filter: entry => files.some(name => entry.name === prefix + name) })
  mkdirSync(from, { recursive: true })
  for (const name of files) writeFileSync(join(from, name), parts[prefix + name])
  return { from, to: target, filter: files }
}
