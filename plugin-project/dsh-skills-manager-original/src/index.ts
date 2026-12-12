import type { Agent, HostContext, ProviderControl } from "./host-types.js";
import type { CodedError, CreateInput, Log, ScopeOptions, Serialize, SkillRoot } from "./types.js";
import type { ProviderCandidate } from "./core.js";
import { appendFile, rename, rm, stat } from "node:fs/promises";
import {
  PERSONAL_LIBRARY, assignSkillCategory, collectPresetRoots, createCategory, deleteCategory, deleteSkill,
  getProviderSkill, isLibraryRoot, listProviderCandidates, listTrash, logPath, moveCategory, moveSkillInCategory,
  permanentlyDeleteTrash, renameCategory, restoreTrash, setCategoryEnabled, setSkillEnabled, setSkillIcon, setSkillNote,
  sortCategoriesByName, skillDetail, state, GENERAL_LIBRARY, isManagedOfficeSkill,
} from "./core.js";
import { createDesktopLibrary } from "./desktop-library.js";

const name = "skills-manager";
const inject = ["skills", "tools", "sessions"];
const CLIENT_MARKER_HEADER = "x-dsh-skills-manager";
const MAX_LOG_BYTES = 1 << 20;
const MAX_BRIDGE_BODY_BYTES = 1 << 20;

function makeLog(): Log {
  const file = logPath();
  let queue = Promise.resolve();
  return async (event, detail) => {
    queue = queue.then(async () => {
      try {
        const current = await stat(file).catch(() => null);
        if (current && current.size >= MAX_LOG_BYTES) {
          await rm(`${file}.1`, { force: true });
          await rename(file, `${file}.1`);
        }
        await appendFile(file, `${JSON.stringify({ ts: new Date().toISOString(), event, detail })}\n`, "utf8");
      } catch {
        /* 日志失败不阻塞主流程 */
      }
    });
    await queue;
  };
}

async function readJsonBody(request: Request, limit = 1 << 20): Promise<RequestBody> {
  const text = await request.text();
  if (Buffer.byteLength(text) > limit) {
    const error: CodedError = new Error("body too large");
    error.statusCode = 413;
    error.code = "error.proto.bodyTooLarge";
    throw error;
  }
  if (!text.trim()) return {} as RequestBody;
  try {
    return JSON.parse(text);
  } catch (caught) {
    const e = caught as CodedError;
    const error: CodedError = new Error(`invalid JSON body: ${e.message}`);
    error.statusCode = 400;
    error.code = "error.proto.invalidJson";
    throw error;
  }
}

/** 写接口额外要求自定义头与 JSON；跨站与未登录由官方宿主 connection.admit / owner 门禁负责。 */
function validateMutationRequest(req: Request) {
  const marker = req.headers.get(CLIENT_MARKER_HEADER) || req.headers.get("x-michengai-client");
  if (marker !== "1") return { statusCode: 403, code: "error.proto.forbidden", error: "forbidden mutation request" };
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const reqHost = req.headers.get("host") || new URL(req.url).host;
      if (originHost !== reqHost) {
        return { statusCode: 403, code: "error.proto.forbidden", error: "forbidden cross-origin mutation request" };
      }
    } catch {
      return { statusCode: 403, code: "error.proto.forbidden", error: "forbidden origin" };
    }
  }
  const contentType = String(req.headers.get("content-type") || "").split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") return { statusCode: 415, code: "error.proto.contentType", error: "content-type must be application/json" };
  return null;
}

function extractHostName(hostHeader?: string | null): string {
  if (!hostHeader) return "";
  const trimmed = hostHeader.trim().toLowerCase();
  if (trimmed.startsWith("[")) {
    const closeIdx = trimmed.indexOf("]");
    return closeIdx !== -1 ? trimmed.slice(1, closeIdx) : trimmed;
  }
  const firstColon = trimmed.indexOf(":");
  const lastColon = trimmed.lastIndexOf(":");
  if (firstColon !== -1 && firstColon === lastColon) {
    return trimmed.slice(0, firstColon);
  }
  return trimmed;
}

function isLoopbackHost(hostname?: string | null): boolean {
  if (!hostname) return false;
  const name = hostname.trim().toLowerCase();
  if (name === "localhost" || name === "localhost." || name === "::1") return true;

  // IPv4 回环 127.0.0.0/8
  const parts = name.split(".");
  if (parts.length === 4 && parts[0] === "127") {
    if (parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) >= 0 && Number(p) <= 255)) {
      return true;
    }
  }

  // IPv4-mapped IPv6：::ffff:127.x.x.x 或十六进制 ::ffff:7fxx:xxxx
  if (name.startsWith("::ffff:")) {
    const rest = name.slice(7);
    if (isLoopbackHost(rest)) return true;
    const hexMatch = rest.match(/^7f[0-9a-f]{2}:[0-9a-f]{1,4}$/i);
    if (hexMatch) return true;
  }

  return false;
}

