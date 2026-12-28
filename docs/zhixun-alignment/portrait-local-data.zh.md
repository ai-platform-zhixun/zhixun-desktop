# P15 · 人力画像本地文件

P15 · K197 H089 H091 · 1.0.41。`Home.tsx` 沿用只读集团范围。`directory-tree.ts` 过滤具名分支并保留原单位和部门下标。两种选择器共用结果和搜索词，返回保留展开位置。无匹配可清空，目录读取失败可重试。统计值仅在选入的画像内展示。未变更查询、标签库、数据目录、接口权限或宿主释放约定。用 `leadership` 检查七单位、81 个具名部门、飞创十四部和回访，另注入 503 验证恢复。

P15 · K200 K201 H089 H091 · 1.0.40 · 92859db。`src/dashboard.ts` 只在 FC14 集团批次、未筛选、七家单位及人数均匹配时展示演示趋势、验收与关注。其余范围显示授权名录和在册数。2026 年 11 月在册 1,532 人，环比增加 3 人。工时饱和度 118.5%，上升 2.4 个百分点。验收 36/48 项。花名册保留 12 月 19 日快照日期，有统计值时显示对应快捷筛选。`tests/dashboard.test.mjs` 核对总量、原下钻序号、月末值、空集合与错批回退。双库、访问边界、数据结构不变。

K201 · 5353f83 · 1.0.39。K197 K200 H091 F305。scripts/reorganize-feichuang.py 将飞创 402 人归入 14 个直属部门。runtime/profile_queries.py 按首次入集团日期计新人，src/scope-insights.ts 显示智能产品部 20 人中 10 人为新人。 升级配套 FC14 批次，保留旧库及个人标签库。按批次隔离结果，内部调动不重置入职日期。 K201 · 插件 6688a94 的 tests/feichuang_test.py、portrait_source_test.py、profile_coverage_test.py 和 260 项测试通过。Windows RC2 integrated-rCvJyv 及快捷方式核对部门人数、50% 新人和员工归属。 仅本机开发预览，未发布。Linux 生产待验收。

P15 · H089 H091 K200 · 1.0.38。原范围查询在集团层多返回 structure。runtime/profile_queries.py 按原部门序号汇总人数，src/directory-tree.ts 保留未命名分组的索引，过滤后仍按原路径进入。目录不额外返回成员资料，失败可重试。src/decision-cards.ts 只为集团和信息科技二部补 10 月累计验收 30、3 项，依据标明演示补值。11 月分别 36、4 项。业务库只读，未新增接口、权限或写入。

K201 · aa75450 · 1.0.37 的 src/demo-rules.ts 通过 managedPortraitKeys 只将 21 条可复用画像摘录与 15 项基础规则加入预置目录。总览、管理和引用共 36 项，员工 20 项、组织 16 项。81 条描述仅供画像追溯。 升级保留画像历史别名和规则依赖。年龄结构按本组织原文占比取值，净增保留人数。 K201 · node --test tests/portrait-tags.test.mjs 核对九维数量、前台证据和阈值。断网 Edge 检查三处目录，独立插件核对默认 36 项。 Windows RC2 开发包。仅预置目录收录范围调整，用户复制和新建的标签继续可用，未发布。

K201 · 5057ff1 · 103fbe1 · 1.0.36 的 Workbench.tsx 直接加载 AnalysisDemo.tsx，点击 AI 分析引擎即显示标签总览。取消离开保留现场，确认返回清除本次操作。 升级沿用单入口，移除旧工作区及返回工作区按钮。保留原双库和预览数据。 HR_LAYOUT=engine 运行 scripts/portrait-electron.mjs，复验五项导航、117 张标签卡及返回重进。 P15 F305 · 桌面快捷方式菜单 1 实测直达新版总览。Windows RC2 综合候选实测差旅和财务字段复用、四步创建、执行任务、生成两条组织洞察及回查依据。仅本机会话，未发布。 本条替代以下历史入口说明。离线构建 scripts/build-tag-demo.mjs 校验桌面评价模块未写入输出。

