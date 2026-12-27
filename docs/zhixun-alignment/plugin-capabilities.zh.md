# 插件能力清单

A09 · C02 · D03 · F298–F301 · H087　[Windows 独立研发包](research-edition.zh.md)　沿用现有七个预装插件，未更改插件代码或权限。

[English](plugin-capabilities.md) | 中文

**统一编号。** 下表同时收录历史底座、RC2 新增项与公共办公开发增量。首列编号可用 [维护命令](maintenance.zh.md) 查询适用范围。字段表示核对试点配置，配置表示比对宿主允许和拒绝清单，定位表示只查源码路径和定位词。点号后是行为回归目标，括号内为相关测试文件。实际覆盖和通过情况查[验收记录](verification.zh.md)。

[总目录](README.zh.md) · [台账](customization-ledger.yaml) · [底座定制清单](base-customizations.zh.md) · [宿主接口清单](host-interfaces.zh.md) · [版本](versions.zh.md) · [维护与核查](maintenance.zh.md)

从 P01 至 P14 查 12 个源码目录。预装指标准清单选中的包族，随包指同一制品或依赖。选装指未列入标准清单，仍要核对实际可分发范围。联动须可缺省。运行与偏好记录源码声明。原版指另有企业适配的参考实现。开发和样品不推断已部署。涉及 U 的行含本地增量，先对照版本页。

先按清单核对包名、版本、摘要及导出，再只装目标工作台完成任务，最后装可选联动。侧栏按动态 ID 保存偏好，必须核对已注册项和未设置时的默认值。记忆允许写入与自动回写分开。办公本地版按构建替换和通道分别验，通道限制不能外推为整个宿主不支持该文件类型。

查法为明细编号 → 原台账编号 → 需求、版本和复验。路径首段为台账中的仓库别名。定位列可在源码内搜索。最后一列的检查动作均为复验要求，实测结论查[验收记录](verification.zh.md)。

## 工作台入口与交付关系

