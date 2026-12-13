import { apply as applyOffice } from "@deepseek-ai/dsh-skill-office";
import type { SkillCandidate, SkillRegistry } from "@deepseek-ai/dsh-skill";
import { createHash } from "node:crypto";
import { lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, rmdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  GENERAL_LIBRARY, PERSONAL_LIBRARY, OFFICIAL_OFFICE_SKILL_NAMES, KEBAB_RE, officeBaseline, isManagedOfficeSkill,
  createSkill, getProviderSkill, importSkill, libraryRoots, listProviderCandidates, OFFICE_SCENE_SKILL_NAMES, parseSkillDoc,
  managerHomePath, readManagerState, readSkillDetail, scanEntries, setSkillEnabled, skillDetail, toKebab, userRoots,
  validateImportSourceTree,
} from "./core.js";
import type { HostContext, ProviderControl } from "./host-types.js";
import type { CodedError, CreateInput, Diagnostic, Log, OperationError, SkillEntry, SkillRoot } from "./types.js";
import { canReadDesktopSkillPath } from "./readonly-discovery.js";

const require = createRequire(import.meta.url);
const packagedSkills = fileURLToPath(new URL("./assets/library/general/", import.meta.url));
const managedOfficeRank = 50;
const officeSceneProvider = "zhixun-office-scenes";
const officeNames: ReadonlySet<string> = new Set(OFFICIAL_OFFICE_SKILL_NAMES);
// Default SKILL.md shipped in 1.5.7+zx.11, normalized to LF for Windows.
const retiredCreatorHash = "ce57ce90d697f2636e28cb824dfbe960c27a06c5fc0f5c640987341bc4b24dc3";
// Match only original bundled bodies from zx.17–zx.20. State and attachments
// live outside the document that is replaced.
const previousBundledDocuments = new Map<string, readonly string[]>([
  ["executive-brief", [
    "e4f7c2b7a8f64a52d6f83f4b54698332be644fb5796db6ea7285b14609029fd8",
    "594ed4dee4b4bc17a407b6ce8a143d104a2cdafc003dc203514fa0a41964115f",
  ]],
  ["work-plan-milestones", [
    "b815bdc460ad9b063fc151a1daab7c8244aaf6bedef1d1e64bdf48b214ee620b",
    "47caf09686a6cb03746eea03b463a50fd6690c3cbfb96f87b088c1b00566d99c",
  ]],
  ["offline-html-delivery", [
    "81a0e9c204a160d7ac7f778fd4ad6f5b52eccdaf35839aedf1450d70eef1e737",
    "a91bbcf46b60be4535db94f33d4adee553d115d5df9cc43fd84d18e44b8d6cdc",
  ]],
]);

function documentHash(body: string) {
  return createHash("sha256").update(body.replaceAll("\r\n", "\n")).digest("hex");
}

function issue(error: string): OperationError {
  return { ok: false, error };
}

async function localStat(path: string) {
  return lstat(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return undefined;
    throw error;
  });
}

async function ensureDirectory(path: string) {
  await mkdir(path, { recursive: true });
  if (!(await localStat(path))?.isDirectory()) {
    throw new Error(`技能库存储位置必须是本地目录：${path}`);
  }
}

async function copyPackagedDirectory(source: string, destination: string) {
  await mkdir(destination);
  // Electron can read individual files in app.asar, including bundled binary attachments.
  for (const entry of await readdir(source, { withFileTypes: true })) {
    const from = join(source, entry.name);
    const to = join(destination, entry.name);
    if (entry.isDirectory()) await copyPackagedDirectory(from, to);
    else if (entry.isFile()) await writeFile(to, await readFile(from), { flag: "wx" });
    else throw new Error(`随包技能含有不支持的文件类型：${from}`);
  }
}

