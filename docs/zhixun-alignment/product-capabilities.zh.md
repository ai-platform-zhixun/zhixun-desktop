# 按功能查智询定制

C02 · F054 · F306–F314 · H008–H009　[OpenCode Go 开发预览](opencode-go.zh.md)　默认保留 MiMo，聊天与工作台可选择 DeepSeek V4.1 Flash。

F304 / F305 · [P15 · 九维画像打包](portrait-pack.zh.md) · 根目录 Windows pilot 默认装配九维画像，正式预装不变。

P07–P10 K194–K195 · [文档工作台 0.30.21 智询标识](../../plugin-project/zx-office/docs/architecture/OFFICE-BRAND.md)。双端首页共享本地图标，编辑器标题由插件构建。升级复验摘要和标题，冻结旧包保留 K162、K163。底座及宿主接口未变。

A09 · C02 · D03 · F298–F301 · H087　[Windows 独立研发包](research-edition.zh.md)　跳过后显示研发版，模型由 model.json 配置。

P07–P10 K190–K193 · [公共办公 0.30.20 操作权限](../../plugin-project/zx-office/docs/verification/OFFICE-AUTHORITY.md)。只读禁写，原生工具按本轮授权执行。升级复验回放和保存。底座、宿主接口、预装不变，生产待验。

P07 K188、P08 K189 · [公共办公 0.30.19 开发验证](../../plugin-project/zx-office/docs/verification/WORD-FONT-PICKER.md)。Windows 文件框临时置前。明确的选区字体要求直接设置字符格式，原文不变。升级复验取消、选区漂移、修订和另存重开。底座、宿主接口和预装不变，RC2 隔离整机专项通过，生产待验。

P07、P09、U01 · 0.30.18 单用户候选。K184 至 K187 和 H086 记录 Windows 与 Linux x64 引擎、原生程序和 DSH 托管。先校验服务归档，再配置 ZX_OFFICE_BUNDLE 并安装同版 Web 包。桌面预装和底座不变。 [部署设计与验收](../../../../AI_Project/zhixun-plugin/plugins/zx-office/docs/architecture/SINGLE-USER-WEB.md)

[English](product-capabilities.md) | 中文

**F297 · K183 · H077 · H085**  桌面 P05 已退役。后续版本不再安装记忆管理 Lite 及三个配套包。保留历史会话、既有本地数据和宿主事件校验。[验收记录](verification.zh.md)

D04、D02、P12 · F296　**桌面开发与默认预览**　自 2026-12-23 起，在 `D:/AI_Project/zhixun-desktop` 的 `upgrade/desktop-web-rc2-20261222` 分支开发 DSH 0.3.0-rc.2。0.2.2-rc.5 位于 `D:/AI_Project_Dev/zhixun-desktop-legacy`，只供回滚和对照。 桌面入口显示启动菜单，回车或 1 启动新版。原应用包未重编。新启动器在相邻服务目录缺失时通过 Git 公共目录定位开发市场公钥和代码工作台项目，保留显式配置。仅变更桌面开发入口和基线，插件装配、宿主接口、员工安装和 Web 均未变。

**统一台账 · 2026-12-25**　63 个主项，594 条明细，940 个双向关联。底座 F001–F305，插件 K001–K198，宿主 H001–H091。原有 512 条、RC2 新增 41 条、公共办公新增 35 条、公共人力新增 6 条。不同版本的记录可以一起检索，生效范围和验收结果须按版本判断。 [编号迁移与核查](maintenance.zh.md)

正式预装 0.21.8、RC2 冻结开发 0.30.0 和公共办公开发候选分别核对。 [0.30.16 双端构建](office-dual-0.30.16.zh.md) · [0.30.17 独立构建](office-independent-0.30.17.zh.md) · [验收后清理](office-retention.zh.md)

A01、P07、D03 已复验桌面成品标识、标题与运行时依赖。P03 八语说明和 P14 身份隔离已修复，均为选装。17 条专项均已执行。C01 外连已定位为底座配置轮询，F295 单独停用。详见[桌面升级记录](desktop-rc2.zh.md)。

[返回总目录](README.zh.md) · [定制台账](customization-ledger.yaml) · [版本与风险](versions.zh.md) · [跨端核对](parity-cases.zh.md)

先按名称或现象查下表。编号定位到台账条目，首列指向对应源码、说明或测试。测试文件说明覆盖意图，实测结论见[验收记录](verification.zh.md)。下表是台账的阅读索引，同次修改需核对两处。

**查明细。** 在[底座定制清单](base-customizations.zh.md)、[插件能力清单](plugin-capabilities.zh.md)和[宿主接口清单](host-interfaces.zh.md)中搜索下表编号。台账的 details 字段列出全部反向关联。一个功能可跨多张清单，同一接口也可供多个功能使用。

## 员工入口与对话

| 编号及功能 | 已查到的行为或修改 | 复验时要观察什么 |
| --- | --- | --- |
| [A01 启动与智询品牌](../../apps/desktop/src/client/WelcomePage.tsx) | Windows 欢迎窗读取员工验证状态，图标、深浅标识、卸载插图与主界面品牌分别装配。主聊天欢迎区保留智询头像和“让我们一起拥抱智能时代”。常用窗口显示 44 像素头像和 26 像素标题。欢迎语与输入框中线对齐，标题区不足 400 CSS 像素时头像居中移至上方 | 首次启动、错误凭据和重新验证后检查窗口状态，失败留在可重试入口。首页检查深浅主题、窄窗和减少动态效果，文字中心与输入框中线相差不超过 1 CSS 像素 |
| [A02 外壳和入口](../../packages/client/ui-layout/src/client/AppFrame.tsx) | F154–F157 仅显示已注册的技能、文档、人力、数图，插件市场与自动化不进首页。桌面正文和输入默认 13 像素，保留显式偏好及代码、终端独立字号 | 复验乱序安装、停用、重载、旧固定偏好和缺少菜单提供方。宽窄窗口与深浅主题均无重复入口，字号偏好不变 |
| [A03 消息、分支与轮尾](../../packages/client/ui-chat/src/client/apply.ts) | 聊天入口按消息位置创建子会话，调整运行状态、轮尾动作、链接与对话显示设置 | 带附件从中间回答分支，关闭重开后检查父子历史和草稿，失败后可重试 |
| [A04 首问和办公场景](desktop-home.zh.md) | 智询首页保留品牌欢迎区和主对话框，去除常驻工作区选择、五个办公场景及示例。保留输入、附件和模型控件，缺少工作区时可从输入框选择。F173–F179 保留历史场景兼容 | 首次打开和新会话直接输入，上传不覆盖草稿，不添加场景文本。无可用工作区时点击输入框可恢复选择 |
| [A05 工作区和历史入口](../../packages/client/ui-workspace/src/client/workbench-history.ts) | 智询左栏固定为普通会话平铺，隐藏工作区分组和添加按钮。按文档历史提供方及数图专属标识过滤，保留文件搜索回访。自动选取普通工作区，兼容旧默认目录 | 检查欢迎页和上次会话，工作台最新时仍回到普通聊天。用同名普通聊天、归档、排序及文档搜索验证数据和原始偏好保留 |
| [A06 会话持久化与删除](../../packages/api/session-controller/src/session-deletion.ts) | 改动涉及会话目录、控制命令、标题、JSONL 持久化、投影缓存和 SQLite 查询。各存储格式的实际差异仍需逐行核对 | 用隔离副本续聊、重启、删除并重新搜索，核对会话与工作文件分离；损坏时保留原数据 |
| [A07 侧栏大表预览](../../packages/client/ui-sidebar-documentpreview/src/client/excel/large-xlsx.ts) | 右栏增加大表解析、Worker 与分块渲染，分页常量为每块 100 行、40 列 | 跨块滚动、换表后返回和中途关闭，核对列号、公式显示及旧任务不覆盖新表 |
| [A08 文件卡和右栏](../../packages/client/ui-sidebar-documentpreview/src/client/PanelDocumentPreview.tsx) | 文件动作连接右栏面板，适配图片、文本、PDF 延迟加载、Office 字体提示与面板插槽 | 连续打开两份文件、缩放、切换和重开，损坏文件允许关闭，原件摘要不变 |
| [A09 员工身份与换 Key](../../apps/desktop/src/enterprise-market/employee-sign-in.ts) | 欢迎窗、账户设置、企业市场登录和 Host 员工 Key 处理联动，认证失败需保留纠错入口 | 错误、撤销和更换 Key 后重启，核对原账号权限不延续、日志无凭据 |
| [A10 我的智询](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-personal.md) | 六种交流风格、九项工作规范与自定义补充按账号同步。正式补充管理员可见，预览仅在内存，企业身份由管理员维护 | 保存、清空、离线冲突、换账号、管理员只读查看，确认不串户且有审计 |
| [A11 设置可见范围](../../packages/client/ui-settings-general/src/client/SettingsRoot.tsx) | 设置外壳收敛常驻说明，处理版本、渠道与开发工具行，保留授权、错误和冲突反馈 | 检查普通员工设置及二级弹窗，权限不足不显示越权操作，离线状态可辨 |