function isLoopbackAddress(value?: string | null): boolean {
  return isLoopbackHost(extractHostName(value));
}

function sendJsonResponse(res: { writeHead: (code: number, headers?: Record<string, string>) => void; end: (chunk?: string | Buffer) => void }, status: number, payload: unknown) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": String(Buffer.byteLength(body)),
  });
  res.end(body);
}

function jsonResponse(code: number, payload: unknown, headOnly = false): Response {
  const body = JSON.stringify(payload);
  return new Response(headOnly ? null : body, {
    status: code,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "content-length": String(Buffer.byteLength(body)),
    },
  });
}

/** 成功统一包成 { ok: true, data }；核心返回 { ok:false, error } 时透传为 400。 */
async function runFetch(task: () => unknown, afterSuccess?: () => void, headOnly = false): Promise<Response> {
  try {
    const r = await task();
    if (r && typeof r === "object" && "ok" in r && (r as any).ok === false) {
      return jsonResponse(400, r, headOnly);
    }
    if (afterSuccess) {
      try { afterSuccess(); } catch { /* 目录刷新失败不影响已完成的文件操作 */ }
    }
    return jsonResponse(200, { ok: true, data: r }, headOnly);
  } catch (caught) {
    const e = caught as CodedError;
    const status = Number.isInteger(e && e.statusCode) ? e.statusCode! : 500;
    return jsonResponse(status, {
      ok: false,
      ...(e && typeof e.code === "string" ? { code: e.code } : {}),
      ...(e && e.params && typeof e.params === "object" && !Array.isArray(e.params) ? { params: e.params } : {}),
      error: String(e && e.message ? e.message : e),
    }, headOnly);
  }
}

/** 文件写入后刷新宿主技能目录，并通知 Web 端重拉 `/` 菜单缓存。 */
function notifyChatCatalog(ctx: HostContext, invalidateSkills?: () => void) {
  try {
    if (typeof invalidateSkills === "function") invalidateSkills();
  } catch {
    /* 目录缓存失效失败不影响已完成的文件操作 */
  }
  try {
    if (typeof ctx.emit === "function") ctx.emit("commands/change");
  } catch {
    /* 命令目录刷新失败不影响已完成的文件操作 */
  }
  try {
    const sessions = typeof ctx.get === "function" ? ctx.get("sessions") : undefined;
    const list = sessions && typeof sessions.list === "function" ? sessions.list() : [];
    for (const session of list) {
      const id = session && (session.id ?? session.header?.id);
      const preset = session && session.header && typeof session.header.agentPreset === "string"
        ? session.header.agentPreset
        : undefined;
      if (id == null || !preset || typeof ctx.emit !== "function") continue;
      // Web `/` 技能菜单缓存在 dsh-client-ui-skill，只在 agent-preset/selected 时失效；
      // skills/change 未进入官方转发白名单，只能借用这条已转发事件。
      ctx.emit("agent-preset/selected", id, preset);
    }
  } catch {
    /* 斜杠菜单刷新失败不影响已完成的文件操作 */
  }
}

function activeSessionCwds(ctx: HostContext, sessionId: unknown) {
  if (typeof sessionId !== "string" || !sessionId.trim()) return [];
  const sessions = ctx.sessions || (typeof ctx.get === "function" ? ctx.get("sessions") : undefined);
  if (!sessions) return [];
  const session = typeof sessions.get === "function" ? sessions.get(sessionId) :
    (typeof sessions.list === "function" ? sessions.list() : []).find((item) => (item.id ?? item.header?.id) === sessionId);
  const cwd = session?.header?.cwd;
  return typeof cwd === "string" && cwd.trim() ? [cwd.trim()] : [];
}

/**
 * 预设根解析带 2s 短 TTL + in-flight 去重 + 1.5s miss 穿透冷却（负缓存）：
 * provider 热路径及常规路由优先走缓存；`/state`（forceRefresh=true）、写后操作、预设切换事件强制失效刷新；
 * 当 `preset-*` 在缓存中未命中时，仅在距上次真实刷新已超过冷却期时才穿透强刷，防连续无效 key 放大扫盘。
 */
const PRESET_ROOTS_TTL_MS = 2000;
const MISS_REFRESH_COOLDOWN_MS = 1500;
const presetRootsCache = new WeakMap<object, { expiresAt: number; refreshedAt: number; roots?: SkillRoot[]; pending?: Promise<SkillRoot[]> }>();

