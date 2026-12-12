// ECharts GL still uses extensionless imports for ECharts and zrender internals.
export const echartsGLResolver = {
  name: 'echarts-gl-offline',
  setup(build) {
    build.onResolve({ filter: /^(?:echarts|zrender)\/lib\// }, args => {
      if (!/[/\\]echarts-gl[/\\]/u.test(args.importer) || args.path.endsWith('.js')) return
      return build.resolve(args.path + '.js', {
        kind: args.kind, importer: args.importer, resolveDir: args.resolveDir,
      })
    })
    // All chart geometry and textures are local. ClayGL's remote resource loader is unused.
    build.onLoad({ filter: /[/\\]claygl[/\\]src[/\\]core[/\\]request\.js$/ }, () => ({
      contents: 'export default { get(options) { options.onerror?.(new Error("Remote ClayGL resources are disabled")); } };',
      loader: 'js',
    }))
  },
}
