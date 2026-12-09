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

// src/host/storage.ts
var storage_exports = {};
__export(storage_exports, {
  readJson: () => readJson,
  storageRootOf: () => storageRootOf,
  writeJson: () => writeJson
});
module.exports = __toCommonJS(storage_exports);
var import_promises = require("node:fs/promises");
var import_node_os = require("node:os");
var import_node_path = require("node:path");
function storageRootOf(configuredDir) {
  const env = process.env["DSH_HOME"];
  const home = typeof env === "string" && env.trim() !== "" ? env : (0, import_node_path.join)((0, import_node_os.homedir)(), ".dsh");
  const root = configuredDir.trim() !== "" ? (0, import_node_path.resolve)(configuredDir) : (0, import_node_path.join)(home, "zx-visual-workbench");
  return {
    root,
    async read(path) {
      try {
        return await (0, import_promises.readFile)((0, import_node_path.join)(root, path), "utf8");
      } catch {
        return void 0;
      }
    },
    async write(path, text) {
      const target = (0, import_node_path.join)(root, path);
      await (0, import_promises.mkdir)((0, import_node_path.dirname)(target), { recursive: true });
      const temporary = `${target}.tmp`;
      await (0, import_promises.writeFile)(temporary, text, "utf8");
      await (0, import_promises.rename)(temporary, target);
    },
    async list(path) {
      try {
        return (await (0, import_promises.readdir)((0, import_node_path.join)(root, path), { withFileTypes: true })).map((entry) => entry.name);
      } catch {
        return [];
      }
    },
    async remove(path) {
      await (0, import_promises.rm)((0, import_node_path.join)(root, path), { recursive: true, force: true });
    },
    resolve(path) {
      return (0, import_node_path.join)(root, path);
    }
  };
}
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
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  readJson,
  storageRootOf,
  writeJson
});
