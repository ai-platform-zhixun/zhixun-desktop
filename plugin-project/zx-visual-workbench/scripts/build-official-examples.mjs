import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'

const textureReplacements = {
  '/asset/get/s/data-1497599804873-H1SHkG-mZ.jpg': '/data-gl/asset/iron-rusted4/iron-rusted4-roughness.jpg',
  '/asset/get/s/data-1497599800643-BJbHyGWQW.jpg': '/data-gl/asset/iron-rusted4/iron-rusted4-metalness.jpg',
  '/asset/get/s/data-1494250104909-SkZtfeAyZ.jpg': '/data-gl/asset/leather/leather_height.jpg',
}

export async function buildOfficialExamples({ pluginRoot, dist, esbuild, require }) {
  const vendor = join(pluginRoot, 'vendor', 'echarts-examples')
  const destination = join(dist, 'assets', 'echarts-examples')
  await mkdir(join(destination, 'runtime'), { recursive: true })
  await mkdir(join(destination, 'examples'), { recursive: true })
  const manifest = JSON.parse(await readFile(join(vendor, 'manifest.json'), 'utf8'))
  const assets = JSON.parse(await readFile(join(vendor, 'assets.json'), 'utf8'))
  await Promise.all([
    ...assets.map(file => cp(join(vendor, file), join(destination, file))),
    cp(join(vendor, 'LICENSE'), join(dist, 'assets', 'licenses', 'echarts-examples-LICENSE.txt')),
    cp(require.resolve('echarts/dist/echarts.min.js'), join(destination, 'runtime', 'echarts.js')),
    cp(join(dirname(require.resolve('echarts-gl/package.json')), 'dist', 'echarts-gl.min.js'),
      join(destination, 'runtime', 'echarts-gl.js')),
    esbuild.build({
      entryPoints: [join(pluginRoot, 'src/client/officialExamples/runner.ts')],
      outfile: join(destination, 'runtime', 'runner.js'),
      bundle: true,
      platform: 'browser',
      target: 'es2022',
      format: 'iife',
    }),
  ])

  await Promise.all(manifest.entries.map(async entry => {
    let source = await readFile(join(vendor, entry.source), 'utf8')
    for (const [original, replacement] of Object.entries(textureReplacements)) {
      if (source.includes(original) && !assets.includes(original.slice(1))) source = source.replaceAll(original, replacement)
    }
    const dependencies = [...new Set([
      ...Array.from(source.matchAll(/\$\.getScript\(\s*CDN_PATH\s*\+\s*['"]([^'"]+)['"]/g), match => `cdn/${match[1]}`),
      ...(/\becStat\b/.test(source) ? ['cdn/echarts-stat@1.2.0/dist/ecStat.min.js'] : []),
      ...(/\bmodularity:\s*\{/.test(source) ? ['cdn/echarts-graph-modularity@2.1.0/dist/echarts-graph-modularity.min.js'] : []),
    ])]
    for (const dependency of dependencies) if (!assets.includes(dependency)) throw new Error(`${entry.id}: missing ${dependency}`)
    const staticAssets = new Set()
    source = source.replace(/ROOT_PATH\s*\+\s*['"](\/(?:data(?:-gl)?\/asset|asset\/get\/s)\/[\w/.-]+)['"]/g, (_, path) => {
      const file = path.slice(1)
      if (file.endsWith('_')) return JSON.stringify(file)
      if (!assets.includes(file)) throw new Error(`${entry.id}: missing ${file}`)
      if (file.endsWith('.bin')) return JSON.stringify(file)
      staticAssets.add(file)
      return `exampleAsset(${JSON.stringify(file)})`
    })
    const flags = 'cdn/emoji-flags@1.3.0/data.json'
    if (source.includes('emoji-flags@1.3.0/data.json')) {
      source = source.replace(/CDN_PATH\s*\+\s*['"]emoji-flags@1\.3\.0\/data\.json['"]/,
        `exampleAsset(${JSON.stringify(flags)})`)
      staticAssets.add(flags)
    }
    const result = await esbuild.transform(source.replace(/^\s*export\s*\{\s*\};?\s*$/gm, ''), {
      loader: extname(entry.source) === '.ts' ? 'ts' : 'js',
      target: 'es2022',
      sourcefile: entry.source,
      tsconfigRaw: { compilerOptions: { verbatimModuleSyntax: false } },
    })
    const settings = { dependencies, assets: [...staticAssets], world: /\bmap\s*:\s*['"]world['"]/.test(source) }
    const program = `window.runOfficialExample(${JSON.stringify(settings)}, (myChart, app, exampleAsset, CDN_PATH, Image, XMLHttpRequest) => {
${result.code}
return { option: typeof option === 'undefined' ? undefined : option, css: typeof css === 'undefined' ? undefined : css }
});
`
    await writeFile(join(destination, 'examples', `${entry.id}.js`), program)
  }))
}
