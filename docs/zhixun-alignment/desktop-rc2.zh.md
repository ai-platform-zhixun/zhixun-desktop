# 智询桌面升级到 Web 同版底座

[English](desktop-rc2.md) | 中文

**F297 · K183 · H077 · H085**  2026-12-24 桌面退役记忆管理 Lite 和三个配套包。标准预装 5 个插件，集成和冻结预览各 7 个。旧版聊天修复与插件验收仅作历史依据。[验收记录](verification.zh.md)

**桌面开发与默认预览**　自 2026-12-23 起，在 `D:/AI_Project/zhixun-desktop` 的 `upgrade/desktop-web-rc2-20261222` 分支开发 DSH 0.3.0-rc.2。0.2.2-rc.5 位于 `D:/AI_Project_Dev/zhixun-desktop-legacy`，只供回滚和对照。

桌面默认入口 `DCE SUPER HARNESS` 以正常窗口运行新版 `preview.cmd --menu`。回车或 1 启动新版 Windows Desktop，2 需输入 RESET 确认后才备份并清空预览数据再启动，0 取消。仅显式要求跳过菜单时使用 `preview.cmd --direct`。回滚时先完整退出，再打开 `智询 0.2.2-rc.5 回滚与对照` 并选择 1。退出后打开默认快捷方式并按回车返回 RC2。两版的 `dist/dce-super-harness/preview/local-data` 各自独立。不会自动复制旧会话、设置或员工 Key。

D04、D02、P12 · F296　原应用包未重编。新启动器在相邻服务目录缺失时通过 Git 公共目录定位开发市场公钥和代码工作台项目，保留显式配置。仅变更桌面开发入口和基线，插件装配、宿主接口、员工安装和 Web 均未变。 [桌面切换验收](verification.zh.md)

[定制目录](README.zh.md)

[对齐方案](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/upgrade/desktop-web-rc2-20261222/docs/superpowers/plans/2026-12-22-zhixun-alignment.md)

**2026-12-22 的目标是保留备份时点的桌面功能，升级分支为 `upgrade/desktop-web-rc2-20261222`。** 本记录区分源码适配、自动化回归、现场验收和发布。未替换主分支、原工作区或员工安装。

## 比对和回退

| 比对对象 | 固定证据 |
| --- | --- |
| 旧桌面 | 原生 0.2.2-rc.5。仓库起点 `c824dee70`，本地 `backup/pre-web-rc2-20261222` 的 `2fcdad785` 另含冻结的工作区增量。公共办公源码单独备份 |
| Web | `release-0.0.1` 的 `c9d271c4c` 锁定 DSH `9c4c950c8`。与官方 `3c8592f54` 的根树都为 `9b84a48b023148cdd088045346d0829b2f43b9cd` |
| 纯桌面起点 | `641b09b2e` 同一根树。桌面保留 React 19.3.1，Web 保留 React 18 和 Chrome 86 适配。两端分别构建 |
| 迁移差异 | `git diff --stat 641b09b2e HEAD -- apps packages vendor` 查看新版上的定制。`git diff 2fcdad785 HEAD -- plugin-project` 在原机核对冻结的桌面插件。完整出处见[基线](baselines.json) |

本机留档 `zhixun-desktop-archives/pre-web-alignment-20261222-2147` 含各仓源码、未提交状态、预装归档和旧安装包。比对前按目录内 README 验证摘要。旧安装包 SHA256 为 `e956780c4ff5207320c90f043adce568ce35cce1c795527317ed43e57d42b895`。新版本使用独立数据目录。异常时停止候选实例，继续使用原客户端，保留候选日志。不得把新版数据目录直接交给旧版或自行恢复 Git 历史。

## 迁移范围和判据

