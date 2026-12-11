import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFile, cp, mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { manifestSchema, marketPackage } from '../src/local-contract.ts'

const hostRoot = await realpath(fileURLToPath(new URL('..', import.meta.url)))
const root = await realpath(resolve(hostRoot, '..', marketPackage))
const repo = resolve(root, '../..')
const require = createRequire(import.meta.url)
const paths = [root, join(repo, 'node_modules/.pnpm/node_modules')]
const { build } = require(require.resolve('esbuild', { paths }))
const { parse } = require(require.resolve('yaml', { paths }))
const readJson = async path => JSON.parse(await readFile(path, 'utf8'))
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const { version } = await readJson(join(root, 'package.json'))
const { plugins } = await readJson(join(repo, 'apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json'))
const staging = await mkdtemp(join(root, '.build-'))
const resources = join(staging, 'resources')

const approvedPlugins = {
  zhixun_sidebar: ['zhixun-sidebar', '智询侧栏', '界面与体验', '通过侧栏打开智询能力并管理常用入口。'],
  'zx-context': ['zx-context', '智询上下文', '会话辅助', '查看当前会话的上下文构成、用量、历史记录与变化。'],
  '@michengai/dsh-skills-manager': ['zhixun-skills', '智询技能中心', '办公与工作流', '浏览和管理智询技能库以及个人技能。'],
  'dsh-mnemon': ['dsh-mnemon', '智询记忆', '会话辅助', '管理会话记忆与相关文档。'],
  'dsh-worktable': ['dsh-worktable', '智询工作台', '办公与工作流', '打开智询内置工作台及常用业务工具。'],
}
const pluginIcons = new Set(['zhixun_sidebar', 'zx-context', '@michengai/dsh-skills-manager'])

function contained(base, path) {
  const difference = relative(base, path)
  if (difference === '' || difference === '..' || difference.startsWith(`..${sep}`) || isAbsolute(difference)) {
    throw new Error(`Market build path is outside ${base}`)
  }
  return path
}

const manifest = { schemaVersion: 1, version, resources: [] }
async function add(path, artifact, metadata) {
  const bytes = await readFile(contained(repo, await realpath(path)))
  manifest.resources.push({ ...metadata, artifact, sha256: digest(bytes), size: bytes.length })
  manifestSchema.parse(manifest)
  const dest = contained(resources, resolve(resources, artifact))
  await mkdir(dirname(dest), { recursive: true })
  await writeFile(dest, bytes, { flag: 'wx' })
}

async function addSkill(path, source, version) {
  const content = await readFile(path, 'utf8')
  const frontmatter = /^---\r?\n([\s\S]+?)\r?\n---/.exec(content)?.[1]
  if (!frontmatter) throw new Error(`Missing frontmatter in ${path}`)
  const { name: id, description } = parse(frontmatter)
  const name = /^#\s+(.+)$/m.exec(content)?.[1]?.trim() || id
  await add(path, `skills/${id}/SKILL.md`, { id, name, category: 'agents-workflows', description, source, type: 'skill', version })
}

try {
  await mkdir(resources)
  for (const plugin of plugins) {
    const metadata = approvedPlugins[plugin.name]
    if (metadata === undefined) continue
    const [id, name, category, description] = metadata
    const icon = pluginIcons.has(plugin.name)
      ? 'data:image/svg+xml;base64,' + (await readFile(join(repo, 'plugin-project', plugin.directory, 'src/assets/icon.svg'))).toString('base64')
      : undefined
    await add(join(repo, 'plugin-project', plugin.directory, plugin.artifact), `plugins/${basename(plugin.artifact)}`,
      { id, name, category, description, type: 'plugin', source: '智询 Windows 预装清单', version: plugin.version, packageName: plugin.name, icon })
  }
  const skills = plugins.find(plugin => plugin.name === '@michengai/dsh-skills-manager')
  if (!skills) throw new Error('The Windows preinstall manifest has no Zhixun skills library')
  for (const file of skills.files.filter(file => /^dist\/assets\/library\/general\/[a-z0-9-]+\/SKILL\.md$/.test(file))) {
    await addSkill(join(repo, 'plugin-project', skills.directory, file.replace(/^dist\//, 'src/')), '智询技能库', skills.version)
  }
  const office = join(repo, 'packages/skill/skill-office')
  const officeVersion = (await readJson(join(office, 'package.json'))).version
  for (const id of ['office', 'office-docx', 'office-pptx', 'office-xlsx']) {
    await addSkill(join(office, 'assets', id, 'SKILL.md'), '智询技能库', officeVersion)
  }
  const catalog = JSON.stringify(manifestSchema.parse(manifest), null, 2) + '\n'
  await writeFile(join(resources, 'manifest.json'), catalog)
  const common = { absWorkingDir: root, bundle: true, target: 'es2022', external: ['@deepseek-ai/*'] }
  await Promise.all([
    build({ ...common, entryPoints: [join(hostRoot, 'src', 'index.ts')], outfile: join(staging, 'index.js'), format: 'esm', platform: 'node',
      define: { MARKET_DIGEST: JSON.stringify(digest(catalog)), MARKET_PACKAGE_VERSION: JSON.stringify(version) } }),
    build({ ...common, entryPoints: ['src/client.ts'], outfile: join(staging, 'client.js'), format: 'cjs', platform: 'browser',
      jsx: 'automatic', loader: { '.webp': 'dataurl' }, external: [...common.external, 'react', 'react-dom'],
      banner: { js: `window.__ModuleLoader__.load({ id: ${JSON.stringify(marketPackage)}, factory: (require) => { var module = { exports: {} }; var exports = module.exports;` },
      footer: { js: 'return module.exports; } });' } }),
  ])
  await cp(join(root, 'src/assets'), join(staging, 'assets'), { recursive: true })
  const tarRequire = createRequire(require.resolve('tar/package.json'))
  const tarNotices = await Promise.all(Object.entries({ tar: 'LICENSE.md', '@isaacs/fs-minipass': 'LICENSE',
    chownr: 'LICENSE.md', minipass: 'LICENSE.md', minizlib: 'LICENSE', yallist: 'LICENSE.md' }).map(async ([name, license]) => {
    const manifest = tarRequire.resolve(`${name}/package.json`)
    return `${name} ${((await readJson(manifest)).version)}\n\n${await readFile(join(dirname(manifest), license), 'utf8')}`
  }))
  await writeFile(join(staging, 'LICENSE.tar-stack.txt'), tarNotices.join('\n\n'))
  const dist = contained(root, join(root, 'dist'))
  await rm(dist, { recursive: true, force: true })
  await rename(staging, dist)
  await copyFile(join(dirname(require.resolve('zod/package.json')), 'LICENSE'), join(root, 'LICENSE.zod'))
  if (process.argv.includes('--pack')) {
    await mkdir(join(root, 'release'), { recursive: true })
    const packed = JSON.parse(execSync('npm pack --offline --ignore-scripts --pack-destination release --json', { cwd: root, encoding: 'utf8' }))
    for (const archive of packed) {
      const filename = archive.filename.replaceAll('+', '-')
      if (archive.filename !== filename) {
        await rename(join(root, 'release', archive.filename), join(root, 'release', filename))
        archive.filename = filename
      }
    }
    console.log(JSON.stringify(packed, null, 2))
  }
  console.log(`Built Zhixun market with ${manifest.resources.length} local resources.`)
} finally {
  await rm(contained(root, staging), { recursive: true, force: true })
}
