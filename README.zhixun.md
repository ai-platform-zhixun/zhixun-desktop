# 智询 Windows 开发与交付工作区

自 2026-12-23 起，桌面唯一开发基线为 DSH 0.3.0-rc.2，工程 `D:/AI_Project/zhixun-desktop`，分支 `upgrade/desktop-web-rc2-20261222`。所有桌面功能、修复、测试、打包、验收和主台账更新从这里开始。进入后先核对 git rev-parse --show-toplevel、git branch --show-current 与 package.json 的版本。旧工程 `D:/AI_Project_Dev/zhixun-desktop-legacy` 仅供回滚、比较和既有台账镜像核对，禁止在旧线继续开发、用其打包或覆盖旧预览及用户数据。保留并行改动。自 2026-12-24 起 RC2 为主检出，旧版为关联工作树。移动前先核对 git worktree list，保留公共 .git、两版预览数据和独立依赖。

本机配套目录仍在 `D:/AI_Project`。先读 `D:/AI_Project/AGENTS.md`，GitHub 仅使用 Phil-Ko。公共办公源码在 `D:/AI_Project/zhixun-plugin/plugins/zx-office`，PowerShell 先设 `$env:ZHIXUN_OFFICE_SOURCE='D:/AI_Project/zhixun-plugin/plugins/zx-office'` 再运行 `node scripts/link-office.mjs`。服务端仍为 `D:/AI_Project/zhixun-server`。两份台账共存时从新版执行 `node scripts/zhixun-alignment/verify-ledger.ts --compare D:/AI_Project_Dev/zhixun-desktop-legacy`。

本分支为智询桌面唯一开发基线，采用 DSH 0.3.0-rc.2。原有安装和开发记录供对照，新版环境、命令、验收与退出方式见[升级记录](docs/zhixun-alignment/desktop-rc2.zh.md)。

此仓库包含 DSH `0.3.0-rc.2` 的 Windows 宿主源码、构建工具和智询预装插件。Windows 安装包与插件归档在本地生成，源码与锁文件随仓库维护。 [Windows 预装清单](apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json)

```text
zhixun-desktop/
├── apps/desktop/                 Electron 客户端及 Windows 打包
├── apps/desktop-host/            桌面宿主
├── packages/                     宿主依赖的 DSH 源码包
├── vendor/                       宿主固定上游源码
├── plugin-project/               预装插件及后续插件工程
│   ├── dsh-better-sidebar-original/
│   ├── dsh-context/
│   ├── dsh-skills-manager-original/
│   ├── zx-mnemon/                  # 已退役，仅供历史对照
│   ├── dsh-worktable/
│   ├── dsh-market-pro/             员工端 Market Pro 源码
│   └── zx-market/                  企业市场 Host 适配
├── docs/zhixun-market/             企业市场实施方案、安装验收和本地预览基线
├── scripts/zhixun-workspace.ps1   插件构建、打包和调试入口
└── .vscode/launch.json            三个调试进程的连接配置
```

源码随所属工程维护。Electron 桌面端在 `apps/desktop/src/`，桌面宿主在 `apps/desktop-host/src/`，宿主共用的模块在 `packages/<分组>/<包>/src/`。附件中的 `src/` 是各插件工程下的源码目录。

企业市场的 Host 集成位于 `apps/desktop-host/src/enterprise-market/`，服务端位于 `D:/AI_Project/zhixun-server/`。开发目录和交付边界见 [企业市场实施方案](docs/zhixun-market/implementation-plan.zh.md)。

## 设计与实施状态

从[四层职责与工作台清单](docs/zhixun-workbench-lifecycle.md)查入口、数据归属和停用行为。各专业工作台的设计与验收由所属插件维护。