1.0.32 · d3019a5 · 只读库生成指定批次的人员月度记录。runtime/portrait_source.py 的 prepare_monthly_load 和 runtime/profile_queries.py 的 scope_breakdown 共用人员归属。按有效人日加权，单月有效工作日至少 10 天且日均至少 8.5 小时才计高负荷，连续三个月逐月核对。未分部门的 23 人保留在单位层，避免跨层重复计数。切换批次执行 data/python/Scripts/python.exe scripts/personnel-rollup.py 对账，确认来源后用 --write 重建快照。

K201 · 1.0.31 · bd26f4b · runtime/profile_queries.py 中 11 月个人高负荷改为有效工作日不少于 10 天且日均工时达到 8.5 小时。src/insight-workload.ts 用相同的出勤条件。tests/roster_sample_test.py 比对去重汇总并仅抽查 11 人。

K200 K201 · 1.0.30 · b7e13a2 · runtime/portrait_source.py 仅对指定 V1.3 读取 runtime/roster_cases.py。补八份本科学历，原有一人的院校已有登记，集团净增七份院校记录。工号只在本机临时表中关联。个人事项在既定轮岗安排后补充，单独汇总，不加入正式任务登记，也不为缺部门人员指定部门。退出后临时表释放。见[员工画像](portrait-insight.zh.md)。

K201 · 788a6de · 1.0.13 · 指定批次由 runtime/portrait_source.py 的 prepare_review_history 提供个人年度结果，runtime/standard_catalog.py 和 runtime/tag_workflow.py 对同一记录重新计算。原库及既有发布快照保留。 只为特定 V1.3 批次的二部七人设置演示履历、成绩、工作成果与分角色反馈。新入职者不带入本单位入职前成绩。岗位变动保留更早的集团履历。新计算的“三年考核优秀”要求三年完整且至少两次优秀，员工洞察中“连续三年优秀”要求三年均优秀。原始数据源统计仍按源文件。升级先构建插件，再更新 F305。python -B tests/portrait_source_test.py 和 python -B tests/tag_workflow_test.py 核对 43 份完整档案、5 名连续优秀以及全范围重新计算 172 人命中、251 人缺资料。见[员工洞察](portrait-insight.zh.md)。

