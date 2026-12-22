import { randomUUID } from "node:crypto";
import { lstat, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { iconGroups, isSkillIconId, skillIcons, updateSkillIconField } from "../dist/skill-icons.js";

function printIcons() {
  for (const [group, [title]] of Object.entries(iconGroups)) {
    console.log(title);
    for (const [id, [iconGroup, label]] of Object.entries(skillIcons)) {
      if (group === iconGroup) console.log(`  ${id.padEnd(12)} ${label}`);
    }
  }
  console.log("  auto         按内容匹配");
}

async function main() {
  const [file, requested, extra] = process.argv.slice(2);
  if (file === "--list" && requested === undefined) {
    printIcons();
    return;
  }
  if (!file || basename(file).toUpperCase() !== "SKILL.MD" || extra !== undefined) {
    throw new Error("用法 node scripts/skill-icon.mjs <SKILL.md 路径> [图标 ID | auto]，或传入 --list 查看图标");
  }
  const path = resolve(file);
  const stat = await lstat(path);
  if (!stat.isFile()) throw new Error("请选择技能目录中的普通 SKILL.md 文件。");
  let icon = requested;
  if (icon === undefined) {
    if (!stdin.isTTY) throw new Error("请传入图标 ID，或用 --list 查看可选图标。");
    printIcons();
    const prompt = createInterface({ input: stdin, output: stdout });
    try {
      icon = (await prompt.question("输入图标 ID（直接回车退出）> ")).trim();
    } finally {
      prompt.close();
    }
    if (!icon) return;
  }
  if (icon !== "auto" && !isSkillIconId(icon)) throw new Error("图标 ID 无效，请运行 --list 查看可选图标。");
  const document = await readFile(path, "utf8");
  const updated = updateSkillIconField(document, icon === "auto" ? undefined : icon);
  if (updated === null) throw new Error("无法更新图标字段，请检查技能文件的 YAML 文件头。");
  if (updated !== document) {
    const temp = join(dirname(path), `.skill-icon-${randomUUID()}.tmp`);
    try {
      await writeFile(temp, updated, { encoding: "utf8", mode: stat.mode, flag: "wx" });
      await rename(temp, path);
    } finally {
      await rm(temp, { force: true });
    }
  }
  console.log(`${path} · ${icon === "auto" ? "按内容匹配" : skillIcons[icon][1]}`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