- 旧版 [62 项台账](customization-ledger.yaml)和 652 条桌面路径保留原始归属。新版 [288 项底座](base-customizations.zh.md)、[161 项插件](plugin-capabilities.zh.md)、[80 项宿主](host-interfaces.zh.md)合计 529 条。`targetMoves` 说明迁移位置，`targetOnly` 标记新增项。路径核查只能证明实现位置存在。
- 企业登录、受管模型、默认值、MCP 重定向、个人设置、历史和工作区按员工隔离。验收须切换员工，检查未授权工具不能运行，模型与旧对话不可跨身份带入。错误退出后再打开，检查撤销与恢复。
- 原办公工具迁到 `tool-document`，核对 Word、Excel、PPT 三项专项技能和通用技能。使用合成材料检查成果卡、侧栏、另存、重开、损坏文件、只读与取消，核对原件摘要。数图移到原生工具注册表，先规范参数再走授权。测试拒绝混合批次、切换项目及保存后重开。
- 每个工作台单独安装、启动和卸载，再验联动。默认预装与开发增量分别核对。底座路径、测试、保留原因与撤销条件见[补丁登记](upstream-patches.yaml)。

## Windows 复核

本机 Node 24.24.0、pnpm 11.28.5。先准备锁文件对应的离线缓存、[预装包及摘要](../../apps/desktop/config/windows-packaging/pilot-inputs.json)、公共办公工程和各插件的构建产物。在升级目录用全新 PowerShell 运行。缺少依赖先核对缓存，禁止误用旧版 Electron。

```powershell
$env:ZHIXUN_OFFICE_SOURCE = 'D:\AI_Project\zhixun-plugin\plugins\zx-office'
$env:DSH_DESKTOP_PLUGIN_ROOT = Join-Path $PWD 'plugin-project'
node scripts/link-office.mjs
pnpm.cmd install --offline --frozen-lockfile
pnpm.cmd run build:artifacts
pnpm.cmd run build:desktop
pnpm.cmd run typecheck
node scripts/zhixun-alignment/verify-baselines.ts
node scripts/zhixun-alignment/verify-ledger.ts
node scripts/zhixun-alignment/verify-upstream.ts
node --test scripts/zhixun-alignment/tests/*.spec.ts
node --test apps/desktop/tests/*.test.mjs
node scripts/verify-workbench-lifecycle.mjs
node --import tsx scripts/zhixun-alignment/verify-bundles.mjs
```

运行 `pnpm.cmd run package:desktop:win:x64:pilot` 前须备齐 Electron 44.11.5、锁定的 Node 24.22.3、Python 离线包和 Windows 原生助手的 .NET SDK 与 NuGet 依赖。正式清单使用办公 0.21.8、容器 0.1.12。仅对登记的包名、版本和 SHA256 生成临时候选包，旧侧栏适配拆分后的 Session 接口，原归档保持不变。候选包仍需通过宿主兼容性检查。

## 两种集成预览

先准备技能管理 0.1.3 及离线依赖，在代码知识和数图工程执行 npm.cmd run pack:release。两种预览均含这两个工作台。默认预览沿用正式办公和容器版本，冻结预览另需办公 0.30.0 和容器 0.1.13 的原始归档。不要直接替换为公共仓库后续产物。两种清单各 8 个插件、13 个归档，布局、宿主导入和客户端入口检查通过。检查不覆盖渲染或实际调用。

```powershell
$folder = Join-Path $PWD 'apps/desktop/.desktop-build/integration-evidence'
try {
  $env:DSH_DESKTOP_PLUGINS_MANIFEST = Join-Path $folder 'preview-plugins.json'
  node scripts/zhixun-preview-manifest.mjs $env:DSH_DESKTOP_PLUGINS_MANIFEST
  node --import tsx scripts/zhixun-alignment/verify-bundles.mjs --integrated
  $env:DSH_DESKTOP_PLUGINS_MANIFEST = Join-Path $folder 'frozen-plugins.json'
  node scripts/zhixun-preview-manifest.mjs $env:DSH_DESKTOP_PLUGINS_MANIFEST --frozen
  node --import tsx scripts/zhixun-alignment/verify-bundles.mjs --integrated --frozen
} finally {
  Remove-Item Env:DSH_DESKTOP_PLUGINS_MANIFEST -ErrorAction SilentlyContinue
}
```