RC2 · K005、K196。综合预览将抽屉从 0.1.14 升至 0.1.15，人力画像继续按原键注册。代码知识 0.7.3 在备用入口、仓库页和项目标题使用与抽屉一致的代码图标。保留面板 ID、名称和排序。按[代码入口](../../plugin-project/dsh-worktable/docs/code-entry.md)运行 npm.cmd run test:sidebar 核对宽窄图标和卸载行为。

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K001 | P01 D03 | 预装 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `createPublishedViews` | 按已发布项与可用主面板交集显示，未安装不应空跳 | 已发布面板注册 | 按工作台 ID 迁移发现规则 | 定位 · 单装、停用及卸载后枚举面板 |
| K002 | P01 | 随包 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `wt-development-sample` | 内置示例面板，单验个人工作台 | 已发布面板注册 | 按工作台 ID 迁移发现规则 | 定位 · 单装、停用及卸载后枚举面板 |
| K003 | P01 P07 | 联动 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `zx-office` | 抽屉识别办公入口，检查重入及无抽屉时文件入口 | 已发布面板注册 | 按工作台 ID 迁移发现规则 | 定位 · 单装、停用及卸载后枚举面板 |
| K004 | P01 P11 | 联动 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `visualWorkbenchId` | 数图入口须匹配主面板，检查单装 | 已发布面板注册 | 按工作台 ID 迁移发现规则 | 定位 · 单装、停用及卸载后枚举面板 |
| K005 | P01 P12 | 联动 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `codeWorkbenchId` | 代码入口随主面板，核对卸载 | 已发布面板注册 | 按工作台 ID 迁移发现规则 | 定位 · 单装、停用及卸载后枚举面板 |
| K006 | P01 P13 | 联动 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `zx-governance` | 治理入口核对撤权与重复注册 | 已发布面板注册 | 按工作台 ID 迁移发现规则 | 定位 · 单装、停用及卸载后枚举面板 |
| K007 | P01 P14 | 联动 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `zx-data-workbench` | 样品入口不证明生产问数可用 | 已发布面板注册 | 按工作台 ID 迁移发现规则 | 定位 · 单装、停用及卸载后枚举面板 |
| K008 | P02 D03 | 预装 | `desktop/plugin-project/dsh-better-sidebar-original/cordis.patch.yml` | `disabled` | 已有同包其他已启用 ID 时停用本行，检查侧栏只装一次 | 侧栏与可选包装配 | 保留旧 ID、去重和缺包回退 | 定位 · 用重复 ID 和缺包启动 |
| K009 | P02 A11 | 预装 | `desktop/plugin-project/dsh-better-sidebar-original/src/client/index.tsx` | `betterSidebar` | 侧栏服务和文件预览，验证只读及停用后原件 | 侧栏与可选包装配 | 保留旧 ID、去重和缺包回退 | 定位 · 用重复 ID 和缺包启动 |
| K010 | P03 | 选装 | `desktop/plugin-project/dsh-context/cordis.patch.yml` | `dsh-context` | 保留旧配置身份，包名 zx-context，核对独立安装及命令 | 侧栏与可选包装配 | 保留旧 ID、去重和缺包回退 | 定位 · 用重复 ID 和缺包启动 |
| K011 | P04 D03 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/cordis.patch.yml` | `skills-manager` | 标准与基础办公锁版单列，复核安装包技能目录 | 技能管理与来源限制 | 保留回环地址判定 | 定位 · 比较本机及非本机请求 |
| K012 | P04 C03 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `isLoopbackHost` | 核对本机访问边界、个人导入与禁用 | 技能管理与来源限制 | 保留回环地址判定 | 定位 · 比较本机及非本机请求 |
| K013 | P05 D03 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-bundle` | 历史行为已停用。记忆 Lite 组，核对配套依赖完整及重复加载 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K183 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/src/index.js` | `applyMemoryViewGuidance` | 历史行为已停用。记忆 Lite 0.5.45 在有视图时追加历史 148、可选策略 149 和启用的路由 150。无视图不追加，无需其他工作台 | RC2 · 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K184 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/pack-web.mjs` | `webCheckpoints` | 两个 x64 离线服务归档包含同版 Web 包和本机 Electron。恢复写入仅修改服务副本。 | 公共办公 · 0.30.18 单用户双平台 | 同代重建并验证三份渲染资源 | 定位 · 核对宿主包、原生程序和离线资源 (`plugin/plugins/zx-office/tests/web-bundles.mjs`) |
| K185 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/src/web-runtime.ts` | `startWebOffice` | 仅 x64。Windows 使用 PE 和隐藏窗口，Linux 使用 ELF 和可选 Xvfb。只监听回环，MCP 关闭，退出回收本实例。 | 公共办公 · 0.30.18 单用户双平台 | 升级复验环境白名单与停止 | 定位 · 拒绝错平台并验证三类文件重启 (`plugin/plugins/zx-office/scripts/verify-web.mjs`) |
| K186 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/src/web/working-file.ts` | `before.ino` | Windows 读取前比对文件与句柄身份。拒绝链接和替换，保留原件。 | 公共办公 · 0.30.18 单用户双平台 | 保留检查点和写入冲突保护 | 定位 · 硬链接拒绝及工作副本恢复 (`plugin/plugins/zx-office/tests/web-working-file.test.mjs`) |
| K187 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/deploy/install-web.mjs` | `payload.tar.gz` | 管理员在私有目录按 x64 平台离线选包。校验摘要后解压，拒绝覆盖已存在的版本，不修改宿主配置。 | 公共办公 · 0.30.18 单用户双平台 | 随归档交付同代摘要和安装工具 | 定位 · 校验选包、损坏和重复安装 (`plugin/plugins/zx-office/tests/office-deploy.test.mjs`) |
| K188 | P07 | 开发 | `plugin/plugins/zx-office/scripts/catalog.mjs` | `ZX_DESKTOP_PICKER` | src/index.ts 给桌面引擎传 1。Windows 无可见父窗时临时置前，2.5 秒后撤销，结束销毁。Web 不启用。 | 公共办公 · 0.30.19 原生文件框 | 升级保留原生目录记忆和一次性授权，复核可见父窗 | 定位 · --word-picker 核验系统层级、释放和取消 (`plugin/plugins/zx-office/scripts/home-test.mjs`) |
| K189 | P08 | 开发 | `plugin/plugins/zx-office/src/word-font.ts` | `fontCommand` | 明确单字体命令只改冻结选区。复核会话与选区，已有修订拒写。 | 公共办公 · 0.30.19 scripts/word-font.mjs 调用 setFont | 迁移选择范围和工具栏字体槽，保留文字替换保护 | 定位 · 检查指令、混排、范围、修订和保存重开 (`plugin/plugins/zx-office/tests/word-font.test.mjs` `plugin/plugins/zx-office/scripts/selection-font-test.mjs`) |
| K190 | P07 | 开发 | `plugin/plugins/zx-office/src/office-run.ts` | `OfficeRun` | 只读请求不展示写工具，执行前复核本轮权限、取消及实时工具。按读、写、定位、批注和保存结果反馈 | 公共办公 · 0.30.20，独立运行 | 升级保留原生工具名及执行前复核，复查读写分离 | 定位 · 拒绝越权，授权后核对保存结果 (`plugin/plugins/zx-office/tests/office-authority.test.mjs` `plugin/plugins/zx-office/tests/office-authority-ui.mjs`) |
| K191 | P08 | 开发 | `plugin/plugins/zx-office/src/word-draft.ts` | `reviewTools` | 查询修订、脚注和批注时开放对应原生读取。选区总结只读，排版保留文字，批注限制到锚点 | 公共办公 · 0.30.20，独立运行 | 升级保留原生工具名及执行前复核，复查读写分离 | 定位 · 拒绝越权，授权后核对保存结果 (`plugin/plugins/zx-office/tests/office-authority.test.mjs` `plugin/plugins/zx-office/tests/office-authority-ui.mjs`) |
| K192 | P09 | 开发 | `plugin/plugins/zx-office/src/office-intent.ts` | `restrictedRequest` | 只读核对不允许写单元格。明确定位可选中区域，保留原有表格范围校验 | 公共办公 · 0.30.20，独立运行 | 升级保留原生工具名及执行前复核，复查读写分离 | 定位 · 拒绝越权，授权后核对保存结果 (`plugin/plugins/zx-office/tests/office-authority.test.mjs` `plugin/plugins/zx-office/tests/office-authority-ui.mjs`) |
| K193 | P10 | 开发 | `plugin/plugins/zx-office/src/office-intent.ts` | `notesPage` | 只读演示不执行脚本或更改页面。明确指定页的备注请求仅允许该页 setNotes | 公共办公 · 0.30.20，独立运行 | 升级保留原生工具名及执行前复核，复查读写分离 | 定位 · 拒绝越权，授权后核对保存结果 (`plugin/plugins/zx-office/tests/office-authority.test.mjs` `plugin/plugins/zx-office/tests/office-authority-ui.mjs`) |
| K194 | P07 | 开发 | `plugin/plugins/zx-office/src/home.tsx` | `brandIcon` | 办公首页和编辑器共用智询 brand.png。保留专业首页类型图标。 | 公共办公 · 0.30.21，独立运行，K162 仅处理冻结旧包 | 升级核对批准图标摘要和双端面板嵌入资源，缺失时停止构建 | 定位 · 拒绝旧图标，复核首页图片实际字节 (`plugin/plugins/zx-office/tests/office-brand.test.mjs`) |
| K195 | P07 P08 P09 P10 | 开发 | `plugin/plugins/zx-office/scripts/office-brand.mjs` | `brandPage` | 引擎副本设置智询页面标题。brandWordTitle 仅修正 Word 空状态。 | 公共办公 · 0.30.21，独立运行，K163 仅处理冻结旧包 | 完整和单页构建共用匹配点，缺失或重复时停止，原文件名不变 | 定位 · 逐页断言标题、正文及文件名保留 (`plugin/plugins/zx-office/tests/office-brand.test.mjs`) |
| K196 | P01 P15 | 开发 | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `zx-hr-profile` | 左下抽屉按主面板注册显示人力画像入口，停用即隐藏 | RC2 · 抽屉候选 0.1.15 | 保留排序键与双语名称，无需安装其他业务台 | 定位 · 核对宽窄抽屉注册与释放 (`desktop/plugin-project/dsh-worktable/04_test/published-lifecycle.test.mjs`) |
| K197 | P15 | 开发 | `plugin/plugins/zx-hr-profile/src/Organization.tsx` | `Studio` | 1.0.30 · b7e13a2 · scripts/roster-ui-check.mjs 从花名册进入两个单位，在原五维页签依次核对岗位、分工、评价、成果和投入。 1.0.29 · 89321c0 · src/Organization.tsx、src/Scope.tsx 进入传统看板时回到当前对象首页，清除旧图表分页与证据状态。员工第三维显示能力素质，保留资料卡自适应。scripts/profile-height-check.mjs 验证。 对话内推荐问题沿用 K199 的收放规则。 · 智询洞察复用 ProfileRibbon 两行布局，首行返回、传统看板和员工或组织，次行图标在文字上方。src/reading-density.css 取消 data-reading=true 的单行特例，沿用既有命令与权限。 [随包离线运行 1.0.0](portrait-local-data.zh.md) · [本地文件 0.1.49](portrait-local-data.zh.md) · 花名册、组织和员工九维从本机 DuckDB 文件取数。公共插件 data/csv 提供同一拟真快照的逐表 Excel 导出。归档不含业务文件。原远程方式见历史验证。 [OpenCode Go](opencode-go.zh.md) · 使用宿主目录，选择只作用于当前画像。 [员工与组织专项功能栏](portrait-ribbon.zh.md) · ProfileRibbon 以正常亮度展示员工七项、组织四项，点击不执行操作，移除旧命令与右侧工具。 [分层对照与技能](portrait-037.zh.md) [0.1.39 双概览和九维](portrait-nine.zh.md) · 80ec4ff，复用 K198 头像，见 layered-check.mjs。 0.1.37 同名部门按完整路径分开，双概览九维使用固定扩展数据。 [用人与培养](portrait-decision.zh.md) 0.1.37-decision.1 独立候选。 [三段式解读](portrait-sections.zh.md) 0.1.37-sections.1 独立候选。 [各维度人力汇报](portrait-brief.zh.md) 0.1.39 内置技能 8c293a8 · 0.1.38 · 54c9c43 本机演示。 [分层画像与固定快照](portrait-036.zh.md) 0.1.36 两概览九维双视角与部门工时联动。 [建议式解读](portrait-advisory.zh.md) 0.1.36-advisory.1 全部指南与示范统一建议式措辞。[九维案例](portrait-034.zh.md) 0.1.34 各维三个案例与指南一起打包校验。[解读技能](portrait-033.zh.md) 0.1.33 独立包核对九维技能正文，只在解读时展示方法。[P15 组织网络与管理分析卡 0.1.32](portrait-032.zh.md) 九维按问题分组，三个部门并排展示，切换同级投入指标，建议在原组内更新。 0.1.31 按卡片装配九维技能，查看依据显示方法，保留独立运行。[复验](portrait-031.zh.md)。独立候选 0.1.30 按九维生成，可回看各项来源，见 [解读](portrait-030.zh.md)。采用紧凑字号，首页主标题上限 30 像素。进入人力画像预读花名册首页，等待时展示智询标识和智能生成中提示。员工入口先看花名册，按单位、部门与管理事项筛选，手选列或由所选模型制表，返回保留原行。组织四维和员工五维按范围复用快照。传统看板分六种布局，不调用模型。智能画像按层级展示岗位树和工时对照，支持单卡换图、选卡联动及组下建议。WeKnora 按范围只读，所选模型逐次接收人力专家角色，未选模型保留统计 | src/ProfileRibbon.tsx 在各智能视图中按上图下文布局。独立插件 · Windows 0.1.35 [P15 首次进入与等待页 0.1.35](portrait-035.zh.md) 集团空闲预取，接管同一请求并统一加载反馈。 | 升级沿用两行默认布局。内置 ECharts 6.1.0。保留 H088、三份内置技能、员工概览、传统看板及 031 适配器。H090 仅给已选模型。保留 dimensions.ts 指标、explore.ts 校验与 QueryView.tsx 计算结果呈现 随插件升级，无办公依赖。 | 定位 · scripts/check-ribbon.mjs 核对三档宽度、80 像素第二行和图标位置。核对九维引用、复任、交集、换人与工时范围。检查 1366 × 768 名册有 12 个完整行。检查首屏只预读一次、智询加载、返回命中、花名册筛选、缓存隔离、强制刷新、方案校验、原位返回和 1366 × 768 深浅看板、一级单位三页、员工下钻返回、组织树、分层工时、单卡隔离、跨卡模型分析和无模型提示 (`plugin/plugins/zx-hr-profile/tests/advisory.test.mjs` `plugin/plugins/zx-hr-profile/scripts/verify-skill-package.mjs` `plugin/plugins/zx-hr-profile/tests/methods.test.mjs` `plugin/plugins/zx-hr-profile/src/reading.ts` `plugin/plugins/zx-hr-profile/src/register.css` `plugin/plugins/zx-hr-profile/src/insights.css` `plugin/plugins/zx-hr-profile/src/Scope.tsx` `plugin/plugins/zx-hr-profile/tests/loading.test.mjs` `plugin/plugins/zx-hr-profile/src/Loading.tsx` `plugin/plugins/zx-hr-profile/scripts/snapshot-check.mjs` `plugin/plugins/zx-hr-profile/src/directory.ts` `plugin/plugins/zx-hr-profile/tests/register.test.mjs` `plugin/plugins/zx-hr-profile/src/RegisterView.tsx` `plugin/plugins/zx-hr-profile/src/EmployeeBoard.tsx` `plugin/plugins/zx-hr-profile/src/PeerWork.tsx` `plugin/plugins/zx-hr-profile/tests/leadership.test.mjs` `plugin/plugins/zx-hr-profile/src/ClassicBoard.tsx` `plugin/plugins/zx-hr-profile/src/profilePrompt.ts` `plugin/plugins/zx-hr-profile/src/GroupBoard.tsx` `plugin/plugins/zx-hr-profile/src/generation.ts` `plugin/plugins/zx-hr-profile/src/display.ts` `plugin/plugins/zx-hr-profile/src/Visuals.tsx` `plugin/plugins/zx-hr-profile/tests/layout.test.mjs` `plugin/plugins/zx-hr-profile/src/stream.ts` `plugin/plugins/zx-hr-profile/tests/stream.test.mjs` `plugin/plugins/zx-hr-profile/src/dimensions.ts` `plugin/plugins/zx-hr-profile/tests/dimensions.test.mjs` `plugin/plugins/zx-hr-profile/scripts/portrait-electron.mjs` `plugin/plugins/zx-hr-profile/tests/explore.test.mjs` `plugin/plugins/zx-hr-profile/tests/generation.test.mjs`) HR_LAYOUT=ribbon 运行 portrait-electron.mjs 复验正常亮度、点击无动作与零新增请求。  [九维画像打包](portrait-pack.zh.md) |
| K198 | P15 | 开发 | `plugin/plugins/zx-hr-profile/scripts/build.mjs` | `--demo-faces` | [通用头像和部门照片](portrait-faces.zh.md) · 仅本机显式构建。 | 独立插件 · 0.1.37-portraits.4 按工号匹配六张职业照，无照片或解码失败按登记性别显示两个通用图标之一。 | 升级保留 Face、staffKey 和 037 连接器。无其他工作台依赖，普通包清空映射，未映射回退姓氏。 | 定位 · 运行 tests/faces.test.mjs、check-illustrations.mjs 和 HR_LAYOUT=faces，核对 62 页、899 男、627 女、6 张照片及跨页一致性（见验收记录） (`plugin/plugins/zx-hr-profile/scripts/check-faces.mjs`)  [九维画像打包](portrait-pack.zh.md) |
| K199 | P15 | 开发 | `plugin/plugins/zx-hr-profile/src/PortraitConversation.tsx` | `PortraitConversation` | 1.0.30 · b7e13a2 · src/scope-insights.ts 的“这项工作下一步看什么？”与近期成果共用个人分工记录。 [原生画像会话](portrait-chat.zh.md) · 1.0.29 · 89321c0 · src/ChatQuestions.tsx 按本轮消息控制推荐问题。scripts/question-toggle-check.mjs 验证空态、发送、停止和手动展开。 · src/reading-basis.ts 和 src/scope-insights.ts 按问题返回在岗率、出差城市、目的和分组评语 · 默认隐藏左侧对话，追问时展开。src/Loading.tsx 提供生成反馈。scripts/conversation-demo.mjs 验证输入、停止与隔离。沿用 1.0.2-portraits.5 · a95926b · 组织和员工概览、九维追问、智询洞察和共用的空模型目录均不显示模式标签。保留对象名和数据日期，发送与停止仍靠右。旧宿主回退输入框使用相同布局。 | 独立插件 · 宿主与插件按会话工厂配套升级，保留本地回退。 | 替换前复验对象隔离、停止及关闭模型。 | 定位 · 无模式标签，右侧发送，隔离对象。 (`plugin/plugins/zx-hr-profile/scripts/conversation-demo.mjs`) |
| K200 | P15 | 开发 | `plugin/plugins/zx-hr-profile/src/InsightPage.tsx` | `InsightPage` | K200 K201 · 1.0.30 · b7e13a2 · [员工画像](portrait-insight.zh.md)覆盖本部和飞创 774 人。 | runtime/roster_cases.py、src/scope-insights.ts 和 src/review360.ts 将个人分工、适用评价组与五维联动，保留出差地图和历年绩效。 | 沿用 K197 至 K199、K201 和 H088 至 H092，F305 锁定两包。非本批次不补写。 | 定位 · tests/roster_sample_test.py 仅抽 11 人，scripts/roster-ui-check.mjs 抽查总监和工程师的五维与分组反馈。 (`plugin/plugins/zx-hr-profile/scripts/insight-check.mjs`) |
| K201 | P15 | 开发 | `plugin/plugins/zx-hr-profile/src/AnalysisEngine.tsx` | `AnalysisEngine` | K201 · 1.0.30 · b7e13a2 · runtime/roster_cases.py 在轮岗安排后按工号关联个人分工，补八份本科学历。检查 tests/roster_sample_test.py，非本批次不启用。 [AI 分析引擎](portrait-local-data.zh.md) · 1.0.28 · 46f476b · runtime/portrait_source.py 与 runtime/profile_queries.py 在固定 V1.3 场景临时补齐年度与城市，tests/continuity_test.py 复验，原库只读 · src/analysis-demo.css 更新组织和成果配色，标签状态与授权不变 · 四步标签管理 · a1d1bed 标签分组及分布，继承 ef1b785 | K201 · 788a6de · 1.0.13 · 指定批次由 runtime/portrait_source.py 的 prepare_review_history 提供个人年度结果，runtime/standard_catalog.py 和 runtime/tag_workflow.py 对同一记录重新计算。原库及既有发布快照保留。 升级保留只读库，tests/tag_workflow_test.py 核对三年两优和缺年。 K201 · 642ddc6 · P15 F305 Windows RC2 综合预览用 1.0.21-portraits.5 替换 1.0.20，保留双库与预览数据。数据源管理配置差旅与财务样例，跨标签复用字段。 P15 · H089 · F296。升级时同步 scripts/zhixun-hr-preview.json，核对通用及头像版本、技能和客户端摘要。执行 node --test scripts/zhixun-alignment/tests/package-windows-preview.spec.ts，验收见 windows-development.zh.md。备份 backup/hr-source-preview-121-20261227。 历史记录 · K201 · 55ebca3 · 数据源管理统一维护本地字段语义和 MCP 系统，取代逐标签配置。标签第二步按适用对象选择共享字段，版本变更需重新选择。保留本地验证与会话范围，不调用外部系统。 P15 · H089 · F296。保留 src/SourceBrowser.tsx、McpConfig.tsx 和 tag-mcp.ts 中的共享目录与快照，scripts/tag-demo-check.mjs 复测字段语义、跨标签引用、删除限制与追溯。备份 backup/hr-source-directory-20261227。 历史记录 · K201 · 28f71cc · 标签设计空间第二步支持差旅、财务及自定义 MCP 字段本地校验和多系统证据追溯。保持工作台 MCP 关闭，未开放真实连接。 P15 · H089 · F296。保留 src/McpConfig.tsx、src/tag-mcp.ts 和 DemoWizard.tsx 的 MCP 配置。scripts/tag-demo-check.mjs 核对多系统字段、复核与结果追溯。备份 backup/hr-mcp-fields-20261227。 历史记录 · K201 · 0ccf10d · 欢迎页引擎高亮与配图同步。指针或键盘选中时显示标签分布、规则与验证结果，取代保留上一张画像的行为。 P15 · H089 · F296。保留 src/Home.tsx 中 EnginePreview 与 active 共用的选择状态。preview-portrait.cmd 启动，HR_LAYOUT=engine 时 scripts/engine-check.mjs 检查引擎标题、四块内容与切回。备份 backup/hr-engine-welcome-20261227。 历史记录 · K201 · 7a58bc4 · 标签总览按组织四维、员工五维列出 117 项，另列 36 项动态取值口径。支持画像原文和对象检索、依据追溯与引用。 P15 · H089 · F296。保留 src/TagGallery.tsx、src/portrait-tags.ts 的 origins 和 src/portrait-fields.ts。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 234 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-portrait-tag-index-20261227。 历史记录 · K201 · 8e2dfbc · 标签总览按五个维度展示。可引用基础标签设置条件，复核后立即运行，卡片回查本地批次。 P15 · H089 · F296。保留 src/TagGallery.tsx 与 src/tag-condition.ts 的 derive。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-tag-gallery-20261227。 历史记录 · K201 · c3b8814 · 洞察结果支持组织与员工筛选、相同结论合并、证据与提示词查阅、按版本和批次追溯生成任务并返回。只展示本地已完成任务。 P15 · H089 · F296。保留 src/ResultLibrary.tsx 与 src/demo-results.ts 的 queryResults。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-insight-results-20261227。 历史记录 · K201 · b91693e · 标签设计空间的任务中心按六种状态调度洞察，支持三条并行、批量暂停、重试和结果回查。进度仅在本地会话生效。 P15 · H089 · F296。保留 src/TaskConsole.tsx 与 src/demo-queue.ts 的 control、tick。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-task-console-20261227。 历史记录 · K201 · d751ce4 · 标签设计空间移除演示标记、路线和整页重置。智询操作、弹窗、页签和独立窗口统一使用头像。离开时确认清空，正式数据不变。 P15 · H089 · F296。保留 src/brand.png 与 src/DemoArt.tsx 的 Brand。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-tag-design-20261227。 历史记录 · K201 · c08b629 · 智询用本地模板起草标签和提示词，推荐字段、标色和样本，预审后由人员复核发布。未调用模型。 P15 · H089 · F296。保留 src/brand.png 与 src/demo-assistant.ts 的 propose。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-demo-advisor-20261227。 历史记录 · K201 · 07153bd · 演示标签按事实、达标、关注、预警筛选，按结果条件显示文字和颜色。历史任务保留原规则。 P15 · H089 · F296。保留 src/AnalysisDemo.tsx 的含义筛选和 src/demo-rules.ts 的 signalFor。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-tag-colors-20261227。 历史记录 · K201 · 98cefb2 · 标签演示改为紧凑清单，逐条保留草稿和刷新配置，发布前核对样本依据，任务按批次回查。 P15 · H089 · F296。保留 src/AnalysisDemo.tsx 的批次筛选和 src/demo-rules.ts 的 resolvePlan。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-demo-review-20261227。 历史记录 · K201 · f14cf0f · 标签演示仅可选定时或手动刷新，目录、详情与任务回显选择，不启动调度。 P15 · H089 · F296。保留 src/DemoWizard.tsx 的 dm-refresh 与 src/demo-rules.ts 的 refreshModes。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 验证 两项单选与发布后回显。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-demo-refresh-20261227。 历史记录 · K201 · f05bbc2 · 演示版将 11 个来源按关联标签展示字段用途，五类标签可筛选并打开详情抽屉。四步创建固定步骤与操作区，结果按对象复核。演示改名保留字段原名。 P15 · H089 · F296。保留 src/AnalysisDemo.tsx 与演示入口。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 验证 翻页、筛选、Esc 返回、字段用途、复核和历史结果。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-demo-ui-20261227。 历史记录 · K201 · 25a6d4c · 分析引擎演示版按五个主题展示 15 个标签，支持创建、复核、停启、任务和洞察追溯。使用本次会话的预设案例，不调用模型或写入正式库。 P15 · H089 · F296。保留 src/AnalysisDemo.tsx 与演示入口。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 验证 70 人与 4.6%、停用及历史结果。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-tag-demo-20261227。 历史记录 · K201 · 948eaf1 · 1.0.12 · src/Home.tsx 三个入口共用 Entry。鼠标进入或键盘聚焦时仅当前入口变绿，分析引擎保留右侧画像，点击进入数据源。 升级保留共享入口，scripts/engine-check.mjs 验证双主题和键盘。 历史记录 · K201 · 4e2c25c · 1.0.5 从新建标签或数据源查 912 个字段，其中 74 个可按对象和期间计算。保留双库与原接口权限，升级同步 scripts/zhixun-hr-preview.json。field_rules_test.py、engine-check.mjs 验证女性 632、未满 35 周岁 334、项目工时占比至少两成 667。 历史记录 · K201 · 5a056fe · 1.0.4 组织画像汇总有效的员工判定标签，区分资料不足与未覆盖。按单位、部门下钻到个人依据。保留双库、权限和接口，升级时同步 scripts/zhixun-hr-preview.json。tag_workflow_test.py、engine-check.mjs 验证 592/1509 和 23 人资料不足。 历史记录 · K201 · 6d20e40 · 1.0.3 前台与引擎统一只读 hr-data.duckdb，按批次和对象读取用户 hr-profile.duckdb 已启用的正式标签。缺失不补值，外层单库已退役。 升级保留用户工作库，随插件编入 runtime/profile_store.py。portrait_source_test.py、standard_source_test.py、tag_workflow_test.py 和 engine-check.mjs 核对 1,532 人、同名部门、两库错放、912 项字段、人工复核、发布与前台回读。 历史记录 · K201 · 76431be 引擎只列标签管理、任务中心和数据源管理。员工与组织画像从工作台首页进入。K201 engine-check.mjs 核对三个入口、窄窗标题和返回首页后的两种画像。K201 · 6f17bf0 内置当前 DuckDB 的 29 表、239 字段语义，按六个业务主题和非空覆盖检索。员工提示词可直接引用，保留本机修订。K201 engine-check.mjs 验证全空筛选、字段修订、跨表检索和重开，tag_workflow_test.py 验证全量字段与旧 ID。runtime/field_semantics.py 随独立插件编入，按表列类型匹配。K201 · 49540d8 分析引擎默认从数据源管理进入，29 张授权表可查字段、确认语义、引用到标签。工时按固定公式验证，员工 AI 草稿按引用在本机起草，未接模型。K201 engine-check.mjs 核对月工时和月份语义、提示词采用与重开、最新标签排序、工时依据及画像回归。SourceFields.tsx 和 field-dictionary.ts 随插件升级，单独运行。K201 · fbb769e 首页按员工、组织筛选四类定义，新建直达定义。统一四步流程取代六类弹窗，版本引用保留。K201 engine-check.mjs 核对直接新建、对象切换、提示词保留、依据复核及手动发布。TagWizard.tsx 与 TagViews.tsx 仅改页面。K201 · 047addd 按六类统计定义，先选类型再配置。固定已发布上游版本，详情可反查。AI 提取只存草稿。K201 engine-check.mjs 复验六类计数、司龄引用和组合发布。tag_workflow_test.py 验证换版、循环与越界拦截。TagRules.tsx、TagAtlas.tsx、TagLibrary.tsx 统计定义数，engine-check.mjs 核对分类、版本、移动。独立插件 · 清单、条件、公式、本地模板、逐项复核、运行记录。模型仅保留草稿。 | 取代 aa2adf8 五页，H089/H091 保留源文件只读，按用户及源路径隔离版本和结果。 | 定位 · 复验草稿重开、旧版隔离、范围及拒绝未复核发布。 (`plugin/plugins/zx-hr-profile/scripts/engine-check.mjs` `plugin/plugins/zx-hr-profile/tests/tag-workflow.test.mjs` `plugin/plugins/zx-hr-profile/tests/tag_workflow_test.py`) |
| K014 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-source-runtime` | 历史行为已停用。运行时来源，检查按需查询 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K015 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-source-documents` | 历史行为已停用。文档来源，测跨工作区隔离 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K016 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-strategy-default-three-tier` | 历史行为已停用。默认三层策略，核对停用后检索 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K017 | P06 D02 | 预装 | `desktop/plugin-project/dsh-market-pro/cordis.patch.yml` | `dsh-market-pro` | 企业市场界面，检查当前身份目录和无授权状态 | 企业市场适配 | 跟踪实际装入的提供方 | 定位 · 枚举最终包与命令提供方 |
| K018 | P06 D02 | 随包 | `desktop/plugin-project/zx-market/cordis.patch.yml` | `zx-market` | 市场 Host 适配与界面同制品，复验签名和撤销 | 企业市场适配 | 跟踪实际装入的提供方 | 定位 · 枚举最终包与命令提供方 |
| K019 | P07 D03 | 预装 | `desktop/plugin-project/zx-office/cordis.patch.yml` | `zx-office` | 一包承载三类编辑器，核实包身份和单装入口 | 办公包身份与装配 | 分别锁定预装和开发版本 | 定位 · 比对归档 ID、版本和摘要 |
| K020 | P07 A05 | 预装 | `plugin/plugins/zx-office/src/history-client.ts` | `registerWorkbenchHistory` | 文件独立回访，同名、缺失和主聊成果分别测 | 办公历史和成果入口 | 按宿主注册契约重新挂接 | 定位 · 单装打开历史和成果，再卸载 (`plugin/plugins/zx-office/tests/conversation-history.test.mjs`) |
| K021 | P07 A08 | 预装 | `desktop/plugin-project/zx-office/src/client.tsx` | `deliverables.file.actions` | 打开文件成果和另存，核对原件摘要 | 办公历史和成果入口 | 按宿主注册契约重新挂接 | 定位 · 单装打开历史和成果，再卸载 |
| K022 | P07 A03 | 预装 | `desktop/plugin-project/zx-office/src/client.tsx` | `conversation.chat.assistant-actions` | 回答操作挂载及移除，测重开不重复 | 办公历史和成果入口 | 按宿主注册契约重新挂接 | 定位 · 单装打开历史和成果，再卸载 |
| K023 | P07 | 预装 | `desktop/plugin-project/zx-office/src/client.tsx` | `sidebarPanelPreview` | 可选预览服务，缺失时测主编辑入口 | 办公历史和成果入口 | 按宿主注册契约重新挂接 | 定位 · 单装打开历史和成果，再卸载 |

