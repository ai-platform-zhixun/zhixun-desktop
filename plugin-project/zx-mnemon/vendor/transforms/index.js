import { replaceOne } from '../../scripts/replace-one.mjs'

const automaticProjectionCharacters = 1500

const hostApply = `
function apply(rawContext, rawConfig = {}) {
  const ctx = rawContext;
  const config = plainHostConfig(rawConfig);
  const hostSettings = new ProfileMnemonSettings(ctx, rawConfig);
  const extensions = provideMemoryRuntime(ctx);
  const management = new MemoryPluginManagement(ctx, extensions, hostSettings);
  const resolved = management.resolveConfig(resolveConfig({
    ...config, storageScope: "workspaces", runtimeUserScope: "global",
    idleReview: { enabled: false }, embedding: { enabled: false },
    conversationInteraction: { turnBar: false, saveAction: false }
  }), { entries: {} });
  hostSettings.register("mnemon", Config, { base: config, applies: "restart" });
  hostSettings.register("mnemon-ui", InteractionConfig, {
    base: { turnBar: false, saveAction: false }, applies: "restart"
  });
  const runtime = new LiveMnemonRuntime(
    createRuntimeGraph(resolved, undefined, extensions), optionalWorkspaceRegistry(ctx), ctx.agents, extensions
  );
  const coordinator = new MnemonSubagentCoordinator(ctx.subagents, runtime, ctx);
  const lifecycle = new MnemonLifecycle(ctx, coordinator, resolved, runtime);
  ctx.effect(() => {
    const stop = lifecycle.start();
    return async () => { stop(); await coordinator.dispose(); runtime.dispose(); };
  }, "zx-mnemon: turn lifecycle");
  ctx.effect(() => registerTools(ctx, runtime, coordinator, extensions, ctx.get("loader")?.await?.()), "zx-mnemon: Source tools");
  registerGuidance(ctx, resolved);
  ctx.inject(["connection", "webServer"], web => {
    const server = web.get("webServer");
    if (!["127.0.0.1", "::1", "localhost"].includes(server?.host)) return;
    const connection = Context.is(web) ? web.extend({ webServer: server }).connection : web.connection;
    if (connection === undefined) return;
    const read = createReadHandler(runtime, lifecycle);
    const write = createWriteHandler(runtime, undefined);
    const safeRead = new Set(["status", "status-summary", "memory-system", "source-management-catalog",
      "source-management-read", "runtime-memory", "documents", "document", "document-search", "turn-activities", "turn-activity"]);
    const safeWrite = new Set(["source-management-mutate", "runtime-memory", "document"]);
    const unavailable = async () => badRequest$1("Feature unavailable in ZX Mnemon");
    const localRead = async (endpoint, payload, signal) => {
      if (!safeRead.has(endpoint)) return unavailable();
      const result = await read(endpoint, payload, signal);
      if (endpoint !== "source-management-catalog" || !result.ok) return result;
      return { ...result, value: { ...result.value,
        sources: result.value.sources.map(source => ({ ...source, assistance: [] }))
      } };
    };
    const localWrite = async (endpoint, payload, signal) => {
      if (!safeWrite.has(endpoint)) return unavailable();
      if (hasLikelyCredential(payload)) return badRequest$1("Possible credential in memory. Remove it before saving.");
      return write(endpoint, payload, signal);
    };
    const backup = createPackHandler(runtime, () => hasNativeDirectoryPicker(ctx));
    const pack = async (endpoint, payload, signal) => {
      if (endpoint === "import") {
        const inspected = await backup("inspect", payload, signal);
        if (!inspected.ok) return inspected;
        if (!inspected.value.manifest.components.every(component => ["runtime", "documents"].includes(component))) {
          return badRequest$1("ZX Mnemon imports Runtime and Documents backups only");
        }
      }
      return backup(endpoint, payload, signal);
    };
    const view = createViewHandler(runtime, extensions, management, "read", lifecycle);
    const localView = async (endpoint, payload, signal) =>
      endpoint === "dashboard" || endpoint === "catalog" || endpoint === "status"
        ? view(endpoint, payload, signal) : unavailable();
    const settings = createSettingsHandler(hostSettings, () => undefined);
    const localSettings = async (endpoint, payload, signal) =>
      endpoint === "get" ? settings(endpoint, payload, signal) : badRequest$1("Enterprise memory settings are managed");
    connection.rpc.handle(MNEMON_READ_CHANNEL, localRead);
    connection.rpc.handle(MNEMON_WRITE_CHANNEL, localWrite);
    connection.rpc.handle(MNEMON_PACK_CHANNEL, pack);
    connection.rpc.handle(MNEMON_VIEW_CHANNEL, localView);
    connection.rpc.handle(MNEMON_SETTINGS_CHANNEL, localSettings);
    if (Context.is(web)) new MnemonRemoteService(web, {
      read: localRead, write: localWrite, pack, settings: localSettings, view: localView,
      activation: unavailable, sync: unavailable, review: unavailable, viewWrite: unavailable,
      management: true
    });
  });
}

function hasLikelyCredential(value) {
  if (typeof value === "string") return /-----BEGIN [A-Z ]*PRIVATE KEY-----|\\bBearer\\s+[A-Za-z0-9_-]{12,}|(?:api[_ -]?key|password|token|密码|密钥)\\s*[:=：]\\s*[^\\s"'，；,;]{8,}/iu.test(value);
  if (value !== null && typeof value === "object") return Object.values(value).some(hasLikelyCredential);
  return false;
}
`