## 宿主与浏览器回归

- 在本目录执行 `pnpm.cmd exec vitest run --retry 0 --config vitest.e2e.config.ts apps/cli/tests/web-agent-presets.e2e.ts`。55 项通过。覆盖企业标准模式、品牌提示、受管模型选择、新会话、切换和宿主重启。无真实模型调用。桌面使用自带的 remote-config 依赖。测试按系统区分 PowerShell 和 Bash，使用合成值检查搜索路由注册。
- 执行 `pnpm.cmd run build:web`，在已有浏览器环境指定 `DSH_PLAYWRIGHT_EXECUTABLE_PATH` 并设 `DSH_SNAPSHOT=replay`，运行 `pnpm.cmd exec vitest run --config vitest.web.config.ts apps/web/tests/enterprise-workspace-migration.e2e.ts`。本机 Chromium 1217 缓存的两个旧目录迁移场景通过。该浏览器运行的是桌面仓库中的测试前端。
- 从治理工作台执行 `npm.cmd run pack:offline`、`npm.cmd run verify:pilot`，或从业务本体执行 `npm.cmd run pack:release`、`npm.cmd run pilot`。分别把输出目录中的 plugins.json 设为 `DSH_DESKTOP_PLUGINS_MANIFEST`，在仓库根目录执行 `node --import tsx scripts/zhixun-alignment/verify-bundles.mjs --workbench=zx-governance` 或将参数换成 `--workbench=zx-data-workbench`。两种清单各 7 个插件、11 个归档，布局、宿主导入和客户端入口检查通过。退出终端后再运行默认预装检查。

### 桌面插件真实启动复核

2026-12-23 在 Windows 本机使用 Chromium 1217 和隔离测试身份，加载桌面品牌标记、桌面配置和清单中的实际插件包。开启受管技能库，保留固定标准模式，禁止从浏览器连接外部站点。只要有一个已选择插件未激活，测试就失败。此项使用临时宿主、回放模式和合成数据，不需要员工密钥。

先执行 `pnpm.cmd run build:web`，将 `DSH_PLAYWRIGHT_EXECUTABLE_PATH` 指向本机已安装的 Chromium。给上面的 `verify-bundles.mjs` 命令加 `--browser` 即可分别复核。运行默认清单时清空 `DSH_DESKTOP_PLUGINS_MANIFEST`，集成预览、冻结开发和单工作台则保留各自的清单及参数。用例见[浏览器测试](../../apps/web/tests/zhixun-pilot.e2e.ts)。

- 首轮检查发现原始记忆插件以旧属性读取根上下文。候选组装改用新版 Cordis 的 `Context.root` 符号，主插件及三个配套服务一起通过启动检查。未修改原包。
- 默认预装、集成、冻结开发、治理和业务本体五种清单均验证了首个会话创建、五个办公场景的示例填入与取消、唤起材料选择器后取消、写入合成个人偏好、个人工作台返回以及文档工作台首页打开。集成与冻结开发另验数图和代码知识切换。
- 治理清单测试打开和返回。并行运行时一次首会话等待超过 15 秒，单独复测两次通过。单独为包含全部插件的首次加载设置 45 秒上限，保留失败断言。业务本体此前内嵌旧 React DOM，导致入口消失。改用宿主 React 和 React DOM 后加载六表样本并返回成功。
- 浏览器模拟测试保留桌面部署的预设限制。旧测试默认预设会清除固定模式，导致会话请求未启用的插件管理服务。此项修正位于测试环境，生产模式未放开安装权限。

### 办公编辑器与异常恢复

