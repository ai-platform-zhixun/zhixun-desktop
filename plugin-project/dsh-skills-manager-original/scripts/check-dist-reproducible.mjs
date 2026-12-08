// 检查从同一份源码重建 dist 后的运行产物是否一致。
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { join } from "node:path";

async function filesIn(dir) {
  const names = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) names.push(...await filesIn(path));
    else names.push(path);
  }
  return names.sort();
}

async function hashDist() {
  const hash = createHash("sha256");
  for (const path of (await filesIn("dist")).filter(path => !path.endsWith(".tgz"))) {
    hash.update(path);
    hash.update(await readFile(path));
  }
  return hash.digest("hex");
}

const before = await hashDist();
const code = await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ["scripts/build.mjs"], { stdio: "inherit" });
  child.once("error", reject);
  child.once("exit", (status) => resolve(status ?? 1));
});
if (code !== 0) process.exit(code);
const after = await hashDist();
if (before !== after) {
  console.error("dist 的运行产物在重建后发生变化。");
  process.exit(1);
}
