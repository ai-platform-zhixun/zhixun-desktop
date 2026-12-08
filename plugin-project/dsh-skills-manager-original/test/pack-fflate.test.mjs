import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { link, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const pack = fileURLToPath(new URL('../scripts/pack-fflate.ps1', import.meta.url));

test('the offline fflate pack stores hard-linked paths as independent files', async (t) => {
  const scratch = await mkdtemp(join(tmpdir(), 'dsh-fflate-test-'));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const source = join(scratch, 'source');
  const destination = join(scratch, 'delivery output');
  const manifest = '{"name":"fflate","version":"0.8.3","license":"MIT"}\n';
  const declaration = Buffer.from('export declare function zipSync(): Uint8Array;\n');
  await mkdir(join(source, 'lib'), { recursive: true });
  await writeFile(join(source, 'package.json'), manifest);
  await writeFile(join(source, 'lib', 'index.d.ts'), declaration);
  await link(join(source, 'lib', 'index.d.ts'), join(source, 'lib', 'browser.d.cts'));
  assert.equal((await stat(join(source, 'lib', 'index.d.ts'))).nlink, 2);

  await run('pwsh', ['-NoProfile', '-File', pack, '-Destination', destination, '-PackageDirectory', source]);
  const archive = join(destination, 'fflate-0.8.3.tgz');
  const { stdout } = await run('tar', ['-tvf', archive]);
  const entries = stdout.trim().split(/\r?\n/);
  assert.equal(entries.length, 3);
  assert.ok(entries.every((entry) => entry.startsWith('-')), stdout);
  const extracted = join(scratch, 'installed');
  await mkdir(extracted);
  await run('tar', ['-xf', archive, '-C', extracted]);
  assert.equal(await readFile(join(extracted, 'package', 'package.json'), 'utf8'), manifest);
  for (const name of ['index.d.ts', 'browser.d.cts']) {
    assert.deepEqual(await readFile(join(extracted, 'package', 'lib', name)), declaration);
  }
});
