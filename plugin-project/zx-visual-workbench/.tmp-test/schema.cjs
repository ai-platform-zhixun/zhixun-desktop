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

// src/shared/schema.ts
var schema_exports = {};
__export(schema_exports, {
  isRecord: () => isRecord,
  schemaDefault: () => schemaDefault,
  schemaMerge: () => schemaMerge,
  schemaPaths: () => schemaPaths
});
module.exports = __toCommonJS(schema_exports);
function schemaDefault(node) {
  switch (node.type) {
    case "object": {
      const out = {};
      for (const [key, child] of Object.entries(node.properties)) {
        const value = schemaDefault(child);
        if (value !== void 0) out[key] = value;
      }
      return out;
    }
    case "string":
    case "number":
    case "boolean":
    case "enum":
    case "color":
      return node.default;
    case "colors":
    case "string-list":
      return node.default === void 0 ? void 0 : [...node.default];
  }
}
function schemaMerge(node, value) {
  switch (node.type) {
    case "object": {
      const source = isRecord(value) ? value : {};
      const out = {};
      for (const [key, child] of Object.entries(node.properties)) {
        const merged = schemaMerge(child, source[key]);
        if (merged !== void 0) out[key] = merged;
      }
      return out;
    }
    case "number":
      return typeof value === "number" && Number.isFinite(value) ? value : node.default;
    case "boolean":
      return typeof value === "boolean" ? value : node.default;
    case "string":
    case "enum":
    case "color": {
      if (typeof value !== "string") return node.default;
      if (node.type === "enum" && !node.options.some((option) => option.value === value)) return node.default;
      return value;
    }
    case "colors":
    case "string-list":
      return Array.isArray(value) && value.every((item) => typeof item === "string") ? value.filter((item) => item !== "") : node.default === void 0 ? void 0 : [...node.default];
  }
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function schemaPaths(node, prefix = "") {
  if (node.type !== "object") return [prefix];
  const out = [];
  for (const [key, child] of Object.entries(node.properties)) {
    out.push(...schemaPaths(child, prefix === "" ? key : `${prefix}.${key}`));
  }
  return out;
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  isRecord,
  schemaDefault,
  schemaMerge,
  schemaPaths
});
