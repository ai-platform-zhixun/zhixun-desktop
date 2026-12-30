# AGENTS.md

## 桌面开发基线

自 2026-12-23 起，桌面唯一开发基线为 DSH 0.3.0-rc.2，工程 `D:/AI_Project/zhixun-desktop`，分支 `upgrade/desktop-web-rc2-20261222`。所有桌面功能、修复、测试、打包、验收和主台账更新从这里开始。进入后先核对 git rev-parse --show-toplevel、git branch --show-current 与 package.json 的版本。旧工程 `D:/AI_Project_Dev/zhixun-desktop-legacy` 仅供回滚、比较和既有台账镜像核对，禁止在旧线继续开发、用其打包或覆盖旧预览及用户数据。保留并行改动。自 2026-12-24 起 RC2 为主检出，旧版为关联工作树。移动前先核对 git worktree list，保留公共 .git、两版预览数据和独立依赖。

桌面默认入口 `DCE SUPER HARNESS` 以正常窗口运行新版 `preview.cmd --menu`。回车或 1 启动新版 Windows Desktop，2 需输入 RESET 确认后才备份并清空预览数据再启动，0 取消。仅显式要求跳过菜单时使用 `preview.cmd --direct`。桌面只保留这一个智询桌面预览快捷方式，不创建旧版快捷方式。如需回滚对照，先退出当前预览，再手动运行旧版目录内的 `preview.cmd`。两版分别使用各自 `dist/dce-super-harness/preview/local-data`，不自动搬迁、清空或共用。候选包在独立目录验收并核实 SHA256 后，才可更新新版 `dist/dce-super-harness/DCE SUPER HARNESS.exe`。核对 F296 的开发服务定位、F158 的两种启动选项和实际进程版本，退出后复核临时目录释放。开发基线切换不改变 GitHub 默认分支、员工安装或生产版本。

桌面 P05 自 2026-12-24 退役。所有新版、预览、办公版、市场及后续升级禁止安装 dsh-mnemon、两种来源和默认三层策略，不构建或恢复其提示适配。保留用户已有数据和历史会话。复核 F297、K183、H077、H085，运行 `node --import tsx scripts/zhixun-alignment/verify-mnemon.mjs`，成品验收设置 ZHIXUN_DESKTOP_TEST_RESOURCES 指向 resources 后再运行。检查新配置与原有配置的入口、聊天和重启。详见[升级前复核](docs/zhixun-alignment/upgrade-runbook.zh.md)。

本机配套目录仍在 `D:/AI_Project`。先读 `D:/AI_Project/AGENTS.md`，GitHub 仅使用 Phil-Ko。公共办公源码在 `D:/AI_Project/zhixun-plugin/plugins/zx-office`，PowerShell 先设 `$env:ZHIXUN_OFFICE_SOURCE='D:/AI_Project/zhixun-plugin/plugins/zx-office'` 再运行 `node scripts/link-office.mjs`。服务端仍为 `D:/AI_Project/zhixun-server`。两份台账共存时从新版执行 `node scripts/zhixun-alignment/verify-ledger.ts --compare D:/AI_Project_Dev/zhixun-desktop-legacy`。

智询客户端和插件所有新建、修改的页面均不放常驻说明、操作教程、重复副标题、身份摘要或解释性占位示例。用简短的字段名、选项名和动作表达用途。保留用户内容、当前值、必要状态、错误与恢复操作，以及授权和危险操作确认。验收时检查主界面、展开项和弹窗，深浅主题、宽窄窗口均须核对。

业务本体工作台（`plugin-project/zx-data-workbench`）采用 QwenPaw-Data 服务端部署，独立选装客户端封装官方对话和 DataBridge 应用。先在原版验证数据接入、建模、图谱和持续纠正，再用相同任务验证智询。优先沿用上游界面、工具、身份委托和测试，按实测缺口适配。不把员工 Key 传给上游，不把旧开发包样本试算当成原版验收。 专家发布的业务知识供主会话和工作台分别使用。主会话由宿主接入受管问数工具，无需安装本台。插件内使用上游原生对话，不注册 MCP。两入口分别授权和验收。

智询客户端及插件按任务规模精简研发流程。仅在用户明确要求时使用 Superpowers。执行者独立查证并写全方案，自行确定场景、优先级、交互细节、技术路径和验收指标。只请用户决策尚未明确的目标、重大范围、资源或授权边界，附推荐与取舍，已确认方向不重复询问。新产品、新工作台和重大功能先查员工场景与现状证据，编写或更新产品需求文档，明确范围、输入、预期结果、禁止行为、失败恢复和可测标准，参见[Word 工作台需求](plugin-project/zx-office/docs/word/WORD-PRD.md)。需求评审后比较交互与技术方案，设计评审后写实施计划并按授权执行。可测试行为先写失败用例，再实现、回归、审查和业务验收，最后备份、清理。需求变化只重审受影响部分。优化补差异，缺陷查根因并回归，文案间距微调直接验证，研究结论单列。

独立升级分支的原树、定制范围和验收状态见[升级记录](docs/zhixun-alignment/desktop-rc2.zh.md)。变更 apps、packages 或 vendor 时，在 [upstream-patches.yaml](docs/zhixun-alignment/upstream-patches.yaml) 同步具体路径、撤销条件与可执行测试。历史路径迁移登记在台账 targetMoves，新版独有编号登记在 targetOnly。组装前核对预装输入的 SHA256，运行 `node --import tsx scripts/zhixun-alignment/verify-bundles.mjs`。候选包不得写入原版目录或员工数据。涉及预装插件、工作台入口或受管技能时，按升级记录为对应清单运行带 `--browser` 的验证，检查首个会话及全部插件激活。工作台改动先在对应清单上添加 `--alone=插件名`，确认只解包侧栏、抽屉和目标工作台，业务操作通过后再去掉该参数复测联动。办公 0.21.8 验证缺少嵌入引擎时的提示、禁用及刷新。冻结开发 0.30.0 另用隔离的 DSH_OFFICE_ELECTRON 验收三种编辑器，预览进程退出后清除覆盖。Windows 整机、真实模型和生产环境分别验收。