## 办公基础能力

| 编号及功能 | 已查到的行为或修改 | 复验时要观察什么 |
| --- | --- | --- |
| [B01 办公文件读取与定点修改](../../packages/document/tool-document/src/edit-xlsx.ts) | 宿主随包提供读取、工作簿查询、区域编辑工具，接入大文件读取与限定位置的 XLSX 修订 | 合成大表逐步筛选、导出、按原地址定点修改，检查非目标单元格和公式；越界拒绝写入 |
| [B02 办公字体与离线资源](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-office-fonts.md) | 桌面打包准备办公字体与阅读资源，office-kit 提供预览字体支持，许可与安装范围独立核对 | 缺字体时核对提示与回退，另存后检查字体声明和原件，不向公网补下载 |
| [B03 办公技能与随包清单](../../apps/desktop/scripts/create-basic-office-manifest.mjs) | 基础办公清单锁定插件和办公工作流，场景映射技能名，桌面记录办公资源库存 | 篡改测试版本应阻止装配，恢复匹配包后核对四个工作流和五种场景各自入口 |

## 模型与执行

| 编号及功能 | 已查到的行为或修改 | 复验时要观察什么 |
| --- | --- | --- |
| [C01 企业启动配置和标准模式](../../apps/desktop/resources/desktop-pilot.patch.yml) | 试点固定 standard，停用其他预设入口、通用插件管理和多项遥测。RC2 桌面另行停用底座的公网远程配置轮询 | 检查旧会话消息与重启后的入口。分开核对遥测开关、远程配置服务及隔离启动流量 |
| [C02 模型目录与受管网关](../../packages/client/ui-settings-models/src/client/ManagedModelsSection.tsx) | 部署配置提供默认模型与偏好文件，客户端显示受管模型，网关和模型适配层校验可用配置 | 切换后检查下一轮及新对话的实际模型，撤权和空目录明确报错，插件选择不改全局值 |
| [C03 提示、技能和子任务](../../packages/skill/tool-skill/src/office-scenes.ts) | 系统提示支持部署身份，技能工具处理办公场景、工作区依赖与媒体，子任务及开发上下文存在定制 | 核对直接输入、引用和子任务的可见工具，停用后重新发起任务，避免带入未授权资料 |
| [C04 MCP 与端点范围](../../packages/mcp/mcp-client/tests/egress.spec.ts) | 改动覆盖 MCP 管理、客户端传输、外连测试和查看端端点分类。工作台内 MCP 按产品规则关闭 | 分别验证主聊许可端点、禁止地址、重定向和工作台入口；失败时不降级到未授权地址 |

## 企业桌面和交付

| 编号及功能 | 已查到的行为或修改 | 复验时要观察什么 |
| --- | --- | --- |
| [D01 Windows 权限与进程](../../packages/sandbox/sandbox-windows-acl/src/acl.ts) | 覆盖沙箱策略、Windows ACL、令牌、原生调用、子进程与权限设置行。逐条策略变化仍待复核 | 普通账号检查可写和只读目录，取消后核对进程退出、无越权写入且文件保留 |
| [D02 市场同步与客户端更新](../../docs/zhixun-market/operations.zh.md) | 桌面市场启动与同步对接协议、签名校验、运行租约和回执，更新协调器负责强制更新提示 | 测试无效签名、紧急停用、断网、强制更新失败和重启，核对回执及可回退组合 |
| [D03 预装和运行时装配](../../scripts/zhixun-preview-manifest.mjs) | 预装文件、核心包集合、产品 bundle 和预览清单各有职责；预览脚本比较固定版本、开发源码和归档 | 逐项核对清单和摘要，版本错配应停止。分别验证只装侧栏、抽屉和目标工作台的业务操作，再验联动、撤权和重新加载 |
| [D04 Windows 安装与故障恢复](../../apps/desktop/scripts/package-target.ts) | 桌面启动器、Host、IPC、安装目录、运行时准备、隔离预览与清理脚本按 Windows 流程装配 | 同一候选包测试安装、启动失败、重试、卸载和回退，保留用户目录和仍在使用的测试包 |

## 工作台与插件

