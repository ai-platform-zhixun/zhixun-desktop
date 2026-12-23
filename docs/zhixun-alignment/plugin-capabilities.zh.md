# 插件能力清单

[English](plugin-capabilities.md) | 中文

本页保留历史依据。新版的版本边界、复核命令和待验收项见[桌面 0.3.0-rc.2 升级记录](desktop-rc2.zh.md)。

[总目录](README.zh.md) · [台账](customization-ledger.yaml) · [底座定制清单](base-customizations.zh.md) · [宿主接口清单](host-interfaces.zh.md) · [版本](versions.zh.md) · [维护与核查](maintenance.zh.md)

从 P01 至 P14 查 12 个源码目录。预装指标准清单选中的包族，随包指同一制品或依赖。选装指未列入标准清单，仍要核对实际可分发范围。联动须可缺省。运行与偏好记录源码声明。原版指另有企业适配的参考实现。开发和样品不推断已部署。涉及 U 的行含本地增量，先对照版本页。

先按清单核对包名、版本、摘要及导出，再只装目标工作台完成任务，最后装可选联动。侧栏按动态 ID 保存偏好，必须核对已注册项和未设置时的默认值。记忆允许写入与自动回写分开。办公本地版按构建替换和通道分别验，通道限制不能外推为整个宿主不支持该文件类型。

查法为明细编号 → 原台账编号 → 需求、版本和复验。路径首段为台账中的仓库别名。定位列可在源码内搜索。最后一列的检查动作均为复验要求，实测结论查[验收记录](verification.zh.md)。

## 工作台入口与交付关系

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| K001 | P01 D03 | 预装 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `createPublishedViews` | 按已发布项与可用主面板交集显示，未安装不应空跳 |
| K002 | P01 | 随包 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `wt-development-sample` | 内置示例面板，单验个人工作台 |
| K003 | P01 P07 | 联动 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `zx-office` | 抽屉识别办公入口，检查重入及无抽屉时文件入口 |
| K004 | P01 P11 | 联动 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `visualWorkbenchId` | 数图入口须匹配主面板，检查单装 |
| K005 | P01 P12 | 联动 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `codeWorkbenchId` | 代码入口随主面板，核对卸载 |
| K006 | P01 P13 | 联动 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `zx-governance` | 治理入口核对撤权与重复注册 |
| K007 | P01 P14 | 联动 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `zx-data-workbench` | 样品入口不证明生产问数可用 |
| K008 | P02 D03 | 预装 | `desktop/plugin-project/dsh-better-sidebar-original/cordis.patch.yml` | `disabled` | 已有同包其他已启用 ID 时停用本行，检查侧栏只装一次 |
| K009 | P02 A11 | 预装 | `desktop/plugin-project/dsh-better-sidebar-original/src/client/index.tsx` | `betterSidebar` | 侧栏服务和文件预览，验证只读及停用后原件 |
| K010 | P03 | 选装 | `desktop/plugin-project/dsh-context/cordis.patch.yml` | `dsh-context` | 保留旧配置身份，包名 zx-context，核对独立安装及命令 |
| K011 | P04 D03 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/cordis.patch.yml` | `skills-manager` | 标准与基础办公锁版单列，复核安装包技能目录 |
| K012 | P04 C03 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `isLoopbackHost` | 核对本机访问边界、个人导入与禁用 |
| K013 | P05 D03 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-bundle` | 记忆 Lite 组，核对配套依赖完整及重复加载 |
| K014 | P05 | 随包 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-source-runtime` | 运行时来源，检查按需查询 |
| K015 | P05 | 随包 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-source-documents` | 文档来源，测跨工作区隔离 |
| K016 | P05 | 随包 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-strategy-default-three-tier` | 默认三层策略，核对停用后检索 |
| K017 | P06 D02 | 预装 | `desktop/plugin-project/dsh-market-pro/cordis.patch.yml` | `dsh-market-pro` | 企业市场界面，检查当前身份目录和无授权状态 |
| K018 | P06 D02 | 随包 | `desktop/plugin-project/zx-market/cordis.patch.yml` | `zx-market` | 市场 Host 适配与界面同制品，复验签名和撤销 |
| K019 | P07 D03 | 预装 | `desktop/plugin-project/zx-office/cordis.patch.yml` | `zx-office` | 一包承载三类编辑器，核实包身份和单装入口 |
| K020 | P07 A05 | 预装 | `plugin/plugins/zx-office/src/history-client.ts` | `registerWorkbenchHistory` | 文件独立回访，同名、缺失和主聊成果分别测 |
| K021 | P07 A08 | 预装 | `desktop/plugin-project/zx-office/src/client.tsx` | `deliverables.file.actions` | 打开文件成果和另存，核对原件摘要 |
| K022 | P07 A03 | 预装 | `desktop/plugin-project/zx-office/src/client.tsx` | `conversation.chat.assistant-actions` | 回答操作挂载及移除，测重开不重复 |
| K023 | P07 | 预装 | `desktop/plugin-project/zx-office/src/client.tsx` | `sidebarPanelPreview` | 可选预览服务，缺失时测主编辑入口 |

## 上下文默认值

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| K024 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultPlacement` | 放置位置，检查 hide，默认 all，验证旧偏好 |
| K025 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultGranularity` | 统计粒度，默认 step，验证旧偏好 |
| K026 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultTimelineMode` | 时间线，默认 total，验证旧偏好 |
| K027 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultDeltaBase` | 增量基准，默认 step，验证旧偏好 |
| K028 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultToolSort` | 工具排序，默认 count，验证旧偏好 |
| K029 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultFileSort` | 文件排序，默认 lines，验证旧偏好 |
| K030 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `insightsEntry` | 洞察入口，默认 show，验证旧偏好 |
| K031 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `overviewAutoSteps` | 自动概览步长，另测 off，默认 100，验证旧偏好 |
| K032 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultOverviewRange` | 概览范围，默认 30d，验证旧偏好 |
| K033 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `fleetTab` | 集群标签，默认 show，验证旧偏好 |
| K034 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `sessionPanelCard` | 会话卡，默认 show，验证旧偏好 |
| K035 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `balanceSource` | 余额来源，默认 account，验证旧偏好 |
| K036 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `promptPrefix` | 提示前缀，默认 ""，验证旧偏好 |
| K037 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `promptSuffix` | 提示后缀，默认 ""，验证旧偏好 |