## 上下文默认值

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K024 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultPlacement` | 放置位置，检查 hide，默认 all，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K025 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultGranularity` | 统计粒度，默认 step，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K026 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultTimelineMode` | 时间线，默认 total，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K027 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultDeltaBase` | 增量基准，默认 step，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K028 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultToolSort` | 工具排序，默认 count，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K029 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultFileSort` | 文件排序，默认 lines，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K030 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `insightsEntry` | 洞察入口，默认 show，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K031 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `overviewAutoSteps` | 自动概览步长，另测 off，默认 100，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K032 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultOverviewRange` | 概览范围，默认 30d，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K033 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `fleetTab` | 集群标签，默认 show，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K034 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `sessionPanelCard` | 会话卡，默认 show，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K035 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `balanceSource` | 余额来源，默认 account，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K036 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `promptPrefix` | 提示前缀，默认 ""，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |
| K037 | P03 | 选装 | `desktop/plugin-project/dsh-context/src/host/config.ts` | `promptSuffix` | 提示后缀，默认 ""，验证旧偏好 | 上下文插件偏好 | 迁移配置键，保留用户覆盖 | 定位 · 对比空配置与旧偏好下的显示 |

## 记忆 Lite 装配参数

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K038 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `storageScope` | 历史行为已停用。工作区范围设为 workspaces，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K039 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `runtimeUserScope` | 历史行为已停用。运行用户范围设为 global，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K040 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `userLimitBytes` | 历史行为已停用。用户字节上限设为 8192，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K041 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `memoryLimitBytes` | 历史行为已停用。记忆字节上限设为 2500，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K042 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `lifecycleEnabled` | 历史行为已停用。生命周期设为 true，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K043 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `recallMode` | 历史行为已停用。按引导检索设为 guided，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K044 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `writebackMode` | 历史行为已停用。自动回写设为 off，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K045 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `writeEnabled` | 历史行为已停用。允许写入设为 true，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K046 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `idleReview` | 历史行为已停用。空闲复核设为 false，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K047 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `embedding` | 历史行为已停用。向量化设为 false，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K048 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `turnBar` | 历史行为已停用。轮次操作栏设为 false，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| K049 | P05 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `saveAction` | 历史行为已停用。保存动作设为 false，分别复核作用域与实际操作 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |

## 办公启动与本地通道

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K050 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `onboardingSeen` | 首次引导为 true，查启动后实际值 | 本地办公初始偏好 | 区分首次默认与已有偏好 | 定位 · 对照首次启动与已有配置 |
| K051 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `mcpEnabled` | 工具协议开关为 false，查启动后实际值 | 本地办公初始偏好 | 区分首次默认与已有偏好 | 定位 · 对照首次启动与已有配置 |
| K052 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `mcpBackground` | 后台工具服务为 false，查启动后实际值 | 本地办公初始偏好 | 区分首次默认与已有偏好 | 定位 · 对照首次启动与已有配置 |
| K053 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `autoUpdateCheck` | 办公独立自动更新检查为 false，查启动后实际值 | 本地办公初始偏好 | 区分首次默认与已有偏好 | 定位 · 对照首次启动与已有配置 |
| K054 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `autoSaveDefault` | 自动保存默认值为 false，查启动后实际值 | 本地办公初始偏好 | 区分首次默认与已有偏好 | 定位 · 对照首次启动与已有配置 |
| K055 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `ZX_ALLOW_MCP` | 宿主传给引擎的工具许可为 0，查启动后实际值 | 办公进程启动参数 | 按子进程映射变量和缺省分支 | 定位 · 捕获有值、缺失时的启动环境 |
| K056 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `GENOFFICE_NO_SPARE_VIEW` | 不预建备用视图为 1，查启动后实际值 | 办公进程启动参数 | 按子进程映射变量和缺省分支 | 定位 · 捕获有值、缺失时的启动环境 |
| K057 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `GENOFFICE_LANG` | 办公语言为 zh-CN，查启动后实际值 | 办公进程启动参数 | 按子进程映射变量和缺省分支 | 定位 · 捕获有值、缺失时的启动环境 |
| K058 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `home:` | 本地版通道拒绝首页调用，复验报错和原件 | 本地版通道拒绝 | 在新版通道处理处继续拒绝 | 定位 · 直调受限通道并检查无副作用 |
| K059 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `mcp:` | 本地版通道拒绝MCP调用，复验报错和原件 | 本地版通道拒绝 | 在新版通道处理处继续拒绝 | 定位 · 直调受限通道并检查无副作用 |
| K060 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `zotero:` | 本地版通道拒绝文献调用，复验报错和原件 | 本地版通道拒绝 | 在新版通道处理处继续拒绝 | 定位 · 直调受限通道并检查无副作用 |
| K061 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `slides:font-download` | 本地版通道拒绝演示字体下载调用，复验报错和原件 | 本地版通道拒绝 | 在新版通道处理处继续拒绝 | 定位 · 直调受限通道并检查无副作用 |
| K062 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `pdf:` | 本地版通道拒绝独立PDF调用，复验报错和原件 | 本地版通道拒绝 | 在新版通道处理处继续拒绝 | 定位 · 直调受限通道并检查无副作用 |
| K063 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `shell:open-external` | 本地版通道拒绝外部应用调用，复验报错和原件 | 本地版通道拒绝 | 在新版通道处理处继续拒绝 | 定位 · 直调受限通道并检查无副作用 |
| K064 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `web-share:start` | 本地版通道拒绝网页共享调用，复验报错和原件 | 本地版通道拒绝 | 在新版通道处理处继续拒绝 | 定位 · 直调受限通道并检查无副作用 |
| K065 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `DSH_OFFICE_ENGINE` | 无独立 Electron 且值为 1 时用嵌入引擎，缺运行时应报错 | 办公进程启动参数 | 按子进程映射变量和缺省分支 | 定位 · 捕获有值、缺失时的启动环境 |
| K066 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `ZX_UNIFIED_WORD` | 有 host 时为 1，否则为 0，检查会话归属 | 办公进程启动参数 | 按子进程映射变量和缺省分支 | 定位 · 捕获有值、缺失时的启动环境 |
| K067 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `ZX_WORD_EVIDENCE` | 仅 host 且值为 1 开取证，默认关，隔离样本 | 办公进程启动参数 | 按子进程映射变量和缺省分支 | 定位 · 捕获有值、缺失时的启动环境 |
| K068 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `ZX_OFFICE_PYTHON` | 显式路径优先，否则取随包运行时，查离线读取 | 办公进程启动参数 | 按子进程映射变量和缺省分支 | 定位 · 捕获有值、缺失时的启动环境 |
| K069 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `GENOFFICE_USER_DATA` | 分配专用用户目录，查跨账号隔离 | 办公进程启动参数 | 按子进程映射变量和缺省分支 | 定位 · 捕获有值、缺失时的启动环境 |
| K070 | P07 U01 | 运行 | `plugin/plugins/zx-office/src/index.ts` | `ZX_TEST_DESKTOP_MANIFEST` | 仅独立 Electron 设置测试清单，查正式包 | 办公进程启动参数 | 按子进程映射变量和缺省分支 | 定位 · 捕获有值、缺失时的启动环境 |
| K071 | P07 U01 | 运行 | `plugin/plugins/zx-office/scripts/engine.mjs` | `ZX_ALLOW_MCP` | 引擎同时要求值 1 和已保存启用，验证旧偏好不能越权 | MCP 双条件授权 | 保留环境与用户偏好双重判断 | 定位 · 穷举两开关的四种组合 |
| K072 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `ai:get-settings` | AI 通道仅允许读取设置、流式与取消、对话和风格模板存列读，拒绝其余 | 本地版构建裁剪 | 按新引擎复核允许的处理器 | 定位 · 列出实际处理器并监测外部调用 |
| K073 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `cloudProjectsStorePath` | 构建时移除云项目处理段，检查无独立云同步入口 | 本地版构建裁剪 | 按新引擎复核允许的处理器 | 定位 · 列出实际处理器并监测外部调用 |
| K074 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `openGenTeam` | 去除团队跳转处理，查菜单 | 本地版构建裁剪 | 按新引擎复核允许的处理器 | 定位 · 列出实际处理器并监测外部调用 |
| K075 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `applyMainProcessProxy` | 删除表格与演示对应代理初始化段，离线查请求 | 本地版构建裁剪 | 按新引擎复核允许的处理器 | 定位 · 列出实际处理器并监测外部调用 |
| K076 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `watchGskApiKey` | 去除独立认证监听片段，验证沿用宿主身份 | 本地版构建裁剪 | 按新引擎复核允许的处理器 | 定位 · 列出实际处理器并监测外部调用 |
| K077 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `zxLocalAnchor` | 普通及辅助点击拦截外链，核对本地内容 | 外链和剪贴板限制 | 保留本地内容及外链拦截 | 定位 · 模拟本地与外部输入并捕获请求 |
| K078 | P08 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `imageOnlyHtml` | 阻止粘贴仅含网络图片的 HTML 下载，复验本地图片 | 外链和剪贴板限制 | 保留本地内容及外链拦截 | 定位 · 模拟本地与外部输入并捕获请求 |
| K079 | P08 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `setShowLinkModal` | 移除插入链接弹窗，检查书签与交叉引用提示 | 外链和剪贴板限制 | 保留本地内容及外链拦截 | 定位 · 模拟本地与外部输入并捕获请求 |
| K080 | P08 U01 | 运行 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `compareWithFile` | 对照限 DOCX 且不超过 512 MB，查取消和过期结果 | 文档对照准入 | 保留格式、容量及取消判断 | 定位 · 测试超限、取消和过期结果 |

## 三个编辑器

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K081 | P08 | 预装 | `desktop/plugin-project/zx-office/src/word-materials.ts` | `readMaterial` | 添加只读材料，检查与目标隔离 | Word 材料与选区处理 | 迁移只读材料和编辑范围 | 定位 · 比较选区外文字及材料摘要 |
| K082 | P08 | 预装 | `desktop/plugin-project/zx-office/src/word-selection.ts` | `ReadScope` | 附近、选区、全文三个范围分开复验 | Word 材料与选区处理 | 迁移只读材料和编辑范围 | 定位 · 比较选区外文字及材料摘要 |
| K083 | P08 | 预装 | `desktop/plugin-project/zx-office/src/word-proof.tsx` | `useWordProof` | 中文校对和修订，核对不完整响应 | Word 材料与选区处理 | 迁移只读材料和编辑范围 | 定位 · 比较选区外文字及材料摘要 |
| K084 | P08 | 预装 | `desktop/plugin-project/zx-office/src/word-save.ts` | `saveFailure` | 保存失败保留修改，重新打开检查原件 | 保存反馈与恢复 | 沿用完成信号与失败处理 | 定位 · 模拟占用、失败再试与重开 |
| K085 | P09 | 预装 | `desktop/plugin-project/zx-office/src/sheet-authority.ts` | `permitsSheetBatch` | 检查批量编辑是否超出已授权选区 | 表格批量变更控制 | 映射批次授权与变更范围 | 定位 · 比较获准和未授权单元格 |
| K086 | P09 | 预装 | `desktop/plugin-project/zx-office/src/sheet-changes.ts` | `sheetChanges` | 按表与地址复核改前改后 | 表格批量变更控制 | 映射批次授权与变更范围 | 定位 · 比较获准和未授权单元格 |
| K087 | P09 | 预装 | `desktop/plugin-project/zx-office/src/sheet-save.ts` | `awaitSheetSave` | 排队后核对同一本工作簿且无并发，测中途换表 | 保存反馈与恢复 | 沿用完成信号与失败处理 | 定位 · 模拟占用、失败再试与重开 |
| K088 | P10 | 预装 | `desktop/plugin-project/zx-office/src/slides-activity.tsx` | `useSlideActivity` | 核对进度事件和中断 | 演示活动及草稿恢复 | 迁移草稿选择和恢复条件 | 定位 · 中断重开并核对草稿归属 |
| K089 | P10 | 预装 | `desktop/plugin-project/zx-office/src/slides-recovery.ts` | `chooseSlideDraft` | 关闭不消耗副本，选择后复查原件和副本是否变化 | 演示活动及草稿恢复 | 迁移草稿选择和恢复条件 | 定位 · 中断重开并核对草稿归属 |
| K090 | P10 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `fmb-download` | 移除字体下载按钮，核对本机字体 | 演示字体入口裁剪 | 检查同类下载入口 | 定位 · 枚举按钮并检测字体请求 |
| K091 | P10 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/local-only.mjs` | `appOfTab` | 非演示页拒绝演示通道，核对错误 | 编辑器类型分派 | 映射标签类型与编辑器 | 定位 · 切换三个编辑器并核对目标文件 |