| 编号及功能 | 已查到的行为或修改 | 复验时要观察什么 |
| --- | --- | --- |
| [P01 工作台抽屉](desktop-home.zh.md) | RC2 智询首页停用旧抽屉、个人示例、排序和置顶入口。侧栏按 main 注册直达三个独立插件，保留各自标识和数据。其他工作台本期不展示 | 分别不装抽屉打开文档、人力、数图，再验综合预览。每项只出现一次，进入收起左栏，返回恢复，停用移除入口 |
| [P02 智询侧栏](../../plugin-project/dsh-better-sidebar-original/cordis.patch.yml) | 预装的 zhixun_sidebar 有独立侧栏服务和编辑、预览资源。原版插件目录中的功能说明不能证明企业包全部开放 | 按实际预装包检查入口、只读文件、离开与重开，禁用扩展不能影响原件 |
| [P03 智询上下文](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/plugin-project/dsh-context/README.md) | 源码目录 dsh-context，包名 zx-context，保留旧配置身份及 /context 入口。预装清单未列此包 | 独立安装后检查使用量和旧偏好，停用后主对话仍可用 |
| [P04 个人与通用技能](../../plugin-project/dsh-skills-manager-original/README.zhixun.md) | 侧栏技能直达 skills-manager，保留个人和通用技能分类、导入、调用策略与基础办公批准清单 | 核对单一技能入口、缺席时隐藏、导入、停用和手动调用。切换账号不得越权 |
| [P05 记忆管理 Lite](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/plugin-project/zx-mnemon/README.md) | RC2 退役记忆管理 Lite，主包和三个配套包均不再安装。保留历史会话和已有本地数据，不再加载记忆提供方 | 检查标准、集成和冻结清单及成品，旧清单须拒绝，侧栏和更多菜单无记忆入口。验证历史会话续聊与新消息无记忆注入 |
| [P06 员工企业市场](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/plugin-project/zx-market/README.md) | dsh-market-pro 的插件与技能合并页退出首页。企业目录、签名、停用及 zx-market 宿主适配保持原有权限 | 首页及面板更多菜单均不展示企业市场。换部门、签名失效、下线和回执失败时单验授权 |
| [P07 文档工作台与文件回访](../../plugin-project/zx-office/docs/architecture/CONVERSATIONS.md) | 文字、表格和演示各编辑一个目标文件，材料只读。文件身份关联专属会话，选模型不改宿主默认，另含思维导图卡片与文件处理 | 从主聊打开成果、关闭、全局搜索、重开及另存；占用、只读、原件缺失时保持工作副本和归属。0.30.19 打开本地文件时核实系统框层级、解除置顶、取消和一次性授权。0.30.20 只读请求不展示写工具，执行前复核本轮权限、取消及实时工具。按读、写、定位、批注和保存结果反馈 |
| [P08 Word 写作与修订](../../plugin-project/zx-office/docs/verification/WORD-PILOT.md) | 提供选区辅助、模板写作、来源与校对、修订处理、保存。已提交的办公版本涉及段落标记与中文校对修复 | 混合人工与模型修订，分别接受和拒绝，保存后用 Word 核对；区分无错与响应不完整。0.30.19 明确字体指令只改冻结字符范围，重开核对字体和选区外样式。0.30.20 查询修订、脚注和批注时开放对应原生读取。选区总结只读，排版保留文字，批注限制到锚点 |
| [P09 Excel 数据核对](../../plugin-project/zx-office/docs/verification/EXCEL-EVALUATION.md) | 编辑器维护表格状态、来源、修改和保存。区分未保存数据、部分回写与成功保存，右栏预览单独处理 | 修改尚未保存的单元格再分析，抽查公式与原地址，部分失败不得报告整本成功。0.30.20 只读核对不允许写单元格。明确定位可选中区域，保留原有表格范围校验 |
| [P10 PPT 制作与恢复](../../plugin-project/zx-office/docs/architecture/SHEETS-AND-SLIDES.md) | 演示编辑器独立处理活动、进度和恢复，复用容器与文件保存流程 | 编辑后取消保存、模拟中断并恢复，另存后用目标应用检查页序、文字和对象可编辑性。0.30.20 只读演示不执行脚本或更改页面。明确指定页的备注请求仅允许该页 setNotes |
| [P11 数图工作台](../../plugin-project/zx-visual-workbench/docs/PRODUCT-DESIGN.md) | 数图首页以三张独立绘制的图卡进入单图、图组和看板。最近编辑和会话作品可分别检索并续编，制作页保留原侧栏 | 单装后从首页新建、保存、重启并按名称或分类重开，核对原版本。读取失败可重试，浏览不创建会话和作品 |
| [P12 代码知识工作台](../../plugin-project/zx-code-workbench/docs/CODE-WORKBENCH-PRD.md) | 知识目录与源码分离，按授权项目绑定。知识建设与使用、旧代次与新代次分开，工作区有额外探索界面。抽屉和备用入口使用相同的代码图标。办公搜索按项目核对定义和直接调用，不跟随桌面目录联接 | 离线查办公搜索与 Word 上下文，核对源码行号和缓存重读。取消建设或失效时保留上一版，撤权后禁止继续读取 |
| [P13 数据治理工作台](../../plugin-project/zx-governance/docs/weknora.md) | 离线演练与获准 WeKnora 候选库分开，任务及原件归属保留。清洗和助手增量另查 U02 | 无连接时能演练，实库切换核对版本与授权。撤权后不能以本地结果发布 |
| [P14 业务本体与问数](../../plugin-project/zx-data-workbench/docs/development.md) | 现有插件是隔离样品。独立封装 QwenPaw-Data 和主会话受管问数为文档方向，分开授权，未确认正式部署 | 独立检查工作台和未安装工作台的主聊路径，核对数据范围、定义版本、身份委托和撤权 |
| [P15 人力画像工作台](plugin-capabilities.zh.md) | P15 · 1.0.54 · 5f6c062 · K197 K199 K200 H089 H091。1.0.53 双维入口继承 57249d6。飞创 12 月核编 439 人，在岗 435 人。智能产品部增加两个中级岗位，在岗 22 人含休产假 1 人。O20 和 E65 在本机按期汇总。 历史记录 · P15 · 1.0.49 · 1b33d82 · F305 K197 K199 K200 H089 H091。Windows RC2 默认开发预览先看人员队伍、运行情况、重点工作，再读一条综合洞察。左栏定位同页，组织结构、人员配置与组织能力依次左图右文。集团只比较直属单位，单位只比较所属部门，部门按岗位与任务复核。1.0.50 至 1.0.52 的本机花名册和飞创重点工作仍作独立预览。 历史记录 · P15 · 1.0.52 · 77cfd35 · K197 K199 K200 H089 H091。本部只保留有照片且无姓名冲突的记录。完整名册先核对冲突组，排除缺照片、测试账号和冲突组全员，按员工编号保留其余原图与资料。独立入口只保留一份本机名册，飞创及其他单位不变。 历史记录 · P15 · 1.0.51 · f489e09 · K197 K199 K200 H089 H091。飞创公司 402 人、17 个部门。技术平台部 36 人专职上云，独立质控部 8 人承担质量管理、效能与发布评审。领导在重点工作查看部门年度方向，点击部门核查计划和交接条件。 历史记录 · P15 · 1.0.50 · b3096de · K197 K199 K200 H089 H091。授权本机的独立工作台从欢迎页进入员工花名册。当前组织保留五个单位。本部按独立编号显示人员、原图和履历，同名待核，缺项留空。页面和汇报均不按批次标来源。集团只汇总可核实的人数和部门。 历史记录 · P15 · 1.0.47 · 4e77fe7 · Windows RC2 · F305 K197 K199 K200 H089 H091。继承 1.0.46 年度规划与岗位接续。三卡下默认对比直属组织，选择管理主题显示判断和依据。取消组织洞察深浅切换、旧四维下拉与全局版本开关。保留员工画像、智询和汇报。 单独验收的插件 · P15 · 1.0.48 · e669801 · K197 K199 K200 H089 H091。插件独立预览按岗位职责、行政关系和送测范围显示组织结构。人员配置列名额与实际任职。花名册按申报技能检索，组织能力核对同人同项独立履职证据。保留 1.0.46 智能产品部年度规划与 1.0.47 主题导航。 历史记录 · P15 · 1.0.45 · 88e14b9 · F305 K197 K198。首页采用选定的光影方案。集团、花名册、知识库分别使用楼宇、中庭、书架，保留按钮文本、键盘聚焦和返回路径。分层画像及 H089 H091 的服务端摘要、数据路径和权限不变。 历史记录 · P15 · 1.0.44 · 36e33c4 · K197 K198 K199 K200 K201 H089 H091 F296 F305。集团和单位在标题后先看人员流动、重点工作和运行情况，卡片标题切换下方直属组织对比，不再显示组织指标与标签条。进入部门才按人核实。组织四维、员工七维，月报与原库分批只读。 历史记录 · 1.0.41 · 7651e3a · K197 K198 K199 K200 K201 H089 H091 F305。Home.tsx 保留集团、花名册与人力知识库三个入口。OrganizationDesk.tsx 以组织结构图和左侧导航替代首页对比、趋势与关注。七个单位和 81 个具名部门按原路径直达。ProfileRibbon.tsx 首键智询，九维上图下文，取消第二行。GroupTitle.tsx 居中显示大连商品交易所集团画像。画像内三张月度卡、360、标签、下钻、对话和权限延续。 历史记录 · 1.0.40 · 92859db · K197 K198 K199 K200 K201 H089 H091 F305。Home.tsx 三个插图入口直达集团洞察、员工花名册与人力知识库。OrganizationDesk.tsx 在匹配的集团演示范围显示七单位名录、十二个月趋势和本月关注，组织全图保留 81 个具名部门。DecisionCards.tsx 保留人、事、运行三卡和依据，九维、360、标签分行、对话和双库权限不变。 K201 · 5353f83 · 1.0.39。K197 K200 H091 F305。scripts/reorganize-feichuang.py 将飞创 402 人归入 14 个直属部门。runtime/profile_queries.py 按首次入集团日期计新人，src/scope-insights.ts 显示智能产品部 20 人中 10 人为新人。 1.0.38 · 302aef8 · K197 K199 K200 K201 H089 H091 F305。Home.tsx 直接选择组织、员工或分析引擎。ProfileRibbon.tsx 删除旧概览、全部信息和 11 个占位，保留传统看板。DecisionCards.tsx 显示三卡，组织结构完整列出有名部门。保留 V1.1 九维、360 评价、标签分行、智询和原专题编号。原查询增加 structure 汇总，只读与权限不变。 K201 · aa75450 · 1.0.37 的 src/demo-rules.ts 通过 managedPortraitKeys 只将 21 条可复用画像摘录与 15 项基础规则加入预置目录。总览、管理和引用共 36 项，员工 20 项、组织 16 项。81 条描述仅供画像追溯。 K201 · src/Workbench.tsx 直接加载 AnalysisDemo.tsx，原 AnalysisEngine.tsx 工作区退役。左上角确认后清空本次操作并回到首页，取消保留现场。H089 权限与双库不变。 K197 K199 K200 K201 · 1.0.36 · 33ba119 · src/review-traits.ts 从 360 分项及肯定反馈提炼特点。src/InsightSignals.tsx 将画像与维度的特点、关注分行。点击标签和追问共用评分与事例。K199 K200 · 1.0.35 · 5f4ab73 · src/demo-playback.ts 按字数分段显示左侧回答，标点后稍停。src/InsightPage.tsx 保留画布时长。K197 K199 K200 · 1.0.34 · 0182f1a · src/Organization.tsx 在 hw-top 共用最左侧智询按钮，src/InsightPage.tsx 的 useInsightChat 控制洞察对话和焦点。移除标题栏展开对话。汇报结束恢复原状态。K197 K200 K201 · 1.0.33 · a9c26a8 · src/Layered.tsx 按 travel、trip 选择组织和员工的差旅图组，src/TopicBoard.tsx 在原图表与解读后显示一张目的地地图。保留工时首组、原导航与人员统计口径。K200 K201 · 1.0.32 · d3019a5 · runtime/portrait_source.py prepare_monthly_load 按人月生成记录，runtime/profile_queries.py scope_breakdown 汇总。src/personnel-rollup.ts 和 src/ScopeFacts.tsx PersonnelRollup 统一首页、维度、下钻、追问和汇报，未分部门单列，非人员业务事实独立统计。K201 · 642ddc6 · P15 F305 Windows RC2 综合预览用 1.0.21-portraits.5 替换 1.0.20，保留双库与预览数据。数据源管理配置差旅与财务样例，跨标签复用字段。K201 · 55ebca3 · 数据源管理统一维护本地字段语义和 MCP 系统，取代逐标签配置。标签第二步按适用对象选择共享字段，版本变更需重新选择。保留本地验证与会话范围，不调用外部系统。K201 · 28f71cc · 标签设计空间第二步支持差旅、财务及自定义 MCP 字段本地校验和多系统证据追溯。保持工作台 MCP 关闭，未开放真实连接。K201 · 0ccf10d · 欢迎页引擎高亮与配图同步。指针或键盘选中时显示标签分布、规则与验证结果，取代保留上一张画像的行为。K201 · 7a58bc4 · 标签总览按组织四维、员工五维列出 117 项，另列 36 项动态取值口径。支持画像原文和对象检索、依据追溯与引用。K201 · 8e2dfbc · 标签总览按五个维度展示。可引用基础标签设置条件，复核后立即运行，卡片回查本地批次。K201 · c3b8814 · 洞察结果支持组织与员工筛选、相同结论合并、证据与提示词查阅、按版本和批次追溯生成任务并返回。只展示本地已完成任务。K201 · b91693e · 标签设计空间的任务中心按六种状态调度洞察，支持三条并行、批量暂停、重试和结果回查。进度仅在本地会话生效。K201 · d751ce4 · 标签设计空间移除演示标记、路线和整页重置。智询操作、弹窗、页签和独立窗口统一使用头像。离开时确认清空，正式数据不变。K201 · c08b629 · 智询用本地模板起草标签和提示词，推荐字段、标色和样本，预审后由人员复核发布。未调用模型。K201 · 07153bd · 演示标签按事实、达标、关注、预警筛选，按结果条件显示文字和颜色。历史任务保留原规则。K201 · 98cefb2 · 标签演示改为紧凑清单，逐条保留草稿和刷新配置，发布前核对样本依据，任务按批次回查。K201 · f14cf0f · 标签演示仅可选定时或手动刷新，目录、详情与任务回显选择，不启动调度。K201 · f05bbc2 · 演示版将 11 个来源按关联标签展示字段用途，五类标签可筛选并打开详情抽屉。四步创建固定步骤与操作区，结果按对象复核。演示改名保留字段原名。K201 · 25a6d4c · 分析引擎演示版按五个主题展示 15 个标签，支持创建、复核、停启、任务和洞察追溯。使用本次会话的预设案例，不调用模型或写入正式库。K201 · 788a6de · 1.0.13 · 指定批次由 runtime/portrait_source.py 的 prepare_review_history 提供个人年度结果，runtime/standard_catalog.py 和 runtime/tag_workflow.py 对同一记录重新计算。原库及既有发布快照保留。 K201 · 948eaf1 · 1.0.12 · src/Home.tsx 三个入口共用 Entry。鼠标进入或键盘聚焦时仅当前入口变绿，分析引擎保留右侧画像，点击进入数据源。 scripts/engine-check.mjs 核对鼠标、Tab 及双主题。K200 K201 · 1.0.31 · bd26f4b · 部门按人区分已完成、试运行及推进中，轮岗同时列计划和接手情况。员工分列年度考核和当期贡献。月度高负荷统计要求有效工作日至少 10 天，单月与连续三个月分开。标签、明细、追问和汇报复用当前范围。 K200 K201 · 1.0.30 · b7e13a2 · 固定 V1.3 批次覆盖集团本部 372 人和飞创公司 402 人。保留 27 个既有案例。runtime/roster_cases.py 按单位、部门与岗位分配 747 份个人工作，src/scope-insights.ts 和 src/review360.ts 关联五维、评语、标签与追问。仅在会话内补充，不改轮岗计划、所重点工作数和源库。 K199 K200 · 1.0.29 · 89321c0 · src/ChatQuestions.tsx 控制对话内的推荐问题。空对话展开，开始生成或提交后收起，收到回答、停止或重开已有会话时不自动展开。可以手动展开，下次发送再收起。新建对话恢复空态。保留正文追问和对话栏默认收起行为。K200 · 788a6de · 1.0.13 · 组织四维、员工五维保留原看板。首屏显示教育、任职与绩效，展开核对历练、资格、分角色反馈、个人奖项、成果与负荷。七人使用同批次的临时档案，其他人按本人记录计算。保留智询标识和 1040 像素默认对话栏。K201 · 4e2c25c · 1.0.5 从新建标签或数据源查 912 个字段，其中 74 个可按对象和期间计算。保留双库与原接口权限，升级同步 scripts/zhixun-hr-preview.json。field_rules_test.py、engine-check.mjs 验证女性 632、未满 35 周岁 334、项目工时占比至少两成 667。 历史记录 · K201 · 5a056fe · 1.0.4 组织画像汇总有效的员工判定标签，区分资料不足与未覆盖。按单位、部门下钻到个人依据。保留双库、权限和接口，升级时同步 scripts/zhixun-hr-preview.json。tag_workflow_test.py、engine-check.mjs 验证 592/1509 和 23 人资料不足。 历史记录 · K201 · 6d20e40 · 1.0.3 前台与引擎统一只读 hr-data.duckdb，按批次和对象读取用户 hr-profile.duckdb 已启用的正式标签。缺失不补值，外层单库已退役。 src/bridge.mjs 固定业务库，runtime/portrait_source.py 在当前连接投影，runtime/profile_store.py 校验模板，禁止来源追溯字段进入提示词。 1.0.2 移除组织、员工、九维和洞察输入区及计算依据中的模式标签。保留右侧发送、对象隔离与模型禁用。现行 1.0.1 全工作台固定本地演示，原生输入和消息按对象隔离，模型目录为空，生成 403，真实模型仅保留隔离验收代码。K201 · 6f17bf0 内置当前 DuckDB 的 29 表、239 字段语义，按六个业务主题和非空覆盖检索。员工提示词可直接引用，保留本机修订。K201 · 49540d8 分析引擎默认从数据源管理进入，29 张授权表可查字段、确认语义、引用到标签。工时按固定公式验证，员工 AI 草稿按引用在本机起草，未接模型。K201 · fbb769e 首页按员工、组织筛选四类定义，新建直达定义。统一四步流程取代六类弹窗，版本引用保留。K201 · 047addd 按六类统计定义，先选类型再配置。固定已发布上游版本，详情可反查。AI 提取只存草稿。K201 · 76431be 引擎只列标签管理、任务中心和数据源管理。员工与组织画像从工作台首页进入。K201 · a1d1bed 以业务分组、类型、对象和状态展示标签定义数，点选筛选、同页核对版本与来源。H089/H091 增加本机分组管理与批量移动，无人员覆盖统计。K201 · ef1b785 分析引擎改为标签列表、数据源、任务中心。四步配置、验证、逐项复核和本机发布。H089/H091 只读源快照，SQLite 管理版本，派生 DuckDB 记录运行结果。AI 仅保存提示词草稿。1.0.0 私有离线安装包可携带本机快照、Python 与 DuckDB，直接进入本地工作区。公共快照另有逐表 CSV 供 Excel 查看。K200 组织与员工默认在原概览前打开智询洞察，按当前范围展示编号总结、优势、问题和依据，同月饱和度与出差按授权范围比较，追问、图表下钻和重新生成共用智能生成中组件，固定规则生成专题图文。本部前三部门与花名册前三位员工的九维顶部及各图组都显示智询洞察，支持查看依据、模拟重新生成和维度追问。需关注突出标题及关键数字，工时箭头仅用于有可比连续完整月的实际增减。三个本部部门与花名册前三员工在独立洞察内综合组织四维或员工五维，给出同口径比较与关注事项，每条结论可跳到关联维度并展开依据。F315、K199、H092 在常规画像复用主会话编辑器、气泡、思考、正文和用量，按对象隔离。1.0.0 默认关闭模型，scopedChat=true 仅允许拟真常规问答，复用主界面过程栏和逐次用量统计。九维、洞察保持本地演示。K197 沿用原区块和卡片，H089/H090 可按 panels 取证。双概览九维共用原图卡、组织树及 K198 头像，不自动更新或合数。K197 的员工和组织双标签仅列七项和四项正常亮度按钮，点击不执行操作，撤下旧命令及右侧工具，保留看板和会话。K198 六张职业照和男女通用图标按工号匹配花名册、员工画像及组织架构。0.1.37 使用单位部门路径、行政服务汇总、扩展日程和分角色技能，统计与三段解读分开。固定范围快照取代定时刷新，双概览九维按精简、全面及领导、人力视角展示，工时画布保留同级对比与联动。0.1.36-advisory.1 解读保留事实，判断和行动使用建议语气。0.1.34 九维各配三种虚构案例，解读与证据分离。0.1.33 技能只用于解读，按维度核验方法与正文。0.1.31 按卡片选九维技能，能力区分训练与判断，成就核对分工、完成与采用。0.1.30 按任职区间、项目、培训、完整月与人员交集生成，逐项查看本地来源。采用紧凑字号，首页主标题上限 30 像素。进入人力画像预读花名册首页，等待时展示智询标识和智能生成中提示。员工入口先看花名册，按单位、部门与管理事项筛选，手选列或由所选模型制表，返回保留原行。组织四维和员工五维按范围复用快照。传统看板分六种布局，不调用模型。智能画像按层级展示岗位树和工时对照，支持单卡换图、选卡联动及组下建议。0.1.49 用插件 data/hr-profile.duckdb 只读复算原范围与九维，保留本地统计和规则解读。模型目录为空，推理调用拒绝。旧 WeKnora 只用于一次性拟真迁移 1.0.38 · 302aef8 · K197 K199 K200 K201 · 集团领导打开组织架构或花名册直达三卡，点击指标核对变化，再查原四维或五维。旧欢迎预览、概览和全部信息入口退役。 此前记录如下。 K201 · 5057ff1 · 103fbe1 · 1.0.36 的 Workbench.tsx 直接加载 AnalysisDemo.tsx，点击 AI 分析引擎即显示标签总览。取消离开保留现场，确认返回清除本次操作。 1.0.32 · d3019a5 · 集团、单位和部门由人员明细汇总。四维、员工五维、下钻和汇报按同一统计期复核，经营事项独立计数。 1.0.31 · bd26f4b · 分工按人核对，明确交接、工时和成果的统计期。 [员工画像](portrait-insight.zh.md) · 1.0.30 · b7e13a2 · 本部和飞创 774 名员工可从花名册查看近期分工、跟进事项和分组评价。 [画像会话](portrait-chat.zh.md) · 1.0.29 · 89321c0 · 问题胶囊只在空对话默认展开，发问后收起，点击推荐问题可展开。 [双库分析引擎](portrait-local-data.zh.md) · [原生画像会话](portrait-chat.zh.md) · 1.0.2-portraits.5 · a95926b · 取消输入区与计算依据的“本地演示”字样。继续本地回答，无模型开关。  [原生会话与本地演示](portrait-chat.zh.md) · 1.0.1-portraits.5 · 4854d9a · Windows RC2 综合预览固定本地演示，画像历史按对象隔离。无模型开关、调用或用量。未发布。 [AI 分析引擎](portrait-local-data.zh.md) · K201 · Windows 独立开发预览，复用 H089/H091。[本地文件 0.1.49](portrait-local-data.zh.md) · [智询洞察独立页](portrait-insight.zh.md) · K200 · 0.1.48 · [画像专用会话](portrait-chat.zh.md) · F315 K199 H089 H090 H092 · 1.0.0 af88590 复用原生会话，默认离线，MiMo 隔离实测 · [员工与组织专项功能栏](portrait-ribbon.zh.md) · K197，11 个按钮正常显示，点击不执行操作。 [男、女通用头像和部门照片](portrait-faces.zh.md) · K198 · 0.1.37-portraits.4。 [分层对照与技能](portrait-037.zh.md) [0.1.39 双概览和九维](portrait-nine.zh.md) · 80ec4ff，复用 K198 头像，见 layered-check.mjs。 0.1.37 独立开发候选。 [用人与培养](portrait-decision.zh.md) 0.1.37-decision.1 独立候选。 [三段式解读](portrait-sections.zh.md) 0.1.37-sections.1 独立候选。 [各维度人力汇报](portrait-brief.zh.md) 0.1.39 内置技能 8c293a8 · 0.1.38 · 54c9c43 本机演示。 [分层画像与固定快照](portrait-036.zh.md) 0.1.36 独立候选。 [建议式解读](portrait-advisory.zh.md) [P15 首次进入与等待页 0.1.35](portrait-035.zh.md) [九维案例](portrait-034.zh.md) [解读技能](portrait-033.zh.md) [P15 组织网络与管理分析卡 0.1.32](portrait-032.zh.md) | P15 · 1.0.54 · 5f6c062 · 275 项测试及 62 个组织和 1,114 份员工画像通过。preview-portrait.cmd --smoke 通过，独立包 0476e82d7ef4，排除个人资料。底座、综合预览和生产 Web 未变。 历史记录 · 插件 b3d99f8、1b33d82 的 268 项测试与独立 Electron 通过。55 表合成样本覆盖 72 个组织，224 次定位通过。综合候选 integrated-FiyeL3 和菜单 1 验证相同摘要 67bf7cdd58614144bcaae99d334ff6210da32f71a82fe8ea4fd1c1baed33dc4f。Windows 开发预览已签收，Web 与 Linux 待验，未发布。 历史记录 · 1.0.52 Windows 独立预览通过类型检查、268 项测试和 Electron 验收。逐页解码 337 张照片，核对 1,081 人、62 个组织，34 个已排除编号无法读取个人画像及照片。未改底座、F305 预装及模型权限。综合桌面与 Web/Linux 未验此批，未发布。 历史记录 · 1.0.51 在 Windows 独立预览通过类型检查、268 项回归和 Electron 核查。验证 17 个工作方向、18 项计划和 11 项交接，原本部照片与记录未变。未改底座、F305 默认预装、权限或模型。综合桌面、Web 和 Linux 后端未验本批，未发布。 历史记录 · 1.0.50 独立预览通过类型检查、268 项测试和 Electron 花名册复验。核对 1,115 份个人与 62 份组织画像，346 张照片逐字节一致。仅本机授权路径读取，插件包无个人资料。未改 F305 预装和底座、默认菜单或模型权限。综合桌面、Web 与 Linux 生产未验收，未发布。 历史记录 · 插件 268 项测试与独立 Electron 通过。1.0.46 综合候选 integrated-OzzQWL 先验收年度规划。1.0.47 在 Windows RC2 integrated-q6QIdV 及默认菜单 1 复验三卡、按期率、主题和下钻。仅开发预览，未发布，Web 与 Linux 待验。 单独验收的插件 · 1.0.48 单独验收。Windows 下 268 项插件测试、72 个组织及 1,532 名员工通过。Electron 实测测试二部稳定性测试登记 4 人、同项独立记录 0 人。独立入口及只读摘要通过，F305 综合预览固定版本不在本次变更内。Linux 浏览器和发布未验收。 历史记录 · 266 项插件测试，独立窗口六种宽度。Windows RC2 integrated-vIckoJ 候选和默认菜单 1 均核对单份图像、三个入口、组织四维和员工七维。仅开发预览，未发布。 历史记录 · P15 · 1.0.44 · 36e33c4。266 项测试，70 个组织、1,532 名员工逐一读取。组织层级、月报与三卡切换在 Windows RC2 integrated-zaBpvW 候选及默认菜单 1 验收通过。未发布，Web 与 Linux 待验。 历史记录 · P15 · 7651e3a · 1.0.41。263 项单测。HR_LAYOUT=leadership、profile-height、ribbon、roster-sample、engine 验证图与树选择、标题、智询首键、九维、画像边界和知识库。integrated-WNWx5l。Windows RC2 综合验收及默认菜单 1 启动通过，已签收。未正式发布。 历史记录 · P15 · 92859db · 1.0.40。262 项单测，HR_LAYOUT=leadership、profile-height、ribbon、roster-sample、engine 验证主题、趋势、组织图、九维下钻和知识库。RC2 integrated-vClp95 整机和默认程序核对通过。未正式发布。 K201 · 插件 6688a94 的 tests/feichuang_test.py、portrait_source_test.py、profile_coverage_test.py 和 260 项测试通过。Windows RC2 integrated-rCvJyv 及快捷方式核对部门人数、50% 新人和员工归属。 P15 · 302aef8 / c3f0c37 · 1.0.38。插件 260 项、HR_LAYOUT=leadership、profile-height、ribbon、roster-sample、engine 通过。Windows RC2 integrated-2iOPY9 已验 8 项插件、办公首页、组织目录、花名册、三卡、九维、返回主会话。已签收开发预览，生产待验。 K201 · node --test tests/portrait-tags.test.mjs 核对九维数量、前台证据和阈值。断网 Edge 检查三处目录，独立插件核对默认 36 项。 K201 · HR_LAYOUT=engine 执行 scripts/portrait-electron.mjs 检查 117 张标签及返回重进。快捷方式验证默认入口，候选包验证共享字段、四步创建、任务和洞察追溯。 K197 K199 K200 K201 · 1.0.36 · npm.cmd test 核对评分、评语、隐私、差异和追问。HR_LAYOUT=profile-height 运行 scripts/profile-height-check.mjs 复验组织与员工的分行、分项和原文。K199 K200 · 1.0.35 · npm.cmd test 检查首段、分段、停止和时长上限。HR_LAYOUT=profile-height 运行 scripts/question-toggle-check.mjs 记录组织洞察和员工维度回复。K197 K199 K200 · 1.0.34 · npm.cmd test 和 HR_LAYOUT=profile-height 运行 scripts/profile-height-check.mjs，核对组织和员工洞察的入口、焦点、收起重开和汇报前后状态。K197 K200 K201 · 1.0.33 · npm.cmd test 和 HR_LAYOUT=profile-height 运行 scripts/profile-height-check.mjs，核对组织和员工的首组、原图、地图位置与城市联动。K200 K201 · 1.0.32 · npm.cmd test，data/python/Scripts/python.exe scripts/personnel-rollup.py，tests/roster_sample_test.py。HR_LAYOUT 选 scope-coverage、executive 与 roster-sample 核对组织分层、单月与连续负荷、人员流动和员工样本。K200 K201 · 1.0.31 · tests/insight-consistency.test.mjs 核对分工、短月、同名隔离和重复打开。scripts/scope-links-check.mjs 验证交易部 14 人中 3 人待跟进，筛选后下钻并返回。scripts/roster-ui-check.mjs 验证绩效依据和汇报。 K200 K201 · 1.0.30 · tests/roster_sample_test.py 核对两单位总数与 11 名抽样人员，scripts/roster-ui-check.mjs 通过 HR_LAYOUT=roster-sample 从花名册打开商品一部总监及飞创开发工程师，验证五维、分工、评语和成果。见 portrait-insight.zh.md。 K199 K200 · 1.0.29 · 241 项测试通过。HR_LAYOUT=profile-height 运行 scripts/question-toggle-check.mjs，核对洞察对话和维度对话的空态、生成、完成、手动展开、再次提问、停止、重开和清空。见 portrait-chat.zh.md。1.0.13 验收 · K200 K201 · 插件 196 项测试。portrait_source_test.py 核对二部 43 人有三年记录、其中 5 人连续优秀。tag_workflow_test.py 核对重新计算。basis-check.mjs 核对 43 个维度和 45 条判断。executive-check.mjs 复验问答与汇报，dimension-insight-check.mjs 核对 78 个图组。见 portrait-insight.zh.md。portrait_source_test.py、standard_source_test.py、tag_workflow_test.py 和 engine-check.mjs 核对 1,532 人、同名部门、两库错放、912 项字段、人工复核、发布与前台回读。 portrait-label.test.mjs 检查成品文案，conversation-demo.mjs 核对发送位置、停止、切换对象与零生成请求。见 portrait-chat.zh.md。conversation-demo.mjs 验证本地分段、停止和清空，native-turn.test.mjs 验证即使配置开启也拒绝生成。F315 K199 H089 H090 H092 见 portrait-chat.zh.md。scoped-turn.client.spec.tsx、native-turn.test.mjs、conversation-live.mjs、conversation-check.mjs 与 local-data.test.mjs 验证真实思考摘要、流式正文、用量、重试、隔离和默认 403。K201 engine-check.mjs 验证全空筛选、字段修订、跨表检索和重开，tag_workflow_test.py 验证全量字段与旧 ID。K201 engine-check.mjs 核对月工时和月份语义、提示词采用与重开、最新标签排序、工时依据及画像回归。K201 engine-check.mjs 核对直接新建、对象切换、提示词保留、依据复核及手动发布。K201 engine-check.mjs 复验六类计数、司龄引用和组合发布。tag_workflow_test.py 验证换版、循环与越界拦截。K201 engine-check.mjs 核对三个入口、窄窗标题和返回首页后的两种画像。K201 在独立 Electron 复验 4 和 15 条定义、按状态去重、分组移动、详情切换、窄窗及四步制作。K201 Windows 独立 Electron 复验清单、四步制作、复核失效、重开、旧版本运行、结果回看和深色窄屏。按 portrait-local-data.zh.md 运行 engine-check.mjs，Windows 独立 Electron 复验阈值联动、失败重试和原画像入口。0.1.50 用 desktop-test.mjs --bundled-local 验证停服、系统 PATH、包内文件摘要和无员工 Key 首启。0.1.49 运行 snapshot-check.mjs 和 local-data.test.mjs 核对数据隔离、授权范围、读取失败与刷新。HR_LAYOUT=dimension-insights 复验 27 个对象维度和 78 个图组、依据、重新生成、追问和零模型请求。HR_LAYOUT=insight 核对双入口、首屏、主题、跨维度比较与点开依据、关注和可比工时方向、切回原概览、依据、窄窗和模型请求为零。scoped.client.spec.tsx、conversation-check.mjs 验证输入、切换模型、停止与上翻。layered-check.mjs 验 22 页、双视角和头像，verify-panels.mjs 验联动取证。HR_LAYOUT=ribbon 核对按钮顺序、正常亮度、点击无新增请求、键盘切换和原画像保留。HR_LAYOUT=faces 逐页核对 1,532 人、照片回退和组织下钻。verify-coverage.mjs 复核组织路径与拟真样本，verify-skill-package.mjs 核对 44 种组合，详见 portrait-037.zh.md。layer-person、layer-org、tree 核对 22 页、缓存隔离、双视角和部门工时，详见 portrait-036.zh.md。检查定论、指令、综合画像和流式草稿拦截。检查案例错置、同月顺序、任务归属与跨岗位对照。检查成品包九维正文、普通请求零技能、缺失与错配拦截。检查跨维路由、岗位对照、贡献越界、交集分母与查看依据。核对复任、项目与任务隔离、九维引用、对照范围和中断。检查 1366 × 768 名册有 12 个完整行。检查首屏只预读一次、智询加载、返回命中、花名册筛选、缓存隔离、强制刷新、方案校验、原位返回和 1366 × 768 深浅看板、一级单位三页、员工下钻返回、组织树、分层工时、单卡隔离、跨卡模型分析和无模型提示 P15 F305 · 桌面快捷方式菜单 1 实测直达新版总览。Windows RC2 综合候选实测差旅和财务字段复用、四步创建、执行任务、生成两条组织洞察及回查依据。仅本机会话，未发布。 |