## 记忆 Lite 装配参数

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| K038 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `storageScope` | 工作区范围设为 workspaces，分别复核作用域与实际操作 |
| K039 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `runtimeUserScope` | 运行用户范围设为 global，分别复核作用域与实际操作 |
| K040 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `userLimitBytes` | 用户字节上限设为 8192，分别复核作用域与实际操作 |
| K041 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `memoryLimitBytes` | 记忆字节上限设为 2500，分别复核作用域与实际操作 |
| K042 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `lifecycleEnabled` | 生命周期设为 true，分别复核作用域与实际操作 |
| K043 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `recallMode` | 按引导检索设为 guided，分别复核作用域与实际操作 |
| K044 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `writebackMode` | 自动回写设为 off，分别复核作用域与实际操作 |
| K045 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `writeEnabled` | 允许写入设为 true，分别复核作用域与实际操作 |
| K046 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `idleReview` | 空闲复核设为 false，分别复核作用域与实际操作 |
| K047 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `embedding` | 向量化设为 false，分别复核作用域与实际操作 |
| K048 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `turnBar` | 轮次操作栏设为 false，分别复核作用域与实际操作 |
| K049 | P05 | 预装 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `saveAction` | 保存动作设为 false，分别复核作用域与实际操作 |

## 办公启动与本地通道

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| K050 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `onboardingSeen` | 首次引导为 true，查启动后实际值 |
| K051 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `mcpEnabled` | 工具协议开关为 false，查启动后实际值 |
| K052 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `mcpBackground` | 后台工具服务为 false，查启动后实际值 |
| K053 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `autoUpdateCheck` | 办公独立自动更新检查为 false，查启动后实际值 |
| K054 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `autoSaveDefault` | 自动保存默认值为 false，查启动后实际值 |
| K055 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `ZX_ALLOW_MCP` | 宿主传给引擎的工具许可为 0，查启动后实际值 |
| K056 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `GENOFFICE_NO_SPARE_VIEW` | 不预建备用视图为 1，查启动后实际值 |
| K057 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `GENOFFICE_LANG` | 办公语言为 zh-CN，查启动后实际值 |
| K058 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `home:` | 本地版通道拒绝首页调用，复验报错和原件 |
| K059 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `mcp:` | 本地版通道拒绝MCP调用，复验报错和原件 |
| K060 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `zotero:` | 本地版通道拒绝文献调用，复验报错和原件 |
| K061 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `slides:font-download` | 本地版通道拒绝演示字体下载调用，复验报错和原件 |
| K062 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `pdf:` | 本地版通道拒绝独立PDF调用，复验报错和原件 |
| K063 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `shell:open-external` | 本地版通道拒绝外部应用调用，复验报错和原件 |
| K064 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `web-share:start` | 本地版通道拒绝网页共享调用，复验报错和原件 |
| K065 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `DSH_OFFICE_ENGINE` | 无独立 Electron 且值为 1 时用嵌入引擎，缺运行时应报错 |
| K066 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `ZX_UNIFIED_WORD` | 有 host 时为 1，否则为 0，检查会话归属 |
| K067 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `ZX_WORD_EVIDENCE` | 仅 host 且值为 1 开取证，默认关，隔离样本 |
| K068 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `ZX_OFFICE_PYTHON` | 显式路径优先，否则取随包运行时，查离线读取 |
| K069 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `GENOFFICE_USER_DATA` | 分配专用用户目录，查跨账号隔离 |
| K070 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `ZX_TEST_DESKTOP_MANIFEST` | 仅独立 Electron 设置测试清单，查正式包 |
| K071 | P07 U01 | 运行 | `plugin/plugins/zx-office/scripts/engine.mjs` | `ZX_ALLOW_MCP` | 引擎同时要求值 1 和已保存启用，验证旧偏好不能越权 |
| K072 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `ai:get-settings` | AI 通道仅允许读取设置、流式与取消、对话和风格模板存列读，拒绝其余 |
| K073 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `cloudProjectsStorePath` | 构建时移除云项目处理段，检查无独立云同步入口 |
| K074 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `openGenTeam` | 去除团队跳转处理，查菜单 |
| K075 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `applyMainProcessProxy` | 删除表格与演示对应代理初始化段，离线查请求 |
| K076 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `watchGskApiKey` | 去除独立认证监听片段，验证沿用宿主身份 |
| K077 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `zxLocalAnchor` | 普通及辅助点击拦截外链，核对本地内容 |
| K078 | P08 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `imageOnlyHtml` | 阻止粘贴仅含网络图片的 HTML 下载，复验本地图片 |
| K079 | P08 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `setShowLinkModal` | 移除插入链接弹窗，检查书签与交叉引用提示 |
| K080 | P08 U01 | 运行 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `compareWithFile` | 对照限 DOCX 且不超过 512 MB，查取消和过期结果 |

