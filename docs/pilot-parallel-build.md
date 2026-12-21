# Windows 候选并行构建与预览

多个工作台各自使用独立构建目录与预装清单。开发机共享 CLI 编译输出和预览解压工具，在两种情况下会影响代码知识等工作台的交付。

- prepare:dsh 或 smoke-packaged-runtime 只为定位 app.asar 而导入 runtimeArchivePath。读取归档路径无需加载开发目录中的 CLI。runDesktopCli 开始执行命令时再加载入口，保持管理配置与参数不变。CLI 正在重建时，实际执行依然要求该入口存在。
- 发布预览工具时，pilot-delivery.ts 比较新工具与现有普通文件的 SHA-256。内容相同就保留正在使用的 7za.exe，避免 Windows 文件锁中断交付。缺失或内容不同仍走暂存、校验和替换。无法替换时报错，保留原文件，不终止其他预览，不影响安装器摘要校验。

在客户端仓库执行 `node --test apps/desktop/tests/desktop-pilot.node.test.mjs` 验证模拟 CLI 缺失时仍可定位归档、相同工具的文件标识不变、不同工具可以更新。执行 `pnpm exec vitest run apps/desktop/tests/desktop-cli.spec.ts apps/desktop/tests/cli-launcher.spec.ts apps/desktop/tests/pilot-cleanup.spec.ts apps/desktop/tests/package-target-stages.spec.ts` 核对参数、清理及打包顺序。Windows 跳过类 Unix 的多级符号链接用例。