## Web 主站与 SDK

| 编号及功能 | 已查到的行为或修改 | 复验时要观察什么 |
| --- | --- | --- |
| [W01 网页登录和身份恢复](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/tests/login-entry.test.mjs) | 本地登录与 IAM 分流，先校验身份再恢复当前标签页。Java 服务控制业务访问，Linux 后端待验 | 无效链接、过期、切组织、退出和返回时检查旧插件、订阅与登录状态清理 |
| [W02 网页草稿与附件](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/src/conversation/composer/composer-draft.mjs) | 输入编辑和撤销由 DSH 承担，主站装配引用、文件规则与模型，SDK 提供资格和草稿逻辑 | 切换会话后核对选区、引用、附件归属，撤权后重新检查发送资格 |
| [W03 网页消息、审批和图表](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/docs/architecture.md) | Java 记录投影为持久消息和轮次，追问与审批独立处理，正文可含图表和 Mermaid，主站轨迹开关与代码存在分开记录 | 模拟中断、重复事件、审批失效、图表异常，确保旧轮次不覆盖新消息，正文可继续阅读 |
| [W04 网页历史、分支与分栏](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/scripts/verify-branches.cjs) | 历史读取、分支、未读、分栏和导航状态由主站及 SDK 组合。无证据表明与本机历史共用存储 | 父会话删除、失败重试、切栏和关闭恢复时检查草稿、焦点及会话归属 |
| [W05 网页文件与授权预览](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/src/files/preview/preview.jsx) | Java 授权文件映射至右栏，按类型和文件结构加载文档、表格、幻灯片、PDF、图片和文本，耗时任务使用 Worker | 过期授权、坏包、超限大表、换文件和缩放时检查终止旧渲染，不泄露原件或旧内容 |
| [W06 网页个人配置与技能](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/src/settings/site-settings.jsx) | 合并分页个人技能和获分配集团技能，各自按修订保存。个人记忆和管理入口使用网页身份 | 切账号、并发更改及失败重试，核对个人偏好、已授技能和管理权限，避免覆盖其他账号 |
| [W07 网页工作台与插件](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/docs/web-plugins.md) | 主站解析已安装目录，按身份装卸原生或静态工作台，通过受限桥接连接问答。隐藏的更多入口不计作开放功能 | 关页和切身份后检查释放、无旧令牌或越权访问；验证开发清单默认关闭 |
| [W08 Web 问答 SDK](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/sdk/web-sdk/docs/api.md) | 核心、服务适配与工作台通道分离，提供 DOM、React、Vue 绑定以及结果归属检查。仓内 host 路径不作为外部 API | 分别验证独立接入、工作台接入、拒绝过期结果、撤销及资源释放 |
| [W09 网页外壳与内核适配](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/upstream/README.md) | 锁定 DSH 子模块和补丁，保留 React 18.3.1 与 Chrome 86 构建目标。布局、基础控件、手势、启动、主题有适配 | 重放补丁、核对依赖和构建，再分别在 Chrome 86 与现代浏览器验证交互和离线资源 |