桌面候选包按[逐项验收记录](docs/zhixun-alignment/desktop-rc2.zh.md)核对装配前后摘要、实际图标及独立预览。使用最终包的 resources、合成 PDF 和核准字体归档设置 ZHIXUN_OFFICE_TEST_RESOURCES、ZHIXUN_OFFICE_TEST_SAMPLE_PDF、DSH_DESKTOP_OFFICE_FONT_ARCHIVE，执行 node --test apps/desktop/tests/*.test.mjs。分别报告失败、跳过和仅源码核对的项目。

RC2 桌面复验对照 F293、K163 检查最终运行时锁文件的 `pnpm peers check`、成品图标和三个编辑器标题。P03 逐种语言从实际归档读取说明，H039 测试切换身份和退出取消。F098、F295 分开复验遥测、远程配置和实际外连。将 ZHIXUN_DESKTOP_TEST_RESOURCES 指向成品 resources 运行桌面脚本，核对 remote-config.disabled=true。冷启动及带旧缓存重启时检查 Host 服务、DNS 与非回环连接，未观测到流量不推定全部功能离线。F210 分开记录函数验收和系统级卸载。

每次开发先查统一台账，交付时同步三张中英文清单的实现方式、升级继承方式和自动化验证方式。按开关、屏蔽入口、调用限制、底座修改、插件和宿主接口逐项记录条件与取值、源码路径和定位词、迁移或退出依据、可执行检查及行为断言。缺用例须标明待测场景。源码定位、测试通过、整机验收与发布分别记录。无影响的清单说明依据。

按 catalog.highWater 分配新号，保留退役号。跨分支先按来源和定位词查 catalog.migrations，禁止全局改号。同步主项 details、明细反向引用、版本、升级路径及验收记录。桌面仓根目录运行 node scripts/zhixun-alignment/catalog.ts 和 node --test scripts/zhixun-alignment/tests/catalog.spec.ts。两份桌面检出共存时用 catalog.ts --compare 加另一份根目录核对，RC2 检出另运行 node scripts/zhixun-alignment/verify-ledger.ts。检查失败或证据缺失时标明差异，不得宣称通过。

每次开发按[定制维护约定](docs/zhixun-alignment/maintenance.zh.md)查编号并同步[台账](docs/zhixun-alignment/customization-ledger.yaml)、功能索引、[底座定制清单](docs/zhixun-alignment/base-customizations.zh.md)、[插件能力清单](docs/zhixun-alignment/plugin-capabilities.zh.md)和[宿主接口清单](docs/zhixun-alignment/host-interfaces.zh.md)、模块文档与验收证据。每个开关、屏蔽入口、权限限制及行为修改分别登记条件、取值、源码和复验。双向关联编号，核对插件单装、宿主调用及退出，按维护约定运行只读核查。未受影响的清单说明依据。无行为变化写明原因，删除保留去向。此检出为默认桌面开发线。每轮运行 node --test scripts/zhixun-alignment/tests/*.spec.ts 和 scripts/zhixun-alignment 下的 verify-baselines.ts、verify-ledger.ts、verify-upstream.ts。原工作区与用户数据保留作比较。每次功能交付执行[设计同步验收](README.zhixun.md#功能交付验收)。按工作台分别核对现行设计、代码与实测，交付前运行 `node scripts/check-design-sync.ts --base` 加本轮变更前的提交号。缺少对应设计或未解释差异时不得标记完成。涉及服务端的行为同步核对两仓。

本目录对应 GitHub `ai-platform-zhixun/zhixun-desktop`。智询服务端在 `D:/AI_Project/zhixun-server` 维护。提交前检查暂存内容，保留源码和构建输入，凭据、ACL 恢复记录及生成制品留在本地。

所有设计与页面实现先读 `huashu-design` 和 `unslop`。新页面或重做信息结构时，前者主导方向、原型和层级，后者复核可读性与交互。优化现有页面时，后者主导，前者复核层级、版式与细节。沿用现有设计系统，交付前在实际客户端或预览入口核对受影响的界面状态。

`zhixun-desktop` 是智询 Windows 客户端的开发与交付工作区，入口见 [README.zhixun.md](README.zhixun.md)。桌面快捷方式指向本仓库根目录的 [preview.cmd](preview.cmd)。预装插件和后续插件工程放在 `plugin-project/`，各有自己的 `package.json`、`cordis.patch.yml`、`src/`、`scripts/build.mjs` 和 `README.md`。运行入口和资源从 `src/` 编译到 `dist/`，归档输出到 `release/`。Windows 安装包从当前预装清单装配并按实际 SHA256 验收。调试、预览、制品和凭据留在本地工作区。

预装插件的 `release/` 存放[当前 Windows 预装清单](apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json)引用的插件包和依赖包。更新清单后，用 `python scripts/verify-offline-archives.py --desktop --layout` 校验保留的包，并清理已无本地引用的历史包。

智询插件对员工显示 `vX.Y.Z`，npm 清单和制品名使用 `X.Y.Z`。从旧的带构建后缀版本升级时递增补丁版本并重新构建归档，历史制品保留原始版本身份。

智询正式版预装智询侧栏、智询市场、智询技能中心、工作台抽屉和文档工作台。个人工作台随抽屉交付。智询上下文和数图工作台由员工选装。首批内置插件从 `v0.1.0` 起编号，通过更高版本的客户端安装包从旧预览版本迁移。

本工作区创建的临时目录用完后须清除。验收脚本须在 `finally` 中关闭并等待本轮启动的进程，核对脚本创建的临时目录的绝对路径，再清除目录。需要保留的验收记录先转存到本地构建工作区。

智询 Windows 客户端及预装插件的端到端验收以最终交付的程序为准。从桌面快捷方式启动 `dist/dce-super-harness/` 中的正式安装包，或在该安装包安装后的客户端中验收。发现问题时修改本仓库的源码或正式装配配置，重新生成交付物并验收，核对验收与交付的安装包 SHA256 一致。

并行组装 Windows 候选包时，通过 `DSH_DESKTOP_TARGET_BUILD_DIR` 指定本轮独立的绝对构建目录，可继续共用离线缓存。用 `DSH_DESKTOP_PLUGINS_MANIFEST` 指定本轮验收清单快照，避免构建期间其他任务修改工作区清单。

F304、F305 · Windows 默认开发预览只用综合验收包。单工作台或标准 pilot 构建默认保存到目标目录的 unsigned-artifacts，不指定快捷方式所在目录作为交付目录。用根目录 pnpm.cmd run package:desktop:win:x64:pilot 自动生成双概览与九维的综合候选。显式设置 DSH_DESKTOP_PLUGINS_MANIFEST 时保留单项构建，原标准包改用 package:desktop:win:x64:pilot:standard。见 docs/zhixun-alignment/portrait-pack.zh.md，按 docs/zhixun-alignment/windows-development.zh.md 核对工作台版本、Word 首页无聊天框、智询标识及人力画像入口后再替换。

P15 · 人力画像桌面交付需同步核对共享插件、预装清单、成品和数据入口。在打包和候选验收时核对版本、归档及组件摘要。默认启动不得依赖当前开发源码版本或构建清单，不得因开发版本前移阻断已验收的桌面包。保留共享库路径、文件有效性和重置前的数据保护检查。独立入口和默认综合预览均使用共享插件 data/engine，data/monthly 仅供显式兼容测试。不得把个人资料、照片或数据库提交 Git 或打入综合包。修改人力插件或数据口径后，从 preview.cmd --menu 选 1 核实实际插件版本、单位和部门人数、核编与在岗及职级，记录候选和默认程序摘要。运行 node --import tsx --test scripts/zhixun-alignment/tests/preview-entry.spec.ts scripts/zhixun-alignment/tests/preview-hr.spec.ts scripts/zhixun-alignment/tests/package-windows-preview.spec.ts。仅完成独立预览时明确写出默认桌面尚未更新。获得主分支合并授权后分别核对两个仓库的远端 main 和提交祖先关系。

U04、F317 · P15 整机验收后的 `--accept` 会复核 GitHub 主线源码和候选摘要，再回收旧验证包、编译产物和可核实的回滚备份。未存档、离线、明确引用、包内含本地数据或占用时保留相应产物。见[安装包保留规则](docs/pilot-installer-retention.md)。

替换默认预览包前，以该安装包在独立数据目录核对「通用设置 → 启动时打开的页面」，验证「欢迎页」及「上次的会话」在完整退出后各自生效。使用独立检出打包时，核对它已包含工作区启动页设置及 `PreferenceRow`。发布只替换快捷方式读取的安装包，运行中的预览与数据继续由当前实例管理。

工作台抽屉与个人工作台在 `plugin-project/dsh-worktable/01_content/` 开发，由默认 Windows 预装清单装配到智询安装包。进入任一工作台（包括切换、重进、快捷入口和成果卡）时，主页面工作区从首帧隐藏，用户手动展开只对当前工作台生效，返回主聊恢复原状态。保留工作台自己的导航和助手。新增工作台同步维护抽屉目录和 `packages/client/ui-layout/src/client/stores.ts` 中的直达入口，桌面验收用 `--integrated --workbenches --drawer --homes --ribbon`。默认使用宿主与本机资源。业务本体工作台可使用自身的企业内网配套服务，仍须独立于其他工作台。

数图工作台在 `plugin-project/zx-visual-workbench/` 开发，由员工从市场选装。安装启用后从原生侧栏「数图工作台」打开。首次进入显示数图首页，顶栏提供分类、AI 草稿与资料及我的数图。进入制作流程后可从作品、模板、组件和历史会话继续。原生制图会话支持讨论样式、布局和组件。需求足以确定展示对象和内容时，首轮生成带有业务标题的草稿。草稿阶段左侧保留智询原生对话，右侧大幅预览同一作品。可点击卡片将作用范围填入空输入框，画布中的原生对话延续在左侧，顶部组件栏可收起，属性按需在右侧展开，核数在画布下方。「进入画布编辑」打开正在看的版本，绑定数据或精调。瀑布流按预览原始比例分配高度，两张图片并排时可根据比例分配列宽。作品库自动绑定「数图工作区」。构建与实机核对见 [数图交付验收](plugin-project/zx-visual-workbench/skills/visual-workbench-acceptance/SKILL.md)。

数图工作台的界面沿用 DeepSeek Harness 宿主风格。侧栏、输入框、按钮和菜单优先复用宿主控件、语义主题变量与共享图标。按 [客户端设计规范](.agents/skills/dsh-client-ui-ux/SKILL.md) 对照宿主界面核对深浅主题和窄窗布局。

制图、图组和看板编辑器参照洞察上下文使用宿主无衬线字体、中性表面和克制的图表配色。组件工具条沿用原组件库的可绑定组件、分类和变体，支持横向浏览。正式图表和组件缩略图均使用组件注册表的渲染器。单图确认数据后在右侧直接出图，换图沿用已有统计口径，缺少所需字段时进入字段配置。图组和看板新增区域内容先预览再确认。

数图工作台的正文和控件继承宿主 `--dsw-font-family`，代码类内容使用 `--ds-font-family-code`。ECharts 和隔离示例使用解析后的同一字体，并跟随宿主字体偏好更新。

智询数据中心按客户端优先、服务端预留接口的顺序建设。以制图页验证数据选用与复用，区分本机表和企业授权数据。分工、存储边界与验收见[数据中心方案](plugin-project/zx-visual-workbench/docs/DATA-CENTER.md)。

数图欢迎页对齐文档工作台的通栏布局，顶部导航、单图、图组、看板三张制作卡片和可检索的最近编辑与会话作品依次排列。替代原双栏墨绿样例。仅制作和资源页保留内部侧栏。看板入口仍先进入独立制作页。

数图画布以原生对话连续编辑同一作品为优先目标。画布所需数据统一来自已有业务数据集，当前范围不含数据库接入或物理表映射。按[画布开发计划](plugin-project/zx-visual-workbench/docs/CANVAS-PLAN.md)从草稿进入画布，连续发出局部修改、追问和纠正，核对统计口径、选区外内容与用户手动调整。

进入数图工作台、点击工作台标志或「新建数图」时显示「数图首页」。三个入口分别打开制图、图组和看板编辑器，保存后从「我的数图」对应分类重开。制图支持上传表格、选用已保存作品中的数据和使用样例。图组可以复用单图并设置数据联动。看板按横版和纵版组织模板，快速添加、整体预览和布局编辑使用同一作品。打开欢迎页不创建会话或作品。AI 制图入口可复用空会话及其未发送输入。制作页的历史沿用「数图工作区」原生会话，智询主页面不展示工作台会话。打开原生草稿时默认收起作品导航，草稿铺满对话右侧的可用空间。在插件目录运行 `node --test tests/studio-browser.test.mjs tests/gallery-browser.test.mjs` 核对制作流程和欢迎页，在客户端运行 `node tests/desktop-session.e2e.mjs --gallery` 核对宿主会话、未发送输入和重开。

数图通用示例数据集按记录粒度、主键、字段与版本登记，模板使用同一数据快照驱动指标和明细。按工号核对画像的所有区域，添加同一数据集版本时复用已有快照。用 `node tests/desktop-session.e2e.mjs --dataset-templates` 验收模板直出、筛选、画布保存与退出重开。

数图先用合成业务数据验收单个 ECharts 图的字段绑定、口径和换数，再组合页面。人力单图使用 [visual-echarts-data](plugin-project/zx-visual-workbench/skills/visual-echarts-data/SKILL.md)。在数图插件目录运行 `node scripts/render-hr-charts.mjs`，核对人数、工时、ECharts 实际渲染和异常输入。

数图原生对话应即时呈现模型已发送的思考摘要和真实工具运行。保存或修改完成的提示以工作台返回的版本凭据为准。明确要求整页直接出稿时，保存前校验每个区域已有有效组件及示意配置。复杂案例验收同时核对实际渲染、从明细复算的结果与重新打开的版本。比率散点按行计算配对观测，甘特图校验独立的开始和结束日期。

数图草稿由用户在原生会话中停止。模型交回不完整结果时在当前阶段内补跑，保留已确认的选项。用 `node tests/desktop-session.e2e.mjs --draft-recovery` 核对慢请求继续运行与保存。

数图渐进草稿沿用原生 ask_user_question，先区分单选的互斥方向与多选的页面内容。流程节点通用，业务区域来自当前设计。确认一个区域只更新该区，补齐时保留已生成、暂缓与待确认区域。验收运行 `node tests/desktop-session.e2e.mjs --gallery-progressive`，用 ZX_DESIGN_MATRIX=1、ZX_VISUAL_DESKTOP_SCREENSHOT=1 覆盖直接出稿、陌生主题、分区、重开、换图和交接。核对实际安装包 SHA256，逐张看图，区分本机模型样例与真实模型结果。

数图选型和补齐分别加载 `visual-workbench-selection` 与 `visual-workbench-completion`。原生选项、批量提交和存档使用同一套组件登记、尺寸和示意数据口径校验。批量修复按稳定区域 ID 回填失败区，沿用同轮其他方案和共享示意表。已明确的文字换图优先复用当前组件的示意表、字段和计算式。验收对比保存前后未触及区域的内容与几何坐标，分开记录一次批量提交与同轮局部修复。

数图通用版式登记在 `plugin-project/zx-visual-workbench/src/shared/designLayouts.ts`。模型给阅读角色和版式，程序计算各区尺寸。保存设计大纲时记录版式及区域 ID。常规换图在同一区内校验组件尺寸，改变整页构图走布局操作。用短句和原生选项在真实桌面核对首稿、局部替换及交接。

从数图主页选择内置方案时，通过共享的方案入口使用注册布局和示意数据直接出稿。提交所选模板预填的默认需求时，直接使用已选模板。验收时拦截面向草稿的模型请求，核对各入口仍能保存可编辑作品。用户另行指定业务内容时，按自然对话处理。

数图草稿的工具栏提供缩小、放大、适应宽度、适应整页和恢复原始大小，视图操作不创建新版本。预览重新排版时，根据实际卡片边界计算邻接位置，并继续遵守组件尺寸上限。数图工作台服务业务统计、组织关系、业务流程及项目排期。系统架构、部署拓扑、UML 和技术数据血缘由独立技术制图工具处理。

数图「组件库」按图型导航，欢迎页从「制作一组图」进入组件多选。常用图型直接展示，其余图型从「更多图型」展开。「全部组件」可按图型、变体和样例名称检索。同一图型在同页展示可绑定数据的组件和内置样例，三维及高性能变体归入对应图型。页面素材、数据集和缩放与联动从「全部组件」筛选。用图形和功能标签保留 39 类图形的检索范围，全部列表按卡片标识去重。分组与筛选维护在 `plugin-project/zx-visual-workbench/src/client/app/galleryChartLibrary.ts`。常见变体共用组件 ID，例如阶梯、堆叠、面积和平滑折线都使用 `chart.line`。在「缩放与联动」筛选中可打开联动预览。散点图样例可拖框筛选另一张图，普通画布可将同一筛选事件关联到接收对象标签的图表。ECharts GL 负责 3D 和 WebGL 图表。旧作品的组件 ID 和画布的数据绑定兼容当前版本。

左侧「全部组件」及每个图型显示其完整目录的卡片总数，包含可绑定组件和内置样例。验收时核对左侧数量与未筛选的分类结果。

数图详情和画布的上方系列图例使用 16 px，系列拥挤时在图例内翻页。饼图的分类图例使用 13 px，长名称可悬停查看全文，多分类可滚动查看，窄而高的卡片把图例放在图下。验收图例时核对深浅主题、图表与图例的边界，以及图例的悬停和选择。

组件库的内置样例按固定快照离线打包，可交互并添加到画布。样例继承数图主题，具有语义的配色和动画随样例选项保留。发布包使用本机 Chromium 生成浅色与深色缩略图。业务字段继续通过数图组件绑定。界面使用产品内名称，样例页面和图形不展示引擎品牌或外部跳转。来源、许可证和资源指纹保留在 [样例维护资料](plugin-project/zx-visual-workbench/vendor/echarts-examples/README.md) 及随包许可文件。更新清单后用本机 Chromium 逐项核对样例绘制、目录覆盖、搜索和画布添加。

数图工作台的安装、升级和验收使用智询的预览清单及专用预览目录。仅更新本地预览时，可通过 `DSH_DESKTOP_PLUGINS_MANIFEST` 追加数图插件及其离线依赖，不改正式预装清单。用 `node tests/desktop-session.e2e.mjs --studio` 从插件目录验收真实客户端的制图、图组、看板及完整重启后的重开。桌面快捷方式和 `preview.cmd` 默认显示启动、清空预览数据再启动、取消三个选项。保留 `--menu` 兼容入口，自动化验收需要直接启动时使用 `preview.cmd --direct`。原版 DeepSeek Harness 的桌面 profile 独立使用既有工作台，变更该 profile 须由用户单独授权。

单图的原生对话从 `plugin-project/zx-visual-workbench` 运行 `node tests/desktop-session.e2e.mjs --studio-ai`，使用独立预览目录、已配置模型和合成员工名册。核对重复工号、离职过滤、聊天分析和图表汇总，再手改图型、保存并完整重启，核对图、说明与原会话。模型不可用时的本地计算单独验收。

数图工作台的历史会话实时展示智询原生「数图工作区」的会话，沿用原生选中状态、排序和可见规则。从「新建数图」进入时复用原生工作区的空会话及未发送草稿。发送一轮消息后，下次 AI 创建使用新会话。进入同一 AI 作品的画布时续接原会话。

历史会话以原生会话 ID 打开。数图工作区对重名原生会话保留已占用的名称，并给后续同名会话保存唯一序号。历史列表单独显示序号，长标题截断时也能区分。数图会话成果在 `session-artifacts-v1` 中按版本写入 JSON，索引提交成功后才能提示完成。旧 SQLite 存档只读迁移，保留作品与版本 ID、当前版本及原文件。存储验收覆盖阻止提交时保留当前版本、重试成功和同一基准版本并发写入。

数图草稿按当前页和基准版本执行增删替换、改名及主题布局调整。对展示重点或目标卡片的追问复用智询会话原生选项。选项只作用于弹出时的草稿版本和页面，跳过或切换页面后保留当前版本。新增或修改组件及变体时运行 `npm test` 自动回归换型，发布时按[组件开发规范](plugin-project/zx-visual-workbench/docs/COMPONENT-SPEC.md#草稿换型验收)核对桌面预览。

数图口语修改回归覆盖同义说法、最新纠正、指代范围、否定与保存结果。沿用上一轮卡片目标时核对已保存的作品、版本和页。展示对象、重点或统计口径的不同选择会改变成果时，验收原生选项、点选前不保存及点选后的图表。整页展示对象发生明确纠正时，允许在同一作品新版本中重构当前页。存在保留要求时按卡片范围调整。会话输入区的「优化提示词」保留原始约束，建议可编辑，确认发送后仍须解决影响出稿的歧义。

业务关系草稿验收以排版稳定后仍可见的指定节点和连线为准。明确给出的顺序、上下级和文字原文可直接提交现有数图工具，其余业务结构由模型提供示意数据并校验起终点。追加文字卡片时核对原卡片完整保留、正文原样显示和同一作品的新版本已保存。

数图会话根据已选组件、草稿和本轮操作确定可用工具。回归覆盖已选组件加新业务主题、同义请求、只咨询或明确暂缓、失败后按原需求重试，以及有无安全回退时的完成提示。

数图主页对明确操作保留本地快速路径，其余由模型结合本轮原话与页面提出方案。保存前由工作台核对当前页、版本、组件和卡片指代。歧义进入会话可点击选项。验收同时检查新口语出图、咨询和目标不明确时保留当前版本，以及明确新建请求在模型无成果时使用匹配的预置方案。

草稿由会话自动保存，用户在预览确认构图，再进入画布精调。每个注册组件及可选变体要登记回答的问题、适用条件、限制、字段角色和示例。组件详情与模型目录共用这些说明。组件和样例详情默认展示预览、可选变体和画布操作，详细说明按需展开。开放式新稿由模型依据目录和业务目标决定选型，预置方案供参考及无成果时回退。明确选定的构图方案、组件和卡片小改走本地快速路径。选型回归同时覆盖同一主题的不同目标和组件适用边界，例如国内目的地用中国地图，准确排名用柱图，时间走势用折线图。

数图选型目录先给候选用途和必需角色，按需比较候选或批量读取已选变体的配置。样例直达业务组件前核对图型、变体和绑定方式。其余样例的说明优先引导查看同类可绑定组件。

数图草稿标题和示例字段按业务目标命名。假数据在草稿生成时准备，并随草稿版本保存为审阅示例。相关卡片与明细核对同一口径及合计，业务源继续待绑定。换图时沿用兼容示例，并重新验证组件字段角色。验收至少覆盖同主题的两个统计口径、陌生业务场景和重新打开后示例一致。

多目标草稿验收要交换目标语序，分别记录候选覆盖、模型提交、版本重开、业务复算和实际图形。用同指标多维度与独立指标两组对照，避免误合并。模型实跑和历史参数回放分开统计，页面可见与业务正确分开判定。

数图草稿的展示目标、已点选口径与可调整建议随该页版本保存。原生选项等待确认时，右侧显示当前构图或保留已打开的草稿。已回答的业务问题不重复问。需要和明细对账的派生图共用示意记录，按组计算总计、均值或分子与分母之比。用 `ZX_DRAFT_THREE_TURN_CASES=production` 核对点选前没有保存、点选口径随页保存、主图可以从明细复算，以及历史同一作品的直接修改。

数图主页验收记录发送到选项或首张卡片可见的时间，以及草稿保存后能继续发起调整的时间。简单首稿按注册构图在本地生成，保存成功后结束本轮。一次出稿通常最多使用三步模型调用，提交未通过校验时可追加一次修正。草稿界面等待模型合计最多 55 秒，等待用户点选的时间单独计算。用安装版 `--gallery-usage --mimo` 核对自然语言首稿、连续小改和模型调用次数。

数图出稿验收用 `--gallery-three-turn` 核对首句及后续选项或补充是否能在三轮内产生合适草稿。后台模型调用不计用户轮次。环境变量 `ZX_DRAFT_THREE_TURN_CASES=unseen,holdout` 可选陌生业务与留出场景。分别记录合理追问、结果是否保存、主图与示意字段是否符合业务口径，以及排版稳定后是否可见。开发制图提示单独验收。

数图组件尺寸以 `src/shared/draftComponentGuidance.ts` 的组件和变体规格为准。新增组件需验收默认尺寸、拖拽与键盘的上下限、草稿自动排版，以及旧自由画布的尺寸兼容。小型组件只占所需空间，复杂组件为标题、坐标、图例或滚动留出空间。

企业市场沿用 DCE SUPER HARNESS 的桌面入口和独立插件工程结构。新增模块的归属与验收见 [企业市场实施方案](docs/zhixun-market/implementation-plan.zh.md)。

Windows x64 独立研发 ZIP 只用 `pnpm.cmd run package:desktop:win:x64:pilot --dir --research` 生成。按[独立研发包](docs/zhixun-alignment/research-edition.zh.md)用 scripts/zhixun-research-zip.mjs 归档未启动的目录。研发包从 EXE 同级 model.json 读取模型，跳过后左下显示“研发版”，保持未登录。禁止打包个人密钥、local-data 或将该模式用于员工安装。下列普通安装及本机预览规则不变。

智询员工只通过原有「账号KEY」配置凭据。Host 保存的同一把 Key 用于模型网关和后台成员识别。左下角「登录」打开原有设置项。深浅色登录共用 12 月 12 日的两步流程和文案。欢迎页点「添加员工Key」进入输入页，返回时清空草稿，切换主题保留当前步骤和输入。浅色两页固定为不透明冷白 `#F4F7FB`，深色保留原生窗口材质。仅由 preview-pilot 启动的独立桌面预览在两页显示「跳过」。本次预览按未登录处理，不写凭据、不获得企业市场授权。允许从原入口验证并保存 Key。正式安装版仍按员工身份校验。验收时在 plugin-project/zx-office 使用候选包目录和哈希运行 `node scripts/desktop-test.mjs --integrated --skip-key --sessions --host-roundtrip`，确认无后端可进入、凭据为空，另测登录与市场授权。

智询后台断开时保留「插件 · 技能」入口及本机资源操作。企业安装、更新、重新启用、连接和场景确认等待后台恢复，Host 继续执行已验签的禁用与运行授权。联调使用回环代理切断测试客户端的企业请求，核对已打开的安装对话框、技能库和重试恢复。

智询图表按用户指定风格选项目技能。传统风格用 [zhixun-charts-classic](.agents/skills/zhixun-charts-classic/SKILL.md)，紧凑风格用 [zhixun-charts-compact](.agents/skills/zhixun-charts-compact/SKILL.md)。两套共用 [组件清单与验收数据](.agents/shared/chart-catalog/component-spec.md)。新增组件时用同一份输入验收两套风格。默认交付可嵌入的组件样式，整页用于验证组件组合。

DeepSeek Harness is an all-plugin Cordis agent harness. Read [docs/architecture.md](docs/architecture.md) before changing `packages/`; follow [docs/AGENTS.md](docs/AGENTS.md) for documentation.

## Coding standards

**Read and follow [DSH Core Guidelines](docs/core-guidelines/README.md) when coding.**

Read [docs/defensive-patterns/README.md](docs/defensive-patterns/README.md) before changing a package surface, remote service, client component or state, conversation or Session behavior, or lifecycle, concurrency, subprocess, and teardown code.

## Pre-stable APIs and released Session data

Public APIs are pre-stable; update every consumer. Follow [version/status](docs/session-format-status.md) and [type acknowledgements](docs/cookbook/reviewing-persistence-type-changes.md). [Adjacent migration](.agents/notes/implemented/architecture/2026-08-31-released-session-format-migrations.md) may add a version-named successor but never move, overwrite, or delete committed generations; predecessors imply neither fallback nor downgrade support. SQLite uses monotonic `SCHEMA_VERSION`.

Record each externally perceptible breaking change immediately in an [upgrade guide](.agents/skills/dsh-create-upgrade-guide/SKILL.md).

**Application launch.** Only `dsh` profiles launch supported Node apps; package bins, demos, and public SDK argv escapes are forbidden ([rule](docs/architecture.md#application-launch)).

## Repository layout

```
vendor/      Vendored Cordis (vendor/README.md)
packages/    @deepseek-ai/dsh-<pkg> workspaces at packages/<group>/<pkg>/ (authoritative group map: packages/README.md)
apps/        Shipped CLI, Web frontend, and Electron Desktop apps
python/      Python SDK/runtime (python/README.md)
native/      @deepseek-ai/node-addon-system source (native/README.md)
benchmarks/  Performance gates (benchmarks/AGENTS.md)
.agents/     Agent workflows and notes (.agents/notes/README.md)
docs/        Documentation (docs/AGENTS.md)
scripts/     Gates and generators (scripts/AGENTS.md)
website/     VitePress documentation projection (website/AGENTS.md)
```

Authoritative package-group map and release/experimental classification: [packages/README.md](packages/README.md).

## Commands

```sh
pnpm install            # install workspace deps (Node floor: package.json, docs/development.md)
pnpm run test           # unit tests (coverage gate: pnpm run test:coverage)
pnpm run test:snapshot  # keyless recorded-session replay; filter: -t <name>
pnpm run typecheck && pnpm run lint && pnpm run duplication
pnpm run build          # build:artifacts + build:check concurrently (or run separately)
pnpm run hygiene        # publint + workspace/package/dependency + NodeNext consumer checks
pnpm run test:docs      # quick doc gates (full doc + website build: pnpm run doc-sync)
pnpm run dev:web | dev:desktop  # build:artifacts then launch (start:* skips build; make web|dev-web|desktop|dev-desktop|build)
pnpm dsh --profile headless "task"  # run from source (needs DEEPSEEK_API_KEY)
```

Full script and test-tier inventories live in [`package.json`](package.json), [development.md](docs/development.md), and [testing.md](docs/testing.md). Run `pnpm run check:windows-wine` only when diagnosing a known Windows failure (needs wine; CI owns this signal).

### Host sandbox failures

If a required `gh`, `pnpm`, build, test, or generator command fails because the sandbox blocks credentials, network, IPC, watching, or nested `sandbox-exec`, retry unchanged with the narrowest host escalation. Require sandbox evidence; never bypass test failures or the product sandbox.

### Run relevant checks locally

Before pushing, follow [dsh-pre-push-checks](.agents/skills/dsh-pre-push-checks/SKILL.md); report only commands run. After `gh stack sync`, validate immediately; do not merge before checks pass.

- Match evidence to the surface: focused behavior tests, model/user-output snapshots, `doc-sync` for docs, built smokes for published paths, and real-API e2e for providers.
- Never default to the full suite or repeat a passing check for commit or push. CI owns exhaustive coverage and the platform matrix; rehearse all locally only by explicit request, for CI diagnosis, or for an irreducibly repository-wide change.
- `test:coverage`, not `test`, is the CI coverage gate ([why](docs/testing.md)).
- Develop with `build:artifacts`; before claiming completion, run `build:check` after the latest `build:artifacts`, or `build` ([layout](docs/development.md#typescript-project-layout)).
- **Web browser automation and GIF recording:** launch with `pnpm dsh web --patch apps/web/tests/pin-browse-picker.overlay.yml` to use the [in-page directory picker](apps/web/tests/pin-browse-picker.overlay.yml); omit this override only when testing native picker behavior explicitly.

## Secrets / .env

Windows packaging/signing: [required reading](apps/desktop/windows-signing/README.md).

Never commit credentials. Real-API tests and demos read `DEEPSEEK_API_KEY` and optional `DEEPSEEK_BASE_URL` from the environment or root `.env` ([key policy](docs/testing.md)). In `cordis.yml`, use `!!js` (never `!js`) per [loader configuration](docs/cordis-primer.md#loader-configuration).

## Enterprise Windows desktop

The [pilot overlay](apps/desktop/resources/desktop-pilot.patch.yml) owns 智询 (DCE SUPER HARNESS) product identity and fixes conversation composition to Standard. DSH is a valid product abbreviation for DCE SUPER HARNESS. Keep user-facing identity answers focused on the product and its capabilities. Preserve existing session history when opening it under Standard. Keep chat replies and automatic titles model-generated. Verify both the application output and the actual request carrying the product instructions.

The development desktop defaults to the `mimo-token-plan` route, which calls MiMo directly using `MIMO_API_KEY`. It also offers all three LiteLLM models beside Send via `dce-litellm`. The configured aliases stay selectable when the gateway is unreachable or the employee Key is missing. Employees set the separate `DCE_LITELLM_API_KEY` in Account settings. The Models settings page stays hidden. At final internal packaging, remind the user to apply the [LiteLLM deployment overlay](apps/desktop/config/windows-packaging/pilot-gateway.patch.example.yml) and verify the gateway and model aliases from the internal network. A selection applies to the active conversation's next turn and to new conversations.

## Conventions

- Packages use `@deepseek-ai/dsh-<name>`; vendor is [rescoped](docs/rescope.md) and published. Harness packages declare `@deepseek-ai/cordis` in `peerDependencies`/`devDependencies`. Workspace dependency sections use DSH `workspace:*`, vendor/native `workspace:~` ([rules](.agents/notes/implemented/process/2026-08-10-npm-release-sequences.md)).
- ESM everywhere (`"type": "module"`). Use package names across packages and `.ts` in local relative imports. Config subprocesses run built `lib/` under plain Node; source regressions use their declared launcher ([testing policy](docs/testing.md#test-subprocess-launch-modes)). The `dsh` CLI source launch runs through tsx's ESM-only hook (`node --import tsx/esm`); modules it reaches must stay ESM (no CJS-only exports). Raw/Web `cordis.yml` bare plugins must appear in their resolver manifest's `dependencies`; `verify-cordis-config` enforces it.
- **Registrations are effects**: every contribution goes through `ctx.effect()` / `ctx.on()`; a registry's `register()` returns the disposer, directly or through its documented registration handle.
- **Typed events use declaration merging** and merge-extensible maps. Event JSDoc needs `@mode` and payload `@param`. Public service methods document parameters and non-void returns. `SessionEventMap` members are required-on-read unless the envelope carries `ignorable: true`. Bump `SESSION_FORMAT_VERSION` only when existing discriminators cannot prevent unsafe interpretation; same-version changes require safe reader behavior ([review](.agents/notes/implemented/process/2026-10-08-session-reader-compatibility-review.md)).
- **Switch on discriminant tags.** Closed unions end in `assertNever`; merge-extensible unions fall through a documented default.
- **Waterfall listeners MUST call `next()`** to delegate ([cordis-primer.md](docs/cordis-primer.md#cordis-waterfall-semantics)).
- **Model-visible ⟺ logged**: anything that reaches a model request must be reconstructable from the session log; a new model-visible input requires a session event.
- **Session projections:** follow [dsh-session-projection](.agents/skills/dsh-session-projection/SKILL.md) when creating, extending, or reviewing one, or migrating a fold helper to one.
- **Plugins, not loop changes**: new behavior goes on documented extension points; changing `agent-loop` requires updating docs/architecture.md.
- **Design complete capability seams**; split roles only when they evolve independently ([glossary](docs/glossary.md#capability-seam)).
- **Prefer maintained dependencies over hand-rolling** when they genuinely delete owned code and tests ([policy](.agents/notes/implemented/process/2026-07-26-dependencies-over-hand-rolling.md)).
- **Explicit > implicit at package boundaries**: defaulting is an explicit `resolve(request): Spec` step in the owning implementation, never a hidden `?? default` inside `run()` (the `dsh-shell` request/spec split is the template).
- **No hardcoded tunables in plugins**: deployment-varying choices are validated `Config` fields changeable from cordis.yml; a `DEFAULT_*` constant or test hook is not configurability. Protocol constants, external specs, and security invariants stay fixed.
- **Misconfiguration fails loud** at load when self-contained, otherwise at the earliest resolvable point; never silently skip a missing referent.
- **Opaque cross-boundary ids are branded** (`Branded<B>` from `dsh-brand`), never bare `string`.
- **Trust TypeScript at typed same-process boundaries.** Do not add runtime validation, fallback behavior, or hostile-input tests solely for values the static interface requires; validate at parser/config, queued, model/tool JSON, durable/file, worker, process, and wire boundaries.
- **No new assertions to `unknown`** (`as unknown` or `<unknown>`). Preserve or reduce the exact legacy baseline; use typed values or validation for replacements ([checker](scripts/verify-no-unknown-casts.ts)).
- **Source plane vs artifact plane, never mixed.** Static gates and tests resolve workspace imports through tsconfig `paths` to `src` and pass on a clean tree; gates consuming built `lib/` declare that dependency ([layout](docs/development.md#typescript-project-layout)).
- **Keep compiler faces explicit.** A package with both Host and Client programs exposes face-specific leaf configs and a solution-only root; repo-wide programs seed a face config, never the root solution ([layout](docs/development.md#typescript-project-layout)).
- **Error handling:** use typed, structured failures and localized, actionable reports. Coded errors and expected tool failures use `HarnessError`. Define handling ownership, containment, and failure guarantees; stop dependent work and visibly report untrusted state or unknown outcomes. Follow [dsh-error-handling](.agents/skills/dsh-error-handling/SKILL.md).
- **An empty `catch` names the error** and why; keep its `try` to one statement ([checker](scripts/verify-empty-catch.ts)).
- **Keep comments local.** Do not restate code, expand unrelated comments, or explain distant behavior without local need ([rationale](.agents/skills/dsh-prose-standard/SKILL.md)).
- **Ban `prove` + `nance`** ([checker](scripts/verify-concrete-terms.ts)).
- **Prefer symmetry for parallel values**; unexplained asymmetry usually signals a missed extraction.
- **Tests describe behavior, not correctness.** Change obsolete behavior with its tests; explain why in the PR.
- **Create Agent Notes only for durable decision rationale;** mechanical/local edits are exempt, including local UI changes ([scope](.agents/notes/README.md#when-to-write-one)). Archived notes are frozen: never edit or treat them as current authority ([archive policy](.agents/notes/README.md#archiving-and-deletion)).
- **Official plugin artwork:** use [dsh-official-plugin-artwork](.agents/skills/dsh-official-plugin-artwork/SKILL.md) for official and official experimental plugin icons; obtain designer approval before landing new glyphs.
- **Client UI copy is locale-owned.** Route product text through typed dictionaries and `t` or localized primitive props; `verify-client-ui-i18n` rejects hardcoded copy ([rules](packages/client/AGENTS.md#styling-and-localization)). English copy, including plugin titles, uses sentence case ([rule](.agents/skills/dsh-prose-standard/SKILL.md#required-coverage-by-prose-location)).
- **UI changes:** use [dsh-client-ui-ux](.agents/skills/dsh-client-ui-ux/SKILL.md) as the design and review entry point; load its references only as needed.
- **PR previews show the change:** when a PR changes Session content rendering, such as a message kind or a very long table, that the preview showcase lacks, add that content to [its generator](packages/experimental/webworker-runtime/tests/vfs-example-fixture.ts) and current fixture files.
- **Testing policy** — [docs/testing.md](docs/testing.md). Every non-trivial model- or product-user-visible change updates a keyless recorded-session snapshot; [snapshot ownership](snapshots/AGENTS.md) reserves the top-level tree for session-driven cases and keeps other expected output owner-local. Fixtures replay on macOS/Linux; fix fixtures, not normalizers.
- **Design each tool's UI presentation up front.** Host presenters stay pure; Web cards derive from raw events and persisted result metadata ([cookbook](docs/cookbook/adding-a-tool.md)).
- **Plan unit, e2e, and snapshot coverage** for capability seams, lifecycle paths, and transcript output; include missing snapshot-harness support in the same change.
- **Both SDKs project the loop.** Agent-loop, session-lifecycle, and `SessionEventMap` changes update the TypeScript and Python SDK expected outputs in the same PR; `pnpm run test` covers neither ([surfaces](docs/testing.md#when-a-snapshot-test-is-required)).
- **Choose PR history deliberately.** Split independent changes and fix the introducing PR before propagation. Rebase branches with `rerere.enabled`; merge-forward only on the PR author's explicit request, keeping in-progress checkpoints. Rewrites use `--force-with-lease`, abort on remote movement, never raw `--force`.
- **Labels:** one PR `kind/*`, all material `area/*`, and native Issue Type ([taxonomy](.agents/notes/implemented/process/2026-08-08-unified-github-label-taxonomy.md)).
- **PR descriptions:** write and update each with [dsh-pr-description](.agents/skills/dsh-pr-description/SKILL.md).
- **Public content:** apply [dsh-public-content-check](.agents/skills/dsh-public-content-check/SKILL.md) before committing.
- TODO markers: `FIXME`/`TODO`/`XXX` by urgency ([semantics](docs/development.md)).
- Files end with exactly one trailing newline; pre-commit and CI gate it with `git diff --check`.

## Type safety and documentation

Everything compiles under `strict: true` with `noImplicitAny`; every remaining `any` explains why narrowing is infeasible. Every module and export has concise JSDoc for its non-obvious contract; function-like exports include `@param`/`@returns`, as enforced by `verify-export-jsdoc`. Heritage-declared members, plugin-protocol slots, and constructors keep their docs at the declaring Service Definition, protocol, or class.

Comments and docs state complete contracts and context, not reasoning transcripts. Use direct, concrete terms. Do not use metaphors. Before writing `contract`, `boundary`, or `shape`, ask whether a more exact term names the subject: write `response fields`, `JSON validation`, or `ESM exports` instead of `response shape`, `validation boundary`, or `module shape`. Keep `contract` for preconditions, postconditions, invariants, compatibility promises, and other obligations that callers, callees, implementers, providers, producers, or consumers rely on. Keep a literal process, wire, security, transaction, or lifecycle boundary. Do not narrate control flow or tests, preserve review history, or restate code. Keep behavior, failure, timing, ownership, and safe-use facts; link the rationale. Use [dsh-prose-standard](.agents/skills/dsh-prose-standard/SKILL.md) for decisions. Wire mechanically checkable invariants into an executed top-level gate and prove each changed acceptance path rejects an invalid case. Use narrow, justified exceptions instead of disabling a rule globally.

Docs accompany every code change: update affected README and JSDoc contracts together. Routine bilingual work follows [docs/AGENTS.md](docs/AGENTS.md); only explicit user invocation may run `dsh-translate-docs`. Current-state prose, one physical line per paragraph, one home per fact, and word budgets live there.

## Enterprise Desktop

- The branded Windows Desktop loads plugins selected in the packaged runtime manifest. Keep all runtime plugin management and discovery entries disabled and verify that personal settings and preinstalled capabilities still work. [Enterprise Desktop plugin policy](docs/upgrade-guide/v0.2.2-rc.5/enterprise-desktop-managed-plugins/guide.md)
- The Windows x64 pilot uses the [product preinstallation manifest](apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json). Develop each plugin in its own source directory, pin its local tarball in deployment configuration, and keep Desktop runtime composition driven by the validated package-set descriptor. Set deployment configuration before building the installer. Accept it with `preview:pilot` and distribute the same installer SHA256.
- The Windows skill center uses the standalone `@zhixun/dce-skills` plugin and ships its approved library in the installer. Employees can create personal skills and change their invocation policy. Developers import and publish skill packages through the separate skill administration workflow. Verify changes through the Standard conversation's native invocation paths.
- Package the enterprise sidebar as `zhixun_sidebar` and keep the `better-sidebar` profile entry ID so existing personal preferences can still load. Verify the settings page and start page after switching a feature, reordering a card, and restarting the packaged Host.
- Package the enterprise context plugin as `zx-context`. Keep its `dsh-context` profile entry ID and sidebar type so the installed plugin can load saved preferences and sidebar tabs.
- The employee welcome offers Skip for local workspace access. Use the configured credentials when sending model requests. Keep this flow the same in the deployment installer and its acceptance preview.
- Build the branded Windows Desktop through `package:desktop:win:x64:pilot` and open its delivery artifact through `preview:pilot`. Keep the delivery path shared by the two commands. The preview isolates user data while running the packaged application and its normal startup flow.
- 智询 Windows 版安装到非 C 盘。程序实际使用的技能、配置、工作区、会话和缓存位于安装目录的 `local-data`。升级保留该目录。预览数据位于安装包旁的 `preview/local-data`，首次普通启动在旧预览退出后只读复制旧版数据。
- The branded Windows Desktop opens its automatic Workspace under `Documents/DCE-SUPER-HARNESS/default-workspace`. Preserve the former Workspace registration, files, and Session paths when replacing the saved automatic default. [Desktop configuration](apps/desktop/README.md)

## Editing these instructions

`CLAUDE.md` symlinks `AGENTS.md` at root and `packages/`; edit the real file. Keep each rule self-contained while linking high-level docs. Condense when clarity survives; raise a `verify-doc-budgets` ceiling when the required content needs more space.

## Vendoring policy

`vendor/` packages are pinned source copies (manifest with upstream SHAs in [vendor/README.md](vendor/README.md)). Update via the sync procedure there; re-apply or retire the logged local modifications; rerun `pnpm run test && pnpm run build`.

大文件办公验收使用真实模型和合成样本。Excel 用 6 万行和 10 万行样本验证上传、全表统计、同一会话逐步缩小筛选、沿用筛选导出、侧栏换表和按原始单元格定位。独立计算正确答案并逐行对照导出件，分别记录模型、工具和侧栏耗时。长 PDF 用普通提问触发现有办公 Skill 的分页批量读取，并核对内容、引证页码和末页。

## 工作台插件

全部工作台插件强制零互联网依赖。预装、选装、独立交付及更新都必须随离线介质备齐专用资源、兼容宿主和锁定的配套依赖。禁止公网和运行时下载。仅允许本机必要通信及企业内网身份验证与模型服务。业务本体工作台另可访问本台获准的内网服务。清洁环境断公网验收覆盖主进程、渲染页和子进程。工作台插件内 MCP 保持关闭。主会话经批准的 MCP 连接由智询宿主管理。

遵循[工作台接入与生命周期规范](docs/zhixun-workbench-lifecycle.md)。[智询 RC2 首页](docs/zhixun-alignment/desktop-home.zh.md)按 main 注册依次显示技能、文档工作台、人力工作台、数图工作台。进入工作台收起侧栏，返回恢复。停用移除入口并保留员工数据。旧抽屉仅用于历史包复验。文档工作台运行时随独立包交付，禁止依赖开发机绝对路径。验证归档时在 plugin-project/zx-office 运行 `npm.cmd run pack:offline` 和 `node scripts/portable-test.mjs --packaged`，在仓库根目录运行 `node scripts/verify-workbench-lifecycle.mjs` 和 `node --test plugin-project/dsh-worktable/04_test/published-lifecycle.test.mjs`。

## 智询本机整合预览

智询左栏平铺普通聊天，不显示工作区分组或添加按钮。文档工作台的 Word、Excel、PPT 会话及数图专用会话不出现在主聊历史，不删除数据。全局「搜索会话」可按文件名、会话标题和消息关键词检索，点结果直接回到所属编辑器并恢复原文件和对应会话。主聊中产生文件的原始会话保留原归属。失效、归档或未保存状态不得静默打开另一条会话或覆盖文件。侧栏改动在客户端根目录运行 `pnpm.cmd exec vitest run packages/client/ui-workspace/tests`，编辑器与安装包验收见 [文档工作台规则](plugin-project/zx-office/AGENTS.md)。

使用当前主线源码及本地插件构建客户端。主聊天保留智询头像、欢迎语和输入框，移除常驻工作区行和五个办公场景按钮。验收覆盖上传、手写草稿、缺失工作区时的恢复、深浅主题及减少动态效果。文档工作台只注册一个 zx-office 主面板，办公首页、文字、表格和演示共用该面板。侧栏直接打开文档工作台。模板与示例留在对应欢迎页，示例预填到助手后由用户确认发送。聊天正文或选段转入前允许核对，文件成果保留原件。Word 新会话绑定每个员工配置下固定的文档工作区。旧会话与成果保持原归属。仅在编辑器会话区按当前文件回看、切换和接续，不展示工作区选择，不跳回主聊。从成果卡续接来源，本地重开优先恢复最后查看的会话，失效时回退最近可用的一条。标题栏保留原生新对话图标，时钟图标弹出本文历史。首次发送再创建。登录页沿用原生深浅色主题，保留预览跳过 Key。旧版 Word 记录只读保留，Excel、PPT 暂不切换。MCP 保持关闭。

文档工作台的 Token 用量只由网关记录。办公模型桥丢弃用量事件，三个编辑器不累计或保存用量，保留上下文预算与输出长度限制。Word 写作不锁整页，写入前验证目标，生成中按草稿范围判断冲突，冲突时保留人工修改。桌面验收分别覆盖自然写完、主动修改草稿、最近文件和本地打开时的未保存草稿恢复。恢复确认必须在工作台内可见，取消不得清除副本。测试命令见 `plugin-project/zx-office/AGENTS.md`。

仅复验旧七项预览清单时，先在技能管理器目录运行 `npm.cmd run build:office`，再由 `node scripts/zhixun-preview-manifest.mjs` 生成预览专用清单。清单从六个内置插件、四份办公工作流和场景技能开始，加入代码知识和数图工作台。文档工作台与抽屉沿用正式清单的同一归档。整合预览保留智询的模型配置，带上办公文件读取器。正式预装清单继续独立维护。禁止从旧候选的 packed 或 preview-plugins.json 组装新版本。

打包使用 `pnpm run package:desktop:win:x64:pilot`，设置独立构建目录、预览清单和交付目录。运行 `node scripts/desktop-test.mjs --integrated --slides --sheets --drawer --ribbon --live` 时工作目录为 plugin-project/zx-office。用 ZX_OFFICE_TEST_DIR 指定安装包目录，ZX_OFFICE_TEST_SHA256 指定实测包哈希。发布后对同一哈希重测。