## 三个编辑器

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| K081 | P08 | 预装 | `desktop/plugin-project/zx-office/src/word-materials.ts` | `readMaterial` | 添加只读材料，检查与目标隔离 |
| K082 | P08 | 预装 | `desktop/plugin-project/zx-office/src/word-selection.ts` | `ReadScope` | 附近、选区、全文三个范围分开复验 |
| K083 | P08 | 预装 | `desktop/plugin-project/zx-office/src/word-proof.tsx` | `useWordProof` | 中文校对和修订，核对不完整响应 |
| K084 | P08 | 预装 | `desktop/plugin-project/zx-office/src/word-save.ts` | `saveFailure` | 保存失败保留修改，重新打开检查原件 |
| K085 | P09 | 预装 | `desktop/plugin-project/zx-office/src/sheet-authority.ts` | `permitsSheetBatch` | 检查批量编辑是否超出已授权选区 |
| K086 | P09 | 预装 | `desktop/plugin-project/zx-office/src/sheet-changes.ts` | `sheetChanges` | 按表与地址复核改前改后 |
| K087 | P09 | 预装 | `desktop/plugin-project/zx-office/src/sheet-save.ts` | `awaitSheetSave` | 排队后核对同一本工作簿且无并发，测中途换表 |
| K088 | P10 | 预装 | `desktop/plugin-project/zx-office/src/slides-activity.tsx` | `useSlideActivity` | 核对进度事件和中断 |
| K089 | P10 | 预装 | `desktop/plugin-project/zx-office/src/slides-recovery.ts` | `chooseSlideDraft` | 关闭不消耗副本，选择后复查原件和副本是否变化 |
| K090 | P10 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `fmb-download` | 移除字体下载按钮，核对本机字体 |
| K091 | P10 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `appOfTab` | 非演示页拒绝演示通道，核对错误 |