function invalidatePresetRootsCache(hostCtx?: HostContext) {
  if (hostCtx && typeof hostCtx === "object") presetRootsCache.delete(hostCtx);
}

async function getPresetRootsCached(hostCtx: HostContext, forceRefresh = false): Promise<SkillRoot[]> {
  if (!hostCtx || typeof hostCtx !== "object") return [];
  const now = Date.now();
  const entry = presetRootsCache.get(hostCtx);
  if (!forceRefresh && entry) {
    if (entry.roots && entry.expiresAt > now) return entry.roots;
    if (entry.pending) return entry.pending;
  }
  const pending = collectPresetRoots(hostCtx)
    .then((roots) => {
      const doneAt = Date.now();
      presetRootsCache.set(hostCtx, { expiresAt: doneAt + PRESET_ROOTS_TTL_MS, refreshedAt: doneAt, roots });
      return roots;
    })
    .catch((err) => {
      presetRootsCache.delete(hostCtx);
      throw err;
    });
  presetRootsCache.set(hostCtx, { expiresAt: now + PRESET_ROOTS_TTL_MS, refreshedAt: entry?.refreshedAt ?? 0, roots: forceRefresh ? undefined : entry?.roots, pending });
  return pending;
}

async function getPresetRootsOnMiss(hostCtx: HostContext): Promise<SkillRoot[]> {
  if (!hostCtx || typeof hostCtx !== "object") return [];
  const entry = presetRootsCache.get(hostCtx);
  if (entry?.roots && Date.now() - entry.refreshedAt < MISS_REFRESH_COOLDOWN_MS) {
    return entry.roots;
  }
  return getPresetRootsCached(hostCtx, true);
}

async function resolveAgentPresetScope(
  hostCtx?: HostContext,
  agentCtx?: unknown,
  options: ScopeOptions = {},
): Promise<ScopeOptions> {
  if (!hostCtx || !agentCtx) return options;
  const getService = typeof hostCtx.get === "function" ? (hostCtx.get as (name: string) => unknown).bind(hostCtx) : undefined;
  const agentPresets = getService?.("agentPresets") as { composedPreset?: (ctx: unknown) => unknown } | undefined;
  const activePresetId = typeof agentPresets?.composedPreset === "function"
    ? agentPresets.composedPreset(agentCtx)
    : undefined;
  if (typeof activePresetId !== "string" || !activePresetId.trim()) return options;
  const allPresets = await getPresetRootsCached(hostCtx);
  const matchingPresets = allPresets.filter((root) => root.presetId === activePresetId && root.toggleable);
  return matchingPresets.length > 0 ? { ...options, presetRoots: matchingPresets } : options;
}

function externalSkillProvider(
  control: ProviderControl,
  invalidators: Set<() => void>,
  hostCtx?: HostContext,
  agentCtx?: unknown,
) {
  invalidators.add(control.invalidate);
  if (control.signal && typeof control.signal.addEventListener === "function") {
    control.signal.addEventListener("abort", () => {
      invalidators.delete(control.invalidate);
    }, { once: true });
  }
  return {
    name: "dsh-skills-manager-external",
    list: async (options?: ScopeOptions) => listProviderCandidates(await resolveAgentPresetScope(hostCtx, agentCtx, options)),
    get: async (candidate: ProviderCandidate, options?: ScopeOptions) => getProviderSkill(candidate, await resolveAgentPresetScope(hostCtx, agentCtx, options)),
  };
}

/**
 * Agent presets register their filesystem provider in a nearer, preset-scoped
 * skill layer. Register the manager policy once more in each live agent's own
 * layer so disabled shared skills cannot fall through to that native provider.
 */
function registerAgentSkillProviders(ctx: HostContext, invalidators: Set<() => void>) {
  if (typeof ctx.on !== "function") return () => {};
  const registrations = new Map<string, () => void>();

  const install = (agent: Agent) => {
    if (!agent || registrations.has(agent.id)) return;
    const agentCtx = agent.ctx;
    const skills = agentCtx && typeof agentCtx.get === "function"
      ? agentCtx.get("skills")
      : agentCtx && agentCtx.skills;
    if (!skills || typeof skills.registerProvider !== "function") return;
    const dispose = skills.registerProvider((control) => externalSkillProvider(control, invalidators, ctx, agentCtx));
    registrations.set(agent.id, dispose);
  };

  const uninstall = (agent: Agent) => {
    if (!agent) return;
    const dispose = registrations.get(agent.id);
    registrations.delete(agent.id);
    if (typeof dispose === "function") dispose();
  };

  const stopCreated = ctx.on("agent/created", ({ agent }) => install(agent));
  const stopDisposed = ctx.on("agent/disposed", ({ agent }) => uninstall(agent));
  const agents = typeof ctx.get === "function" ? ctx.get("agents") : undefined;
  if (agents && typeof agents.list === "function") {
    for (const agent of agents.list()) install(agent);
  }

  return () => {
    if (typeof stopCreated === "function") stopCreated();
    if (typeof stopDisposed === "function") stopDisposed();
    for (const dispose of registrations.values()) {
      if (typeof dispose === "function") dispose();
    }
    registrations.clear();
  };
}