K201 · 642ddc6 · P15 F305 Windows RC2 综合预览用 1.0.21-portraits.5 替换 1.0.20，保留双库与预览数据。数据源管理配置差旅与财务样例，跨标签复用字段。 P15 · H089 · F296。升级时同步 scripts/zhixun-hr-preview.json，核对通用及头像版本、技能和客户端摘要。执行 node --test scripts/zhixun-alignment/tests/package-windows-preview.spec.ts，验收见 windows-development.zh.md。备份 backup/hr-source-preview-121-20261227。 历史记录 · K201 · 55ebca3 · 数据源管理统一维护本地字段语义和 MCP 系统，取代逐标签配置。标签第二步按适用对象选择共享字段，版本变更需重新选择。保留本地验证与会话范围，不调用外部系统。 P15 · H089 · F296。保留 src/SourceBrowser.tsx、McpConfig.tsx 和 tag-mcp.ts 中的共享目录与快照，scripts/tag-demo-check.mjs 复测字段语义、跨标签引用、删除限制与追溯。备份 backup/hr-source-directory-20261227。 历史记录 · K201 · 28f71cc · 标签设计空间第二步支持差旅、财务及自定义 MCP 字段本地校验和多系统证据追溯。保持工作台 MCP 关闭，未开放真实连接。 P15 · H089 · F296。保留 src/McpConfig.tsx、src/tag-mcp.ts 和 DemoWizard.tsx 的 MCP 配置。scripts/tag-demo-check.mjs 核对多系统字段、复核与结果追溯。备份 backup/hr-mcp-fields-20261227。 历史记录 · K201 · 0ccf10d · 欢迎页引擎高亮与配图同步。指针或键盘选中时显示标签分布、规则与验证结果，取代保留上一张画像的行为。 P15 · H089 · F296。保留 src/Home.tsx 中 EnginePreview 与 active 共用的选择状态。preview-portrait.cmd 启动，HR_LAYOUT=engine 时 scripts/engine-check.mjs 检查引擎标题、四块内容与切回。备份 backup/hr-engine-welcome-20261227。 历史记录 · K201 · 7a58bc4 · 标签总览按组织四维、员工五维列出 117 项，另列 36 项动态取值口径。支持画像原文和对象检索、依据追溯与引用。 P15 · H089 · F296。保留 src/TagGallery.tsx、src/portrait-tags.ts 的 origins 和 src/portrait-fields.ts。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 234 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-portrait-tag-index-20261227。 历史记录 · K201 · 8e2dfbc · 标签总览按五个维度展示。可引用基础标签设置条件，复核后立即运行，卡片回查本地批次。 P15 · H089 · F296。保留 src/TagGallery.tsx 与 src/tag-condition.ts 的 derive。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-tag-gallery-20261227。 历史记录 · K201 · c3b8814 · 洞察结果支持组织与员工筛选、相同结论合并、证据与提示词查阅、按版本和批次追溯生成任务并返回。只展示本地已完成任务。 P15 · H089 · F296。保留 src/ResultLibrary.tsx 与 src/demo-results.ts 的 queryResults。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-insight-results-20261227。 历史记录 · K201 · b91693e · 标签设计空间的任务中心按六种状态调度洞察，支持三条并行、批量暂停、重试和结果回查。进度仅在本地会话生效。 P15 · H089 · F296。保留 src/TaskConsole.tsx 与 src/demo-queue.ts 的 control、tick。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-task-console-20261227。 历史记录 · K201 · d751ce4 · 标签设计空间移除演示标记、路线和整页重置。智询操作、弹窗、页签和独立窗口统一使用头像。离开时确认清空，正式数据不变。 P15 · H089 · F296。保留 src/brand.png 与 src/DemoArt.tsx 的 Brand。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-tag-design-20261227。 历史记录 · K201 · c08b629 · 智询用本地模板起草标签和提示词，推荐字段、标色和样本，预审后由人员复核发布。未调用模型。 P15 · H089 · F296。保留 src/brand.png 与 src/demo-assistant.ts 的 propose。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-demo-advisor-20261227。 历史记录 · K201 · 07153bd · 演示标签按事实、达标、关注、预警筛选，按结果条件显示文字和颜色。历史任务保留原规则。 P15 · H089 · F296。保留 src/AnalysisDemo.tsx 的含义筛选和 src/demo-rules.ts 的 signalFor。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-tag-colors-20261227。 历史记录 · K201 · 98cefb2 · 标签演示改为紧凑清单，逐条保留草稿和刷新配置，发布前核对样本依据，任务按批次回查。 P15 · H089 · F296。保留 src/AnalysisDemo.tsx 的批次筛选和 src/demo-rules.ts 的 resolvePlan。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 在 HR_ALL_DEMO_TAGS=1 时验证 30 条路径。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-demo-review-20261227。 历史记录 · K201 · f14cf0f · 标签演示仅可选定时或手动刷新，目录、详情与任务回显选择，不启动调度。 P15 · H089 · F296。保留 src/DemoWizard.tsx 的 dm-refresh 与 src/demo-rules.ts 的 refreshModes。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 验证 两项单选与发布后回显。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-demo-refresh-20261227。 历史记录 · K201 · f05bbc2 · 演示版将 11 个来源按关联标签展示字段用途，五类标签可筛选并打开详情抽屉。四步创建固定步骤与操作区，结果按对象复核。演示改名保留字段原名。 P15 · H089 · F296。保留 src/AnalysisDemo.tsx 与演示入口。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 验证 翻页、筛选、Esc 返回、字段用途、复核和历史结果。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-demo-ui-20261227。 历史记录 · K201 · 25a6d4c · 分析引擎演示版按五个主题展示 15 个标签，支持创建、复核、停启、任务和洞察追溯。使用本次会话的预设案例，不调用模型或写入正式库。 P15 · H089 · F296。保留 src/AnalysisDemo.tsx 与演示入口。preview-analysis.cmd --demo 启动，scripts/tag-demo-check.mjs 验证 70 人与 4.6%、停用及历史结果。scripts/build-tag-demo.mjs 可独立生成离线文件。备份 backup/hr-tag-demo-20261227。 历史记录 · K201 · 948eaf1 · 1.0.12 · src/Home.tsx 三个入口共用 Entry。鼠标进入或键盘聚焦时仅当前入口变绿，分析引擎保留右侧画像，点击进入数据源。 P15 F296 F305 H089。先打插件，再同步 scripts/zhixun-hr-preview.json。HR_LAYOUT=engine 运行 scripts/portrait-electron.mjs，scripts/engine-check.mjs 在两种主题比对三个实际背景色、唯一高亮和 Tab 顺序。无入口时保持原双入口。备份 backup/hr-welcome-112-20261227。 历史记录 · K201 · 4e2c25c · 1.0.5 从新建标签或数据源查 912 个字段，其中 74 个可按对象和期间计算。保留双库与原接口权限，升级同步 scripts/zhixun-hr-preview.json。field_rules_test.py、engine-check.mjs 验证女性 632、未满 35 周岁 334、项目工时占比至少两成 667。 F296、F305、P15、H089。先构建插件再更新 RC2，备份分支 backup/hr-field-rules-20261227。src/FieldRuleEditor.tsx 只提供 runtime/field_rules.py 允许的运算。追溯列不开放，缺记录与无效分母保留原因。runtime/tag_workflow.py 拦截验证范围与发布单位无交集，新保存的饱和度版本按未舍入值判定。AI 保留草稿能力。内置 Python 实测首期 637 种组合。出差时间在库内转微秒去重，证书等级缺日期时禁止选用。 历史记录 · K201 · 5a056fe · 1.0.4 组织画像汇总有效的员工判定标签，区分资料不足与未覆盖。按单位、部门下钻到个人依据。保留双库、权限和接口，升级时同步 scripts/zhixun-hr-preview.json。tag_workflow_test.py、engine-check.mjs 验证 592/1509 和 23 人资料不足。 F296、F305、P15、H089。先构建插件再更新 RC2，备份分支 backup/hr-insight-preview-20261227。src/TagAnalysis.tsx 使用 runtime/profile_store.py 按批次、版本与依赖过滤的结果。停用上游后重新加载核对。统计规则按 V1.1 分离指标、标签和解读，演示阈值不作为正式考核口径。 历史记录 · K201 · 6d20e40 · 1.0.3 前台与引擎统一只读 hr-data.duckdb，按批次和对象读取用户 hr-profile.duckdb 已启用的正式标签。缺失不补值，外层单库已退役。 P15、F296、H089。开发分支 backup/hr-portrait-dual-20261226。先构建普通版与头像版，再更新 scripts/zhixun-hr-preview.json。preview.cmd 检查 data/engine 下的两库，scripts/package-windows-preview.mjs 与插件 stage-windows-data.py 校验两份摘要及空模板。升级保留用户库，禁用标签重新读取后消失。未修改宿主授权和模型开关。Windows 独立 Electron 通过花名册、双主题、原生会话、27 个维度页面和 78 个图组。portrait_source_test.py、tag_workflow_test.py 验证同名部门、发布和停用。系统 PATH 离线装配通过 snapshot-check.mjs。综合安装包和 Linux 生产待验收。下文为历史版本。