## 专业工作台及双运行环境

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K092 | P11 | 选装 | `desktop/plugin-project/zx-visual-workbench/src/index.ts` | `session/event` | 单图会话和作品归属，测切换项目 | 数图面板及会话事件 | 重绑面板并限定工具范围 | 定位 · 切换项目、画廊和普通会话 |
| K093 | P11 | 选装 | `desktop/plugin-project/zx-visual-workbench/src/client.ts` | `registerPanel` | 单装后制作图组和看板，保存重开 | 数图面板及会话事件 | 重绑面板并限定工具范围 | 定位 · 切换项目、画廊和普通会话 |
| K094 | P12 U03 | 选装 | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `ZX_CODE_WORKBENCH_STORAGE` | 存储目录优先配置、再环境、最后宿主目录，复核项目隔离 | 代码知识项目注册 | 保留项目 ID 和独立存储 | 定位 · 两项目交叉检索并拒绝越界仓库 |
| K095 | P12 U03 | 选装 | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `ZX_CODE_WORKBENCH_PROJECTS` | 显式项目列表优先，查未授权工作区不能追加 | 代码知识项目注册 | 保留项目 ID 和独立存储 | 定位 · 两项目交叉检索并拒绝越界仓库 |
| K096 | P12 U03 | 选装 | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `ZX_CODE_WORKBENCH_REPO` | 单仓配置也锁定范围，核对切换和旧代次 | 代码知识项目注册 | 保留项目 ID 和独立存储 | 定位 · 两项目交叉检索并拒绝越界仓库 |
| K097 | P12 U03 | 开发 | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `workspaceRegistry` | 无固定清单时才从工作区解析，复核探索结果归属 | 代码知识项目注册 | 保留项目 ID 和独立存储 | 定位 · 两项目交叉检索并拒绝越界仓库 |
| K098 | P13 U02 | 选装 | `desktop/plugin-project/zx-governance/src/index.ts` | `WEKNORA_BASE_URL` | 实库地址单独指定，查断网演练和误发布 | 治理知识库及草稿适配 | 对齐数据源及草稿授权 | 定位 · 模拟无权限、离线和草稿初始化 |
| K099 | P13 U02 | 选装 | `desktop/plugin-project/zx-governance/src/index.ts` | `ZX_GOVERNANCE_KB` | 指定候选库，切换后复核授权及历史结论 | 治理知识库及草稿适配 | 对齐数据源及草稿授权 | 定位 · 模拟无权限、离线和草稿初始化 |
| K100 | P13 U02 | 开发 | `desktop/plugin-project/zx-governance/src/client.tsx` | `requestDraftInitialization` | 辅助调查只初始化空草稿，查已有输入保留 | 治理知识库及草稿适配 | 对齐数据源及草稿授权 | 定位 · 模拟无权限、离线和草稿初始化 |
| K101 | P14 | 样品 | `desktop/plugin-project/zx-data-workbench/src/index.ts` | `profileContext` | 样品要求已登录绝对目录，缺失时拒绝，主聊问数另验 | 数据工作台样品流程 | 按身份重建样品配置 | 定位 · 模拟换号和凭证失效，检查隔离 |
| K102 | P14 | 样品 | `desktop/plugin-project/zx-data-workbench/src/client.tsx` | `verify` | 凭证核对仅看样品条件，不能声明生产上线 | 数据工作台样品流程 | 按身份重建样品配置 | 定位 · 模拟换号和凭证失效，检查隔离 |
| K103 | P14 | 样品 | `desktop/plugin-project/zx-data-workbench/src/client.tsx` | `infer` | 推理和问数分别核对模型与访问范围 | 数据工作台样品流程 | 按身份重建样品配置 | 定位 · 模拟换号和凭证失效，检查隔离 |
| K104 | U01 P07 | 开发 | `plugin/plugins/zx-office/scripts/build-target.mjs` | `ZX_OFFICE_BUILD_TARGET` | 默认 windows-x64，另有 linux-x64，参数与环境冲突应拒绝 | 办公目标与启动适配 | 区分桌面与浏览器构建分支 | 定位 · 对照导出、启动参数与失败回退 (`plugin/plugins/zx-office/tests/runtime-mode.test.mjs`) |
| K105 | U01 U06 | 开发 | `plugin/plugins/zx-office/src/office-start.ts` | `officeWebBootstrap` | Web 启动、建会话和票据交换待联调，未确认生产接入 | 办公目标与启动适配 | 区分桌面与浏览器构建分支 | 定位 · 对照导出、启动参数与失败回退 |

