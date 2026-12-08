// 在没有构建产物的独立目录验证 Windows 离线交付包。
import assert from 'node:assert/strict';
import { access, cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const sandbox = await mkdtemp(join(tmpdir(), 'dsh-skills-clean-pack-'));
const npm = process.env.npm_execpath;
assert.ok(npm, '请通过 npm run verify 运行，以使用当前 npm 入口');

try {
  for (const name of ['package.json', 'src', 'scripts', 'assets', 'cordis.patch.yml', 'LICENSE', 'README.md', 'README.zhixun.md']) {
    await cp(join(root, name), join(sandbox, name), { recursive: true });
  }
  // 仅复用本地依赖。在 dist 放入旧归档，检查重建与打包各自处理正确。
  await symlink(join(root, 'node_modules'), join(sandbox, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  await mkdir(join(sandbox, 'dist'));
  await mkdir(join(sandbox, 'release'));
  const legacy = join(sandbox, 'dist', 'legacy.tgz');
  await writeFile(legacy, 'legacy archive');
  await assert.rejects(access(join(sandbox, 'dist', 'index.js')), { code: 'ENOENT' });
  await run(process.execPath, ['scripts/build.mjs'], { cwd: sandbox, windowsHide: true });
  assert.equal(await readFile(legacy, 'utf8'), 'legacy archive');

  const packArgs = ['pack', '.', '--offline', '--ignore-scripts', '--pack-destination', 'release', '--json'];
  const [packBin, args] = npm.endsWith('.exe') ? [npm, packArgs] : [process.execPath, [npm, ...packArgs]];
  const { stdout } = await run(packBin, args, {
    cwd: sandbox, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, windowsHide: true,
  });
  const [pack] = JSON.parse(stdout);
  const files = new Set(pack.files.map(file => file.path));
  const manifest = JSON.parse(await readFile(join(sandbox, 'package.json'), 'utf8'));
  assert.equal(pack.version, manifest.version);
  assert.equal(manifest.main, './dist/index.js');
  for (const name of ['dist/index.js', 'dist/client.js', 'dist/assets/icon.svg', 'dist/assets/locale/zh.json',
    'dist/assets/library/general/material-check/SKILL.md', 'cordis.patch.yml', 'LICENSE', 'README.md', 'README.zhixun.md']) {
    assert.ok(files.has(name), `发布包必须包含 ${name}`);
  }
  assert.ok(![...files].some(file => /^(?:src|lib|test|scripts|release|library|locale|assets)\//.test(file) || file.endsWith('.tgz')));
  await run(process.execPath, ['--input-type=module', '-e', "await import('./dist/index.js')"], { cwd: sandbox, windowsHide: true });
  console.log('干净目录打包通过：发布入口可加载，旧归档留在工作区，包内仅有运行文件与交付文档。');
} finally {
  // 先移除依赖链接，避免递归进入真实 node_modules。
  await rm(join(sandbox, 'node_modules'), { force: true, recursive: process.platform === 'win32' });
  await rm(sandbox, { recursive: true, force: true });
}