[English](portrait-local-data.md) | 中文

H089 H090 · af88590 · [画像专用会话](portrait-chat.zh.md) · 下述文件模式禁用规则仍为默认。仅限宿主显式配置 scopedChat=true 的 P1 拟真常规问答。local 数据、制表及语义推理不可用，安装包未变。

K201 · 6f17bf0 内置当前 DuckDB 的 29 表、239 字段语义，按六个业务主题和非空覆盖检索。员工提示词可直接引用，保留本机修订。K201 engine-check.mjs 验证全空筛选、字段修订、跨表检索和重开，tag_workflow_test.py 验证全量字段与旧 ID。 插件 docs/analysis-engine.md 和 runtime/field_semantics.py 记录适用范围。内置定义无需写入源文件。SQLite 旧引用优先，类型改变待复核。底座、权限与接口路径不变。Windows 独立预览通过，未发布，生产未测。

K201 · 49540d8 分析引擎默认从数据源管理进入，29 张授权表可查字段、确认语义、引用到标签。工时按固定公式验证，员工 AI 草稿按引用在本机起草，未接模型。K201 engine-check.mjs 核对月工时和月份语义、提示词采用与重开、最新标签排序、工时依据及画像回归。 见插件 docs/analysis-engine.md，升级保留用户 definitions.sqlite，自动新增 field_bindings 表。宿主底座、权限、接口路径不变。仅 Windows Electron 独立预览，未发布或验证生产端。