## 企业服务

| 编号及功能 | 已查到的行为或修改 | 复验时要观察什么 |
| --- | --- | --- |
| **S01 组织身份和个人设置** · `zhixun-server/docs/employee-personal.md` | 管理登录、员工身份、个人补充和企业接入分权，管理端只读查看偏好。服务端与桌面设置配套 | 普通成员请求管理操作应被拒绝，换账号无交叉数据，管理员查看须有审计 |
| **S02 资源市场和审批** · `zhixun-server/docs/console-capabilities.zh.md` | 处理上传、审核、版本、目录和分发策略。普通下架、精确版本紧急下线和整包禁用分别管理 | 用两部门、无效归档和过期版本试验审批、撤销与终端回执，不以目录出现替代安装结果 |
| **S03 客户端发布与监控** · `zhixun-server/docs/client-release-flow.zh.md` | 服务端管理候选制品、版本、升级策略、心跳和运行租约；区分上传、待发布、发布和终端生效 | 验证拒绝无效包、分批发布、中断恢复与上一组合回退，核对实际终端版本 |
| **S04 配置、场景与管理 MCP** · `zhixun-server/src/admin-mcp.ts` | 场景包、组织配置、管理接口和审批协议分开管理。管理 MCP 与员工工作台内 MCP 不共用权限 | 无授权或未确认的草稿不得生效，发布后按范围读取配置并验证回退 |
| **S05 治理服务与存储** · `zhixun-server/docs/production-storage.zh.md` | 整合 Desktop Pro 控制台、服务入口、存储与共享协议，保留离线依赖。与 ai-web 所连 Java 业务接口分开核实 | 重启后核对配置与管理权限，隔离环境验证备份、恢复和数据完整性，禁止触碰生产数据 |

