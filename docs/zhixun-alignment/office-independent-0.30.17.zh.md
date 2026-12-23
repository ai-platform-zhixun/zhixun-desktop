# 文档工作台 0.30.17 独立构建增量台账

[English](office-independent-0.30.17.md) | 中文

2026-12-23。P07、P09、U01。公共插件 0.30.17 单用户开发候选配 ai-web fb22d56。先部署配套服务再装 Web 包，正式预装仍为 0.21.8。

| 编号 | 归属 | 阶段 | 文件 | 定位 | 行为与复验 |
| --- | --- | --- | --- | --- | --- |
| K169 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/dev-paths.mjs` | `../engine` | 所有产品构建从插件内的唯一工作区解析编辑器与依赖。旧桌面目录继续联接，缺少离线输入时停止。 |
| K170 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/engine-sources.mjs` | `verifySources` | 冻结的 GenOffice 模块、KnowWork 工具和本地 UI 片段按摘要复验，修改后须重新评审。 |
| K171 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/engine.mjs` | `build-web-preloads.mjs` | 从源码构建浏览器通信和三个编辑器的预加载，桌面与 Linux 使用同代资源。 |
| K172 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/pack-inputs.mjs` | `third-party` | 内核、依赖锁、第三方目录、模板和构建脚本变化均使原打包结果失效。 |
| K173 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/upstream.mjs` | `third-party/sheetjs` | 表格解析使用包内 SheetJS 0.20.3，保留浏览器本地读写范围。 |
| H083 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/composer.mjs` | `third-party/dsh` | 输入栏、模型选择及样式仅使用授权片段。凭据仍由宿主保管，不扩展授权或会话生命周期。 |
| H084 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/sheets-engine.ps1` | `CARGO_NET_OFFLINE` | 插件工作区提供原生源码，构建机提供离线工具链。Cargo 锁定依赖，构建失败即退出。 |

公共插件 6764c3cc2e6488c25728d410b24ad4be8d955672。归档主面板、303 个渲染与预加载资源、表格源码与 0.30.16 一致。Windows 425 项通过，Linux 专用 2 项在 Ubuntu 的 63 项内通过，迁移 4 项通过。双端及无模型回归通过，Microsoft Office 16.0 只读回读成功。保留本地同期 Word 改动并排除在迁移提交之外。Web 采用模拟 Java 和部分替代内核，真实企业身份和独立 Linux 部署另验。详见公共工程 docs/verification/SHARED-PACKAGES.md。