K201 · fbb769e 首页按员工、组织筛选四类定义，新建直达定义。统一四步流程取代六类弹窗，版本引用保留。K201 engine-check.mjs 核对直接新建、对象切换、提示词保留、依据复核及手动发布。 见插件 docs/analysis-engine.md。TagAtlas.tsx 与 TagLibrary.tsx 按对象汇总。TagWizard.tsx、TagRules.tsx 和 TagViews.tsx 分栏配置及复核，AI 仍只存草稿。保留所有既有文件。独立 Windows Electron 和启动冒烟通过，工作区含并行用例共 179 项通过。底座、权限、H089/H091 及预装未变。未验收整机或生产。

K201 · 047addd 按六类统计定义，先选类型再配置。固定已发布上游版本，详情可反查。AI 提取只存草稿。K201 engine-check.mjs 复验六类计数、司龄引用和组合发布。tag_workflow_test.py 验证换版、循环与越界拦截。 按插件 docs/analysis-engine.md，TagRules.tsx 配置规则，H089/H091 传递引用与对象范围，tag_workflow.py 按同批次计算。升级保留 definitions.sqlite 与 results.duckdb，旧摘要模板单列。Windows 独立 Electron、175 项测试及启动冒烟通过。底座、权限、预装未变。整机与生产未验收。

K201 · 76431be 引擎只列标签管理、任务中心和数据源管理。员工与组织画像从工作台首页进入。K201 engine-check.mjs 核对三个入口、窄窗标题和返回首页后的两种画像。 AnalysisEngine.tsx 移除画像跳转，Workbench.tsx 只提供返回动作。Windows 独立预览、175 项测试及启动冒烟通过。底座和 H089/H091 没有接口或权限变化。

K201 · a1d1bed 以业务分组、类型、对象和状态展示标签定义数，点选筛选、同页核对版本与来源。H089/H091 增加本机分组管理与批量移动，无人员覆盖统计。K201 在独立 Electron 复验 4 和 15 条定义、按状态去重、分组移动、详情切换、窄窗及四步制作。 以插件 docs/analysis-engine.md 为准，工作区首次打开按内置规则初始化目录。保留 definitions.sqlite，分类汇总复用 list，未增加画像查询。175 项测试及独立启动通过。底座未变，未打包，未验收生产与全宿主。

K201 · ef1b785 取代下述五页试算。默认打开标签管理，选择人员或组织、定义与生成方式、按样本验证、逐条复核后发布运行。H089 保留 analysis 并增加 tag。H091 在当前用户目录按源文件路径隔离 SQLite 定义与派生 DuckDB 结果。源快照只读，未接模型只能保存提示词草稿。画像学历分组不能当作主档学历。按插件 docs/analysis-engine.md 复验，Windows 独立 Electron、175 项测试与隔离流程通过。底座、Web、安装及综合预览未改动，未验证生产、多用户和整机。