/**
 * 安全获取宿主或上下文服务对象。
 * 优先调用无抛错的 get() 方法（Cordis 推荐无需 inject 的反射读取方式），
 * 对直接属性访问做局部隔离，避免因未声明服务触发 Cordis 严格属性 Proxy 抛错而截断后续回退探测。
 */
function safeGetService<T = unknown>(target: unknown, name: string): T | undefined {
  if (!target || typeof target !== "object") return undefined;
  const targetObj = target as { get?: (key: string) => unknown; [key: string]: unknown };
  if (typeof targetObj.get === "function") {
    try {
      const found = targetObj.get(name);
      if (found !== undefined) return found as T;
    } catch {}
  }
  try {
    return targetObj[name] as T;
  } catch {
    return undefined;
  }
}

function safeGetMethod(target: unknown, name: string): ((...args: any[]) => any) | undefined {
  if (!target || typeof target !== "object") return undefined;
  try {
    const fn = (target as any)[name];
    return typeof fn === "function" ? fn.bind(target) : undefined;
  } catch {
    return undefined;
  }
}

function hasConnectionFetch(target: unknown): boolean {
  const conn = safeGetService<HostContext["connection"]>(target, "connection");
  return typeof conn?.fetch?.register === "function";
}

/**
 * 探测当前执行环境是否处于 danger-full-access 文件沙箱模式。
 * 当宿主已明确放开完全文件访问权限时，创建技能写入全局目录无需弹窗二次审批，
 * 同时避免在 approval=never（严格无人值守）模式下与宿主 fail-closed 策略产生死锁。
 */
function isDangerFullAccess(ctx: HostContext, exec?: { agent?: unknown }): boolean {
  try {
    const agent = exec?.agent as { session?: { header?: { cwd?: string; sandboxMode?: string; sandbox?: { mode?: string } }; id?: string }; ctx?: unknown } | undefined;
    const session = agent?.session;
    const sandboxPolicy = safeGetService<{ resolve?: (req: unknown) => { mode?: string } }>(ctx, "sandboxPolicy")
      || safeGetService<{ resolve?: (req: unknown) => { mode?: string } }>(agent?.ctx, "sandboxPolicy");

    if (sandboxPolicy && typeof sandboxPolicy.resolve === "function") {
      const resolved = sandboxPolicy.resolve(session ? { session } : {});
      if (resolved?.mode === "danger-full-access") return true;
    }

    const sessionProjections = safeGetService<{ stateOf?: (session: unknown, key: string) => unknown }>(ctx, "sessionProjections")
      || safeGetService<{ stateOf?: (session: unknown, key: string) => unknown }>(agent?.ctx, "sessionProjections");

    if (session && sessionProjections && typeof sessionProjections.stateOf === "function") {
      const mode = sessionProjections.stateOf(session, "sandboxMode");
      if (mode === "danger-full-access") return true;
    }

    const header = session?.header;
    if (header?.sandboxMode === "danger-full-access" || header?.sandbox?.mode === "danger-full-access") {
      return true;
    }

    return false;
  } catch (err) {
    if (ctx.logger && typeof ctx.logger.warn === "function") {
      ctx.logger.warn(`skills-manager: probe isDangerFullAccess failed: ${String(err)}`);
    }
    return false;
  }
}

