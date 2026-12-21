import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync } from 'fflate'

const localArchive = fileURLToPath(new URL('../../../../../AI_Project_Dev/KnowWork-research/fonts/HarmonyOS-Sans.zip', import.meta.url))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const harmonyFiles = ['HarmonyOS_Sans_SC_Regular.ttf', 'HarmonyOS_Sans_SC_Bold.ttf', 'LICENSE.txt']

// Companion files are optional as a set. Never stage a font without its original notice.
const documentFiles = {
  'SourceHanSerifSC-Regular.otf': '78aa7a328fd974df2d688c8a9fd74a33d8334dfa84ab24d9d11efb2ffc464117',
  'SourceHanSerifSC-LICENSE.txt': '9ff5bb567e1b92c801fc1069e5fbf992ff8efccacb9db94e5959a5b3ba9bb903',
  'LXGWWenKaiGB-Regular.ttf': '5561d48097d92e5ab99fe7b1459d381bbcdff533bfc479207b089c6860c3990e',
  'LXGWWenKaiGB-OFL.txt': 'a8aa32c38a3402ba4e40fb6d39c913300dd4a0336290dce5c14e3a2f9308d092',
  'ZXDocumentFangSong-Web.woff': 'c98bf0b49e50e91c03aae23c5e6328cce9d384c4b26cf2db6d2351567454b5d3',
  'InsomniaFangSong-Book.ttf': '4526d0b43be59840c9eaa12f73a5fb906e2bb8f9ec3edaa878b9e99b30a40126',
  'InsomniaFangSong-LICENSE.txt': 'a15bdf8ccfd5d1fd0a7fe99f0a57ea837c96fa50c01e976ac7cfb00abdde08c4',
}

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
  const parts = unzipSync(archive, { filter: entry => harmonyFiles.some(name => entry.name === prefix + name) })
  mkdirSync(from, { recursive: true })
  for (const name of harmonyFiles) writeFileSync(join(from, name), parts[prefix + name])
  const files = [...harmonyFiles]
  const folder = dirname(source)
  if (Object.keys(documentFiles).some(name => existsSync(join(folder, name)))) {
    for (const [name, hash] of Object.entries(documentFiles)) {
      const bytes = readFileSync(join(folder, name))
      if (sha256(bytes) !== hash) throw new Error(`desktop package: unexpected SHA256 for ${name}`)
      writeFileSync(join(from, name), bytes)
      files.push(name)
    }
  }
  return { from, to: target, filter: files }
}