以下为历史版本。

K201 · aa2adf8 取代 f163238 页眉规则。仅保留返回和标题，五页无小字，统计日期与版本移至任务记录，来源表说明保留用途与限制，移除画像重复角标，预设反馈注明来源。engine-check.mjs 覆盖五页和来源表。数据文件、校验、统计口径、底座与宿主接口未变。

K201 · AI 分析引擎开发预览沿用 1.0.0 基线，公共插件 fa335c0。首页进入数据集管理、指标管理、标签管理、洞察管理和任务中心。H089 仅接受固定的 `{"op":"analysis"}`，H091 由本地 Python 返回来源结构、统计分组及质量核对。三年逐年唯一且等级非空才计入分母。资料不足单列。切换条件须运行试算，离开清空任务。读取失败清空结果并允许重读。不写回、无模型调用、无其他工作台依赖。

按插件 `docs/analysis-engine.md` 复验。Windows 独立 Electron 通过三年考核联动、非法参数拒绝、重试、深浅主题、窄屏及原入口回归。底座、Web、综合预览和正式预装均未改动，未做整机与生产验收。

0.1.49 用插件的 `data/hr-profile.duckdb` 支持花名册、组织和员工画像、九维、传统看板及本地洞察。H089 继续提供 `POST /api/zx-hr-profile/v1`。H091 在 Windows 宿主中启动本机 Python，以只读模式打开 DuckDB，关闭外部访问和扩展加载。下钻、标签交集、部门名单、查询范围、取消、限流和停用释放沿用原入口。更新数据时发布同格式新文件，使用新 revision。缺失文件或格式错误返回 503，客户端可重读。

H090 的模型目录在文件模式返回空列表。生成、模型制表和语义模型调用返回 403，规则问答和本地统计继续工作。K197、K200 保留原工作台入口、图卡和本地分析方式。插件包只收录程序、技能及数据目录的说明，数据库单独留在本机。Windows 安装路径使用 `ZHIXUN_HR_DATA_DIR` 指向本机插件 data 目录。Git 与 tar 归档排除数据文件。

F302、F303、F315 复用原底座入口、布局和会话组件。F296 的 preview.cmd 自动使用现有共享插件 data 目录，显式 ZHIXUN_HR_DATA_DIR 优先。F304、F305 按候选摘要装配 0.1.49。默认快捷方式与用户目录沿用既有流程。数据依赖为本机 Python 3.13、DuckDB 1.5.1 与 P1 格式快照。合成测试覆盖本机读取、范围和标签交集、九维、搜索、分页及错误恢复。真实业务文件、Linux Web、正式发布分开登记。

Windows 本机插件通过类型检查、172 项测试和 `scripts/snapshot-check.mjs`。拟真文件由原只读环境迁移，数据包含 1,532 人。Electron 使用同一插件实际渲染 27 个维度页面及 78 个图组洞察，模型请求为零。旧源对照核对集团、单位、标签交集、花名册、部门名单和九维，部分列表采用明确的同值排序。RC2 台账源码校验通过，旧检出对照仍有 K199/K200 的历史镜像差异。

Windows 预览将 APPDATA 指向隔离目录，Python 的用户级 DuckDB 因此需要准备在独立的本机环境。在公共插件目录运行 `python -B scripts/prepare-file-python.py`，将已安装的 DuckDB 复制到 `data/python`，直接使用本机文件。默认启动优先选用这个解释器，也可通过 `ZHIXUN_HR_PYTHON` 指定自己的本机解释器。程序归档与 Git 排除该运行环境。

[Windows 综合预览](windows-development.zh.md)已实测并启用。桌面入口读取文件后验证组织和员工洞察、花名册、部门路径及 Word 首页。默认快捷方式以菜单方式执行。旧预览程序已备份，用户数据清单核对一致。