- 两种办公包均按原始 SHA256 校验，在隔离目录按[候选组装逻辑](../../apps/desktop/scripts/pilot-candidate-office.ts)生成衍生包。文本结构变化则停止组装。公共插件发布兼容版本后，先复验再撤销相应转换。
- 预装 0.21.8 只支持内置引擎。未设置 `DSH_OFFICE_ELECTRON` 时，浏览器测试核对缺少桌面引擎的 503 提示、新建不可用及刷新后再次请求。修复前查询结束即启用新建，现要求引擎就绪。内嵌引擎成功路径仍需在打包后的客户端验证。
- 冻结开发 0.30.0 使用上文的冻结清单。仅在隔离测试进程将 `DSH_OFFICE_ELECTRON` 设为本机预览 Electron 可执行文件的绝对路径，执行 `node --import tsx scripts/zhixun-alignment/verify-bundles.mjs --integrated --frozen --browser`。测试结束清除该变量。可选 `ZHIXUN_PILOT_SCREENSHOTS` 指向本机证据目录。宿主配置与回放数据不变，只允许测试站点和由这次启动返回的编辑器回环地址。
- 实测 Windows、Chromium 1217 和预览引擎 Electron 44.7.0。首次查询空历史和模型目录成功，Word 新建并输入合成草稿，Excel 新建后显示表格画布，PPT 新建后显示备注输入框，均可返回。核对 1200 × 760 深色和 1440 × 900 浅色下的会话及办公首页。未保存文件，未调用真实模型。未测 Office 应用打开、系统剪贴板跨应用粘贴或目标 Electron 44.11.5。
- 新版模型目录从 `modelController.catalog()` 读取。仅首次历史查找的目录缺失视为空值，权限和其他错误继续上报。Electron 44 的剪贴板异步接口用于两种办公包，图片、HTML 和演示对象标记用内存剪贴板回归。

### 工作台单独运行

原先五份完整清单的预览包含其他业务工作台。2026-12-23 补充单独运行检查。在前文对应的清单上运行 `verify-bundles.mjs --browser`，保留表内参数。脚本先核对来源清单，再于解包前只选侧栏、抽屉和目标工作台。每次启动临时宿主，代码知识只读合成项目，治理不使用企业连接。数图额外包含一个离线图表示例资源包。没有选中目标、指定未知名称或缺少名称均须失败。

| 来源清单 | 附加参数 | Windows 本机 Chromium 检查 |
| --- | --- | --- |
| 集成 | `--integrated --alone=zx-visual-workbench` | 从欢迎页制作看板，选择纵版内置布局并另存个人模板 |
| 集成 | `--integrated --alone=zx-code-workbench` | 两个 TypeScript 文件创建索引、验证并启用。退出再进入后仓库显示两个文件 |
| 冻结开发 | `--integrated --frozen --alone=zx-office` | 使用上文的预览引擎，读取空历史、模型目录，三种编辑器新建和返回，Word 写入合成草稿 |
| 治理 | `--workbench=zx-governance --alone=zx-governance` | 公开制度演练分出 8 条，完成 10 次复核操作。查询命中第二十六条，无关问题拒答。模拟点选只验流程，不计答案质量 |
| 业务本体 | `--workbench=zx-data-workbench --alone=zx-data-workbench` | 离线演示加载 6 张表并返回会话，企业 QwenPaw-Data 服务另验 |

以上覆盖独立激活与列出的本机操作。尚需在安装版复核重启、升级、撤权、卸载重装、数据留存和无公网条件下的完整业务流程，见工作台生命周期 `docs/zhixun-workbench-lifecycle.md`。

## 2026-12-23 Windows x64 候选包

本次按 D03 复核冻结时的 8 个插件、13 个归档，含办公 0.30.0 和工作台容器 0.1.13。保留正式预装清单和旧安装。DSH 底座为 0.3.0-rc.2，员工界面产品号仍为 0.1.0。公共办公工程在冻结点之后的改动不在本包内。

本机使用 Electron 44.11.5、内置 Node 24.22.3、pypdf 6.21.4、.NET SDK 10.0.405 和 VS 2022 Build Tools。按锁文件摘要及已有包补齐离线索引，复用本机缓存。原生助手编译、文档往返读写和运行时依赖安装通过。

