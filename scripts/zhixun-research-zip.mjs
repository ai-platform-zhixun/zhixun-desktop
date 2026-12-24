/** Archive a fresh unsigned research directory. Never reuse an opened desktop or an existing ZIP. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { createReadStream, existsSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { WINDOWS_PILOT_PREVIEW_TOOLS } from '../apps/desktop/scripts/desktop-build-paths.mjs'

const require = createRequire(new URL('../apps/desktop/package.json', import.meta.url))
const { readAsar } = require('app-builder-lib/out/asar/asar.js')
const instructions = [
  '智询研发版    Windows x64',
  '',
  '1. 将整个 ZIP 解压到非 C 盘的本地可写目录，例如 D:\\DCE-RD。请勿直接在压缩包中打开程序。',
  '2. 用记事本打开程序旁的 model.json，在双引号内填写三个值，保存为 UTF-8。',
  '   baseURL   OpenAI 兼容服务的 API 根地址，例如 https://api.openai.com/v1。不要加 /chat/completions。',
  '   model     服务商提供的模型 ID。建议选择支持流式响应和工具调用的模型。',
  '   apiKey    你自己的 API Key，无需添加 Bearer 前缀。请优先使用 HTTPS，HTTP 会明文传输密钥。',
  '3. 双击 DCE SUPER HARNESS.exe，点击“跳过”。左下角显示“研发版”。在新会话发送一条测试消息。',
  '',
  '配置留空时可进入工作区，无法使用模型。修改文件后，请从系统托盘完全退出程序，再次启动并新建会话。',
  '若连接失败，请检查网络、接口地址、模型权限和密钥。此包使用 Chat Completions 协议。',
  '研发版不授予企业市场权限。只向可信服务发送允许外发的内容。',
  'model.json 明文保存密钥，local-data 保存个人数据。请只转发原始 ZIP，勿转发使用过的目录。',
]
export function checkCleanTree(root) {
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    const name = entry.name.toLowerCase()
    assert(!entry.isSymbolicLink() && !['local-data', '.git', 'model.json', '.env', '.npmrc'].includes(name)
      && !name.startsWith('.env.'), 'Unsafe archive input: ' + relative(root, join(entry.parentPath, entry.name)))
  }
}

export async function packResearch(root, output) {
  assert(!existsSync(output) && relative(root, output).startsWith('..' + sep), 'Choose a fresh ZIP outside the application')
  const asar = await readAsar(join(root, 'resources', 'app.asar'))
  const meta = await asar.readJson('package.json')
  assert(meta.dshDesktopPilot === true && meta.dshResearchEdition === true && meta.productName === 'DCE SUPER HARNESS')
  assert(existsSync(join(root, 'DCE SUPER HARNESS.exe')))
  checkCleanTree(root)
  const archiver = join(WINDOWS_PILOT_PREVIEW_TOOLS, '7za.exe')
  const temp = join(dirname(output), randomUUID() + '.zip')
  const added = []
  try {
    for (const [name, contents] of [
      ['model.json', JSON.stringify({ baseURL: '', model: '', apiKey: '' }, null, 2) + '\n'],
      ['使用说明.txt', '\uFEFF' + instructions.join('\r\n') + '\r\n'],
    ]) {
      const file = join(root, name)
      writeFileSync(file, contents, { flag: 'wx' })
      added.push(file)
    }
    const options = { cwd: root, windowsHide: true, stdio: 'inherit' }
    execFileSync(archiver, ['a', '-tzip', '-mx=3', '-mmt=6', '-bsp0', temp, '*'], options)
    execFileSync(archiver, ['t', '-bsp0', temp], options)
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(temp)) hash.update(chunk)
    renameSync(temp, output)
    console.log('SHA256', hash.digest('hex'), output)
  } finally {
    for (const file of added) rmSync(file, { force: true })
    rmSync(temp, { force: true })
  }
}

if (import.meta.main) {
  assert(process.argv.length === 4 && process.argv[3].endsWith('.zip'), 'Expected win-unpacked directory and output.zip')
  await packResearch(resolve(process.argv[2]), resolve(process.argv[3]))
}
