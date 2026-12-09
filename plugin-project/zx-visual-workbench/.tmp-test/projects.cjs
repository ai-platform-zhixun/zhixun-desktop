"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/host/projects.ts
var projects_exports = {};
__export(projects_exports, {
  ProjectStore: () => ProjectStore,
  StoreError: () => StoreError
});
module.exports = __toCommonJS(projects_exports);

// src/host/storage.ts
async function readJson(storage, path) {
  const text = await storage.read(path);
  if (text === void 0) return void 0;
  try {
    return JSON.parse(text);
  } catch {
    return void 0;
  }
}
async function writeJson(storage, path, value) {
  await storage.write(path, `${JSON.stringify(value, null, 2)}
`);
}

// src/host/projects.ts
var ProjectStore = class {
  constructor(storage, limits) {
    this.storage = storage;
    this.limits = limits;
  }
  storage;
  limits;
  projectPath(id, file) {
    if (id === "" || id === "." || id === "..") throw new StoreError("bad-request", "\u9879\u76EE ID \u65E0\u6548\u3002");
    return `projects/${encodeURIComponent(id)}/${file}`;
  }
  async list() {
    const ids = await this.storage.list("projects");
    const metas = [];
    for (const id of ids) {
      const meta = await readJson(this.storage, `projects/${id}/meta.json`);
      if (meta !== void 0) metas.push(meta);
    }
    return metas.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  }
  async get(id) {
    return readJson(this.storage, this.projectPath(id, "doc.json"));
  }
  async save(doc, revisionLabel) {
    const size = JSON.stringify(doc).length;
    if (size > this.limits.maxDocumentBytes) {
      throw new StoreError("document-too-large", `document is ${String(size)} bytes`);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const saved = { ...doc, updatedAt: now };
    await writeJson(this.storage, this.projectPath(doc.id, "doc.json"), saved);
    const revisions = await this.revisions(doc.id);
    revisions.push({ id: `${String(Date.now())}-${String(revisions.length)}`, projectId: doc.id, label: revisionLabel, createdAt: now, doc: saved });
    while (revisions.length > this.limits.maxRevisions) revisions.shift();
    await writeJson(this.storage, this.projectPath(doc.id, "revisions.json"), revisions);
    const meta = {
      id: saved.id,
      name: saved.name,
      description: saved.description,
      version: saved.version,
      updatedAt: now,
      ...saved.templateId === void 0 ? {} : { templateId: saved.templateId },
      revisionCount: revisions.length
    };
    await writeJson(this.storage, this.projectPath(doc.id, "meta.json"), meta);
    return meta;
  }
  async revisions(id) {
    return await readJson(this.storage, this.projectPath(id, "revisions.json")) ?? [];
  }
  async restore(id, revisionId) {
    const revisions = await this.revisions(id);
    const revision = revisions.find((entry) => entry.id === revisionId);
    if (revision === void 0) return void 0;
    await this.save(revision.doc, `restore ${revisionId}`);
    return revision.doc;
  }
  async remove(id) {
    await this.storage.remove(this.projectPath(id, ""));
  }
  async duplicate(id, newId, name) {
    const doc = await this.get(id);
    if (doc === void 0) return void 0;
    const copy = { ...doc, id: newId, name, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
    delete copy.templateId;
    await this.save(copy, "duplicated");
    return copy;
  }
  async publish(id, version) {
    const doc = await this.get(id);
    if (doc === void 0) return { ok: false, reason: "project not found" };
    const published = { ...doc, version, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
    await writeJson(this.storage, `published/${encodeURIComponent(id)}/${encodeURIComponent(version)}.json`, published);
    return { ok: true };
  }
  async published(id) {
    const files = await this.storage.list(`published/${encodeURIComponent(id)}`);
    const out = [];
    for (const file of files) {
      const doc = await readJson(this.storage, `published/${encodeURIComponent(id)}/${file}`);
      if (doc !== void 0) out.push({ version: decodeURIComponent(file.replace(/\.json$/u, "")), doc });
    }
    return out.sort((left, right) => right.version.localeCompare(left.version));
  }
  async seedTemplate(doc) {
    const existing = await this.get(doc.id);
    if (existing !== void 0) return;
    await this.save(doc, "seeded from template");
  }
};
var StoreError = class extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
    this.name = "StoreError";
  }
  code;
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  ProjectStore,
  StoreError
});