对本次生成的运行时锁文件执行 `pnpm peers check`，技能管理、记忆、侧栏、代码知识、办公和数图共涉及 19 个 DSH 包版本范围不符，另有 React 和 React DOM 两个缺失提示。保留原始声明。逐个核对宿主提供的模块、工作台独立加载和实际操作后再决定发布。此次只更新装配证据，底座开关、插件能力与宿主接口三张清单无行为变更。

未签名 Windows x64 试点包为 500,233,999 字节，SHA256 为 `f017cff31a0fbe00059feb20e75098d8098722d2c8042b197e16765a8114098a`。构建来源 `a8c556fc6`。交付文件与四次隔离预览的摘要一致。打包后离线安装和移除测试插件、加载办公技能、DOCX、XLSX、PPTX 转 PDF、图片渲染及重算通过。

从该包解压运行，Windows 文件版本为 0.3.0-rc.2。用预览专用“跳过”进入，核对侧栏及个人工作台、数图示例看板、代码知识选仓页、记忆管理、插件和技能页，打开空白 Word 并确认编辑工具栏与可编辑区域。分别在通用设置选择启动页，完整退出后复测。“上次的会话”恢复相同会话及未发送的合成草稿，“欢迎页”进入新会话且未带入草稿。未向模型发送内容。

隔离环境未配置员工验证服务，企业插件目录为空。未测试旧安装覆盖、真实用户数据迁移、完整升级回退或企业目录下发。保留原快捷方式和原数据。

## 2026-12-23 F098 外连归因与 F295 关闭远程配置

以 7c3bacd49 的 Windows 隔离预览为对照。F098 设置 `DSH_TELEMETRY_DISABLED=1`，宿主仍会按默认配置加载 [remote-config](../../apps/desktop-host/cordis.patch.yml)。它在读取缓存后发起 GET，成功后每约 20 分钟刷新，失败依次约 2、5、10、20、30 分钟重试，间隔浮动 10%。请求与遥测开关独立。

| 场景 | 可核对的证据 |
| --- | --- |
| 旧包诊断副本 | 在临时解压副本记录同一 Host 进程的请求、域名解析和连接。`@deepseek-ai/dsh-remote-config/lib/index.js` 第 91、329 行发起 `GET https://harness.deepseek.com/api/v0/config`。解析命中原观察地址 `198.18.0.86:443`。这是本机代理映射，不能作为固定封禁地址。实际缓存返回建议通道 stable、自动启用实验插件 false |
| 请求范围 | [请求实现](../../packages/boot/remote-config/src/request.ts) 未附带会话、文件或请求正文。固定端点可能带匿名安装标识和账号 ID 的 SHA-256 摘要，取决于身份是否可读。模拟测试覆盖有无账号两种情况。未记录实际标识值，不能断言该次发送了哪些标识 |
| 同缓存对照 | 保留原来的有效配置缓存。在诊断副本换入智询试点补丁后，设置、会话模式已加载，remoteConfig 未注册，未观察到新的公网配置请求，缓存写入时间未变。无服务即无本模块的刷新和重试任务 |
| 成品冷启动 | 首次窗口约 38 秒时正常退出，原因未确认。该轮未计入完整时长。另用空目录、原封装启动，观察 149.94 秒，进程树 TCP 采样 1260 次，未见非回环连接，未生成远程配置缓存 |
| 成品带缓存重启 | 只复用上述公开配置响应，观察 55.01 秒，采样 467 次，未见非回环连接。旧缓存内容及写入时间不变。两次均显示智询窗口且正常退出 |

F295 在[智询配置](../../apps/desktop/resources/desktop-pilot.patch.yml)中明确停用该项，作用于加载此补丁的智询桌面。保留上游组件、已授权模型、企业更新与插件的独立配置。插件能力和宿主公开接口未变。未修改独立网页仓。范围为隔离启动，未覆盖用户主动操作、所有协议和任意时间的联网情况。首次 108 秒的历史采样未逐连接留存域名，不能追认每次观察的来源。

