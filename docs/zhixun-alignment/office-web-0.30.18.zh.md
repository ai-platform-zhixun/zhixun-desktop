# 文档工作台 0.30.18 单用户原生 Web 服务

[English](office-web-0.30.18.md) | 中文

P07、P09、U01。关联 zhixun-plugin 900fbd3，桌面线 feat/office-dual-host。ai-web fb22d56，DSH 9c4c950，官方树 9b84a48。先运行 deploy/install-web.mjs 选择并核验匹配平台的完整归档，再设置 ZX_OFFICE_BUNDLE，安装同版 Web 包并接入主站授权。升级保留上一版完整归档和私有数据备份。无底座改动，现有桌面内嵌引擎与预装清单保持不变。

| 编号 | 主项 | 阶段 | 文件 | 定位 | 行为 | 实现 | 升级 | 自动化 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K184 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/pack-web.mjs` | `webCheckpoints` | 两个 x64 离线服务归档包含同版 Web 包和本机 Electron。恢复写入仅修改服务副本。 | 公共办公 · 0.30.18 单用户双平台 | 同代重建并验证三份渲染资源 | 定位 · 核对宿主包、原生程序和离线资源 (`plugin/plugins/zx-office/tests/web-bundles.mjs`) |
| K185 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/src/web-runtime.ts` | `startWebOffice` | 仅 x64。Windows 使用 PE 和隐藏窗口，Linux 使用 ELF 和可选 Xvfb。只监听回环，MCP 关闭，退出回收本实例。 | 公共办公 · 0.30.18 单用户双平台 | 升级复验环境白名单与停止 | 定位 · 拒绝错平台并验证三类文件重启 (`plugin/plugins/zx-office/scripts/verify-web.mjs`) |
| K186 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/src/web/working-file.ts` | `before.ino` | Windows 读取前比对文件与句柄身份。拒绝链接和替换，保留原件。 | 公共办公 · 0.30.18 单用户双平台 | 保留检查点和写入冲突保护 | 定位 · 硬链接拒绝及工作副本恢复 (`plugin/plugins/zx-office/tests/web-working-file.test.mjs`) |
| K187 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/deploy/install-web.mjs` | `payload.tar.gz` | 管理员在私有目录按 x64 平台离线选包。校验摘要后解压，拒绝覆盖已存在的版本，不修改宿主配置。 | 公共办公 · 0.30.18 单用户双平台 | 随归档交付同代摘要和安装工具 | 定位 · 校验选包、损坏和重复安装 (`plugin/plugins/zx-office/tests/office-deploy.test.mjs`) |
| H086 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/src/web/host.mjs` | `ZX_OFFICE_BUNDLE` | DSH 读取管理员私有路径。保留 ZX_OFFICE_LINUX_BUNDLE。缺省外置，冲突、错版或错平台拒绝，卸载释放服务。 | 公共办公 · 0.30.18 单用户双平台 | 按协议 1 同步更新宿主和引擎 | 定位 · 校验路径、版本和平台 (`plugin/plugins/zx-office/tests/web-platform.test.mjs`) |

2026-12-24 开发验收。Windows x64 登录会话与 WSL Ubuntu x64 的实际归档离线安装、三类文件编辑、重开、另存、异常恢复、授权撤回与到期通过。Windows Web 七项 Microsoft Office 16.0 回读通过。隔离的简化内核和模拟 Java 宿主不能代替完整 DSH、Linux 生产现场或 Windows Server 无登录验收。未发布。详见公共插件 docs/verification/SINGLE-USER-WEB.md。