## 侧栏偏好和限制

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K106 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `listLimit` | 列表上限 · 1000，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K107 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `createTimeoutMs` | 创建超时毫秒 · 120000，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K108 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `autoOpenSubagent` | 自动展开子任务 · true，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K109 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `autoOpenJobs` | 自动展开任务 · true，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K110 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksViewMode` | 任务视图 · graph，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K111 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksAutoFoldSettled` | 折叠完成任务 · true，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K112 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksAutoFoldBranches` | 折叠分支 · true，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K113 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksAutoFoldIdle` | 折叠空闲任务 · true，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K114 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `jobsAutoCollapse` | 自动折叠任务 · true，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K115 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `mobileNoAutoOpen` | 移动端禁止自动展开 · true，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K116 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `mobileDefaultTree` | 移动端默认树 · true，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K117 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `agentOpenTools` | 智能体打开工具 · false，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K118 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `editorExplorer` | 编辑器资源管理器 · false，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K119 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `editorGitGutter` | 编辑器版本栏 · true，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K120 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `explorerExclude` | 排除规则 · EXPLORER_EXCLUDE_DEFAULTS，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K121 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `customCss` | 自定义样式字段 · string，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K122 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `htmlViewerNoSandbox` | 取消沙箱选项 · false，对照实际配置和旧档 | HTML 查看器安全开关 | 保留默认隔离和显式授权 | 定位 · 检查新旧偏好对应的沙箱属性 |
| K123 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `htmlViewerDefaultUnsafe` | 默认不安全模式 · false，对照实际配置和旧档 | HTML 查看器安全开关 | 保留默认隔离和显式授权 | 定位 · 检查新旧偏好对应的沙箱属性 |
| K124 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tabsEnabled` | 各标签未指定时启用 · {}，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K125 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `viewersEnabled` | 各查看器未指定时启用 · {}，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K126 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `pluginSettings` | 插件独立设置 · {}，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K127 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideRows` | 引导页最多行数 · 6，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K128 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideOrder` | 引导项排序 · []，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K129 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideHidden` | 逐入口隐藏规则 · {}，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K130 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideAlign` | 引导对齐 · center，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |
| K131 | P02 | 偏好 | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideTakeover` | 接管引导页 · true，对照实际配置和旧档 | 侧栏偏好配置 | 按动态 ID 保留显式覆盖 | 定位 · 重放未设置和已保存选项 |