## 专业工作台及双运行环境

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| K092 | P11 | 选装 | `desktop/plugin-project/zx-visual-workbench/src/index.ts` | `session/event` | 单图会话和作品归属，测切换项目 |
| K093 | P11 | 选装 | `desktop/plugin-project/zx-visual-workbench/src/client.ts` | `registerPanel` | 单装后制作图组和看板，保存重开 |
| K094 | P12 U03 | 选装 | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `ZX_CODE_WORKBENCH_STORAGE` | 存储目录优先配置、再环境、最后宿主目录，复核项目隔离 |
| K095 | P12 U03 | 选装 | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `ZX_CODE_WORKBENCH_PROJECTS` | 显式项目列表优先，查未授权工作区不能追加 |
| K096 | P12 U03 | 选装 | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `ZX_CODE_WORKBENCH_REPO` | 单仓配置也锁定范围，核对切换和旧代次 |
| K097 | P12 U03 | 开发 | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `workspaceRegistry` | 无固定清单时才从工作区解析，复核探索结果归属 |
| K098 | P13 U02 | 选装 | `desktop/plugin-project/zx-governance/src/index.ts` | `WEKNORA_BASE_URL` | 实库地址单独指定，查断网演练和误发布 |
| K099 | P13 U02 | 选装 | `desktop/plugin-project/zx-governance/src/index.ts` | `ZX_GOVERNANCE_KB` | 指定候选库，切换后复核授权及历史结论 |
| K100 | P13 U02 | 开发 | `desktop/plugin-project/zx-governance/src/client.tsx` | `requestDraftInitialization` | 辅助调查只初始化空草稿，查已有输入保留 |
| K101 | P14 | 样品 | `desktop/plugin-project/zx-data-workbench/src/index.ts` | `profileContext` | 样品要求已登录绝对目录，缺失时拒绝，主聊问数另验 |
| K102 | P14 | 样品 | `desktop/plugin-project/zx-data-workbench/src/client.tsx` | `verify` | 凭证核对仅看样品条件，不能声明生产上线 |
| K103 | P14 | 样品 | `desktop/plugin-project/zx-data-workbench/src/client.tsx` | `infer` | 推理和问数分别核对模型与访问范围 |
| K104 | U01 P07 | 开发 | `plugin/plugins/zx-office/scripts/build-target.mjs` | `ZX_OFFICE_BUILD_TARGET` | 默认 windows-x64，另有 linux-x64，参数与环境冲突应拒绝 |
| K105 | U01 U06 | 开发 | `plugin/plugins/zx-office/src/office-start.ts` | `officeWebBootstrap` | Web 启动、建会话和票据交换待联调，未确认生产接入 |