export function transformHost(source) {
  const start = source.indexOf('function apply(rawContext, rawConfig = {}) {')
  const finish = source.indexOf('//#endregion\nexport { LiveConfig as Config', start)
  if (start === -1 || finish === -1) throw new Error('Could not identify the pinned Host entry')
  let output = source.slice(0, start) + hostApply + source.slice(finish)
  output = replaceOne(output, 'const globalRoot = process.env.MNEMON_DATA_DIR?.trim() || "~/.mnemon";',
    'const globalRoot = join(process.env.DSH_HOME || join(homedir(), ".dsh"), "zx-mnemon");')
  output = replaceOne(output,
    'const fromEnvironment = process.env.MNEMON_DATA_DIR?.trim();\n\treturn canonical(fromEnvironment === void 0 || fromEnvironment === "" ? "~/.mnemon" : fromEnvironment);',
    'return canonical(storageDirectory({ storageScope: "global" }));')
  output = output.replaceAll('budget: { ...DEFAULT_MEMORY_VIEW_BUDGET }',
    'budget: { ...DEFAULT_MEMORY_VIEW_BUDGET, maxProjectionCharacters: ' + automaticProjectionCharacters + ' }')
  output = replaceOne(output,
    'const candidates = {\n\t\truntime: {},\n\t\tdocuments: {},\n\t\t"memory-spaces": {},\n\t\t...value?.layers\n\t};',
    'const candidates = { runtime: value?.layers?.runtime ?? {}, documents: value?.layers?.documents ?? {} };')
  output = replaceOne(output,
    'const areas = [\n\t\truntimeArea(root),\n\t\tmemorySpacesArea(root),\n\t\tdocumentsArea(root),\n\t\tstateArea(root)\n\t];',
    'const areas = [runtimeArea(root), documentsArea(root)];')
  output = replaceOne(output, '...versions === void 0 ? {} : { dshMnemonVersion: versions.runningVersion },',
    'dshMnemonVersion: LOADED_VERSION,\n\t\t\t\t\t\tpersonalMemoryLimits: { storageBytes: runtime.graph.config.runtimeMemory.userLimitBytes, projectionCharacters: ' + automaticProjectionCharacters + ' },')
  output = replaceOne(output, 'sync: new MnemonGitSync(root, config, packs),', '')
  output = replaceOne(output, 'this.sync = liveProxy(() => this.current.sync);', '')
  for (const target of ['initial', 'next', 'graph']) {
    output = replaceOne(output, 'this.rediscoverProviders(' + target + ');', '')
  }
  for (const target of ['next', 'graph']) {
    output = replaceOne(output, 'this.applyGitHubAuth(' + target + ');', '')
    output = replaceOne(output, 'this.applyAutoBackup(' + target + ');', '')
  }
  output = replaceOne(output, 'registerMemorySpaceReadTools(catalog, helpers, coordinator);', '')
  output = replaceOne(output, 'registerMemorySpaceWriteTools(catalog, helpers, coordinator);', '')
  output = replaceOne(output, 'const dispose = ctx.tools.register(tool);', `const dispose = ctx.tools.register({
    ...tool,
    execute(args, execution) {
      if (hasLikelyCredential(args)) throw new Error("Possible credential in memory. Remove it before saving.");
      return tool.execute(args, execution);
    }
  });`)
  return output
}
