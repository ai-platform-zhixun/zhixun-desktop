# 文档工作台 0.30.16 增量台账

[English](office-dual-0.30.16.md) | 中文

2026-12-23，P07、P09、U01。公共插件开发候选，配套 ai-web fb22d56。本机完整清单用下列编号双向关联。底座 F209 及正式预装 0.21.8 未变。先部署配套 Linux 引擎，再装 Web 包；桌面独立安装。

| 编号 | 关联 | 状态 | 文件 | 定位 | 行为与复验 |
| --- | --- | --- | --- | --- | --- |
| K180 | P07 U01 | 开发 | `plugin/plugins/zx-office/scripts/pack-all.mjs` | `xlsx-windows` | 统一入口 pack:all 先构建 Windows，再将源码和程序摘要传给 WSL，任一构建失败立即退出。 |
| K181 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/xlsx-build.mjs` | `sourceHash` | 比较原生工程文件、锁和配置。排除 target，拒绝链接和中途修改。 |
| K182 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/xlsx-build.mjs` | `buildLinuxSheets` | Linux 同源构建强制离线，锁定依赖，仅接受本次 Cargo 报告的唯一表格程序。 |
| K165 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/build-linux.mjs` | `xlsxPair` | 单独指定的 Linux 程序可用于调试，不得代替双端构建。核对构建清单的三项摘要。 |
| K166 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/verify-packages.mjs` | `verifyPair` | 复算归档内 Windows、Linux 程序摘要以及本地源码摘要。独立复测旧归档按原记录。 |
| K167 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/tests/xlsx-pair.mjs` | `recalc_cells` | 跑合成活页簿，核对文本前导零、过时缓存、改值重算、错误及原件不变。 |
| K168 | P07 U01 | 开发 | `plugin/plugins/zx-office/tests/preview-web.mjs` | `zhixun-office-preview` | Windows 试用窗口只装目标 Web 包。临时身份、独立 Linux 目录、无真实模型，关闭时退出进程并保留用户文件。 |
| H081 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/xlsx-build.mjs` | `linuxCargo` | 构建机调用本机 WSL Cargo，限制离线源和锁文件。只用本机工具，异常停止，不回退到旧程序。 |
| H082 | P07 U01 | 开发 | `plugin/plugins/zx-office/tests/preview-web.mjs` | `staticOfficeFixture` | 测试主站以临时授权连接 Linux 文件服务，校验证书和来源，退出释放临时进程及证书，工作目录按次隔离。 |

两端归档程序已核对同一工作簿，输入变化后结果从 15 变为 27。Web 使用测试身份、Java 替身和简化内核。完整 DSH 入口、企业身份及独立 Linux 生产部署待验，打印排除。详见公共插件 docs/verification/SHARED-PACKAGES.md。

旧分支打包记录已改用 K180、K181、K182，原号须结合来源查询。 [编号迁移与核查](maintenance.zh.md)
