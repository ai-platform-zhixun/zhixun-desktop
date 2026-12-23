# 文档工作台双端构建副本清理增量台账

[English](office-retention.md) | 中文

2026-12-23。P07、P09、U01。先应用公共插件提交 `026c725ffa8a4da6fbabdff54dbee54c7967f296`，再核对本台账。适用于 0.30.17 开发候选的[双端构建流程](../../../zhixun-plugin/plugins/zx-office/docs/architecture/SHARED-PACKAGES.md)。仅改变本机验收收尾，不改底座、宿主接口、权限、预装版本或生产发布状态。

| 编号 | 归属 | 阶段 | 文件 | 定位 | 行为与复验 |
| --- | --- | --- | --- | --- | --- |
| K174 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/verify-web.mjs` | `ZX_OFFICE_TEST_ARCHIVES` | 独立 Web 验收通过并释放临时目录后执行。指定包目录、双端子验收及单编辑器调试不触发。 |
| K175 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/verify-dual.mjs` | `await finish?.()` | 双端整轮最后一次归档复核后清理一次。配对历史包和任一步失败都跳过。 |
| K176 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/desktop-test.mjs` | `finishRuntime` | 仅本机候选包预览退出且安装包摘要不变时执行。保留发布版与外部整合包。 |
| K177 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/runtime-retention.mjs` | `rollbackVersion` | 用验收报告摘要确定上一通过版本。无历史回执时保留最近的较低双端版本。保留当前版、更新版本及固定版本。 |
| K178 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/runtime-retention.mjs` | `async function retire` | 只按同版本归档的相对路径和 SHA-256 回收双端构建副本。保留发布物、Linux 清单、离线依赖与证据。 |
| K179 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/runtime-retention.mjs` | `async function references` | 检查验收脚本和文档中的运行目录引用。存在 .keep、占用、链接、文件变化或核查异常时保留，清理异常不改变验收结论。 |

## 2026-12-23 本机验证

- Windows 与 WSL Ubuntu 离线执行 pack:all、verify:web 和 verify:dual，全部通过。0.30.17 的本机回执与对照报告的 SHA-256 一致。原 0.30.17 归档保存在 release/paired/0.30.17，两套归档的三份文件各自通过摘要复核。
- npm.cmd test 通过 441 项，Windows 跳过的两个 Linux 进程测试在 Ubuntu 补验通过。包含 16 项副本清理测试。桌面仓安装包保留、试点清理和打包阶段共 63 项通过。
- 用真实归档在隔离目录回放，0.30.15 的 Windows 和 Linux 副本均已清除，清单、12 份发布文件及 0.30.16 和 0.30.17 目录保留。本机实际回滚版的 1,629 个文件逐一匹配。用模拟子进程检查调用顺序，四次 Web 子验收只在最后复核通过后收尾一次。中途失败和指定历史配对包均不触发。
- 打包使用当时的工作区，含并行 Word 修改。清理备份提交排除了这些修改。未重跑完整 Windows 候选安装包预览，也未验证企业 Linux 生产环境。