## 技能、市场和办公构建

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K132 | P04 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/sidebar-entry` | 返回 both 且启用，核对宿主实际入口 | 技能管理路由 | 迁移路由与变更通知 | 定位 · 检查请求前后目录和拒绝分支 |
| K133 | P04 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/enable` | 按技能启用，查下一轮可见性 | 技能管理路由 | 迁移路由与变更通知 | 定位 · 检查请求前后目录和拒绝分支 |
| K134 | P04 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/disable` | 按技能停用，检查无原生来源回流 | 技能管理路由 | 迁移路由与变更通知 | 定位 · 检查请求前后目录和拒绝分支 |
| K135 | P04 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/delete` | 仅个人范围删除，验证共享来源受保护 | 技能管理路由 | 迁移路由与变更通知 | 定位 · 检查请求前后目录和拒绝分支 |
| K136 | P04 | 预装 | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/trash-restore` | 单验个人回收站恢复，避免覆盖 | 技能管理路由 | 迁移路由与变更通知 | 定位 · 检查请求前后目录和拒绝分支 |
| K137 | P06 | 随包 | `desktop/plugin-project/dsh-market-pro/scripts/build.mjs` | `zx-market` | 构建委托企业 Host，原版 Host 配置不代表制品有效值 | 企业市场适配 | 跟踪实际装入的提供方 | 定位 · 枚举最终包与命令提供方 |
| K138 | P06 | 原版 | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `enabled` | 原版默认 true，查企业适配实际实现 | 原版市场参考值 | 对照企业提供方，不直接复制 | 定位 · 比较原版默认值与运行时生效值 |
| K139 | P06 | 原版 | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `aiAssistantEnabled` | 原版默认 true，查企业制品是否提供 | 原版市场参考值 | 对照企业提供方，不直接复制 | 定位 · 比较原版默认值与运行时生效值 |
| K140 | P06 | 原版 | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `telemetryEnabled` | 原版默认 true，不能据此断言有流量，查随包实现与出站 | 原版市场参考值 | 对照企业提供方，不直接复制 | 定位 · 比较原版默认值与运行时生效值 |
| K141 | P06 | 原版 | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `featuredRandomEnabled` | 原版默认 true，查企业首页 | 原版市场参考值 | 对照企业提供方，不直接复制 | 定位 · 比较原版默认值与运行时生效值 |
| K142 | P07 U01 | 运行 | `plugin/plugins/zx-office/scripts/engine.mjs` | `ZX_OWNER_PID` | 父进程退出时回收引擎，复核异常退出 | 办公进程归属 | 保留父进程退出处理 | 定位 · 模拟父进程退出并检查释放 |
| K143 | P07 U01 | 运行 | `plugin/plugins/zx-office/scripts/engine.mjs` | `ZX_PARENT_ORIGIN` | 限制嵌入页面来源，拒绝未授权来源 | 嵌入来源限制 | 映射获准来源 | 定位 · 分别发送同源和伪造来源消息 |
| K144 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/engine.mjs` | `installWebDialogPatch` | 对应桌面构建采用原生对话框，验证取消 | 办公目标与启动适配 | 区分桌面与浏览器构建分支 | 定位 · 对照导出、启动参数与失败回退 |
| K145 | P07 U01 | 屏蔽 | `plugin/plugins/zx-office/scripts/engine.mjs` | `serveWebApi` | 对应桌面替换段去除通用 Web API 兜底，查未授权调用 | 办公目标与启动适配 | 区分桌面与浏览器构建分支 | 定位 · 对照导出、启动参数与失败回退 |