async function seedSkill(from: string, library: string, name: string) {
  const destination = join(library, name);
  const existing = await localStat(destination);
  if (existing) {
    const previousHashes = previousBundledDocuments.get(name);
    if (previousHashes && existing.isDirectory()) {
      await refreshBundledDocument(from, library, name, previousHashes);
    }
    return;
  }
  const stage = await mkdtemp(join(library, ".seed-"));
  try {
    await copyPackagedDirectory(join(from, name), join(stage, name));
    await rename(join(stage, name), destination).catch(async error => {
      if (!["EEXIST", "ENOTEMPTY", "EPERM"].includes(error.code) || !(await localStat(destination))?.isDirectory()) throw error;
    });
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}

async function refreshBundledDocument(from: string, library: string, name: string, previousHashes: readonly string[]) {
  const directory = join(library, name);
  const document = join(directory, "SKILL.md");
  async function readInstalledDocument() {
    if (!(await localStat(directory))?.isDirectory() || !(await localStat(document))?.isFile()) return undefined;
    return readFile(document, "utf8").catch(error => {
      if (error.code === "ENOENT") return undefined;
      throw error;
    });
  }
  const oldBody = await readInstalledDocument();
  if (oldBody === undefined || !previousHashes.includes(documentHash(oldBody))) return;
  const newBody = await readFile(join(from, name, "SKILL.md"), "utf8");
  if (documentHash(newBody) === documentHash(oldBody)) return;
  const stage = await mkdtemp(join(library, ".refresh-"));
  try {
    const staged = join(stage, "SKILL.md");
    await writeFile(staged, newBody, { flag: "wx" });
    // Preserve an edit made while the new copy was staged.
    if (await readInstalledDocument() === oldBody) await rename(staged, document);
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}

async function retireBundledCreator(library: string, general: string) {
  const source = join(general, "skill-creator");
  if (!(await localStat(source))?.isDirectory()) return;
  const entries = await readdir(source, { withFileTypes: true }).catch(error => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  if (entries.length !== 1 || entries[0]?.name !== "SKILL.md" || !entries[0].isFile()) return;
  const body = await readFile(join(source, "SKILL.md"), "utf8").catch(error => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  if (documentHash(body) !== retiredCreatorHash) return;
  const backup = await mkdtemp(join(library, ".retired-general-"));
  try {
    await rename(source, join(backup, "skill-creator"));
  } catch (error) {
    await rmdir(backup);
    if ((error as NodeJS.ErrnoException).code !== "ENOENT" || await localStat(source)) throw error;
  }
}

const canCopy = (entry: SkillEntry) => entry.loadable && entry.invocationPolicyValid && !entry.linked;
const skillNames = (entry: SkillEntry) => [toKebab(entry.name), toKebab(entry.declaredName)];
const skillEntryPath = (entry: SkillEntry) => entry.kind === "bundle" ? entry.entryPath : entry.docPath;
const entryDiagnostics = (entry: SkillEntry): Diagnostic[] => entry.linked
  ? [...entry.diagnostics, { code: "diagnostic.skill.link", params: { path: skillEntryPath(entry) } }]
  : [...entry.diagnostics];
const isOffice = (candidate: Awaited<ReturnType<typeof listProviderCandidates>>[number]) =>
  candidate.locator.rootKey === GENERAL_LIBRARY && officeNames.has(candidate.name);

export function createDesktopLibrary(log: Log) {
  const [general, personal] = libraryRoots();
  const library = dirname(general.path);
  // Keep files needed by the Office tools accessible outside ASAR and separate from employee-managed skills.
  // The signed package is the only source of managed workflows, even on an in-place update.
  const officeRoot = officeBaseline
    ? join(dirname(require.resolve("@deepseek-ai/dsh-skill-office/package.json")), "assets")
    : general.path;
  let preparing: Promise<void> | undefined;

  async function namesIn(root: SkillRoot) {
    return new Set((await scanEntries(root)).entries.flatMap(skillNames));
  }

  async function validateEntry(entry: SkillEntry, root?: SkillRoot) {
    const diagnostics = entryDiagnostics(entry);
    const files: string[] = [];
    let filesTruncated = false;
    let filesValid = !entry.linked;
    if (filesValid) {
      try {
        const location = skillEntryPath(entry);
        await validateImportSourceTree(location, {
          rejectLinks: true,
          onFile(path) {
            if (path === entry.docPath) return;
            if (files.length >= 100) { filesTruncated = true; return; }
            files.push(relative(location, path).replaceAll("\\", "/"));
          },
        });
      } catch (caught) {
        const error = caught as CodedError;
        filesValid = false;
        diagnostics.push({ code: error.code, params: error.params, error: error.message });
      }
    }
    const valid = canCopy(entry) && diagnostics.length === 0;
    const declaredInvocation = { modelInvocable: entry.modelInvocable, userInvocable: entry.userInvocable };
    const candidate = root && valid ? (await listProviderCandidates({ library: true })).find(
      item => item.locator.rootKey === root.key && item.locator.entryName === entry.name,
    ) : undefined;
    return {
      name: entry.declaredName || entry.name,
      valid, diagnostics, declaredInvocation,
      checks: { structure: entry.loadable, files: filesValid, invocation: entry.invocationPolicyValid },
      files: files.sort(), filesTruncated,
      inLibrary: root !== undefined,
      active: !!candidate && (candidate.invocation.modelInvocable || candidate.invocation.userInvocable),
      effectiveInvocation: candidate?.invocation ?? null,
    };
  }

  async function copy(entry: SkillEntry) {
    if (!canCopy(entry)) return issue("技能文件或调用配置存在异常，无法复制。");
    const existing = new Set([...await namesIn(general), ...await namesIn(personal)]);
    if (skillNames(entry).some(name => isManagedOfficeSkill(name) || existing.has(name))) {
      return issue("智询技能库中已有同名技能。");
    }
    const validation = await validateEntry(entry);
    if (!validation.valid) {
      const [first] = validation.diagnostics;
      return { ...first, ok: false as const, error: first?.error || "技能文件或附件校验未通过。" };
    }
    const result = await importSkill(skillEntryPath(entry), log, { root: personal.key });
    if ("ok" in result && result.ok === false) return result;
    const imported = result.imported?.[0];
    return imported ? { name: imported.name } : issue("未能复制技能。");
  }

  async function migrateOwnSkills() {
    const receipt = join(library, ".legacy-skills-v1");
    if (await localStat(receipt)) return;
    const oldRoot = userRoots().find(root => root.key === "dsh");
    const oldPolicy = (await readManagerState()).state;
    if (oldRoot) {
      for (const entry of (await scanEntries(oldRoot)).entries) {
        if (!canCopy(entry)) continue;
        const result = await copy(entry);
        if (!("name" in result)) {
          await log("legacy-skill-retained", { name: entry.name, reason: result.error });
          continue;
        }
        const enabled = oldPolicy.enabledSkills.dsh?.includes(entry.name);
        if (!enabled && (oldPolicy.sources.dsh === false || oldPolicy.disabledSkills.dsh?.includes(entry.name))) {
          await setSkillEnabled(personal.key, result.name, false, log);
        }
      }
    }
    await writeFile(receipt, "", { flag: "wx" }).catch(error => {
      if (error.code !== "EEXIST") throw error;
    });
  }

  async function prepare() {
    await ensureDirectory(managerHomePath());
    await ensureDirectory(library);
    await ensureDirectory(general.path);
    await ensureDirectory(personal.path);
    await retireBundledCreator(library, general.path);
    const officeAssets = join(dirname(require.resolve("@deepseek-ai/dsh-skill-office/package.json")), "assets");
    const distributedSkills = officeBaseline ? [] : (await readdir(packagedSkills, { withFileTypes: true }))
      .filter(entry => entry.isDirectory() && KEBAB_RE.test(entry.name) && !officeNames.has(entry.name))
      .map(entry => entry.name);
    await Promise.all([
      ...distributedSkills.map(name => seedSkill(packagedSkills, general.path, name)),
      ...officeBaseline ? [] : OFFICIAL_OFFICE_SKILL_NAMES.map(name => seedSkill(officeAssets, officeRoot, name)),
    ]);
    await migrateOwnSkills();
  }

  function ready() {
    preparing ??= prepare().catch(error => {
      preparing = undefined;
      throw error;
    });
    return preparing;
  }

  const externalRoots = () => userRoots().filter(root =>
    root.key !== "dsh" && root.key !== "dsh-office" && !root.custom && !/^[/\\]{2}/.test(root.path) && canReadDesktopSkillPath(root.path, true));

  async function sources() {
    const found = await Promise.all(externalRoots().map(async root => {
      const info = await localStat(root.path).catch(() => undefined);
      return info?.isDirectory() || info?.isSymbolicLink()
        ? { key: root.key, label: root.label, path: root.path } : undefined;
    }));
    return found.filter(item => item !== undefined);
  }

  async function search(key: string, text: string) {
    const query = text.trim().toLowerCase();
    const root = externalRoots().find(item => item.key === key);
    if (!root) return issue("请选择要检索的本机 Agent。");
    const [scan, generalNames, personalNames] = await Promise.all([
      scanEntries(root, { allowSystemDrive: true }), namesIn(general), namesIn(personal),
    ]);
    const matches = scan.entries.filter(entry =>
      [entry.name, entry.declaredName, entry.description].some(value => value.toLowerCase().includes(query)));
    return {
      items: matches.slice(0, 200).map(entry => {
        const names = skillNames(entry);
        const destination = names.some(name => generalNames.has(name)) ? "general"
          : names.some(name => personalNames.has(name)) ? "personal" : null;
        return {
          root: root.key, name: entry.name, title: entry.declaredName || entry.name,
          description: entry.description, copyable: canCopy(entry),
          ...(entry.icon ? { icon: entry.icon } : {}),
          ...(entry.customIcon ? { customIcon: entry.customIcon } : {}),
          destination, diagnostics: entryDiagnostics(entry),
        };
      }),
      total: matches.length,
      truncated: matches.length > 200 || !!scan.truncated,
    };
  }

  async function findExternal(key: string, name: string) {
    const root = externalRoots().find(item => item.key === key);
    if (!root) return issue("请选择要检索的本机 Agent。");
    const entries = (await scanEntries(root, { allowSystemDrive: true })).entries.filter(item => item.name === name);
    if (entries.length !== 1) return issue("未找到唯一匹配的技能，请重新检索。");
    return entries[0];
  }

  async function copyExternal(key: string, name: string) {
    const entry = await findExternal(key, name);
    return "ok" in entry ? entry : copy(entry);
  }

  async function validateExternal(key: string, name: string) {
    const entry = await findExternal(key, name);
    return "ok" in entry ? entry : validateEntry(entry);
  }

  async function validateOwned(key: string, name: string) {
    const root = [general, personal].find(item => item.key === key);
    if (!root) return issue("请选择智询库中的技能。");
    const entry = (await scanEntries(root)).entries.find(item => item.name === name);
    return entry ? validateEntry(entry, root) : issue("技能已移除，请刷新技能库。");
  }

  async function inspect(key: string, name: string, owned: boolean) {
    if (owned) {
      const validation = await validateOwned(key, name);
      if ("ok" in validation) return validation;
      const detail = await skillDetail(key, name, { library: true });
      return "ok" in detail ? detail : { detail, validation };
    }
    const entry = await findExternal(key, name);
    if ("ok" in entry) return entry;
    const [detail, validation] = await Promise.all([
      readSkillDetail(key, name, entry, false), validateEntry(entry),
    ]);
    return "ok" in detail ? detail : { detail, validation };
  }

  async function create(input: CreateInput) {
    const name = toKebab(String(input.name ?? ""));
    if (isManagedOfficeSkill(name) || (await namesIn(general)).has(name) || (await namesIn(personal)).has(name)) {
      return issue("智询技能库中已有同名技能。");
    }
    return createSkill(input, log, { root: PERSONAL_LIBRARY });
  }

  function registerProviders(ctx: HostContext, track: (control: ProviderControl) => void) {
    ctx.effect(() => ctx.skills.registerProvider(control => {
      track(control);
      return {
        name: "dsh-skills-manager-external",
        async list(options) {
          await ready();
          return (await listProviderCandidates({ ...options, library: true }))
            .filter(candidate => !isOffice(candidate) && !isManagedOfficeSkill(candidate.name));
        },
        async get(candidate, options) {
          await ready();
          return getProviderSkill(candidate, { ...options, library: true });
        },
      };
    }), "skills-manager desktop library provider");

    const registerOffice = ctx.skills.registerProvider.bind(ctx.skills) as unknown as SkillRegistry["registerProvider"];
    if (officeBaseline) {
      ctx.effect(() => registerOffice(() => ({
        name: officeSceneProvider,
        async list({ signal }) {
          return Promise.all(OFFICE_SCENE_SKILL_NAMES.map(async name => {
            const path = join(packagedSkills, name, "SKILL.md");
            const doc = parseSkillDoc(await readFile(path, { encoding: "utf8", signal }));
            if (doc.map.name !== name || !doc.map.description || !doc.body.trim()) {
              throw new Error(`Invalid bundled office workflow: ${name}`);
            }
            return {
              name, description: doc.map.description, path,
              source: "bundled", provider: officeSceneProvider, rank: managedOfficeRank,
              invocation: { modelInvocable: false, userInvocable: false },
              locator: doc.body.trim(),
            } satisfies SkillCandidate;
          }));
        },
        async get(candidate) {
          const { rank: _rank, locator, ...summary } = candidate;
          return typeof locator === "string" ? { ...summary, content: locator } : undefined;
        },
      })), "skills-manager built-in Office scenes");
    }
    const officeContext = {
      logger: ctx.logger,
      skills: {
        registerProvider(factory: Parameters<SkillRegistry["registerProvider"]>[0]) {
          return registerOffice(control => {
            track(control);
            const provider = factory(control);
            return {
              name: provider.name,
              async list(options) {
                await ready();
                const listing = await provider.list(options);
                const observation = "candidates" in listing ? listing : { candidates: listing, complete: true };
                if (officeBaseline) {
                  return { ...observation, candidates: observation.candidates.map(entry => ({
                    ...entry, rank: managedOfficeRank, invocation: { modelInvocable: true, userInvocable: false },
                  })) };
                }
                const active = (await listProviderCandidates({ ...options, library: true })).filter(isOffice);
                const candidates = active.flatMap(local => {
                  const entry = observation.candidates.find(item => item.name === local.name);
                  return entry ? [{ ...entry, path: local.path, invocation: local.invocation }] : [];
                });
                return { candidates, complete: observation.complete };
              },
              async get(candidate, options) {
                await ready();
                if (officeBaseline) {
                  if (!officeNames.has(candidate.name)) return undefined;
                  return provider.get({ ...candidate, invocation: { modelInvocable: true, userInvocable: false } }, options);
                }
                if (!(await listProviderCandidates({ ...options, library: true })).some(
                  local => isOffice(local) && local.name === candidate.name,
                )) return undefined;
                const result = await provider.get(candidate, options);
                return result && { ...result, path: candidate.path, invocation: candidate.invocation };
              },
            };
          });
        },
      },
    } as unknown as Parameters<typeof applyOffice>[0];
    ctx.effect(() => applyOffice(officeContext, {
      assetRoot: officeRoot,
      pythonEnvironment: process.env.DSH_PRIMARY_RUNTIME ? "workspace-dependencies" : "user",
    }), "skills-manager desktop Office provider");
  }

  return { ready, sources, search, copyExternal, validateExternal, validateOwned, inspect, create, registerProviders, personalDirectory: personal.path };
}
