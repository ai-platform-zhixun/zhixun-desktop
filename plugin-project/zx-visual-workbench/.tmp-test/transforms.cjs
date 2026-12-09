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

// src/shared/transforms.ts
var transforms_exports = {};
__export(transforms_exports, {
  applyTransforms: () => applyTransforms,
  bindRows: () => bindRows,
  compareValues: () => compareValues,
  distinctValues: () => distinctValues,
  mapped: () => mapped,
  stringify: () => stringify
});
module.exports = __toCommonJS(transforms_exports);
function applyTransforms(rows, transforms) {
  let out = rows;
  for (const step of transforms) out = applyTransform(out, step);
  return out;
}
function applyTransform(rows, step) {
  switch (step.op) {
    case "filter":
      return rows.filter((row) => stringify(row[step.field]) === step.equals);
    case "sort":
      return [...rows].sort((left, right) => compareValues(left[step.field], right[step.field]) * (step.order === "desc" ? -1 : 1));
    case "aggregate": {
      const groups = /* @__PURE__ */ new Map();
      for (const row of rows) {
        const key = stringify(row[step.groupField]);
        const entry = groups.get(key) ?? { key, values: [], count: 0 };
        entry.count += 1;
        const value = Number(row[step.valueField]);
        if (Number.isFinite(value)) entry.values.push(value);
        groups.set(key, entry);
      }
      return [...groups.values()].map((entry) => ({
        [step.groupField]: entry.key,
        [step.valueField]: reduceValues(entry.values, entry.count, step.fn)
      }));
    }
    case "timeRange":
      return rows.filter((row) => {
        const stamp = Date.parse(stringify(row[step.field]));
        if (!Number.isFinite(stamp)) return true;
        if (step.from !== void 0 && step.from !== "" && stamp < Date.parse(step.from)) return false;
        if (step.to !== void 0 && step.to !== "" && stamp > Date.parse(step.to)) return false;
        return true;
      });
    case "ratio": {
      let total = 0;
      for (const row of rows) {
        const value = Number(row[step.field]);
        if (Number.isFinite(value)) total += value;
      }
      return rows.map((row) => {
        const value = Number(row[step.field]);
        return { ...row, [step.as]: total > 0 && Number.isFinite(value) ? value / total : 0 };
      });
    }
    case "format":
      return rows.map((row) => ({ ...row, [step.as]: formatValue(row[step.field], step.pattern) }));
    case "fill":
      return rows.map((row) => row[step.field] === void 0 || row[step.field] === null || row[step.field] === "" ? { ...row, [step.field]: step.value } : row);
    case "limit":
      return rows.slice(0, Math.max(0, Math.trunc(step.count)));
  }
}
function reduceValues(values, count, fn) {
  switch (fn) {
    case "count":
      return count;
    case "sum":
      return values.reduce((acc, value) => acc + value, 0);
    case "avg":
      return values.length === 0 ? 0 : values.reduce((acc, value) => acc + value, 0) / values.length;
    case "min":
      return values.length === 0 ? 0 : Math.min(...values);
    case "max":
      return values.length === 0 ? 0 : Math.max(...values);
  }
}
function formatValue(value, pattern) {
  if (pattern === "date") {
    const stamp = Date.parse(stringify(value));
    return Number.isFinite(stamp) ? new Date(stamp).toISOString().slice(0, 10) : stringify(value);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return stringify(value);
  return pattern === "percent" ? `${(num * 100).toFixed(1)}%` : String(Math.round(num * 100) / 100);
}
function compareValues(left, right) {
  const ln = Number(left);
  const rn = Number(right);
  if (Number.isFinite(ln) && Number.isFinite(rn)) return ln - rn;
  return stringify(left).localeCompare(stringify(right));
}
function stringify(value) {
  if (value === void 0 || value === null) return "";
  return typeof value === "string" ? value : String(value);
}
function distinctValues(rows, field) {
  const seen = /* @__PURE__ */ new Set();
  for (const row of rows) {
    const value = stringify(row[field]);
    if (value !== "") seen.add(value);
  }
  return [...seen];
}
function bindRows(rows, mapping, transforms, filters = {}) {
  let out = rows;
  for (const [field, value] of Object.entries(filters)) {
    if (value === void 0 || value === null || value === "") continue;
    out = out.filter((row) => stringify(row[field]) === stringify(value));
  }
  out = applyTransforms(out, transforms);
  return { rows: out, mapping, fields: rows.length > 0 ? Object.keys(rows[0]) : [] };
}
function mapped(row, mapping, role) {
  const field = mapping[role];
  return field === void 0 ? void 0 : row[field];
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  applyTransforms,
  bindRows,
  compareValues,
  distinctValues,
  mapped,
  stringify
});