## 治理和代码知识开发增量

P12 · K095、K097、K151 · 代码知识 0.7.4 在已授权的办公项目内通过 `src/host/topics.ts` 的 `topicsFor` 选择专题。`project-index.ts` 核对唯一定义和直接调用，`knowledge.ts` 重载同一组专题。升级后按 `engines.ts` 的 `topics-v2` 识别缓存，保留项目边界和原有代次。插件根目录执行 `node --test tests/index.test.mjs` 和 `python -X utf8 scripts/verify-release.py`，检查联接隔离、跨文件调用和源码行号。公共办公源码仅用于验收，运行时无需安装办公插件。见[验收记录](../../plugin-project/zx-code-workbench/docs/CODE-WORKBENCH-PRD.md)。

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K146 | U02 P13 | 开发 | `desktop/plugin-project/zx-governance/src/cleaning.ts` | `checkDecision` | 清洗行决策与原件分开，检验非法选项 | 治理流程与引用 | 保留决策记录与引用归属 | 定位 · 更新数据后复查旧决策和引用 |
| K147 | U02 P13 | 开发 | `desktop/plugin-project/zx-governance/src/cleaning.ts` | `finalize` | 核对确认和导出前未决项 | 治理流程与引用 | 保留决策记录与引用归属 | 定位 · 更新数据后复查旧决策和引用 |
| K148 | U02 P13 | 开发 | `desktop/plugin-project/zx-governance/src/triage.ts` | `prioritize` | 分流优先级，核对复核后结果 | 治理流程与引用 | 保留决策记录与引用归属 | 定位 · 更新数据后复查旧决策和引用 |
| K149 | U02 P13 | 开发 | `desktop/plugin-project/zx-governance/src/survey.ts` | `inspections` | 调查补件、范围例外、期限金额和待核段落，验失败回退 | 治理流程与引用 | 保留决策记录与引用归属 | 定位 · 更新数据后复查旧决策和引用 |
| K150 | U02 P13 | 开发 | `desktop/plugin-project/zx-governance/src/assistant.ts` | `citations` | 核对助手引用归属和旧结论失效 | 治理流程与引用 | 保留决策记录与引用归属 | 定位 · 更新数据后复查旧决策和引用 |
| K151 | U03 P12 | 开发 | `desktop/plugin-project/zx-code-workbench/src/shared/workbench.ts` | `explore` | 按 generation 和关键词查询，旧代次不得冒充最新 | 知识代次检索 | 保留项目和代次过滤 | 定位 · 并存两个代次查询相同关键词 |
| K152 | P07 U01 | 开发 | `plugin/plugins/zx-office/package.json` | `zx-office` | 公共仓迁移副本的包身份，按版本页核对，兼容性待验 | 办公包身份与装配 | 分别锁定预装和开发版本 | 定位 · 比对归档 ID、版本和摘要 |
| K153 | P07 U01 | 开发 | `plugin/plugins/zx-office/src/index.ts` | `DSH_OFFICE_ELECTRON` | 显式引擎优先，检查嵌入模式及缺失错误 | 办公进程启动参数 | 按子进程映射变量和缺省分支 | 定位 · 捕获有值、缺失时的启动环境 |
| K154 | P07 U01 | 开发 | `plugin/plugins/zx-office/src/index.ts` | `DSH_OFFICE_FONT_DIR` | 有值才传入字体目录，测离线回退 | 办公进程启动参数 | 按子进程映射变量和缺省分支 | 定位 · 捕获有值、缺失时的启动环境 |
| K155 | P08 U01 | 开发 | `plugin/plugins/zx-office/src/word-selection.ts` | `ReadScope` | 迁移后复验选区范围、混排和时间限定词，不能推断已含各分支修复 | Word 材料与选区处理 | 迁移只读材料和编辑范围 | 定位 · 比较选区外文字及材料摘要 |
| K156 | D03 P01 P02 P04 P05 P07 | 预装 | `desktop/apps/desktop/config/windows-packaging/pilot-inputs.json` | `candidates` | 预装候选不含已退役的记忆主包和三项依赖。P05 仅存历史关联，保留其他插件的兼容与摘要检查 | RC2 · 候选依赖固定 | 重锁候选版本与兼容范围 | 定位 · 核对实际解析版本 |
| K157 | P11 | 选装 | `desktop/plugin-project/zx-visual-workbench/src/host/project-conversation-native.ts` | `scoped.tools.setRoot` | 仅数图项目与画廊绑定新工具注册表，切换会话后重新判断权限 | RC2 · 数图面板及会话事件 | 重绑面板并限定工具范围 | 定位 · 切换项目、画廊和普通会话 |
| K158 | P12 U03 | 选装 | `desktop/plugin-project/zx-code-workbench/src/client/Graph.tsx` | `useRef<Sigma` | React 19 按图实例释放引用，卸载后允许重新挂载 | RC2 · 图实例引用释放 | 适配 React 引用生命周期 | 定位 · 挂载、卸载再挂载检查旧引用 |
| K159 | P13 U02 | 选装 | `desktop/plugin-project/zx-governance/package.json` | `0.3.0-rc.2` | 治理工作台候选在新宿主使用锁定的 0.1.13 容器，复查旧数据及条目隔离 | RC2 · 候选容器依赖 | 按宿主兼容范围重锁容器 | 定位 · 核对容器版本及跨条目隔离 |
| K160 | P14 | 选装 | `desktop/plugin-project/zx-data-workbench/package.json` | `0.3.0-rc.2` | 业务本体使用 0.1.13 容器并复用宿主 React 和 React DOM。独立装载六表样本并返回，Windows 离线 worker 另验 | RC2 · 候选容器依赖 | 按宿主兼容范围重锁容器 | 定位 · 核对容器版本及跨条目隔离 |
| K161 | P07 D03 | 运行 | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `adaptOfficeHome` | 预装办公 0.21.8 必须等查询结束且引擎就绪才允许新建。启动失败时保留错误和刷新按钮 | RC2 · 冻结办公资源适配 | 对齐新版匹配点，失配时停止 | 定位 · 解包检查首页、品牌和各编辑器标题 (`desktop/apps/desktop/tests/pilot-candidate.spec.ts`) |
| K162 | A01 P07 D03 | 品牌 | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `adaptOfficeBrand` | 仅对已固定摘要的办公 0.30.0 首页使用智询桌面图标。图标绑定缺失或重复时拒绝组装，复验深浅主题与三个编辑器 | RC2 · 冻结办公资源适配 | 对齐新版匹配点，失配时停止 | 定位 · 解包检查首页、品牌和各编辑器标题 (`desktop/apps/desktop/tests/pilot-candidate.spec.ts`) |
| K163 | A01 P07 D03 | 品牌 | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `adaptOfficeTitle` | 仅冻结候选 0.30.0 表格与演示页改用智询标题，原标签缺失或不唯一时阻止装配。核对实际编辑器标题。 | RC2 · 冻结办公资源适配 | 对齐新版匹配点，失配时停止 | 定位 · 解包检查首页、品牌和各编辑器标题 (`desktop/apps/desktop/tests/pilot-candidate.spec.ts`) |
| K164 | P03 | 装配 | `desktop/plugin-project/dsh-context/package.json` | `guides/README_*.md` | 选装上下文的八种语言分别绑定本地说明。核对实际归档路径、介绍与 /context，不打入旧推广说明。 | RC2 · 多语言指南装配 | 按语言清单同步指南 | 定位 · 枚举八份指南及相对路径 (`desktop/plugin-project/dsh-context/tests/shared/packageMeta.spec.ts`) |