| 需要做的判断 | 设计与证据 |
| --- | --- |
| 智询改了什么，按文件或功能如何查询 | [智询定制目录](docs/zhixun-alignment/README.zh.md) · [功能索引](docs/zhixun-alignment/product-capabilities.zh.md) · [维护约定](docs/zhixun-alignment/maintenance.zh.md) |
| 开关与屏蔽在哪里，插件依赖什么 | [底座定制清单](docs/zhixun-alignment/base-customizations.zh.md)、[插件能力清单](docs/zhixun-alignment/plugin-capabilities.zh.md)和[宿主接口清单](docs/zhixun-alignment/host-interfaces.zh.md) |
| 两端各自支持什么，哪些尚未验收 | [版本与风险](docs/zhixun-alignment/versions.zh.md) · [跨端核对](docs/zhixun-alignment/parity-cases.zh.md) · [验收记录](docs/zhixun-alignment/verification.zh.md) |
| 从哪里进入办公编辑器，怎样接着上次的工作 | [会话、搜索与模型](plugin-project/zx-office/docs/architecture/CONVERSATIONS.md) · [三端回访验收](plugin-project/zx-office/docs/verification/OFFICE-CONVERSATIONS.md) |
| 如何验证文件编辑结果 | [办公设计目录](plugin-project/zx-office/docs/README.md) · [Excel 与 PPT 的编辑及恢复](plugin-project/zx-office/docs/architecture/SHEETS-AND-SLIDES.md) |
| 主聊如何核对 Excel 公式 | [授权副本重算与只读核对](plugin-project/zx-office/docs/architecture/SHEETS-AND-SLIDES.md#公式查询与只读授权) · 使用配套客户端的查询工具及 OfficeKit。仅更新插件无法改变旧客户端读取缓存的行为。 |
| 数图作品怎样组织和验收 | [产品设计](plugin-project/zx-visual-workbench/docs/PRODUCT-DESIGN.md) · [画布验收](plugin-project/zx-visual-workbench/docs/CANVAS-ACCEPTANCE.md) |
| 代码知识如何部署、撤权和回滚 | [工程交付索引](plugin-project/zx-code-workbench/docs/README.md) · [部署与回滚](plugin-project/zx-code-workbench/docs/部署与回滚.md) |
| 怎样从数据库归纳业务规则，供主会话和工作台查询 | [业务本体工作台 PRD](plugin-project/zx-data-workbench/docs/DATA-WORKBENCH-PRD.md) · [开发版运行和验收](plugin-project/zx-data-workbench/README.md)。[两种入口](plugin-project/zx-data-workbench/docs/DATA-WORKBENCH-PRD.md#主会话和工作台怎样共用知识)。0.1.3 仅供隔离对照。[QwenPaw-Data 服务端与独立客户端方案](plugin-project/zx-data-workbench/docs/development.md#服务端方案的客户端封装计划)待实施，未预装。 |
| 数据治理怎样从演练切换到实库 | [治理设计](docs/superpowers/specs/2026-12-19-governance-design.md) · [集成边界](plugin-project/zx-governance/docs/integration.md) · [验收记录](plugin-project/zx-governance/docs/acceptance.md) |
| 哪些版本已进入员工环境 | [预装清单](apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json)决定构建输入。[服务端发布和终端验收](https://github.com/ai-platform-zhixun/zhixun-server/blob/main/docs/client-release-flow.zh.md)说明如何核对渠道目标与设备清单。 |

[客户端设置与我的智询](docs/zhixun-personal.md)涵盖五个设置分区、企业称呼、个人预设与自定义补充的跨设备同步、管理端只读查看和离线恢复。

## 功能交付验收

每次交付新增、修改或删除功能时，将设计同步列为验收项。改变用户可见行为的修复、配置默认值和兼容策略也适用。开发人员更新现行设计，验收人员逐项比对操作结果及失败路径。设计缺失时先补建并接入索引，旧方案注明替代范围和现行入口。

插件各自维护根目录 README 或 docs 中的设计。一次涉及多个插件时，分别提供依据。宿主和共享包核对客户端说明、产品设计或所属应用及包的文档。跨仓改动还应列明服务端兼容版本及启用顺序。

| 验收项 | 交付说明中给出的依据 |
| --- | --- |
| 设计与行为 | 功能、文档链接或章节、改动前后的入口、默认值和适用范围。核对权限、数据归属、失败恢复及兼容性。 |
| 验证结果 | 版本、测试环境、关键步骤、观察结果和未覆盖项。仅附脱敏摘要。 |
| 状态 | 区分已实现、已验收与已发布。更新受影响的目录和状态记录，跨仓功能附对端依据。 |

### 核对交付范围

使用 Node.js 24.9 或更高版本和 Git，在仓库根目录执行。暂存后用 `node scripts/check-design-sync.ts --staged` 预检。提交后用 `node scripts/check-design-sync.ts --base HEAD^` 检查单个提交。包含多个提交时，将 `HEAD^` 换成本轮第一个提交之前的提交号。命令只核对指定范围，不读取未暂存的说明作为通过依据。

[设计同步检查](scripts/check-design-sync.ts)识别应用、共享包、插件、原生组件、Python、站点、脚本及根包清单的改动。纯测试和普通文档调整无需额外声明。运行时技能说明按实现处理。只有计划、验收日志、规则文件或删除旧说明不能证明设计已更新。检查通过只说明存在可核对的依据，人工仍须确认内容与实现相符。

纯内部重构如不改变行为，可在交付的最后一个提交消息末尾另起一段，用 `Design-unchanged` 标明已有设计的仓库相对路径及具体理由。每个未改设计的范围写一行。例子如下。

```text
Design-unchanged: plugin-project/zx-office/docs/architecture/CONVERSATIONS.md | 仅复用内部索引查询，文件归属和搜索结果保持一致
```

暂存检查无法读取尚未提交的声明，须在提交后以完整范围复核。提交声明不适用于功能变化。无依据时检查返回 1，基线无效或范围为空时返回 2。独立升级检出未提供原版 design-sync 工作流。交付前须执行本机暂存和完整差异检查，保留命令输出。

## 企业市场文档

| 使用场景 | 入口 |
| --- | --- |
| 日常操作与一线排障 | [企业市场运维与排障](docs/zhixun-market/operations.zh.md) |
| 管理台功能、真实数据与 Mock 范围 | [管理后台实现与启用范围](../../AI_Project/zhixun-server/docs/console-capabilities.zh.md) |
| 服务启停、发布、备份与恢复 | [zhixun-server 使用说明](../../AI_Project/zhixun-server/README.md) |
| 固定内网 IP、签名打包与升级 | [企业签名包操作说明](apps/desktop/packaging/README.zh.md#enterprise-windows-release) |
| 已验收内容与正式发布待办 | [实施方案](docs/zhixun-market/implementation-plan.zh.md#production-release-checklist) · [企业准入验收](docs/zhixun-market/security-gaps.zh.md) |

## 插件目录

所有工作台插件强制零互联网依赖，禁止公网访问和运行时下载。员工认证及模型服务仅允许企业内网。工作台开发遵循[统一接入与生命周期规范](docs/zhixun-workbench-lifecycle.md)。文档工作台作为独立插件随客户端预装，[构建说明](plugin-project/zx-office/README.md)列出所需的离线引擎源码、Rust 工具和桌面依赖。

每个插件子目录都是一个独立工程，按约束文档维护以下结构。TypeScript 工程使用 `index.ts` 和 `client.ts`，发布统一使用 JavaScript。后续开发的插件也放在 `plugin-project/` 下，只有列入 [Windows 预装清单](apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json) 的版本会装进安装器。

```text
plugin-project/<插件目录>/
├── package.json           插件身份、导出入口和装包清单
├── pnpm-lock.yaml         使用 pnpm 管理依赖的插件保留
├── cordis.patch.yml       宿主加载声明
├── src/
│   ├── index.ts           服务端源码入口
│   ├── client.ts          客户端源码入口
│   └── assets/            运行时资源源码
├── scripts/
│   └── build.mjs          编译入口
├── dist/                 编译后的入口与资源
├── release/              离线 tgz 归档
└── README.md             开发和使用说明
```

工作台沿用上游的 `plugin-project/dsh-worktable/01_content/` 工程结构。该目录下的 `src/` 存放源码，`build.mjs` 生成 `lib/`，供预装的归档放在插件根目录的 `release/`。

记忆插件使用 `src/index.js` 和 `src/client.js`，复用宿主锁定的 esbuild。其主插件与三个配套包分别输出到 `release/`。必要的上游构建输入随记忆插件的 `vendor/` 维护。

## 准备依赖

使用 Windows x64、Node.js 24.9 或更新的受支持版本、PowerShell 7、Python 和 Git，在非 C 盘的 Git 检出目录中运行构建。宿主锁定 pnpm 11.28.5，独立插件以各自 `package.json` 的版本声明为准。构建记录需要有效的 Git 提交。

新机器使用获准的包仓库，并按锁文件分别准备宿主及各独立插件的依赖。离线机器使用预先准备好的 pnpm 内容存储。下列命令会读取存储路径并按锁文件执行离线安装。

```powershell
$env:npm_config_offline = 'true'
$env:npm_config_registry = 'http://127.0.0.1:9/'
$hostStore = Read-Host '宿主离线 pnpm 存储目录'
$pluginStore = Read-Host '插件离线 pnpm 存储目录'
pnpm install --offline --frozen-lockfile --trust-lockfile --ignore-scripts --store-dir $hostStore
pnpm --dir plugin-project/dsh-better-sidebar-original install --offline --frozen-lockfile --trust-lockfile --ignore-scripts --store-dir $pluginStore
pnpm --dir plugin-project/dsh-context install --offline --frozen-lockfile --trust-lockfile --ignore-scripts --store-dir $pluginStore
pnpm --dir plugin-project/dsh-skills-manager-original install --offline --frozen-lockfile --trust-lockfile --ignore-scripts --store-dir $pluginStore
```

包归档验证、生成的安装器和预装插件配置均从当前检出解析。开发缓存、`node_modules/`、调试数据及生成物由 Git 忽略。

上下文插件 `zx-context` 由 `plugin-project/dsh-context/` 构建。上下文洞察为选装项，插件保留旧的配置入口 ID，升级后继续读取已保存的偏好。

## 编译和打包

Windows 离线打包缓存包含 `downloads/`、生产依赖的 `pnpm-store/` 和 `pnpm-metadata/`，以及 `electron-builder-cache/` 下的 Windows 工具。生产依赖解析会读取包仓库元数据，开发依赖的安装存储与这份缓存分别准备。`-PrimaryRuntimeDir` 传入对应宿主版本和 Windows x64 的完整运行时目录。

```powershell
pnpm run build --profile local
pwsh -NoProfile -File scripts/zhixun-workspace.ps1 -Action Plugins
python scripts/verify-offline-archives.py --desktop --layout
$packageCache = Read-Host '已准备的 Windows 打包缓存目录'
$primaryRuntime = Read-Host '版本匹配的 Windows x64 primary-runtime 目录'
pwsh -NoProfile -File scripts/zhixun-workspace.ps1 -Action Package -PackageCacheDir $packageCache -PrimaryRuntimeDir $primaryRuntime
```

成功时，安装器更新至 `dist/dce-super-harness/DCE SUPER HARNESS.exe`。构建记录与运行时冒烟验证存放在 `apps/desktop/.desktop-build/packaging-runs/`。每次正式发放核对安装器 SHA256，按 [Windows 打包说明](apps/desktop/packaging/README.zh.md) 执行干净环境验收。

本机验收包经桌面快捷方式接入开发市场。正式发布时按企业签名包说明填写内网 IP、预检并打包，再按实施方案核对剩余验收项。 [企业签名包操作说明](apps/desktop/packaging/README.zh.md#enterprise-windows-release) · [正式发布待办](docs/zhixun-market/implementation-plan.zh.md#production-release-checklist)

修改工作台后，在它的独立工程内执行锁定依赖安装、构建和归档，再运行上面的 `-Action Package` 更新同一个桌面入口。离线构建需要提前准备工作台 `package-lock.json` 对应的 npm 缓存。

```powershell
$worktable = 'plugin-project/dsh-worktable'
npm --prefix "$worktable/01_content" ci --offline --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'Worktable dependency installation failed' }
npm --prefix "$worktable/01_content" run build
if ($LASTEXITCODE -ne 0) { throw 'Worktable build failed' }
New-Item -ItemType Directory -Path "$worktable/release" -Force | Out-Null
$release = (Resolve-Path "$worktable/release").Path
$packed = npm pack "./$worktable/01_content" --offline --ignore-scripts --pack-destination $release --json | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Worktable archive creation failed' }
$archiveName = $packed.filename.Replace('+', '-')
if ($archiveName -ne $packed.filename) {
    Move-Item -LiteralPath (Join-Path $release $packed.filename) -Destination (Join-Path $release $archiveName) -Force
}
```

## 调试

完成一次打包后，可以直接使用工作区生成的 Electron 和主运行时。修改源代码后添加 `-Compile`，随后连接 VS Code 的对应调试配置。

```powershell
pwsh -NoProfile -File scripts/zhixun-workspace.ps1 -Action Debug
```

| 调试对象 | 本机地址 | 配置名 |
|---|---|---|
| Electron 主进程 | `127.0.0.1:9229` | 智询 Desktop Main |
| DSH Host | `127.0.0.1:9230` | 智询 Desktop Host |
| Renderer | `127.0.0.1:9222` | 智询 Desktop Renderer |

也可在尚未打包时给调试命令传入 `-ElectronDir` 和 `-PrimaryRuntimeDir`，使用已验证的本地 Windows x64 运行时。开发调试使用独立的 `apps/desktop/.desktop-build/development/` 数据。要核对安装包内的预装插件、品牌和模型装配，启动同一份产品预览。

桌面默认入口 `DCE SUPER HARNESS` 以正常窗口运行新版 `preview.cmd --menu`。回车或 1 启动新版 Windows Desktop，2 需输入 RESET 确认后才备份并清空预览数据再启动，0 取消。仅显式要求跳过菜单时使用 `preview.cmd --direct`。桌面只保留这一个智询桌面预览快捷方式，不创建旧版快捷方式。如需回滚对照，先退出当前预览，再手动运行旧版目录内的 `preview.cmd`。两版分别使用各自 `dist/dce-super-harness/preview/local-data`，不自动搬迁、清空或共用。候选包在独立目录验收并核实 SHA256 后，才可更新新版 `dist/dce-super-harness/DCE SUPER HARNESS.exe`。核对 F296 的开发服务定位、F158 的两种启动选项和实际进程版本，退出后复核临时目录释放。开发基线切换不改变 GitHub 默认分支、员工安装或生产版本。

桌面 P05 自 2026-12-24 退役。所有新版、预览、办公版、市场及后续升级禁止安装 dsh-mnemon、两种来源和默认三层策略，不构建或恢复其提示适配。保留用户已有数据和历史会话。复核 F297、K183、H077、H085，运行 `node --import tsx scripts/zhixun-alignment/verify-mnemon.mjs`，成品验收设置 ZHIXUN_DESKTOP_TEST_RESOURCES 指向 resources 后再运行。检查新配置与原有配置的入口、聊天和重启。详见[升级前复核](docs/zhixun-alignment/upgrade-runbook.zh.md)。

深浅色模式都从欢迎页点「添加员工Key」进入登录表单。点「返回」清空草稿并回到欢迎页。切换主题时保留当前步骤和输入。桌面预览版在两页都可以点「跳过」。无需连接员工验证服务即可使用本地工作区。跳过只对本次运行生效，不会保存输入框内的 Key。需要企业服务时，从左下角「登录」验证员工 Key。正式安装版保持原有登录要求。

```powershell
pwsh -NoProfile -File scripts/zhixun-workspace.ps1 -Action Preview
```