复验时在专用空目录启动，另以旧配置缓存重启。将 `ZHIXUN_DESKTOP_TEST_RESOURCES` 指向运行中成品的 resources，执行 `node --test apps/desktop/tests/desktop-pilot.node.test.mjs`，确认源码与成品的停用项唯一且与 Host 合并后仍停用。按安装包进程树独立核对实际连接，检查缓存未生成或未改写。Windows 未签名包 SHA256 为 `3774afdad3284d4387406e8407718c8271e9369e8e5031f98d384e1ef245c420`。36 项成品脚本、372 项相关测试、2 项企业桌面模式测试和 8 个冻结插件组合启动通过。以本节替代下文 F098 待查状态。未正式发布。

## 2026-12-23 桌面专项复验（历史记录）

以 e11ebf33a 为比较点。Windows x64 未签名独立预览使用 DSH 0.3.0-rc.2、产品 0.1.0 和冻结办公 0.30.0。安装包 SHA256 为 `d143a8d0475e387e8b78c201be757acc5047bafd447f9f932ace4b39a56a30e3`。桌面仓内嵌界面参与宿主测试。独立网页端、公共插件源码及现用数据不变。未发布。

原来仅定位到源码的 17 条均已执行。下列结果按实际层次记录，不换算为整机通过率。新增 F293、F294、K163、K164 后共 538 条，桌面和公共办公 474 条，其他 64 条仅保留归属。本机 acceptance-17/index.html 汇总本轮和上轮证据。

| 编号 | 场景 | 实测结果与边界 |
| --- | --- | --- |
| F093 | 离线技能目录 | 隔离试点重复初始化后合成文件仍在。成品 CLI 另行列出并加载预装办公技能。 |
| F096 | 用户字体路径 | 用有效绝对路径、缺失和相对路径启动配置。只保留有效路径，其余清除旧值。 |
| F098 | 遥测开关与外连 | 试点将 0 改为 1，宿主实读为 1。两次采样均见非回环 TCP，目的服务和用途待查。 |
| F101 | 受管包管理器 | 运行宿主入口并隔离启动通信，受管模式不注入包管理器，普通模式注入。成品 CLI 拒绝员工自行安装。 |
| F133 | 开发工具入口 | Windows 成品窗口无菜单。发送 F12 可打开开发工具，符合保留快捷键的现行规则，不能当作权限封锁。 |
| F135 | 故障恢复 | 向试点主进程启动测试注入预加载失败。只提供退出、重启、获取诊断报告，未提供停用插件。 |
| F166 | 消息轮尾操作 | 实际渲染聊天组件，复核生成中、停止和完成时的动作。未调用在线模型。 |
| F198 | 媒体异常 | 模拟 MiMo 服务，验证文件异常、不支持的类型和 24 MiB 边界，无效输入不发送。 |
| F199 | 子任务权限 | 进程内嵌套运行子任务，检查父级工具范围、身份继承和越权拒绝。 |
| F210 | 安装与保留数据 | 编译运行实际 NSIS 路径与保留函数。默认 D 盘，新目录放行，C 盘、占用、拒写均被拦截，合成 local-data 保留。未做系统注册卸载。 |
| F247 | 编译产物溯源 | 内存编译旧源码，14 组共 56 件仅忽略换行后全部吻合。RC2 重编后 20 件相同、36 件变化，28 个映射已核对。 |
| F250 | 图表与许可 | 两套图表在深浅主题、720 和 1280 宽度离线渲染，未溢出、无网络请求。核对经典版 MIT 和紧凑版引用来源 Apache-2.0。 |
| F251 | 快照输入 | 实际快照读取器读出当前桌面树的 3 个会话文件和 1 个网页测试夹具，逐个匹配干净底座。未恢复历史文件。 |
| F252 | 文档与调试入口 | 修正调试入口及索引引用。58 份文件的 1372 个本地目标按工作区实际映射核对，未发现缺失，不含外链可用性。 |
| K104 | 办公构建目标 | 调用共享构建入口，默认 Windows，Linux 需显式选择。无效、重叠路径及参数与环境冲突均拒绝。未构建网页产品。 |
| H015 | 文件会话回访 | 共享办公实现按指定会话回访非最近文件，拒绝过期绑定、撤权和伪造路径。未以此代替冻结版界面回访。 |
| H039 | 身份切换与退出 | 复现 B 可读取 A 草稿。0.1.5 隔离身份，切换与退出取消旧请求，缺身份拒绝并返回 403。6 项测试及单装、组合宿主通过。 |