## 工程支撑

| 编号及功能 | 已查到的行为或修改 | 复验时要观察什么 |
| --- | --- | --- |
| [T01 编译产物追溯](../../packages/test-support/llm-replay/src/index.ts) | 14 份 TypeScript 对应 56 份 JS、声明及映射文件，涉及测试支持和模型扩展 | 逐份核对源映射、复现构建和离线引用，未证明可重建前保留原件 |
| [T02 宿主自带 Web 入口](../../apps/web/tests/enterprise-workspace-migration.e2e.ts) | 涉及启动页、客户端构建和企业工作区迁移测试，独立 ai-web 另有发布流程 | 按不同宿主分别检查启动和旧工作区，不能用本组测试代替浏览器联调 |
| [T03 工程与设计检查](../../scripts/check-design-sync.ts) | 根依赖锁、设计检查、预览入口、打包和离线校验脚本独立于员工功能 | 用有无模块依据的两组改动检查门禁，确认离线归档能复核、错误可定位 |
| [T04 开发用图表技能](../../.agents/shared/chart-catalog/component-spec.md) | 共用图表目录、渲染器与组件规范，另有两种技能及示例；开发资料不等同于员工预装 | 核对两套风格的资源引用、离线渲染与许可，未登记发布不列为员工可用 |
| [T05 历史测试快照缺项](../../snapshots/AGENTS.md) | 旧树少 3 个会话文件及 1 个网页测试夹具，RC2 四项均存在 | 运行快照读取器并比对干净底座，不恢复旧树 |
| [T06 项目规则与产品文档](../../README.zhixun.md) | 汇集编辑器启动配置、项目规则、说明、市场文档、升级指南和专业工作台历史方案 | 新旧规则冲突先定位当前实现及所属模块，旧提案注明现行入口，检查链接 |