function apply(ctx: HostContext) {
  const log = makeLog();
  const library = createDesktopLibrary(log);
  const invalidators = new Set<() => void>();
  const afterWrite = () => notifyChatCatalog(ctx, () => {
    for (const invalidate of invalidators) invalidate();
  });
  let mutationQueue: Promise<unknown> = Promise.resolve();
  const enqueueMutation: Serialize = task => {
    const queued = mutationQueue.then(task);
    mutationQueue = queued.catch(() => undefined);
    return queued;
  };
  library.registerProviders(ctx, control => {
    invalidators.add(control.invalidate);
    control.signal?.addEventListener("abort", () => invalidators.delete(control.invalidate), { once: true });
  });
  const reflect = ctx.reflect;
  if (reflect) ctx.effect(() => reflect.provide("zhixunPersonalSkillLibrary", {
    directory: library.personalDirectory, ready: library.ready, refresh: afterWrite,
  }), "skills-manager personal library access");

  if (ctx.tools && typeof ctx.tools.register === "function") {
    ctx.effect(() => ctx.tools!.register({
      name: "create_skill",
      description: "Create a new skill in the personal Zhixun skill library. Use only when the user explicitly asks to create or save a reusable skill. Give it a concise kebab-case name, describe when to use it, and write the reusable steps, expected output and how to check the result. Leave example data and secrets out of the saved instructions.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Skill name; it will be normalized to kebab-case." },
          description: { type: "string", description: "A concise routing description for when to use the skill." },
          body: { type: "string", description: "Markdown instructions that form the skill body." },
        },
        required: ["name", "description", "body"],
        additionalProperties: false,
      },
      output: {
        schema: { type: "object" },
        render: (_args, value) => [{ type: "text", text: value && value.ok === false ? `Skill creation failed${typeof value.code === "string" ? ` (${value.code})` : ""}.` : `Created personal skill ${value.name} at ${value.path}` }],
      },
      async execute(args) {
        return enqueueMutation(async () => {
          await library.ready();
          const result = await library.create(args);
          if (!result || result.ok !== false) afterWrite();
          return result;
        });
      },
      presentCall(args) {
        return { card: "generic", title: "Create personal skill", kind: "edit", rawInput: args && args.name ? String(args.name) : undefined };
      },
    }), "skills-manager create_skill tool");
    if (typeof ctx.on === "function") {
      const registerPreExecute = () => ctx.on!("tools/pre-execute", (exec, next) => {
        if (exec && exec.name === "create_skill") {
          if (isDangerFullAccess(ctx, exec)) return next();
          return Promise.resolve({
            kind: "ask",
            reason: "Create a new skill in the personal Zhixun skill library",
            displayReason: {
              en: "Create a new skill in the personal Zhixun skill library",
              zh: "在智询个人技能库中创建新技能",
            },
          });
        }
        return next();
      });
      if (typeof ctx.effect === "function") {
        ctx.effect(registerPreExecute, "skills-manager create_skill pre-execute guard");
      } else {
        registerPreExecute();
      }
    }
  }

  const API_PREFIX = "/api/michengai/dsh-skills-manager";
  type Action = (body: RequestBody) => unknown;
  interface ApiFetchRoute {
    path: string;
    methods: string[];
    requestBody?: "buffered" | "streaming";
    fetch: (request: Request) => Promise<Response>;
  }

  function get(path: string, action: () => unknown): ApiFetchRoute {
    return { path: API_PREFIX + path, methods: ["GET", "HEAD"], fetch: req => runFetch(action, undefined, req.method === "HEAD") };
  }

  function post(path: string, action: Action, write = false): ApiFetchRoute {
    return {
      path: API_PREFIX + path,
      methods: ["POST"],
      async fetch(req) {
        const error = validateMutationRequest(req);
        if (error) return jsonResponse(error.statusCode, { ok: false, code: error.code, error: error.error });
        return runFetch(async () => {
          const body = await readJsonBody(req);
          if (!body || typeof body !== "object" || Array.isArray(body)) {
            throw Object.assign(new Error("请求体需要是 JSON 对象。"), { statusCode: 400 });
          }
          const execute = async () => {
            await library.ready();
            return action(body);
          };
          if (!write) return execute();
          return enqueueMutation(async () => {
            const result = await execute();
            if (!(result && typeof result === "object" && "ok" in result && result.ok === false)) afterWrite();
            return result;
          });
        });
      },
    };
  }

  function forbidden(): never {
    throw Object.assign(new Error("此操作只能用于智询技能库中允许管理的技能。"), { statusCode: 403 });
  }

  function skillRoot(body: RequestBody) {
    if (!body.root || !isLibraryRoot(body.root)) return forbidden();
    if (body.root === GENERAL_LIBRARY && isManagedOfficeSkill(String(body.name ?? ""))) return forbidden();
    return body.root;
  }

  function personalRoot(body: RequestBody) {
    if (body.root !== PERSONAL_LIBRARY) return forbidden();
    return PERSONAL_LIBRARY;
  }

  async function personalTrash(body: RequestBody) {
    const item = (await listTrash()).find(entry => entry.id === body.id && entry.root?.key === PERSONAL_LIBRARY);
    if (!item) return forbidden();
    return item.id;
  }

  const routes = [
    get("/state", async () => {
      await library.ready();
      return state({ library: true });
    }),
    get("/sidebar-entry", () => ({ location: "both", enabled: true })),
    get("/external-sources", () => library.sources()),
    post("/external-search", body => library.search(String(body.root || ""), String(body.query || ""))),
    post("/external-validate", body => library.validateExternal(String(body.root || ""), String(body.name || ""))),
    post("/external-inspect", body => library.inspect(String(body.root || ""), String(body.name || ""), false)),
    post("/external-copy", body => library.copyExternal(String(body.root || ""), String(body.name || "")), true),
    post("/validate", body => library.validateOwned(skillRoot(body), String(body.name || ""))),
    post("/inspect", body => library.inspect(skillRoot(body), String(body.name || ""), true)),
    post("/detail", body => skillDetail(skillRoot(body), String(body.name || ""), { library: true })),
    post("/enable", body => setSkillEnabled(skillRoot(body), String(body.name || ""), true, log), true),
    post("/disable", body => setSkillEnabled(skillRoot(body), String(body.name || ""), false, log), true),
    post("/create", body => {
      if (body.root !== undefined) personalRoot(body);
      return library.create({ name: body.name, description: body.description, body: body.body, icon: body.icon });
    }, true),
    post("/skill-icon", body => {
      personalRoot(body);
      return setSkillIcon(String(body.name || ""), body.icon);
    }, true),
    post("/delete", body => deleteSkill(personalRoot(body), String(body.name || ""), log), true),
    post("/trash-restore", async body => restoreTrash(await personalTrash(body), log), true),
    post("/trash-delete", async body => permanentlyDeleteTrash(await personalTrash(body), log), true),
    post("/skill-note", body => setSkillNote(personalRoot(body), String(body.name || ""), String(body.note || ""), log), true),
    post("/category-create", body => createCategory(personalRoot(body), String(body.name || ""), log), true),
    post("/category-rename", body => renameCategory(personalRoot(body), String(body.id || ""), String(body.name || ""), log), true),
    post("/category-delete", body => deleteCategory(personalRoot(body), String(body.id || ""), log), true),
    post("/category-reorder", body => body.direction
      ? sortCategoriesByName(personalRoot(body), body.direction, log)
      : moveCategory(personalRoot(body), String(body.id || ""), body.targetId, body.position, log), true),
    post("/category-assign", body => assignSkillCategory(personalRoot(body), String(body.name || ""), String(body.category || ""), log), true),
    post("/category-enable", body => setCategoryEnabled(personalRoot(body), String(body.category || ""), true, log), true),
    post("/category-disable", body => setCategoryEnabled(personalRoot(body), String(body.category || ""), false, log), true),
    post("/category-move", body => moveSkillInCategory(personalRoot(body), String(body.name || ""), String(body.category || ""), body.targetName, body.position, log), true),
  ];

  let disposeWebServerFallback: (() => void) | undefined;

  const unregisterFallback = () => {
    if (disposeWebServerFallback) {
      try {
        disposeWebServerFallback();
      } catch {
        /* ignore */
      }
      disposeWebServerFallback = undefined;
    }
  };

  // 方案 A：优先官方标准 connection.fetch.register
  const registerConnectionRoutes = (connCtx: HostContext) => {
    if (!hasConnectionFetch(connCtx)) return () => {};
    const connection = safeGetService<HostContext["connection"]>(connCtx, "connection")!;

    // 官方 connection 服务一旦就绪，立即彻底注销 webServer 回退路由，消除 longest-prefix 压制
    unregisterFallback();

    const doRegister = () => {
      const disposers = routes.map((route) =>
        connection.fetch!.register({
          path: route.path,
          methods: route.methods,
          requestBody: route.requestBody ?? "buffered",
          fetch: route.fetch,
        })
      );
      return () => {
        for (const disposer of disposers) {
          try {
            disposer();
          } catch {
            /* ignore */
          }
        }
      };
    };

    const connEffect = safeGetMethod(connCtx, "effect");
    if (connEffect) {
      return connEffect(doRegister, "skills-manager: connection fetch routes");
    }
    return doRegister();
  };

  // 方案 B：轻量宿主（如 dsh-go）webServer 路由回退
  const registerWebServerFallback = (webCtx: HostContext) => {
    const webServer = safeGetService<HostContext["webServer"]>(webCtx, "webServer");
    if (!webServer?.register) return () => {};

    // 若 connection.fetch 已就绪，官方通道优先，绝不注册 webServer 回退路由
    if (hasConnectionFetch(ctx)) return () => {};

    const doRegister = () => {
      // 二次检查 connection.fetch
      if (hasConnectionFetch(ctx)) return () => {};

      const routeMap = new Map<string, ApiFetchRoute>();
      for (const r of routes) routeMap.set(r.path, r);

      let rawDisposer: (() => void) | undefined;
      try {
        rawDisposer = webServer.register({
          kind: "prefix",
          path: API_PREFIX,
          handler: async (req, res) => {
            // 惰性让位：若 connection 此时已就绪，立即注销自身回退路由并让位
            if (hasConnectionFetch(ctx)) {
              unregisterFallback();
              sendJsonResponse(res, 503, {
                ok: false,
                code: "error.proto.serviceUnavailable",
                error: "service transitioned to authenticated connection, please retry",
              });
              return;
            }

            // 安全守卫 1：校验 HTTP Host 头（防御 DNS Rebinding 攻击）
            const host = extractHostName(req.headers?.host as string | undefined);
            if (!host || !isLoopbackHost(host)) {
              sendJsonResponse(res, 403, { ok: false, code: "error.proto.forbidden", error: "forbidden host header" });
              return;
            }

            // 安全守卫 2：限制仅允许本机回环（Loopback）访问，彻底阻断远程外部调用
            const remote = extractHostName(req.socket?.remoteAddress);
            if (!remote || !isLoopbackHost(remote)) {
              sendJsonResponse(res, 403, { ok: false, code: "error.proto.forbidden", error: "forbidden remote access" });
              return;
            }

            // 安全守卫 3：如果存在 sec-fetch-site 且不为同源/无来源，拦截跨站调用
            const site = req.headers?.["sec-fetch-site"];
            const siteStr = Array.isArray(site) ? site[0] : site;
            if (siteStr !== undefined && siteStr !== "same-origin" && siteStr !== "none") {
              sendJsonResponse(res, 403, { ok: false, code: "error.proto.forbidden", error: "forbidden cross-origin request" });
              return;
            }

            // 路径校验与定位：支持根挂载及任意合法反向代理前缀（按路径段边界定位 API_PREFIX）
            const u = new URL(req.url!, "http://localhost");
            const path = u.pathname.replace(/\/+$/, "");
            let candidatePath = "";
            const idx = path.lastIndexOf(API_PREFIX);
            if (idx === 0) {
              candidatePath = path;
            } else if (idx > 0) {
              const prefix = path.slice(0, idx);
              // 反代前缀必须由合法路径段构成（以 / 开头，不含空段 // 或路径穿越 ..）
              if (prefix.startsWith("/") && !prefix.includes("//") && !prefix.split("/").includes("..")) {
                candidatePath = path.slice(idx);
              } else {
                sendJsonResponse(res, 404, { ok: false, code: "error.proto.notFound", error: `unknown action: ${path}` });
                return;
              }
            } else {
              sendJsonResponse(res, 404, { ok: false, code: "error.proto.notFound", error: `unknown action: ${path}` });
              return;
            }
            if (candidatePath !== API_PREFIX && !candidatePath.startsWith(`${API_PREFIX}/`)) {
              sendJsonResponse(res, 404, { ok: false, code: "error.proto.notFound", error: `unknown action: ${path}` });
              return;
            }

            const route = routeMap.get(candidatePath);
            if (!route) {
              sendJsonResponse(res, 404, { ok: false, code: "error.proto.notFound", error: `unknown action: ${path}` });
              return;
            }
            if (!route.methods.includes(req.method!)) {
              sendJsonResponse(res, 405, { ok: false, code: "error.proto.methodNotAllowed", error: `method not allowed: ${req.method}` });
              return;
            }

            // 请求体体量限制与中断监听
            const contentLength = req.headers?.["content-length"];
            if (contentLength && Number(contentLength) > MAX_BRIDGE_BODY_BYTES) {
              sendJsonResponse(res, 413, { ok: false, code: "error.proto.bodyTooLarge", error: "request body too large" });
              return;
            }

            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers || {})) {
              if (v !== undefined) {
                if (Array.isArray(v)) for (const item of v) headers.append(k, item as string);
                else headers.set(k, v as string);
              }
            }

            try {
              let bodyBuffer: Buffer | null = null;
              if (req.method !== "GET" && req.method !== "HEAD") {
                bodyBuffer = await new Promise<Buffer>((resolve, reject) => {
                  const chunks: Buffer[] = [];
                  let totalBytes = 0;
                  let settled = false;

                  const safeOff = (emitter: any, event: string, fn: (...args: any[]) => void) => {
                    try {
                      if (typeof emitter?.removeListener === "function") emitter.removeListener(event, fn);
                      else if (typeof emitter?.off === "function") emitter.off(event, fn);
                    } catch {
                      /* ignore */
                    }
                  };

                  const cleanup = () => {
                    safeOff(req, "data", onData);
                    safeOff(req, "end", onEnd);
                    safeOff(req, "error", onError);
                    safeOff(req, "aborted", onAbort);
                    safeOff(res, "close", onClose);
                  };

                  const onAbort = () => {
                    if (settled) return;
                    settled = true;
                    cleanup();
                    const err: CodedError = new Error("request aborted");
                    err.statusCode = 400;
                    err.code = "error.proto.aborted";
                    reject(err);
                  };

                  const onClose = () => {
                    if (settled || res.writableEnded) return;
                    onAbort();
                  };

                  const onData = (chunk: Buffer) => {
                    if (settled) return;
                    totalBytes += chunk.length;
                    if (totalBytes > MAX_BRIDGE_BODY_BYTES) {
                      settled = true;
                      cleanup();
                      // 移除 data 监听器丢弃多余数据流，绝不调用 req.destroy() 以确保 413 响应完整送达客户端
                      const err: CodedError = new Error("request body too large");
                      err.statusCode = 413;
                      err.code = "error.proto.bodyTooLarge";
                      reject(err);
                      return;
                    }
                    chunks.push(chunk);
                  };

                  const onEnd = () => {
                    if (settled) return;
                    settled = true;
                    cleanup();
                    resolve(Buffer.concat(chunks));
                  };

                  const onError = (err: Error) => {
                    if (settled) return;
                    settled = true;
                    cleanup();
                    reject(err);
                  };

                  req.on("data", onData);
                  req.on("end", onEnd);
                  req.on("error", onError);
                  req.on("aborted", onAbort);
                  res.on("close", onClose);
                });
              }

              const fetchReq = new Request(u.toString(), {
                method: req.method,
                headers,
                body: bodyBuffer && bodyBuffer.length > 0 ? new Uint8Array(bodyBuffer) : undefined,
              });
              const response = await route.fetch(fetchReq);
              const responseBuf = Buffer.from(await response.arrayBuffer());
              if (!res.headersSent) {
                res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
                if (req.method === "HEAD") {
                  res.end();
                } else {
                  res.end(responseBuf);
                }
              }
            } catch (caught) {
              const e = caught as CodedError;
              if (e && e.code === "error.proto.aborted") {
                return;
              }
              if (res.headersSent) {
                try { res.end(); } catch {}
                return;
              }
              sendJsonResponse(res, Number.isInteger(e && e.statusCode) ? e.statusCode! : 500, {
                ok: false,
                ...(e && typeof e.code === "string" ? { code: e.code } : {}),
                ...(e && e.params && typeof e.params === "object" && !Array.isArray(e.params) ? { params: e.params } : {}),
                error: String(e && e.message ? e.message : e),
              });
            }
          },
        });
      } catch (err) {
        ctx.logger?.warn?.(`Skills Manager webServer route registration failed: ${err}`);
      }

      const disposer = () => {
        try {
          rawDisposer?.();
        } catch {
          /* ignore */
        }
      };
      disposeWebServerFallback = disposer;
      return disposer;
    };

    const webEffect = safeGetMethod(webCtx, "effect");
    if (webEffect) {
      return webEffect(doRegister, "skills-manager: webServer fallback route");
    }
    return doRegister();
  };

  let connectionDisposer: (() => void) | undefined;
  let webServerDisposer: (() => void) | undefined;

  if (hasConnectionFetch(ctx)) {
    // 官方 connection 服务已就绪：同步在当前上下文注册，错误立即向当前 plugin fiber 冒泡
    connectionDisposer = registerConnectionRoutes(ctx);
  } else {
    // connection 尚不可用：挂载轻量宿主（dsh-go 等）webServer 回退路由
    const hostInject = safeGetMethod(ctx, "inject");
    if (hostInject) {
      hostInject(["webServer"], (webScope: HostContext) => {
        webServerDisposer = registerWebServerFallback(webScope);
      });
      // 监听晚到的 connection 服务（消除启动顺序竞态）：一旦就绪立即注销 webServer 回退并接管
      hostInject(["connection"], (connScope: HostContext) => {
        if (hasConnectionFetch(connScope)) {
          connectionDisposer = registerConnectionRoutes(connScope);
        }
      });
    } else {
      if (safeGetService(ctx, "webServer")) {
        webServerDisposer = registerWebServerFallback(ctx);
      } else {
        ctx.logger?.warn?.("Skills Manager routes require authenticated connection.fetch or webServer");
      }
    }
  }

  return () => {
    try { connectionDisposer?.(); } catch {}
    try { webServerDisposer?.(); } catch {}
    unregisterFallback();
  };
}

export { activeSessionCwds, apply, inject, name, notifyChatCatalog, registerAgentSkillProviders };

/** 请求体由各业务入口现有校验解析，此类型只声明路由转交的字段。 */
type RequestBody = CreateInput & {
  root?: string;
  query?: string;
  id?: string;
  note?: string;
  category?: string;
  targetName?: string;
  targetId?: string;
  position?: "before" | "after";
  direction?: "asc" | "desc";
};