F098 首轮约 108 秒、291 次采样，9 次非回环观察。复测 32 秒、310 次采样，带禁用标记的宿主对一个代理映射地址的 443 端口出现 45 次已连接观察。观察次数不能换算为请求数。要在隔离网络按进程关联域名、服务与触发功能，再决定放行或修复。现有证据不能确认遥测外发，也不能认定无外连。

- D03、F293、K162、K163 核对 8 个冻结插件、13 个归档。仅核准候选副本重绑宿主、React 与嵌套归档，保留源摘要和原 peer 声明。末次组装对应的锁文件运行 `pnpm peers check` 无冲突。实启首页图标摘要与桌面一致，表格、演示页标题分别为智询表格、智询演示，文字页仍为文件名。两次隔离启动退出，成品资源 35 项通过。
- P03、K164 的 zx-context 0.90.3 通过 90 项共享测试，离线打包后 8 个词典逐一解析到正确说明。上一轮关联 16 行的同一清单缺陷关闭。未逐项操作全部偏好。P14、H039 的 zx-data-workbench 0.1.5 为隔离样品。两者均未加入预装。办公、代码、数图、隔离样品单装及组合宿主用合成数据复测。
- U04、F294 的办公构建清理在成品完成后加固。核对标记身份、时间、大小和至多 1 MiB 文件的内容摘要。等长替换时保留。该脚本只影响构建机，未重打安装包。
- 5 项类型检查通过。99 个测试文件通过 3005 项，跳过 8 项，另选 241 项通过，两组不相加。扩展检查中 Windows 创建符号链接遇到 EPERM，该文件未计入 99 个文件。WSL 运行同一快照读取实现，文件、字节、空目录和链接四项通过。Windows 链接权限、整机安装迁移与回退、企业网络与真实账号、办公文件完整链路待验。只读全工作区基线检查仍受独立网页仓分支不符限制。

## 2026-12-23 桌面逐项验收（上一轮，结果保留供比较）

本轮以独立 Windows x64 预览为准。修订候选包 569,535,811 字节，SHA256 为 `f42fc285a104285dd24358b39e6ec91ffaa3bbc786e76b771388c4257c22b4b3`，取代上节初版作为复验对象。底座 0.3.0-rc.2，智询产品号 0.1.0，冻结办公 0.30.0。未签名、未安装、未发布。旧版安装和用户目录保持原状。

62 个主项中，47 项属于桌面，9 项 Web 和 6 项服务端只列归属。原 529 条明细保留，新增 5 条。按本轮主要证据归类，桌面及公共办公 470 条包括界面 65、宿主 52、文件 11、选装实测 20、自动检查 121、包内核对 168、仅源码定位 17、选装异常关联 16。另 64 条 Web、跨端和服务端明细不在范围。每条可能有未测分支。主项与明细多对多，不按行数计算通过率。逐项结果和截图保存在本机验收目录 `audit/index.html`，未提交原始日志。