## 侧栏偏好和限制

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| K106 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `listLimit` | 列表上限 · 1000，对照实际配置和旧档 |
| K107 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `createTimeoutMs` | 创建超时毫秒 · 120000，对照实际配置和旧档 |
| K108 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `autoOpenSubagent` | 自动展开子任务 · true，对照实际配置和旧档 |
| K109 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `autoOpenJobs` | 自动展开任务 · true，对照实际配置和旧档 |
| K110 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksViewMode` | 任务视图 · graph，对照实际配置和旧档 |
| K111 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksAutoFoldSettled` | 折叠完成任务 · true，对照实际配置和旧档 |
| K112 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksAutoFoldBranches` | 折叠分支 · true，对照实际配置和旧档 |
| K113 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksAutoFoldIdle` | 折叠空闲任务 · true，对照实际配置和旧档 |
| K114 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `jobsAutoCollapse` | 自动折叠任务 · true，对照实际配置和旧档 |
| K115 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `mobileNoAutoOpen` | 移动端禁止自动展开 · true，对照实际配置和旧档 |
| K116 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `mobileDefaultTree` | 移动端默认树 · true，对照实际配置和旧档 |
| K117 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `agentOpenTools` | 智能体打开工具 · false，对照实际配置和旧档 |
| K118 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `editorExplorer` | 编辑器资源管理器 · false，对照实际配置和旧档 |
| K119 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `editorGitGutter` | 编辑器版本栏 · true，对照实际配置和旧档 |
| K120 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `explorerExclude` | 排除规则 · EXPLORER_EXCLUDE_DEFAULTS，对照实际配置和旧档 |
| K121 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `customCss` | 自定义样式字段 · string，对照实际配置和旧档 |
| K122 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `htmlViewerNoSandbox` | 取消沙箱选项 · false，对照实际配置和旧档 |
| K123 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `htmlViewerDefaultUnsafe` | 默认不安全模式 · false，对照实际配置和旧档 |
| K124 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tabsEnabled` | 各标签未指定时启用 · {}，对照实际配置和旧档 |
| K125 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `viewersEnabled` | 各查看器未指定时启用 · {}，对照实际配置和旧档 |
| K126 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `pluginSettings` | 插件独立设置 · {}，对照实际配置和旧档 |
| K127 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideRows` | 引导页最多行数 · 6，对照实际配置和旧档 |
| K128 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideOrder` | 引导项排序 · []，对照实际配置和旧档 |
| K129 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideHidden` | 逐入口隐藏规则 · {}，对照实际配置和旧档 |
| K130 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideAlign` | 引导对齐 · center，对照实际配置和旧档 |
| K131 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideTakeover` | 接管引导页 · true，对照实际配置和旧档 |