## 随包离线运行

有权使用画像快照的人员在 Windows x64 上安装指定候选包后，能直接查花名册、部门与个人画像。构建时明确选择带数据的候选，使用当前插件 data 目录中的快照，保留原字节和只读查询。安装包含可移植的 Python 和同 ABI 的 DuckDB。首启不得额外安装依赖或访问 WeKnora、数据库服务和模型。缺少包内组件时提示读取失败。

验收用新用户目录和系统 PATH 启动成品，核对所用解释器、数据摘要、名册搜索与返回、组织和员工九维、错误恢复及停服状态。有独立干净 Windows 环境时复验安装和首启。此候选只保存在本机，Git 备份只收录源代码和说明。

在桌面仓根目录运行 `pnpm.cmd run package:desktop:win:x64:pilot --hr-local-data`。打包读取公共插件 `data/hr-profile.duckdb`，使用同目录下已准备的 Python 3.13 和 DuckDB 1.5.1。成品从 `resources/zhixun-hr-profile/data` 自动读取快照并运行包内 Python。它使用独立的应用标识和安装目录，从本机工作区进入，不申请员工 Key。正式分发继续沿用既定账户入口。未带离线数据的普通候选沿用原本机数据位置和解释器。

0.1.50-portraits.5 在本机隔离验收通过。Windows 安装程序在独立目录完成安装。使用新配置目录、仅 Windows 系统目录的 PATH，启动时无系统 Python 可用，也无需填写员工 Key。WeKnora、PostgreSQL、Redis 等七个容器全程停止。包内 Python 3.13.5 和 DuckDB 1.5.1 读取同一 1,532 人拟真快照，摘要与源码 data 文件一致。花名册、待轮岗、部门与员工下钻、组织和员工洞察通过，模型请求为零，快照摘要一致。测试卸载完成，原 Windows 默认预览保留。仅本机隔离实测，未做独立 Windows 虚拟机及正式生产验收。

RC2 台账及目录检查通过。旧工作树对照仍报告目录编号与默认预览摘要差异，保留旧工作树用于回滚。

## 1.0.0 源码版本

公共插件 `1.0.0` 的包清单、锁文件与安装说明已进入 `zhixun-plugin` 的 `main`，版本标签为 `zx-hr-profile-v1.0.0`。RC2 构建固定普通归档 `1.0.0` 和私有头像候选归档 `1.0.0-portraits.5`，两者的运行代码摘要与 0.1.50 对应归档一致。工作台入口、宿主接口、只读快照格式与查询方式沿用原实现。

类型检查、172 项插件测试和本机快照复验通过。重复读取员工接口时，观察到同截至日期、同来源和同分项的测评行偶尔互换顺序，重新排序后所有行和值一致。

用户确认公开本次 1,532 人拟真快照后，将同一文件加入公共插件 `main` 的 `plugins/zx-hr-profile/data/hr-profile.duckdb`。GitHub 文件摘要、大小和匿名下载入口均已核对。版本标签固定源码发布时的提交，公开快照从 `main` 获取。

公共插件 `main` 在 `plugins/zx-hr-profile/data/csv` 提供同一快照的 29 张表，分为 30 个 UTF-8 BOM CSV。每日工时表按 Excel 行数上限拆为 750,000 行和 370,091 行。逐行核对全部 1,393,953 条记录和源 DuckDB 摘要。工作台沿用 DuckDB 查询，底座开关、宿主接口和安装包清单沿用原配置。本地文件模式两项回归通过，插件归档清单排除导出文件。

`1.0.0-portraits.5` 已完成本机隔离安装、首启及卸载。包内运行环境和快照通过摘要核验。全新配置下验证花名册、轮岗、组织及员工洞察，模型请求为零。WeKnora 与 PostgreSQL 保持停止。验收末次启动 WSL 查询容器状态时，Redis 按自身重启策略自动启动，随后停止并复核全部七个容器。安装包保存在本机，默认桌面预览保留原版。