| 编号 | 发现与修订 | 实测边界 |
| --- | --- | --- |
| A01、P07、D03 · K162 | 冻结归档首页内嵌旧图。仅在核准摘要的候选副本替换为桌面 icon.png，找不到唯一绑定就停止 | 深色 1280×822 和浅色 946×693 两次读取实际图片，与桌面资源 SHA256 相同。新建空白文字、表格和演示并返回，三者均阻止 HTTP、HTTPS 普通点击及辅助点击，保留页内锚点。表格与演示内部标题仍含 GenOffice，当前可见正文与按钮提示未见该词 |
| A11 · F289、F290 | 通用设置的个性化推荐与会话导入漏标说明，补齐受管样式标记 | 试点不再显示两处旧品牌说明，推荐详情、导入按钮与 DeepSeek 来源保留。另查五个设置分区、字体展开、六种风格和九项偏好。隐藏说明不改变权限 |
| B01、B02、D03 · F291、F292 | 旧装配条件只识别 integrated-preview，冻结预览遗漏读取器和字体。两种未签名预览现共用资源选择，标准版保持原条件 | 使用实际解压的读取器、PDF.js、局部修改工具和字体核对，合成输入覆盖 DOCX、XLSX、PPTX、PDF、CSV、TXT 与错误输入。只对支持的格式验证局部修改 |
| P03 · K010、K024–K037、H025 | 选装上下文插件只声明 README.md，七个非中文词典引用的说明不在文件清单。共享测试 89 项通过，packageMeta.spec.ts 第 47 行失败 | 16 条关联同一个未解决问题。该插件未预装。应先核对各语言说明内容与实际归档，未放宽测试或引入旧宣传材料 |

25 组底座变更覆盖 446 条路径。93 个测试文件中 2,710 项通过，7 项跳过，5 项类型检查通过。最终包的桌面脚本 35 项通过、无跳过。8 个插件的清单及 4 个关键脚本在装配前后逐一比对摘要。单独核对 69 个试点配置字段、记忆覆盖值与侧栏默认值。归档核对不证明运行时授权、联网行为或老用户偏好。原侧栏源码测试需映射已拆分的 Session 接口，候选包验证实际装配适配。没有新增或更改宿主接口，调用限制仍按[接口清单](host-interfaces.zh.md)复验。

复跑桌面脚本时，将 `ZHIXUN_OFFICE_TEST_RESOURCES` 指向从目标包启动的应用 resources，`ZHIXUN_OFFICE_TEST_SAMPLE_PDF` 指向符合测试断言的合成 PDF，`DSH_DESKTOP_OFFICE_FONT_ARCHIVE` 指向已核验的字体归档。运行 `node --test apps/desktop/tests/*.test.mjs`，核对失败和跳过数。测试版快捷方式用独立数据目录启动并退出成功。上节重启与草稿复验属于初版。正式安装、升级回退、旧档迁移、真实员工身份、内网模型、企业市场、办公应用互通和依赖声明差异仍待验收。未改动 Web 端或公共插件源码。

只读核对桌面升级原树与快照通过。全工作区 verify-baselines.ts 在 Web 当前分支 feat/office-history-web 与要求的 release-0.0.1 不一致时停止。本轮未切换分支、未执行 Web 测试，也未调整基线。

## 前序验收记录

新版构建 8 项、类型检查 5 项通过。91 个测试文件中 2,697 项通过、7 项跳过。25 组底座补丁覆盖 442 条路径。桌面脚本 31 项通过、3 项跳过。办公和容器的离线安装、重装、会话隔离与旧数据保留通过。默认预装 6 个插件、10 个归档的摘要与布局通过，宿主导入和客户端入口可解析。

Windows 本机 Web 锁定源码复核、575 项测试、类型检查和构建通过。桌面构建通过，插件测试见各自 README。测试套件有交叉，不累计为功能覆盖率。Windows 安装后的整机验收、现场登录、真实办公应用打开、安装版深浅主题与窗口宽度、内网模型以及真实浏览器连接 Linux 后端仍待验收。按[双端用例](parity-cases.zh.md)分别留证后才可判断功能等价。未发布。