## 技能、市场和办公构建

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| K132 | P04 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/sidebar-entry` | 返回 both 且启用，核对宿主实际入口 |
| K133 | P04 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/enable` | 按技能启用，查下一轮可见性 |
| K134 | P04 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/disable` | 按技能停用，检查无原生来源回流 |
| K135 | P04 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/delete` | 仅个人范围删除，验证共享来源受保护 |
| K136 | P04 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/trash-restore` | 单验个人回收站恢复，避免覆盖 |
| K137 | P06 | 随包 | `desktop/plugin-project/dsh-market-pro/scripts/build.mjs` | `zx-market` | 构建委托企业 Host，原版 Host 配置不代表制品有效值 |
| K138 | P06 | 原版 | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `enabled` | 原版默认 true，查企业适配实际实现 |
| K139 | P06 | 原版 | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `aiAssistantEnabled` | 原版默认 true，查企业制品是否提供 |
| K140 | P06 | 原版 | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `telemetryEnabled` | 原版默认 true，不能据此断言有流量，查随包实现与出站 |
| K141 | P06 | 原版 | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `featuredRandomEnabled` | 原版默认 true，查企业首页 |
| K142 | P07 U01 | 运行 | `plugin/plugins/zx-office/scripts/engine.mjs` | `ZX_OWNER_PID` | 父进程退出时回收引擎，复核异常退出 |
| K143 | P07 U01 | 运行 | `plugin/plugins/zx-office/scripts/engine.mjs` | `ZX_PARENT_ORIGIN` | 限制嵌入页面来源，拒绝未授权来源 |
| K144 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/engine.mjs` | `installWebDialogPatch` | 对应桌面构建采用原生对话框，验证取消 |
| K145 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/engine.mjs` | `serveWebApi` | 对应桌面替换段去除通用 Web API 兜底，查未授权调用 |

## 治理和代码知识开发增量

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| K146 | U02 P13 | 开发 | `desktop/plugin-project/zx-governance/src/cleaning.ts` | `checkDecision` | 清洗行决策与原件分开，检验非法选项 |
| K147 | U02 P13 | 开发 | `desktop/plugin-project/zx-governance/src/cleaning.ts` | `finalize` | 核对确认和导出前未决项 |
| K148 | U02 P13 | 开发 | `desktop/plugin-project/zx-governance/src/triage.ts` | `prioritize` | 分流优先级，核对复核后结果 |
| K149 | U02 P13 | 开发 | `desktop/plugin-project/zx-governance/src/survey.ts` | `inspections` | 调查补件、范围例外、期限金额和待核段落，验失败回退 |
| K150 | U02 P13 | 开发 | `desktop/plugin-project/zx-governance/src/assistant.ts` | `citations` | 核对助手引用归属和旧结论失效 |
| K151 | U03 P12 | 开发 | `desktop/plugin-project/zx-code-workbench/src/shared/workbench.ts` | `explore` | 按 generation 和关键词查询，旧代次不得冒充最新 |
| K152 | P07 U01 | 开发 | `plugin/plugins/zx-office/package.json` | `zx-office` | 公共仓迁移副本的包身份，按版本页核对，兼容性待验 |
| K153 | P07 U01 | 开发 | `plugin/plugins/zx-office/src/index.ts` | `DSH_OFFICE_ELECTRON` | 显式引擎优先，检查嵌入模式及缺失错误 |
| K154 | P07 U01 | 开发 | `plugin/plugins/zx-office/src/index.ts` | `DSH_OFFICE_FONT_DIR` | 有值才传入字体目录，测离线回退 |
| K155 | P08 U01 | 开发 | `plugin/plugins/zx-office/src/word-selection.ts` | `ReadScope` | 迁移后复验选区范围、混排和时间限定词，不能推断已含各分支修复 |
| K156 | D03 P01 P02 P04 P05 P07 | 预装 | `desktop/apps/desktop/config/windows-packaging/pilot-inputs.json` | `candidates` | 四个原包的宿主范围不含目标版，侧栏另有导入迁移。隔离组装后仍须验收，未改原包 |
| K157 | P11 | 选装 | `desktop/plugin-project/zx-visual-workbench/src/host/project-conversation-native.ts` | `scoped.tools.setRoot` | 仅数图项目与画廊绑定新工具注册表，切换会话后重新判断权限 |
| K158 | P12 U03 | 选装 | `desktop/plugin-project/zx-code-workbench/src/client/Graph.tsx` | `useRef<Sigma` | React 19 按图实例释放引用，卸载后允许重新挂载 |
| K159 | P13 U02 | 选装 | `desktop/plugin-project/zx-governance/package.json` | `0.3.0-rc.2` | 治理工作台候选在新宿主使用锁定的 0.1.13 容器，复查旧数据及条目隔离 |
| K160 | P14 | 选装 | `desktop/plugin-project/zx-data-workbench/package.json` | `0.3.0-rc.2` | 业务本体使用 0.1.13 容器并复用宿主 React 和 React DOM。独立装载六表样本并返回，Windows 离线 worker 另验 |
| K161 | P07 D03 | 运行 | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `adaptOfficeHome` | 预装办公 0.21.8 必须等查询结束且引擎就绪才允许新建。启动失败时保留错误和刷新按钮 |
| K162 | A01 P07 D03 | 品牌 | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `adaptOfficeBrand` | 仅对已固定摘要的办公 0.30.0 首页使用智询桌面图标。图标绑定缺失或重复时拒绝组装，复验深浅主题与三个编辑器 |
| K163 | A01 P07 D03 | 品牌 | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `adaptOfficeTitle` | 仅冻结候选 0.30.0 表格与演示页改用智询标题，原标签缺失或不唯一时阻止装配。核对实际编辑器标题。 |
| K164 | P03 | 装配 | `desktop/plugin-project/dsh-context/package.json` | `guides/README_*.md` | 选装上下文的八种语言分别绑定本地说明。核对实际归档路径、介绍与 /context，不打入旧推广说明。 |
