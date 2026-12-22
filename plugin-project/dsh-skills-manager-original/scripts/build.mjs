// 从 src 生成 dist 中的运行文件，保留仍由旧桌面打包任务使用的归档。

import { cp, mkdir, readFile, readdir, rename, rm, rmdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const projectDirectory = fileURLToPath(new URL("../", import.meta.url));
const officeBaseline = process.argv.includes("--office-baseline");
const outputDirectory = officeBaseline ? join(projectDirectory, "release", "office-baseline", "dist") : join(projectDirectory, "dist");
const stagingDirectory = join(projectDirectory, `.dsh-skills-manager-build-${randomUUID()}`);
const backupDirectory = join(projectDirectory, `.dsh-skills-manager-build-backup-${randomUUID()}`);
const publishLock = join(projectDirectory, ".dsh-skills-manager-build-lock");

try {
  await build({
    absWorkingDir: projectDirectory,
    entryPoints: ["src/core.ts", "src/desktop-library.ts", "src/readonly-discovery.ts", "src/preset-skills.ts", "src/destination-picker.ts", "src/index.ts", "src/repositories.ts", "src/repository-updates.ts", "src/repository-transport-local.ts", "src/provenance.ts", "src/token-count.ts", "src/skill-icons.ts"],
    outdir: stagingDirectory,
    outbase: "src",
    bundle: false,
    format: "esm",
    platform: "node",
    target: "node20",
    define: { __ZHIXUN_OFFICE_BASELINE__: JSON.stringify(officeBaseline) },
  });

  await build({
    absWorkingDir: projectDirectory,
    entryPoints: ["src/client.ts"],
    outfile: join(stagingDirectory, "client.js"),
    bundle: true,
    format: "cjs",
    platform: "browser",
    target: "es2022",
    external: ["react", "react-dom", "react/jsx-runtime", "react-dom/client", "@deepseek-ai/dsh-client-ui-primitives"],
    minify: true,
    define: { "process.env.NODE_ENV": "\"production\"" },
    banner: {
      js: "window.__ModuleLoader__.load({ id: \"@michengai/dsh-skills-manager\", factory: (require) => {\nvar module = { exports: {} };\nvar exports = module.exports;",
    },
    footer: { js: "return module.exports;\n} });" },
  });

  const assets = join(projectDirectory, "src", "assets");
  const general = join(assets, "library", "general");
  const scenePaths = new Set(JSON.parse(await readFile(join(assets, "office-scene-skills.json"), "utf8"))
    .flatMap(name => [join(general, name), join(general, name, "SKILL.md")]));
  await cp(assets, join(stagingDirectory, "assets"), {
    recursive: true,
    filter: source => !officeBaseline || !source.startsWith(general + sep) || scenePaths.has(source),
  });

  if (process.env.DSH_SKILLS_MANAGER_TEST_FAIL_BEFORE_PUBLISH === "1") {
    throw new Error("测试：在发布构建产物前中断");
  }

  await mkdir(publishLock);
  try {
    await mkdir(outputDirectory, { recursive: true });
    await mkdir(backupDirectory);
    const previousNames = [];
    const publishedNames = [];
    try {
      const previousOutput = (await readdir(outputDirectory)).filter(name => name === "assets" || name.endsWith(".js"));
      for (const name of previousOutput) {
        await rename(join(outputDirectory, name), join(backupDirectory, name));
        previousNames.push(name);
      }
      for (const name of await readdir(stagingDirectory)) {
        await rename(join(stagingDirectory, name), join(outputDirectory, name));
        publishedNames.push(name);
      }
    } catch (error) {
      for (const name of publishedNames) await rename(join(outputDirectory, name), join(stagingDirectory, name));
      for (const name of previousNames) await rename(join(backupDirectory, name), join(outputDirectory, name));
      throw error;
    } finally {
      // Leave a backup available if Windows prevents a rollback rename.
      if ((await readdir(backupDirectory)).length === 0) await rmdir(backupDirectory);
    }
    await rm(backupDirectory, { recursive: true, force: true });
  } finally {
    await rmdir(publishLock);
  }
} finally {
  await rm(stagingDirectory, { recursive: true, force: true });
}

console.log("[dsh-skills-manager] 已从 src 生成 Host 与客户端发布产物");