## 公共办公开发增量

| 明细 | 台账 | 装配或范围 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K165 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/build-linux.mjs` | `xlsxPair` | 单独指定的 Linux 程序可用于调试，不得代替双端构建。核对构建清单的三项摘要。 | 公共办公 · 双端制品摘要核对 | 按同一源码重建并分别锁定程序 | 定位 · 替换源码或一端程序，应拒绝配对 (`plugin/plugins/zx-office/tests/xlsx-build.test.mjs`) |
| K166 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/verify-packages.mjs` | `verifyPair` | 复算归档内 Windows、Linux 程序摘要以及本地源码摘要。独立复测旧归档按原记录。 | 公共办公 · 双端制品摘要核对 | 按同一源码重建并分别锁定程序 | 定位 · 替换源码或一端程序，应拒绝配对 (`plugin/plugins/zx-office/tests/xlsx-build.test.mjs`) |
| K167 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/tests/xlsx-pair.mjs` | `recalc_cells` | 跑合成活页簿，核对文本前导零、过时缓存、改值重算、错误及原件不变。 | 公共办公 · 合成工作簿重算 | 沿用两端统一样本 | 定位 · 比对前导零、错误、缓存与原件摘要 (`plugin/plugins/zx-office/tests/xlsx-pair.mjs`) |
| K168 | P07 U01 | 开发 | `plugin/plugins/zx-office/tests/preview-web.mjs` | `zhixun-office-preview` | Windows 试用窗口只装目标 Web 包。临时身份、独立 Linux 目录、无真实模型，关闭时退出进程并保留用户文件。 | 公共办公 · 临时预览进程 | 保留临时身份和独立目录 | 定位 · 关闭预览并检查进程与用户文件 |
| K169 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/dev-paths.mjs` | `../engine` | 所有产品构建从插件内的唯一工作区解析编辑器与依赖。旧桌面目录继续联接，缺少离线输入时停止。 | 公共办公 · 编辑器源码与构建输入 | 从插件工作区重建并刷新输入摘要 | 定位 · 变更一项输入检查旧产物失效 |
| K170 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/engine-sources.mjs` | `verifySources` | 冻结的 GenOffice 模块、KnowWork 工具和本地 UI 片段按摘要复验，修改后须重新评审。 | 公共办公 · 编辑器源码与构建输入 | 从插件工作区重建并刷新输入摘要 | 定位 · 变更一项输入检查旧产物失效 |
| K171 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/engine.mjs` | `build-web-preloads.mjs` | 从源码构建浏览器通信和三个编辑器的预加载，桌面与 Linux 使用同代资源。 | 公共办公 · 编辑器源码与构建输入 | 从插件工作区重建并刷新输入摘要 | 定位 · 变更一项输入检查旧产物失效 |
| K172 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/pack-inputs.mjs` | `third-party` | 内核、依赖锁、第三方目录、模板和构建脚本变化均使原打包结果失效。 | 公共办公 · 编辑器源码与构建输入 | 从插件工作区重建并刷新输入摘要 | 定位 · 变更一项输入检查旧产物失效 |
| K173 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/upstream.mjs` | `third-party/sheetjs` | 表格解析使用包内 SheetJS 0.20.3，保留浏览器本地读写范围。 | 公共办公 · 本地 SheetJS 依赖 | 核对锁版及本地读写范围 | 定位 · 离线读写工作簿并检查版本 |
| K174 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/verify-web.mjs` | `ZX_OFFICE_TEST_ARCHIVES` | 独立 Web 验收通过并释放临时目录后执行。指定包目录、双端子验收及单编辑器调试不触发。 | 公共办公 · 验收后清理条件 | 保留成功、退出、摘要一致条件 | 定位 · 模拟失败、占用和摘要变化，断言保留 (`plugin/plugins/zx-office/tests/runtime-retention.test.mjs`) |
| K175 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/verify-dual.mjs` | `await finish?.()` | 双端整轮最后一次归档复核后清理一次。配对历史包和任一步失败都跳过。 | 公共办公 · 验收后清理条件 | 保留成功、退出、摘要一致条件 | 定位 · 模拟失败、占用和摘要变化，断言保留 (`plugin/plugins/zx-office/tests/runtime-retention.test.mjs`) |
| K176 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/desktop-test.mjs` | `finishRuntime` | 仅本机候选包预览退出且安装包摘要不变时执行。保留发布版与外部整合包。 | 公共办公 · 验收后清理条件 | 保留成功、退出、摘要一致条件 | 定位 · 模拟失败、占用和摘要变化，断言保留 (`plugin/plugins/zx-office/tests/runtime-retention.test.mjs`) |
| K177 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/runtime-retention.mjs` | `rollbackVersion` | 用验收报告摘要确定上一通过版本。无历史回执时保留最近的较低双端版本。保留当前版、更新版本及固定版本。 | 公共办公 · 回滚版本选择 | 按验收回执保留恢复点 | 定位 · 用有无回执的版本序列复核 (`plugin/plugins/zx-office/tests/runtime-retention.test.mjs`) |
| K178 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/runtime-retention.mjs` | `async function retire` | 只按同版本归档的相对路径和 SHA-256 回收双端构建副本。保留发布物、Linux 清单、离线依赖与证据。 | 公共办公 · 归档与引用保护 | 保留哈希及引用检查 | 定位 · 用引用、链接和变更副本测试跳过 (`plugin/plugins/zx-office/tests/runtime-retention.test.mjs`) |
| K179 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/runtime-retention.mjs` | `async function references` | 检查验收脚本和文档中的运行目录引用。存在 .keep、占用、链接、文件变化或核查异常时保留，清理异常不改变验收结论。 | 公共办公 · 归档与引用保护 | 保留哈希及引用检查 | 定位 · 用引用、链接和变更副本测试跳过 (`plugin/plugins/zx-office/tests/runtime-retention.test.mjs`) |
| K180 | P07 U01 | 开发 | `plugin/plugins/zx-office/scripts/pack-all.mjs` | `xlsx-windows` | 统一入口 pack:all 先构建 Windows，再将源码和程序摘要传给 WSL，任一构建失败立即退出。 | 公共办公 · 双端打包入口 | 保持 Windows 在前及摘要传递 (feat/office-dual-host K162 → K180) | 定位 · 模拟第一步失败，禁止继续构建 |
| K181 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/xlsx-build.mjs` | `sourceHash` | 比较原生工程文件、锁和配置。排除 target，拒绝链接和中途修改。 | 公共办公 · 双端制品摘要核对 | 按同一源码重建并分别锁定程序 (feat/office-dual-host K163 → K181) | 定位 · 替换源码或一端程序，应拒绝配对 (`plugin/plugins/zx-office/tests/xlsx-build.test.mjs`) |
| K182 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/xlsx-build.mjs` | `buildLinuxSheets` | Linux 同源构建强制离线，锁定依赖，仅接受本次 Cargo 报告的唯一表格程序。 | 公共办公 · Linux 表格离线编译 | 按锁文件重建原生程序 (feat/office-dual-host K164 → K182) | 定位 · 缺少离线输入时应失败 (`plugin/plugins/zx-office/tests/xlsx-build.test.mjs`) |