## 并行开发增量

本节按采集时工作区归类。尚未提交的证据只写仓库与相对路径，复查时先确认文件仍在。U05 另有历史备份。

| 编号及功能 | 已查到的行为或修改 | 复验时要观察什么 |
| --- | --- | --- |
| **U01 办公双运行环境增量** · `plugin-project/zx-office/docs/verification/OFFICE-DUAL-RUNTIME.md` | 工作区涉及本机约束、运行模式、Linux 构建、Office 实例与会话。已提交包版本与工作区不同，不能用文件数判断先后 | 按同一候选包验证本地保存、重开、只读阻断和跨用户隔离，Linux 单独记录 |
| **U02 语料清洗与治理增量** · `plugin-project/zx-governance/docs/governance-prd.md` | 工作区增加清洗、分流、调查和辅助分析入口，另有原型和生命周期说明。不能以原型推定已发布 | 更改原件后旧结论失效，复核记录保留，外部服务不可用时可退回人工处理 |
| **U03 项目入口与代码探索增量** · `plugin-project/zx-code-workbench/tests/explorer.test.mjs` | 工作区更改项目入口、图谱画布、探索数据和浏览器检查，尚未随基准提交固定 | 切项目后检查索引代次与目录绑定，源码定位失败时保留原始问题 |
| **U04 试点安装包保留增量** · `docs/pilot-installer-retention.md` | 候选包按系列、验收结果、引用及保留标记管理。影响桌面清理与多工作台测试脚本 | 用隔离安装包验证失败不淘汰、在用包不删除、长期复测标记和回退点保留 |
| **U05 对齐资料与校验工具** · `docs/zhixun-alignment/baselines.md` | 先前备份分支中已有对齐方案及版本检查，采集时主工作区有未提交副本。工具通过不表示桌面已冻结 | 比较本地与记录的分支、子模块及锁版；误设其他分支须被识别 |
| **U06 服务端办公增量** · `packages/protocol/src/office.ts` | 未提交路径涉及办公协议、网关、访问、文档、实例、监听、代理及 WebSocket，未确认已部署或接入网页生产环境 | 交叉用户和无授权请求须被拒绝，断线重试检查文件归属和实例释放，失败保护原件 |

## 公共办公开发记录

**P07、P09、U01 增量**　K180 至 K182、K165 至 K168、H081 和 H082 对应公共源码构建、Excel 双端核对和单用户 Web 试用。旧入口通过目录联接指向公共工程，正式预装另计。

**P07、P09、U01**　[K169 至 K173、H083 和 H084](office-independent-0.30.17.zh.md)。独立内核构建保持原有桌面和 Web 入口。

**P07、P09、U01**　[K174 至 K179](office-retention.zh.md) 记录双端验收后清理。仅回收已在发布包中逐字节核实的旧构建副本。
