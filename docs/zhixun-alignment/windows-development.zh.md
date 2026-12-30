# Windows 桌面综合预览

F305 · P15 · K202 K203 K204 · H093 · 1.0.104 · 79b26e8 / 8f4592e · 主线与 Windows 预览共用人力插件 1.0.104。合入季度报送、标签找人、多人对比、智能应用分栏与整体缩放。 scripts/zhixun-hr-preview.json 固定主线提交 79b26e8。公共插件 src/QuarterlyTools.tsx、TalentPages.tsx、TalentComparison.tsx、ProfileRibbon.tsx 与 WorkbenchZoom.tsx 随同一归档安装。 替代两份内容不同的 1.0.103。核对归档及 dist/client.js、dist/index.js 摘要。H093 通过 zx-office:quarterly 向 P07 0.30.22 传已保存文件编号。缺少 Word 时可下载文件。沿用原授权、清理和目录限制。 运行 package-windows-preview.spec.ts 和 HR_LAYOUT=talent 的 portrait-electron.mjs。核对 2 至 4 人对比和缩放，复验 Word 打开报表、编辑、保存和重开。 HR main + Windows 377 tests each · Office 5 tests · 66 linked answers · Word 289 paragraphs / 9 tables / 247 cells, saved and reopened · HR SHA256 61c0ab4ece517c3ac1b86dc88b3647c5b9f2a2ef107cce1aa1d7da349c40e83f · RC2 F305 SHA256 d08c8249670a528008c2c7eab35e8e8b2e39ea4caecdf7268419400e3d7c6f15 · Web 582 tests, typecheck and Vite API build · Linux production pending

F305 · P15 · K197 K200 K201 · 1.0.103 · 7e46e89 / 9db583a · 员工综合洞察和汇报默认三列两行。首行展示关键历练、成就信息和工作投入，第二行展示能力素质、性格特点和敬业度。 公共插件 plugins/zx-hr-profile/src/EmployeeDashboard.tsx 初始选择 three，EmployeeCards.tsx 复用当前布局，移除汇报固定两列的设置。 取代 1.0.91 的默认值。保留 employee-dashboard.css 的容器规则，宽度至少 1160 像素默认三列，可切两列。较窄时两列，850 像素及以下单列。F305 核验布局标识。H089、H091、授权、数据及满高竖栏保持不变。 HR_LAYOUT=employee-review 运行 node scripts/portrait-electron.mjs。scripts/check-employee.mjs 的 checkEmployeeGrid 按实际坐标复验六卡与双向切换。另验换人、汇报和详情返回。 24 profiles · 11 viewport checks · 7e46e89 main 363 tests · 9db583a Windows 377 tests · preview 8 tests · RC2 F305 SHA256 7b2ca861c02a0514d0f00e51af8e1f6af53b9178087db5cb79e392f8767526b4 · Web 582 tests, typecheck and Vite in-memory build passed · Linux production pending

P15 K204 · H089 · F305 · 1.0.102 · 78d28f2 · 画像信息栏拆分员工智能应用七项与组织智能应用三项，右上角可缩放整个人力工作台。 F305 固定人力包 1.0.102、文件摘要与 217 个视图标识。宿主及其他工作台的比例、员工安装和生产配置未变。 独立窗口、Windows 候选与默认菜单 1 验证四个页签、两端限值、90% 与 125% 详情定位、跨页比例和对比选人保留。 Windows RC2 SHA-256 82b05f6325a5407c59b976913f9b7c24102223a8bce70f54ef62b048e3476201

F305 · P15 · K197 K200 K201 · 1.0.101 · 73a19f7 / 70dd9b7 · 组织画像按当前洞察推荐问题。集团比较直属单位，公司比较直属部门，部门分析岗位、能力和投入。 公共插件 plugins/zx-hr-profile/src/organization-review.ts、ProfileQuestions.tsx、ProfileDialogue.tsx 和 OrganizationCanvas.tsx 共用同一份分析。左侧智询和右侧图表、判断与建议联动，支持追问依据、数据表和历史回看。 F305 按分支保留 scripts/zhixun-hr-preview.json 的 1.0.101 固定包。员工画像维持原路径，切换组织隔离会话。H089、H091 权限及数据归属不变，无新增模型、联网、存储或工作台依赖。 tests/org-dialogue.test.mjs、scripts/check-org-dialogue.mjs、check-peers.mjs 和 check-structure.mjs 验证动态问题、三层范围、图表、刻度、追问、回看和返回。 73a19f7 main 363 tests · 70dd9b7 Windows 373 tests · Electron + Windows three scopes · Windows RC2 F305 SHA256 7ac9c574358936ff80f7dc65fc1ca9f97ad01b2653ff551ff7a1eef4465c8d1a · Web / Linux pending

P15 K204 · H089 · F305 · 1.0.100 · 9ec3939 · 人才对比默认一人一栏看图，替代原双人长表。可从标签找人带入或独立选择 2 至 4 人。 开发预览固定人力包 1.0.100、文件摘要及 200 个标识。宿主接口、员工预装及生产配置不变。 独立窗口、Windows 候选与默认菜单核对双人同排五组图文、切换评价来源、选中月份联动、展开技能、换人与增减至四人。 Windows RC2 SHA-256 94bcc32812f3048c38b85857e87e459aa9468c42069e0a04d6816c656eb521eb

F305 · P15 · K197 K200 K201 · 1.0.99 · 2dd767a / ca2daf2 · 七维与问答的身份栏在宽屏左侧铺满可视高度，右侧滚动。概览保留完整横卡。可点任期、技能和月份，按任职看绩效，按同轮比较评价。 公共插件 plugins/zx-hr-profile/src/EmployeeDashboard.tsx 观察画布尺寸，EmployeeCards.tsx 与 employee-dashboard.css 在可用宽度不超过 900px 时采用单行。OrgTopics.tsx、AssessmentReport.tsx 按实际遮挡跳转。EmployeeDepth.tsx、EmployeeWorkReview.tsx 与 employee-depth.ts 读取员工分析。 迁移时保留 runtime/portrait_v2.py 的 v2_employee_context 月度汇总，部门、公司中位数至少五人。H089、H091 和人员范围不变，无跨工作台依赖。F305 验证 scripts/zhixun-hr-preview.json 的 ed-side 等九项标记。 tests/employee-depth.test.mjs 覆盖跨岗、缺月、样本和加权，scripts/check-employee.mjs 核验信息栏和月份。24 名员工 210 次详情检查，四种窗口滚动与测评跳转通过。 Chrome 24 profiles / 7 widths · 2dd767a main 360 tests · ca2daf2 Windows 366 tests · preview 7 tests · RC2 F305 sidebar 653/653 px · SHA256 ada15dedc44b4a1217a0094345753ca14d798828398713455969588c9c0920e3 · Web 582 tests, typecheck and Vite in-memory build passed · Linux production pending

P15 K204 · H089 · F305 · 1.0.98 · 4adefb9 · 智能应用开放标签找人和人才对比。可从人力首页、组织或员工画像、花名册进入。 仅更新开发预览的人力包、文件摘要和 180 个核对项。宿主授权、员工预装和生产配置不变。 独立窗口、Windows 候选及默认菜单复验智能产品部 22 人，智能应用岗与 Python 交集 7 人、并集 18 人，核对选人、换人、只看差异、返回和范围重置。 Windows RC2 SHA-256 6397e5a5088e01a3907b5e9a9f1db96569529fcc506dce64497d3b1b6a48d62a

F305 · P15 · K197 K200 K201 · 1.0.97 · 26eca83 / f1b1c96 · 飞创公司智能产品部组织能力四组八项，联动技能分布和分级标准。组织结构、人员配置、组织能力、工作投入统一蓝青卡片。 公共插件 plugins/zx-hr-profile/src/capability-panels.ts、CapabilityReview.tsx、DepartmentReview.tsx 共用详情与首页提取。knowledge/Standards.jsx 先试算再按会话应用。岗位门槛、关键能力人数和战略目标分开判断，未登记不判短缺，0 关闭人数下限。 F305 的 scripts/zhixun-hr-preview.json 按各分支独立验证 1.0.97。保留原岗位设置和员工测评，无数图运行依赖。宿主 H089、H091 权限、持久化和数据归属不变，恢复推荐后再应用可撤销。 tests/capability-panels.test.mjs、scripts/check-staff.mjs 和 scripts/check-department-charts.mjs 核对八卡、岗位和技能切换、LoRA 微调目标设为 3 人后首页提取和恢复、图文一致及详情返回。 26eca83 main 356 tests · f1b1c96 Windows 358 tests · Electron 4 widths · Windows RC2 F305 SHA256 a243028262000fddec271ee2e134927b82388d375e862f6e62293c279b90a8da · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.96 · 1350927 / f501f97 · 心理健康独立于优势与不足。图上展示人际信任、情绪状态和压力反应。详情保留原量表名称、原分与完整评价，取代 1.0.93 的优劣标签。员工洞察卡和汇报用行为描述区分方向。 公共插件 plugins/zx-hr-profile/src/assessment-language.ts 按报告原等级解释岗位能力与十项个性特质。AssessmentReport.tsx 单列三项心理健康，EmployeeCards.tsx、employee-personality.ts 与 employee-brief.ts 共用行为短语。 升级保留原分、排名、旧版中性偏好及独立运行。心理健康不进入任用、排名或问答，权限及 H089 H091 不变。F305 在 scripts/zhixun-hr-preview.json 固定归档和 ar-health-score 等六项标记。 tests/assessment-report.test.mjs 和 tests/employee-executive.test.mjs 检查分组、同分异档和措辞。scripts/check-employee.mjs 核对洞察卡、折线图和心理健康原文。777 组数据、24 人换人阅读均通过。 Chrome 24 / 7 widths · 1350927 main 354 + 5 · f501f97 Windows 356 + 8 · RC2 F305 SHA256 2d7f2cd2c34549b8bc67dd3268c9361b33f079dc92accdf7ddba5fd576521190 · Web / Linux pending

P15 K202 · P07 K203 · H093 · F305 · 1.0.95 / 0.30.22 · 9c8e3cf · 人力首页和画像的通用工具可生成证券公司人力资源季度报告。Word 模板中心也能独立创建空白副本。 综合预览锁定人力归档和公共办公配套包。仅沿用面板选择和本机编辑授权，底座、员工预装及生产权限不变。 Windows 候选核对自动填报的 289 段、9 表、247 格，修改正文和表格后保存，从最近文件重开。菜单选项 1 再验生成和打开。 Windows RC2 SHA-256 0aaeb2f07fa1c5065ccbcaa46bd3ba588000e9edf071b5258047174369b96c3a

F305 · P15 · K197 K200 K201 · 1.0.94 · c78217a / 33db277 · 飞创公司智能产品部按四组查看人员配置八项。只将需要关注的子维度及其图、智询判断和建议提取到洞察首页。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 在智能产品部按在册和专业人员分别汇总。src/StaffReview.tsx、staff-panels.ts、staff-rules.ts 复用八卡，前四项联动岗位。knowledge/StaffSettings.jsx 调整标准后先试算再应用，缺少确认依据不报风险。 沿用会话设置，退出不改库。保留员工测评和既有专业维度，数图无运行依赖，H089 和 H091 无接口、权限或数据归属变更。F305 锁定 scripts/zhixun-hr-preview.json，淘汰旧工作提醒及排名庆祝用语。 tests/organization-insights.test.mjs 和 scripts/check-staff.mjs 覆盖 22 人、20 名专业人员、按岗联动、新人下限 65% 和授权 2 人引发两项关注、首页图文一致及恢复推荐值。 352 tests passed · Electron 4 widths · Windows RC2 F305 SHA256 8bc2ebb799008ca99f46fd23ba8568ac3ae3d0ce293a534354fd2acb05850063 · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.93 · 1a1da80 / 9b4e4f2 · 员工画像的性格特点按报告前 11 页展示综合评价、典型特征、能力分析、动力类型分析。心理健康可直接定位，偏执、抑郁、焦虑各有分数、等级和完整释义。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 在原测评可见且合成快照匹配时只读本人 E47。src/assessment-report.ts 与 E45、E46 核对后，src/AssessmentReport.tsx 显示 17 项释义、典型表现和建议、六项价值观及前三项激励建议。按常驻信息卡下方可见高度定位到整组或选中分项。 升级保留六卡与工作台独立运行。缺明细时沿用原视图。心理健康不用于任用、比较或对话。权限及 H089 H091 不变。F305 由 scripts/zhixun-hr-preview.json 锁定插件摘要及 ar-report。 tests/assessment-report.test.mjs 检查数据错配。scripts/check-employee.mjs 核对四章、三项心理健康、价值观和建议。实测 777 组合成数据、4 种宽度下 68 次定位及 Windows 候选与菜单入口。 Chrome 24 profiles / 7 widths · 352 + 8 passed · Windows RC2 F305 SHA256 31a18f5025ae41c990fddc581b1c356e88ad8cb8f81f60c06c32271f42ffface · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.91 · 2215bc4 / 411dcaf · 员工洞察与汇报默认两列三行。六卡标题只显示维度名，图上保留年份。底部仅在左下加粗显示判断或年限，去掉右下小字。 公共插件 plugins/zx-hr-profile/src/EmployeeCards.tsx 与 EmployeeVisuals.tsx 保留图标和详情入口。employee-dashboard.css 将 ec-foot 摘要加大 2 px、字重 650。宽屏可选三列，汇报与返回时默认两列，宽度不超过 850 px 时单列。 升级保留绩效图各年原岗提示、详情和独立运行。数据、权限、H089 H091 不变。F305 在 scripts/zhixun-hr-preview.json 固定插件摘要与 ex-cards、ec-head、ec-foot。 scripts/check-employee.mjs 核对完整标题、图上年度、左下判断字号与位置、无右下说明。Windows 菜单验收覆盖换人、两列三行、宽屏切换、汇报和详情。 Chrome 24 × 7 · 350 + 8 passed · Windows RC2 F305 SHA256 ef7c218bf7f6aa0e98ea604178198a994de5b0d64180db7ab41e1e4067491349 · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.86 · e24d8b0 / 4629ced · 员工洞察和汇报把从业年限、司龄从关键历练标题移到时间线左下方，和成就信息的底部标签对齐。 公共插件 plugins/zx-hr-profile/src/EmployeeCards.tsx 在 EmployeeLeadership 的 Experience 后用 ec-foot 渲染年限，复用蓝色标签和整卡跳转。 保留年限计算、缺项省略、独立运行与权限。H089 H091 接口及数据未变。F305 在 scripts/zhixun-hr-preview.json 固定插件摘要并核对 ec-path 和 ec-foot。 scripts/check-employee.mjs 检查标题与年限坐标。Windows 菜单核对双列、三列、汇报、换人和点击年限进入详情。 Chrome 24 · 350 passed · Windows RC2 F305 SHA256 b62ec356451f953156bf841aee26ed5fdd713f76a880a628be7d5a6ec1674b38 · Web / Linux pending

P15 · F305 K197 K200 K201 · 1.0.85 · 0c02577 / e620abb · 运行卡显示当月和年均饱和度、与集团均值的差距及集团饱和度排名。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 的 v2_recent_run 按统计月组织归属对有有效工时的集团部门排名，年均按年初至当月累计核实工时与可用工时之比计算。src/OrgDashboard.tsx 的 Saturation 标注百分点。src/department-report.ts 区分本月跃升和持续高位，src/knowledge/Standards.jsx 默认前 3 名提醒、连续 3 个月判断持续，缺月不推断。 scripts/zhixun-hr-preview.json 将 F305 独立综合候选输入更新为 e620abb 的 1.0.85 包 7bc79108d7ea。保留员工画像更新及独立安装，H089 H091、底座权限和默认快捷方式不变。 tests/organization-insights.test.mjs、scripts/check-department-charts.mjs 核对筛选、连续性、箭头与首页详情一致。350 项通过，独立 Electron 四种宽度通过。Windows RC2 综合候选包 fcdbbfe15beb 通过包内摘要及智能产品部排名、详情回跳验收。 生产 Web 待验。

F305 · P15 · K197 K199 K200 K201 · H089 H091 · 1.0.84 · 76dd903 / 80a4a4e · 员工常驻卡左置竖版职业照，右列基本资料和任职信息。完整档案放大照片。六卡中工作投入逐月标值，登记技能按熟练度排成可筛选的词云。 公共插件 plugins/zx-hr-profile 的 src/EmployeeCards.tsx、EmployeeFile.tsx 显示两种档案。runtime/portrait_v2.py 仅为指定演示库的智能产品部 24 人匹配合成照。src/EmployeeVisuals.tsx 保留缺月空档，实测字宽避让。 F305 通过 scripts/zhixun-hr-preview.json 锁定包、视图和文件摘要。先核验独立包，再用 Windows 候选及默认菜单验证。保留七维、独立运行、H089 H091 权限、名册隔离和预览数据。 tests/employee-visuals.test.mjs 验证月份、布局和演示范围。scripts/check-employee.mjs 验证身份、趋势、技能、档案和问答。Windows 核对八个预装版本、文档入口、两种启动偏好和退出清理。 Chrome 24 × 7 · 6 + 20 prompts · Electron · 347 passed · Windows RC2 F305 SHA256 4c2673d46882cede6e1eeaf90693678b9e674e53dd54dd304808fc4ecec2c0e5 · Web / Linux pending

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.80 · 8c3f055 / ecae25c · 员工首页先看成长轨迹、原岗绩效、用人判断、技能、性格测评和工作投入，再看部门和公司对比。七维按需展开。 公共插件 plugins/zx-hr-profile/src/EmployeeLeadership.tsx 和 employee-brief.ts 使用 runtime/portrait_v2.py 的 v2_employee_context。E32 同技能登记及 E34 同轮同事评价分开，少于 5 人只给人数。E45 取报告等级，E61 和 E63 汇总饱和度、休假、出差。 沿用 P15 单独安装与 H089 H091 只读查询、重试及释放。仅合成人员使用独立演示结果。缺失时保留旧量表中性描述，不生成正负标签。无新开关、权限或底座修改。未替换 F305 默认预装。 tests/employee-executive.test.mjs 逐人检查比较、原始分组及无考勤，tests/verify-personality.py 排除 337 名受保护人员，scripts/check-employee.mjs 检查七维、追问和切人。 P15 1.0.80 · Chrome 23 × 7 · 20 prompts · Windows Electron · F305 / Web pending

P15 · F305 K197 K199 K200 K201 · 1.0.78 · d08ac36 / e1b3c39 · 部门智询洞察首页四个维度均展示图表、分析、建议和维度详情。 公共插件 plugins/zx-hr-profile/src/StructureReview.tsx 在岗位树中区分核编、在册及在岗，分组柱和堆叠条对照部门目标与岗位梯队。ProfessionalReview.tsx 按技能联动判断，OrgSections.tsx 呈现半年工时与同月岗位负荷，FocusBoard.tsx 沿用无部门标准时的已有证据。 F305 的 scripts/zhixun-hr-preview.json 从 122 项升级为 126 项标识，固定 1.0.78 d08ac36（插件 main e1b3c39）。P15 独立运行，沿用只读数据，未调整底座开关、权限或 H089 与 H091 接口。 scripts/check-structure.mjs 调用 scripts/check-department-charts.mjs 核对首页四图、图下智询标识与分析建议、切换技能、详情往返和汇报。Windows RC2 integrated-3tVv8T 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.78。332 项插件测试通过，独立窗口深浅主题与名册回归通过。SHA256 68f01cf71a1cb70bfb43fabf47c0715c0115a2f895a97038c5fb82870d9d5137。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 · 1.0.77 · 373242c / 1b3f9e3 · 直属组织三卡补齐分类关注、工时参照、条件验收和知识库联动。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 将有条件通过与未按期分开。src/peer-insights.ts 按组织去重、按有效工时加权。PeerBoard.tsx 三行分别跳至结构、配置、能力。ProfileDialogue.tsx 共用判断，WorkPriorities.tsx 仅同步已应用的本年度部门事项。 F305 的 scripts/zhixun-hr-preview.json 固定 1.0.77 373242c（插件 main 1b3f9e3）及 122 项标识。数据库只读，工作计划按单位、部门和年度限定在会话内。P15 独立运行，不变更底座开关、授权或 H089 H091 调用。 tests/peer-insights.test.mjs、scripts/check-peers.mjs 和 check-work.mjs 验证点击定位、缺报和并列、公司同期、验收条件及知识库隔离恢复。Windows RC2 integrated-yprwiM 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.77。332 项插件测试通过，独立窗口深浅主题与名册回归通过。SHA256 107511c55d7e6b9d6fce23e9a74684e58494501db45bad61d50817691cbc69cc。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 · 1.0.76 · 72c0e42 / e9ffc4b · 集团和飞创画像只比较直属组织，逐级进入下层。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 按统计期汇总直属组织，src/PortraitSession.tsx 校验路径、层级及人数。PeerBoard.tsx、peer-insights.ts、ProfileDialogue.tsx 在三卡、综合判断、四维、重点工作、汇报与追问使用相同范围。缺工时不记零，比较高负荷与交付偏差后分别提出用人建议。 F305 由 scripts/zhixun-hr-preview.json 固定 1.0.76 72c0e42（插件 main e9ffc4b）和 115 项标识。P15 原库只读、独立运行，旧快照兼容。H089 H091 无新增调用，宿主接口、权限和底座开关不变。 tests/peer-insights.test.mjs 与 scripts/check-peers.mjs 核验集团五单位、飞创十七部门、本部二十一部门、跨级追问、智能产品部下钻和逐级返回。Windows RC2 integrated-jRWwNW 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.76。328 项插件测试通过，独立窗口深浅主题与名册回归通过。SHA256 a3f432e50a11fddbbd39181d8daf79074491ececadfb0cb290416b2eb3883180。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.75 · ea9fbe6 / 4a08434 · 组织与员工洞察先说明调配、授权或培养条件。年龄、单次采用和延期都不足以证明缺人或胜任。 公共插件 plugins/zx-hr-profile/src 内 org-reading.ts 与 workload-policy.ts 区分持续及单月负荷，knowledge/notices.mjs 与画像共用判断。focus-reading.ts 先匹配完整岗位，employee-reading.ts 限定授权证据。 F305 继承独立装配及 108 项预装核查。H089/H091 只读权限、失败重试及退出释放沿用原实现。替代 1.0.74 候选，保留 1.0.73 回退包。 知识库试算 scripts/check-knowledge-entry.mjs（32b9430 / bbb123f）核对平均关注线上调后保留持续压力。tests/leadership-decisions.test.mjs、employee-insight.test.mjs 与 knowledge.test.mjs 覆盖错岗、持续负荷及单次采纳。Windows 综合候选和默认菜单已验收，Web 与 Linux 待验。 325 tests · 450 + 1000 scoped checks · Windows RC2 integrated-uZStN3 · SHA256 5dd07c376643d3b139a75bb85285a5ffa474ebd4bb762c0f44a068f66a4d7040

P15 · F305 K197 K199 K200 K201 · 1.0.73 · a5b1882 / 5c830c6 · 重点工作解释对部门用人决策的影响，数字收进判断依据。 公共插件 src/work-priorities.ts 和 WorkPriorities.tsx 区分跨方向、单项、缺少依据与达到参考的情况。筛选技能后重算，收起旧依据。自评和事项数不直接用于增编判断。 F305 继承 1.0.73 a5b1882（插件 main 5c830c6）和 scripts/zhixun-hr-preview.json 102 项标记。沿用人力知识库会话，退出恢复，不改变权限、接口、数据库或独立运行方式。 tests/work-priorities.test.mjs 和 scripts/check-work.mjs 核对训练和监查、调配和培养条件、按需展开依据及知识库联动。Windows RC2 integrated-NvXvOx 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.73。316 项插件测试通过，专项技能筛选和恢复通过。SHA256 58ba3b454096f7bceed18c56efc42092b19110db322689cdb225c625bc8d2ab8。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.72 · 66d8859 · 领导在员工画像追问选人授权、调配、梯队和任职评价，画布按问题重组图表与建议。 先合入公共插件 main 22671bf，再由 F305 的 scripts/zhixun-hr-preview.json 锁定 1.0.72。独立拟真演示沿用 H089、H091 会话和权限，无外部模型、数据库变更或新增开关。中止保留前轮，换人清空。 tests/employee-insight.test.mjs 与 scripts/check-employee-dialogue.mjs 核查 20 题、依据对照、停止、回看及换人。HR_VERIFY_DIALOGUE=1 复验。314 项测试、50 人 1,000 组问答和五档窗口通过。综合包员工画布通过，生产待验。

P15 · F305 K197 K199 K200 K201 · ab9cb74 / dc0983e · 人力在组织能力按岗位查看技能对应的重点工作。 公共插件 src/knowledge/Standards.jsx 和 WorkPlanEditor.tsx 以当前岗位技能对照部门本期工作，同名技能关联的事项去重。未匹配的技能单列。输入后可单击新增或应用，候选用“选技能”显式展开。 F305 综合包继承 ab9cb74（插件 main dc0983e）。独立运行，关闭编辑丢弃草稿，退出工作台释放试算，不写 DuckDB。未改宿主接口、权限及任职评定。 scripts/check-work.mjs 复现失焦导致新增失效。独立 Electron 验证单击新增和应用，演示新增至 6 个方向、14 项工作，算法岗模型评测涉及 5 项。切部门、取消、删除和恢复通过。Windows 综合包已验，Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 4beb885 / 73de534 · 综合预览 1.0.72 已验收。 综合洞察先判断用人结构和增编依据。试接产品线、排期及按交付结果增编的旧建议停用。 公共插件 plugins/zx-hr-profile/src/OrgDashboard.tsx 与 focus-reading.ts 共用 org-reading.ts 的 diagnose。应用岗职级差额仅在任职评估通过后测算，review-evidence.ts 将单项投入留在工时分析，knowledge/notices.mjs 以专业评定指导培养。 F305 综合预览沿用 P15 独立装配，后续版本继承插件 4beb885。H089 和 H091 继续只读授权部门汇总。无新增开关、权限、接口或写入，原失败重试及会话释放不变。 tests/department-decisions.test.mjs 和 tests/organization-review.test.mjs 验证职级与增编分开、异常优先及追问。scripts/check-structure.mjs 检查满编、中级下限、负荷和 20% 到 25% 的条件测算，拒绝试做及排期建议。 314 tests · Electron 1440 / 1240 / 940 / 768 · Windows standalone · Web pending · Windows 综合预览 1.0.72 · 66d8859 / 22671bf · integrated-ctPTG6。候选与默认菜单 1 验证 92 项预装标识及 3 项人力判断，覆盖综合洞察、询问增编、职级测算、知识库、重点工作与员工画布。候选另验办公、启动偏好及禁装项。生产 Web 待验。 SHA-256 945c7f946b281c0ca31759084cd995fae93f375f8eaeda14e0e6f0873df2f8dd

P15 · F305 K197 K199 K200 K201 · 1.0.71 · 5828f4e / b3a612c · 部门重点工作从长期方向追到近期事项、阶段目标及所需技能。 1.0.71 · OrgDashboard.tsx、WorkPriorities.tsx 第三卡直达末节分组表。work-priorities.ts 按工作所需技能对照岗位记录，自评仅作验证线索。WorkPlanEditor.tsx 在知识管理按部门配置。 F305 继承 5828f4e（插件 main b3a612c） 和 scripts/zhixun-hr-preview.json 的 84 项标记。工作台会话内按单位、部门和年度隔离，支持恢复原方案。无方案沿用交付记录。未增独立维度、宿主接口、权限或跨插件依赖，不写 DuckDB。 check-work.mjs、check-knowledge-entry.mjs 核对卡片定位、分组、技能筛选、修改回显、恢复及部门隔离。Windows RC2 integrated-5cYY0M 核实两种启动选项、候选及默认菜单 1 的 8 项预装和 1.0.71。智能产品部 5 个长期方向、13 项近期工作、4 项模型评测关联及恢复通过。SHA256 991772225a797ff182b2701aecaa5a7d94b6a5957cd53666629569e8f6030451。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.70 · acf5f8e · 人力知识库按组织结构、人员配置、组织能力和运行情况试算。年龄标签不增加风险，缺勤数据不完整时显示缺失。 1.0.70 · plugins/zx-hr-profile/src/knowledge/Standards.jsx、TrialResults.jsx 复用 config.mjs 和 notices.mjs 的部门试算。技能标准变动后按登记分档重算，不沿用旧的关联人数。 公共插件 main 290b546 及验收脚本 12ffb47 先行，scripts/zhixun-hr-preview.json 锁定 acf5f8e。F305 继承综合装配。H089 和 H091 的授权范围、失败重试、部门隔离和退出清除保持不变。无新接口、开关、依赖或写入。 tests/knowledge.test.mjs 与 scripts/check-knowledge-entry.mjs 验证年龄边界、调标重算、17 个部门、日月口径和恢复。309 项插件测试通过。候选和菜单 1 核验知识库、三维及员工入口，候选另验启动和办公。生产 Web 待验。 1.0.70 · integrated-3NfYhF · SHA-256 0abfadb9647b35fcb6395a4d65fb23183ea612293f18b0dba24bdeb589b5ce4e

P15 · F305 K197 K199 K200 H089 H091 · 1.0.69 · 5b105cf · 员工五因素模拟自评与他人反馈分列，按共同交付和人才培养实绩讨论授权。 公共插件 main 4ae4e29 先行，scripts/zhixun-hr-preview.json 固定 1.0.69。沿用只读请求，连接用后关闭。可选演示库缺失或摘要不符时保留原资料，真实名册不关联。 verify-personality.py、employee-insight.test.mjs、check-employee.mjs 验证 777 组合成测评、337 名册隔离、五档窗口、反馈分歧、汇报和换人。 Windows RC2 候选及默认菜单 1 均通过，68 个界面标记和 21 项技能文件已查。Web 与 Linux 生产待验。 1.0.69 · integrated-Hqd774 · SHA-256 7f6b3ea6cd94f3f1c011452d9ed32776d5e651692e5bf0c16558742d2b4b60f2

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.68 · aa22f97 · 三卡直达全宽洞察。运行卡四项数据可进入工时详情。职级调整按人员配置评价。 OrgDashboard.tsx 和 org-insights.css 提升运行数据区的点击层级。Standards.jsx 对齐试算状态。年度事项与当月验收分列。 公共插件 main fe1f3d6 先行，scripts/zhixun-hr-preview.json 固定 1.0.68。scripts/package-windows-preview.mjs 拒绝旧的重复导航。权限、接口及离线数据不变。 check-structure.mjs 实点四项，package-windows-preview.spec.ts 检查旧导航和归档。候选及菜单 1 复验画像、职级试算、技能与工时，候选另验文档和重启。生产 Web 待验。 1.0.68 · integrated-QyVsdA · SHA-256 b43e115c547a8f3aba2775ac18dd58476f11644f04c89c517217ec6457ea2713

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.66 · fdd8999 · 人员配置接收专业职级，组织能力区分自评与评定，运行情况分开展示当日出勤和已核月份负荷。 1.0.66 · plugins/zx-hr-profile/src/OrgDashboard.tsx 运行卡去掉折线。ProfessionalReview.tsx、StructureReview.tsx、review-evidence.ts 与 knowledge/notices.mjs 计算提醒及试算。runtime/portrait_v2.py 仅在授权范围汇总，1.0.66 数据不全显示待核，1.0.68 显示横线及当日记录不全。 公共插件先合入 main 6ce3962。后续综合版通过 scripts/zhixun-hr-preview.json 继承源码、归档和十项页面检查。F305 复用综合预装。H089 和 H091 复用画像查询和授权边界，新增可选 review、run.day，失败可重试，无新开关、外部服务或持久化。 organization-review.test.mjs、knowledge.test.mjs、check-structure.mjs 验证职级归属、当日空值与图表联动。独立窗口四档宽度和深浅主题，17 个部门。综合候选核对三卡、试算和能力，运行数据区被标题遮挡，1.0.66 不切默认。回归 98e7fee 在知识库试算切换人员配置后再验三档图。1.0.68 · aa22f97 继承修复，27987ec 独立窗口实点四个数据区与两条入口并核对返回。303 项通过。整机结果另记。生产 Web 待验。 1.0.66 · integrated-HePdLY · SHA-256 d6dfcc5e196578e0b42da1a4feaf65ad52e1b0f15626084b2b005510e9a35acd

P15 · 1.0.65 · F305 K197 K200 · Windows RC2 integrated-TGOthM · SHA256 938abff8fb98a14a5220a7dce4aae6979aea8c7b5603cfb4e434a8d7d3efff19。综合候选及默认菜单 1 核对 8 项预装、43 个原有标记及 4 个员工画像标记、七维、单人汇报、追问、切换员工和原组织研判。候选通过两项启动偏好和文字首页验证。插件 2da0d57，桌面预装 8acbee2fc。未发布，Web 与 Linux 待验。

P15 · F305 K197 K200 · 1.0.65 · 2da0d57 · 从同岗登记、现岗履职和历年绩效判断内部人选、培养方向与跨部门调配条件。 共享插件 2da0d57 先合入 main 0aa0953，F305 经 scripts/zhixun-hr-preview.json 固定版本及摘要。数图无需安装。H089、H091 和宿主接口清单不变，仍为只读本机范围，无新增权限、模型调用或写回。 employee-insight.test.mjs 和 check-employee.mjs 核对登记缺项、任职阶段、雷达、追问及换人。Windows 独立 Electron 五档宽度、1114 名员工和 63 个组织范围只读遍历、7 项入口测试通过。综合预览单独验收。Web 与 Linux 生产待验。

P15 · F305 K197 K200 · 1.0.64 · e84f0f9 · 组织洞察按管理层级分析人员结构、持续压力和交付情况，分开说明判断及建议。 1.0.64 · department-decisions.ts 根据授权岗位汇总和职级标准试算符合容差与岗位下限的最少转级人数。StructureReview.tsx、org-reading.ts 和 focus-reading.ts 分别展示部门建议、跨指标判断及同口径追问。 F305 继承共享插件 e84f0f9 和 scripts/zhixun-hr-preview.json。独立本地计算，无外送、人员审批或写库，缺失条件时不推算转级。宿主契约不变。 department-decisions.test.mjs 和 check-structure.mjs 区分达标、精确目标和未满足条件。Windows RC2 integrated-NbqkWD 验证启动两选项，综合候选与默认菜单 1 核实 8 项预装，智能产品部试算 11/5/4 和追问。SHA256 b1ded645e3714afa5ddc0665ce58ba20b42e324e6ec72f2c177488ad26f7b970。Web 与 Linux 生产待验。

P15 · F305 K197 K200 · 1.0.63 · 42b6145 · 智询洞察复用本机智询标识，图下的标题与整段分析垂直居中。 1.0.63 · ProfileRibbon.tsx 和结构页 StructureReview.tsx 使用 InsightLogo.tsx 及 brand.png。structure-review.css 按整段内容居中，保留专业维度图标、返回与重新生成操作。 继承共享插件 42b6145 与 scripts/zhixun-hr-preview.json，F305 继续使用综合预览。数据与宿主契约不变。 check-structure.mjs 检查四张结构卡在四档窗口的中心偏差不超过 1 像素。Windows RC2 integrated-va1U1z 完整重启验证两种启动选项，候选与默认菜单 1 核实 8 项预装、组织与员工入口、四个洞察框，保留本地数据。程序 SHA256 4fd76e35c682570074ff72b34b8d589f61a589c3263a2f3b2bb674ce911af013。Web 及 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.62 · 39457b1 · 人力知识库的知识管理支持按标签配置部门和岗位。选择部门定位、核对岗位与人员、试算确认，原标签维护在标签规则中。 1.0.62 · AnalysisDemo.tsx 提供两个入口。src/knowledge 在本机读取部门岗位汇总，按标签推荐职级目标、专家要求和新入职比例。岗位 JD 在本机解析。 继承共享插件、职级预设、H089 和 H091。核对 scripts/zhixun-hr-preview.json 与 DuckDB 职级目标。退出清空试算，数据库只读，缺项不补值。 Windows RC2 integrated-YxUjUH 与菜单 1 均通过知识管理、标签规则和智能产品部职级核验。8 项预装。SHA-256 为 160617f70524953d720f09269d61a53d8373b6f9aa4f68304476bb93dd918ec5。插件 main 合并 a2bccec。仅本机开发验收，Web 和 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.62-rc.1 · c2343c0 · 部门组织结构分析从信息栏和洞察详情进入。智询结论放在各卡片下方，正常项也说明依据。 1.0.62-rc.1 · PortraitSession.tsx 与 StructureReview.tsx 复用 structure-review.ts 判断。portrait_v2.py 在授权部门内汇总岗位、在岗和专业职级。管理上限首档 30 人 2 名，之后每 15 人加 1 名。职级归组织结构。飞创 17 个部门的 O30 采用知识库目标，智能产品部初中高 50/30/20。取消双来源选择，浅底分层显示目标与实际。 同步共享插件和 scripts/zhixun-hr-preview.json。F305 用该提交的隔离构建包。H089、H091 保留只读授权、释放和异常处理。Python 与 bridge.mjs 增加 ce7cb0ef 快照许可，保留旧摘要。缺部门汇总时保留原入口。 check-structure.mjs 验证双入口、单一目标、两种主题和四种宽度。Windows RC2 integrated-iAqfEH 与默认菜单 1 核对 8 项预装及智能产品部初中高 10/6/4 对 12/4/4。程序 SHA256 e460c1a49d7a89f35d6bec8decc8b4e6d878fbe4460dc7427741affe0b371039。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.60 · 2a3f847 · 人力知识库沿用原 AI 分析引擎，首页点击后直接显示标签总览。数据源管理更名为语料管理。 1.0.60 · Home.tsx 直接进入 AnalysisDemo.tsx。SourceBrowser.tsx 保留字段语义与来源配置，集团用户可在语料管理内查询岗位与能力要求。 继承共享插件和 scripts/zhixun-hr-preview.json 的版本锁定，旧离线入口继续支持 #sources。标签会话沿用原模板，H089、H091 数据、权限和恢复流程不变。 Windows RC2 integrated-bp685W 与菜单 1 均从欢迎页直达标签总览，查岗返回后保留语料搜索。核对 8 项预装。SHA-256 为 60911310b9e893b4313cfb7e663c7c3690c2baef744dad9172cd1e446e2d072f。插件 main 合并 71d2551。仅本机开发验收，Web 和 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.59 · ac2bce6 · 人力画像欢迎页的组织选择区默认展示组织结构图，仍可切换左侧导航并搜索单位和部门。 1.0.59 · OrganizationDesk.tsx 中 tree 初始为 false，首次按集团、单位和部门展示。手动切换只影响当前页。 更新共享插件和 scripts/zhixun-hr-preview.json，核对综合包。H089、H091 的数据、权限和失败处理不变，员工花名册仍用左栏。 Windows RC2 integrated-0mXveu 与菜单 1 首屏均见 5 家单位、57 个部门，搜索和切换通过，核对 8 项预装。SHA-256 为 97cc3c4a6fd58e9229d10b28d14300ffc033c8ad68db93cb566cf806fab590c3。插件 main 合并 a8156ae。仅本机开发验收，Web 和 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.58 · e5663a0 · 飞创、飞泰、研究中心和行政服务公司的花名册与员工页头共用男女两款默认头像。集团本部仍按页读取照片。 1.0.58 · portrait_v2.py 按核准数据修订、主岗单位及 E11 登记值提供可选 defaultPortrait。PortraitSession.tsx 和 LocalRoster.tsx 复用 Illustration，不写入照片表。 先核对插件与 scripts/zhixun-hr-preview.json，后验收综合包。原照片权限、数据路径和启动条件不变。缺值不推断。 Windows RC2 integrated-DwU481 与默认菜单 1 均通过头像和详情返回核验，8 项预装。程序 SHA-256 为 c4debc14c8359153460fa5d5fc136370b49831978de3d13947035fb371d024ff。插件 main 合并 e16d284。Web 和 Linux 生产待验收。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.57 · beaec5a · 员工花名册沿用工作台主题与原表格，姓名可点开查看。左侧按集团、单位、部门浏览，移除搜索和筛选项。源码升级不再拦截已验收的桌面预览。 1.0.57 · PortraitSession.tsx 的 RegisterV2 按授权组织路径定位人员，LocalRoster.tsx 按页取照片。bridge.mjs 与 portrait_v2.py 校验本机库，飞泰 jobSkills 按岗位编码取登记技能与要求的交集。preview-pilot.ts 调用 preview-hr.ts 的 verifyPreviewPeople 仅核对共享数据路径及两个非空文件，缺失时在重置前退出。 版本与摘要由 package-windows-preview.mjs 在打包和验收时核对，启动不读取开发版本和清单。先升级共享插件与 scripts/zhixun-hr-preview.json，再切换已核对的本机库和综合包。保留原权限、标签与旧库回退点。 Windows RC2 integrated-GajqNr 与菜单 1 均验证同名部门隔离、翻页返回、原主题和飞创画像。8 项预装，程序 SHA-256 为 4acc20283c269e71e265379c100fd007da1408bf63eb09a4499319a5eb697372。插件 main 合并 e7c6131。仅开发预览，Web 和 Linux 生产待验收。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.55 · be8564a · Windows 综合预览与独立入口共用共享插件 data/engine。默认启动核对数据库文件、源码、预装清单、包内版本及客户端与服务端摘要。 preview.cmd · apps/desktop/scripts/preview-hr.ts · verifyPreviewPeople 在清空或启动前检查，异常退出并释放临时目录。 先更新插件和 scripts/zhixun-hr-preview.json，再验收候选和菜单 1。保留本机库和标签，月报仅显式测试。 Windows RC2 integrated-SprScJ 与默认程序 SHA-256 均为 7744658e127cdc2e2394e2ddf68e11c250b0e711dd34b9c1fc2f17a212755308。8 项预装与菜单 1 已核对。插件主分支合并 563a963。本机开发验收，Web 和 Linux 生产未验收。

P15 · F305 · 1.0.41-portraits.5 · 插件 7651e3a，候选 integrated-WNWx5l。Windows RC2 综合验收及默认菜单 1 启动通过，已签收。核对八个插件、智询标识、办公四个首页、Word 首页无聊天框、组织图与导航、集团标题、九维和返回主会话。默认程序 SHA-256 958aee9dbb4a016efaf9fba81b9d68ba33e1b8cd181c141318c02be1d006a87d。预览数据原位保留，正式发布另验。

P15 · F305 · 1.0.40-portraits.5。插件 92859db 先出双包，桌面 RC2 从 de9ec79f6 更新清单，独立综合候选 integrated-vClp95 与默认入口 SHA-256 均为 `ac61316791d94868a9554a2ab68192250d5c7c73ebca54423d3b60e574698c06`。验证八个插件、21 份技能文件、16 个标题、智询标识、文字首页无聊天框和退役包禁装，退出释放后替换默认包。执行 --accept 并用 preview.cmd --menu 选 1 复核进程版本。保留 1.0.39 回退包，未清空用户数据，未发布。构建使用本机 Node 24.22.2，低于声明的 24.22.3 下限。

K201 · 5353f83 · 1.0.39。K197 K200 H091 F305。scripts/reorganize-feichuang.py 将飞创 402 人归入 14 个直属部门。runtime/profile_queries.py 按首次入集团日期计新人，src/scope-insights.ts 显示智能产品部 20 人中 10 人为新人。 升级配套 FC14 批次，保留旧库及个人标签库。按批次隔离结果，内部调动不重置入职日期。 K201 · 插件 6688a94 的 tests/feichuang_test.py、portrait_source_test.py、profile_coverage_test.py 和 260 项测试通过。Windows RC2 integrated-rCvJyv 及快捷方式核对部门人数、50% 新人和员工归属。 仅本机开发预览，未发布。Linux 生产待验收。

P15 · F305 · 1.0.38-portraits.5。302aef8 先生成两个插件包，回归脚本 c3f0c37。Windows RC2 综合候选 integrated-2iOPY9 与默认预览程序 SHA-256 均为 `315c2145d2a297971fb3a522a6680c49fd59645c1ac635c3437e73ddb0be2b11`。核对 8 项插件、办公面板摘要、四标题、智询标识、退役包禁装和人力资源摘要。隔离运行验证办公首页、表格、演示、文字无聊天框及画像九维，正常退出并释放临时目录后更新默认包并执行 --accept。保留原快捷方式、数据和 1.0.37 回退包。未发布。 又按 preview.cmd --menu 选 1 启动，核对运行进程内的画像版本、品牌和资源，正常退出后临时目录已释放。

K201 · aa75450 · 1.0.37 的 src/demo-rules.ts 通过 managedPortraitKeys 只将 21 条可复用画像摘录与 15 项基础规则加入预置目录。总览、管理和引用共 36 项，员工 20 项、组织 16 项。81 条描述仅供画像追溯。 升级保留画像历史别名和规则依赖。年龄结构按本组织原文占比取值，净增保留人数。 K201 · node --test tests/portrait-tags.test.mjs 核对九维数量、前台证据和阈值。断网 Edge 检查三处目录，独立插件核对默认 36 项。 Windows RC2 开发包。仅预置目录收录范围调整，用户复制和新建的标签继续可用，未发布。

K201 · 5057ff1 · 103fbe1 · 1.0.36 的 Workbench.tsx 直接加载 AnalysisDemo.tsx，点击 AI 分析引擎即显示标签总览。取消离开保留现场，确认返回清除本次操作。 升级沿用单入口，移除旧工作区及返回工作区按钮。保留原双库和预览数据。 HR_LAYOUT=engine 运行 scripts/portrait-electron.mjs，复验五项导航、117 张标签卡及返回重进。 P15 F305 · 桌面快捷方式菜单 1 实测直达新版总览。Windows RC2 综合候选实测差旅和财务字段复用、四步创建、执行任务、生成两条组织洞察及回查依据。仅本机会话，未发布。

P15 · K197 K199 K200 K201 F305 · [员工 360 特点与标签分行](portrait-insight.zh.md) · 2026-12-28。源码 33ba119，scripts/zhixun-hr-preview.json 固定两包。RC2 综合候选 integrated-jOVc5Z，1.0.36-portraits.5，默认程序 SHA-256 `df44d34965e5dd96077006936291f151ad1848820326ef560f85f84b76032852`。组织和员工按特点、关注分行，仅一类时不留空行。独立插件和头像包实测标签点开可查评分与反馈，抽查 3 人，另验 920 像素窄窗。插件 256 项、预览 36 项、启动及工作区 345 项通过。成品核对两类画像、九个维度、八个预装插件和文件摘要。候选交互检查因已有预览运行而未启动，按用户要求直接更新默认程序，未继续整机回归或签发整机验收回执。本次更改在插件内，底座、H088 至 H092、权限和用户数据不变。Windows 开发预览，未发布。Web 和 Linux 生产待验。

P15 · K199 K200 F305 · [左侧对话回复节奏](portrait-chat.zh.md) · 2026-12-28。插件源码 5f4ab73，scripts/zhixun-hr-preview.json 固定 1.0.35 两包。综合预览 integrated-KsK7se，1.0.35-portraits.5，SHA-256 `ef4d925fa8b73dd066dd027da4656bdb5eab41073ff0fdd2fecc4d580edd861b`。左侧本地回答约 1 秒开始逐段显示，按字数和标点安排输出，目标总时长 1.65 至 4.5 秒。画布和下钻保持原速。独立包、Windows 候选和默认预览实测组织洞察、员工维度发问、停止、收起重开和新建对话，抽测一名员工。插件 252 项、预览 36 项、启动及工作区 345 项通过。复核办公入口、P05 禁装、启动偏好和回执。仅改插件本地计时和测试，底座、H088 至 H092、数据和权限均未改变。旧版台账摘要和编号上限不同，保留旧工程。Windows 开发预览，未发布，Web 和 Linux 生产待验。

P15 · K197 K199 K200 F305 · [洞察左侧智询入口](portrait-chat.zh.md) · 2026-12-28。插件源码 0182f1a，scripts/zhixun-hr-preview.json 固定 1.0.34 两包。综合预览 integrated-oSOYbO，1.0.34-portraits.5，SHA-256 `b2d875051fcd5187ab3c09dace3e9eee4d6a197d61a8a9f52d462ec7aa077563`。组织和员工洞察使用维度页同一左侧智询按钮，移除标题栏展开对话。独立包、Windows 候选和默认预览实测打开聚焦、收起重开与汇报恢复。另在宽 920、1060 和 1440 像素的窗口检查图标、位置、键盘和明暗主题，抽查组织切换与员工画像。插件 248 项、预览 36 项、启动及工作区 345 项通过。复核办公入口、P05 禁装、启动偏好和回执。仅改插件入口和对话显示状态，底座、H088 至 H092、数据与权限无变化。旧版台账摘要和编号上限不同，保留旧工程。Windows 开发预览，未发布，Web 与 Linux 生产待验。

P15 · K197 K200 K201 F305 · [工时图表和差旅地图](portrait-insight.zh.md) · 2026-12-28。源代码 a9c26a8，scripts/zhixun-hr-preview.json 固定 1.0.33 两包。综合预览 integrated-gAXwwZ，1.0.33-portraits.5，SHA-256 `638a48cd7b4eacea484edfee0c59b01ccb716b5b21b7fabd8a9db32c086512fe`。对照旧版标题清单，精简与全面均保留集团和信息科技二部各 28 项、高帆 19 项及原序。月工时采用现行人员汇总。独立包、Windows 候选和默认程序复验两处地图、城市与期间切换。插件 248 项、预览 36 项、启动及工作区 345 项通过。复核办公入口、P05 禁装、启动偏好与验收回执。只改插件图组位置，底座、H088 至 H092、数据及权限未变。旧版台账摘要和编号上限不同，保留旧工程。Windows 开发预览，未发布，Web 与 Linux 生产待验。

P15 · K200 K201 F305 · [按人员明细汇总](portrait-insight.zh.md) · 2026-12-28。插件 d3019a5 生成 1.0.32 两包，scripts/zhixun-hr-preview.json 固定摘要。RC2 综合预览 integrated-SJJY19，1.0.32-portraits.5，SHA-256 `e1161b4838cdead11885c02d90e5482ddfe243467dc27bcaabfc237560d6c7ce`。核对 1,532 人、7 个单位及 88 个部门，23 名未分部门人员保留在单位。11 月高负荷 312 人，其中连续三个月 40 人。组织首页、员工五维、汇报、标签、依据和追问抽样验证。抽查 11 份档案，候选及默认程序复验集团本部和飞创各一人。插件 248 项、预览 30 项、启动和工作区 345 项、九份指南通过。核对八个预装插件、P05 禁装、办公和人力入口、启动偏好、默认程序及回执。apps/desktop/tests/main-startup.spec.ts 补齐 isDesktopLocalHrPackage 的测试替身。底座生产逻辑、H088 至 H092、权限和原始业务库未变。旧版台账摘要和编号上限差异保留。Web 及 Linux 生产待验，未发布。

P15 · K200 K201 F305 · [洞察逻辑复核](portrait-insight.zh.md) · 2026-12-28。插件 bd26f4b 生成 1.0.31 两包，scripts/zhixun-hr-preview.json 固定摘要。RC2 综合预览 integrated-2Yg6Ay，1.0.31-portraits.5，SHA-256 `4e7985983b7e1d7cdb6efb7f2bd9ba278b7608cc642bd991c6fb5a1acf7b183d`。交易部 14 人中 3 人待跟进。信息科技二部点开 3 人可核对连续工时。11 月单月高负荷 317 人，短月人员不比较。独立包核对组织树、标签、分工、返回筛选和九维。抽查 11 份员工档案，候选及默认程序用 roster-sample 核对本部总监、飞创工程师的五维、绩效依据、完整汇报与追问。未逐人测试。插件 246 项、桌面预览 30 项、启动和工作区 133 项、九份指南通过。复验八个预装插件、P05 禁装、办公入口、启动设置、默认程序与回执。底座、H088 至 H092、只读业务库、权限和入口无变化。旧版台账摘要及编号上限差异保留。Web 和 Linux 生产待验，未发布。

P15 · K200 K201 F305 · [本部和飞创员工画像](portrait-insight.zh.md) · 2026-12-28。插件 b7e13a2 生成 1.0.30 普通包和头像包，scripts/zhixun-hr-preview.json 固定摘要。RC2 综合预览 integrated-TUnLN7，1.0.30-portraits.5，SHA-256 `09818dbd337dce063392c5daa3e13693744b0a7f978c9e5e1263e445e60dd410`。集团本部 372 人、飞创公司 402 人。保留 27 人，补 747 人的个人贡献。核对两单位总量，抽样 11 人。独立插件、候选和默认程序以 HR_LAYOUT=roster-sample 从花名册进入商品一部总监和飞创交易产品一部开发工程师，核对概览、五维及上级评语。未逐人测试。插件 241 项、桌面预览 30 项、启动与工作区 133 项、九份指南通过。核对八个预装插件、P05 禁装、办公入口、启动选项、默认程序与回执。沿用本地只读业务库和原标签库，底座、H088 至 H092、权限和工作台入口无变化。旧检出台账摘要和编号上限不同，未修改。Web 与 Linux 生产待验，未发布。

P15 · K199 K200 F305 · [画像对话推荐问题](portrait-chat.zh.md) · 2026-12-28。公共插件 89321c0 离线构建两包并通过独立验证，scripts/zhixun-hr-preview.json 固定版本及摘要。RC2 综合预览 integrated-nKmIu6，1.0.29-portraits.5，SHA-256 `c254fe04ac0f03e9d8fc2cbbea13fe202e17d23527277439d3c5ae1159e809a3`。洞察与维度对话空时展示问题，发问收起，手动展开后下一问再收起。独立插件、候选和默认程序验证生成、完成、停止、重开和清空，正文追问与资料卡保持原样。通过插件 241 项、启动 13 项、工作区 171 项、九份指南和 27 个维度页面。复核八项预装、P05 排除、办公入口、菜单、进程和验收回执。只改人力画像插件及预览固定引用。底座、H088 至 H092、权限、数据与其他工作台无接口变化。旧检出台账摘要与编号上限不一致。Web 和 Linux 生产待验，未发布。

P15 · K197 K199 K200 K201 F305 · [九维综合洞察、能力素质及出差地图](portrait-insight.zh.md) · 2026-12-28。公共插件 46f476b 离线构建普通包和头像包，scripts/zhixun-hr-preview.json 锁定后生成 RC2 综合包 integrated-XK85EU，1.0.28-portraits.5，SHA-256 `11e9ab1cafd7b60f7bb033a642875ab9d9e6706e11b66a67cde701c2e0ce2227`。插件 241 项、桌面启动 13 项、工作区 171 项。实测集团、7 单位、88 部门与花名册前 20 人共 484 个维度结果。独立成品 43 条维度路径，两档看板 86 次，45 条首页判断、121 条子维度解读、150 张图。候选和默认程序均复验四次传统看板切换、三组雷达与评语、地图双向选择、员工资料卡和对话。11 月集团 15 城 287 人次，信息科技二部 8 人次 22 人天。八项预装、P05 排除、菜单、进程与默认程序回执通过。变更仅在 P15、预览固定引用及验收说明。底座开关、H088 至 H092、权限和真实业务库未改。旧检出台账摘要与编号上限存在差异。Web 和 Linux 生产待验，未发布。

P15 · K197 K200 F305 · [员工维度基本信息满高](portrait-insight.zh.md) · 2026-12-27。公共插件 fe39746 先构建两包，再由 scripts/zhixun-hr-preview.json 固定。RC2 Windows 综合预览 integrated-6bH52d，1.0.27-portraits.5，SHA-256 `d74c91af817c8ca48c7e9a5c559bf0c7bbea1d75fd5dd1e7bb331ba226b4965c`。员工概览与五维卡片测量当前页签和滚动区。原包宽屏资料卡底部多留 222 像素，独立复验 18 组状态。Windows 候选与默认程序通过 HR_LAYOUT=profile-height，实测滚动、对话开合与卡底对齐。插件 239 项、桌面启动 13 项和工作区 171 项测试通过，复测 43 条维度路径与 86 次看板。核对八项预装、P05 排除、菜单、进程与默认程序回执。仅改插件布局，底座开关、H088 至 H092、权限与数据不变。旧线台账摘要和编号上限有差异。Web 和 Linux 生产待验，未发布。

P15 · K197 K199 K200 K201 F305 · [对话开合与配色](portrait-insight.zh.md) · 2026-12-27。公共插件 a70371f 构建普通和头像包后更新 scripts/zhixun-hr-preview.json。Windows RC2 综合预览 integrated-pJbzRh，1.0.26-portraits.5，SHA-256 `c163a518480ee28149539cc1e8ce17915d33e1fd216928b9d2ee99ac37507c9f`。组织、员工和维度初次进入默认收起对话，推荐追问自动展开。明暗主题共 24 个页面状态通过配色和横向溢出检查。239 项插件测试、157 项对话和输入测试、13 项预览测试、43 条维度路径、86 次看板和 45 条判断依据通过。独立、Windows 候选与默认程序分别复验，核对轮岗、360评价、办公三首页、品牌、8 项预装、P05 排除、菜单与进程版本。仅插件内的显示状态和配色调整，底座开关及 H088 至 H092 工厂、权限和回退不变。旧检出摘要和编号上限不同。Web 与 Linux 生产待验，未发布。

P15 · K200 K197 K199 F305 · [轮岗与生成反馈](portrait-insight.zh.md) · 2026-12-27。先由公共插件 540b185 生成普通包与头像包，再按 scripts/zhixun-hr-preview.json 打包。Windows RC2 综合预览 integrated-1wSl7C，1.0.25-portraits.5，安装包 SHA-256 `8f7ab96561699d5f50e8800e83e4711b81fd7d348a5eded7daa9b9777fd651c5`。独立插件通过 239 项测试、484 个维度组合和前 20 人 100 个维度页面。scripts/rotation-check.mjs 验证待定接手人、停止、重试及汇报。Windows 候选和默认程序复验，集团、本部、信息科技二部到高帆的日期、交接与追问一致。8 项预装、品牌、办公三首页、P05 排除、菜单及进程版本通过。旧候选名单不符，未切换。K201 原始数据不变。沿用底座开关和 H088 至 H092，未改宿主权限及接口。旧检出台账的摘要和编号上限不同。仅本机预览，以本地样本模拟耗时，Web 和 Linux 生产待验，未发布。

P15 · K200 K197 F305 · [360评价与九维解读](portrait-insight.zh.md)和[预览输入](portrait-pack.zh.md) · 2026-12-27。Windows RC2 integrated-gO0Gu8 使用公共插件 76136b2 生成 1.0.24 普通包和 1.0.24-portraits.5 头像包，综合预览使用头像版。插件只读包以 scripts/verify-skill-package.mjs --read-only 核对九份指南、配套范例和九项禁止生成，未调用模型。插件 236 项、桌面预览 13 项、工作区 171 项通过。tests/profile_coverage_test.py --ui-data 核对 484 个组合。独立 Electron 核对 20 人的 100 个维度页、七名员工 42 项加权评分、标签颜色与依据、角色对照、深色窄窗及 28 次切换只保留一张雷达。集团、二部及七名员工复验 43 条路径、45 条判断，精简与全面各保留 833 个原面板。候选与默认程序复验，候选另验八项预装、智询标识、Word 首页无输入框、Excel、PPT、P05 禁装。默认程序复验交易部下钻员工、360评分、返回。只改 P15 展示、V1.3 本地合成评分及 F305 输入。K201 独立来源、底座开关、H088 至 H092 接口、权限与释放机制不变，底座和接口清单无行为变化。旧检出台账有差异。Web、Linux 生产和真实评价接入待验。未发布。SHA-256 81772f3e57e86f7f4bc99c2ce622a4904f32e0e9c025ab5f8653fb34a4169b03

P15 · K200 K197 F305 · [部门与人员九维联动](portrait-insight.zh.md)和[双包输入](portrait-pack.zh.md) · 2026-12-27。Windows RC2 integrated-402X8U 核对公共插件 cf74f8b 的 1.0.23 和 1.0.23-portraits.5，装配头像版。插件 234 项、桌面预览 13 项、工作区 171 项通过。固定批次 96 个组织的四维与前 20 人的五维共 484 个数据组合通过。独立 Electron 核对 7 个单位、88 个部门首页和默认花名册前 20 人的首页与 100 个维度页。组织结构按人数或占比看男女、党员和硕博，党员仅用组织汇总。由交易部 14 项和人力资源部 6 项工作下钻个人，检查状态筛选、返回和深色窄窗。原集团、二部及七名员工 43 条路径两档各 833 个原面板，顺序一致。复验核心标签保留预警、依据、追问、汇报和出差按出发月统计。候选与默认预览均复验组织和员工洞察，候选另验高帆、八项工作台、智询标识、Word 首页无输入框、Excel、PPT 和 P05 禁装。范围为 P15 只读临时投影、展示及 F305 装配输入。K201 来源、底座开关、H088 至 H092 宿主接口与授权、生命周期不变。RC2 与旧检出台账另有差异。Web、Linux 生产待验，未发布。SHA-256 757b6121518fae2322159e22c11c8d8b331bc5b98280c39b4510b06b6162562b

P15 · K200 K197 F305 · [领导视角与扫读配色](portrait-insight.zh.md)及[九维打包](portrait-pack.zh.md) · 2026-12-27。Windows RC2 integrated-x5HENi 按 F305 核对公共插件 45afd2f 的 1.0.22 和 1.0.22-portraits.5，装配头像版，沿用 K201 的共享来源。插件 234 项、桌面预览 13 项、工作区 171 项通过。独立 Electron 覆盖集团、二部及七位员工，检查 9 个首页、43 个维度页、45 条判断、120 个子维度与 142 个图形或记录视图。抽查个人与团队分工、任前与任内，复验追问、依据、汇报，自述用语检查通过。明暗主题 34 处重点数据最低对比度分别为 10.63 和 12.22。对照 1.0.16 全面版，精简和全面两档各 833 个原图表面板，86 组比对仅映射一处个人贡献表标题，原图组、顺序与数量一致。1440、900、752 像素下验证 33 次直达。候选与默认预览均核对功能栏、集团、部门、员工、对话、下钻、汇报和返回。候选另验高帆加班标签、兼岗替班、工作投入 19 个原图表、图形明细、八项工作台、智询标识、Word 首页无输入框、Excel、PPT 和 P05 禁装。仅 P15 展示及 F305 装配输入变动，未新增底座开关或调整 H088 至 H092 接口、权限、生命周期。旧线台账另有差异。Web、Linux 生产待验，未发布。SHA-256 a5333f975fc2a2cc6a0059a559dc4f0305b989455e736a75efdef2350375ca63

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · 642ddc6 · P15 F305 Windows RC2 综合预览用 1.0.21-portraits.5 替换 1.0.20，保留双库与预览数据。数据源管理配置差旅与财务样例，跨标签复用字段。 先构建插件 642ddc6，再按 scripts/zhixun-hr-preview.json 固定通用及头像包。候选 integrated-olY02E 与快捷方式运行同一成品。核对八项预装、P05 禁装、办公首页和智询标识。启动菜单选 1，创建高负荷团队差旅复核，复核两个组织，执行任务 #72，查看两条洞察并回查生成任务和引用系统。233 项插件和 29 项预览测试通过。退出后两个临时程序目录释放。SHA256 19db50de2514dc9504190953612a264874037540623304f9c062943c324f34e1。本地样例，不调用真实 MCP，未发布。

P15 · K200 K197 F305 · [标签与九维直达](portrait-insight.zh.md)及[两行功能栏](portrait-ribbon.zh.md) · 2026-12-27。Windows RC2 integrated-DfxaXq 用公共插件 04d0fbf 的 1.0.20 和 1.0.20-portraits.5，F305 核验双包后装入头像包。插件独立测试 231 项，桌面预览 13 项、工作区 171 项通过。独立 Electron 对照 1.0.16 全面版，集团、信息科技二部、七名员工的 43 个维度页共 833 个原图表面板（按对象累计）。精简与全面 86 组核对，业务图组、图名、顺序与数量相同，默认直接可见。另验 45 条首页判断、120 个子维度实例与 142 个图形或记录视图。标签按事项区分灰色事实、绿色达标、黄点关注和红色预警。宽窗同行，窄窗分组。点击可核对期间、规则、来源和事实。1440、900、752 像素窗口验证 33 次跳转，高帆加班与持续高负荷分开判定。窄窗沿用可收起的智询抽屉。综合与子维度先读管理结论，依据链接默认收起。候选与默认预览均核对功能栏、集团、部门、员工、原生对话、下钻、汇报、返回。候选另验高帆加班标签、兼岗替班跳转、工作投入 19 个原图表及判断、图形数据明细、八项工作台装配、智询标识、Word 首页无输入框、Excel、PPT 与 P05 禁装。仅调整 P15 展示和 F305 输入，底座与 H088 至 H092 接口、权限、生命周期不变。旧线台账另有差异，Web、Linux 生产待验，未发布。SHA-256 66e61890380e36462fe22a673edeac0c8682e4b9bc0c439b5b8bec6ad4e50bf3

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · 55ebca3 · 数据源管理统一维护本地字段语义和 MCP 系统，取代逐标签配置。标签第二步按适用对象选择共享字段，版本变更需重新选择。保留本地验证与会话范围，不调用外部系统。 Windows 独立 Electron、断网 Edge 和 Chrome 各通过 41 个场景，类型检查及本轮范围 233 项测试通过。未替换综合预览。

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · 28f71cc · 标签设计空间第二步支持差旅、财务及自定义 MCP 字段本地校验和多系统证据追溯。保持工作台 MCP 关闭，未开放真实连接。 Windows 独立 Electron、断网 Edge 和 Chrome 各通过 37 个场景，类型检查及本轮范围 229 项测试通过。未替换综合预览。

P15 · K200 K197 F305 · [九维紧凑看板](portrait-insight.zh.md)及[两行功能栏](portrait-ribbon.zh.md) · 2026-12-27。Windows RC2 integrated-HnV4Zt 用公共插件 6aa77a5 的 1.0.19 和 1.0.19-portraits.5，F305 核验双包后装入头像包。插件独立测试 222 项，桌面预览 13 项、工作区 171 项通过。独立 Electron 对照 1.0.16 全面版，集团、信息科技二部、七名员工的 43 个维度页共 833 个原图表面板（按对象累计）。精简与全面 86 组核对，业务图组、图名、顺序与数量相同，默认直接可见。另验 45 条首页判断、120 个子维度实例与 142 个图形或记录视图。取消 1.0.17 的折叠入口与 1.0.18 的方法目录。图组直接按业务顺序排列，短判断在原图组下方，展开依据才显示补充图。完整纵排增加滚动距离。候选与默认预览均核对功能栏、集团、部门、员工、原生对话、下钻、汇报、返回。候选另验高帆工作投入 19 个原图表与短判断、图形数据明细、八项工作台装配、智询标识、Word 首页无输入框、Excel、PPT 与 P05 禁装。仅调整 P15 展示和 F305 输入，底座与 H088 至 H092 接口、权限、生命周期不变。旧线台账另有差异，Web、Linux 生产待验，未发布。SHA-256 d7137157694734dd8a30b19c4b59d5bf882eec90396a8cc1aaeaeb717afb99c5

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · 0ccf10d · 欢迎页引擎高亮与配图同步。指针或键盘选中时显示标签分布、规则与验证结果，取代保留上一张画像的行为。 Windows 独立 Electron 浅色 1360、深色 1080 下验证三个入口、Tab 往返与点击进入数据源。类型检查及 225 项测试通过。未替换综合预览。

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · 7a58bc4 · 标签总览按组织四维、员工五维列出 117 项，另列 36 项动态取值口径。支持画像原文和对象检索、依据追溯与引用。 Windows Electron 与断网 Edge、Chrome 完成 34 个界面场景，225 项测试通过。对照两种阅读深度核对 134 组画像标签。本次仅更新插件源码和离线文件。

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · 8e2dfbc · 标签总览按五个维度展示。可引用基础标签设置条件，复核后立即运行，卡片回查本地批次。 Windows Electron 与断网 Edge、Chrome 完成 31 个界面场景，222 项测试通过。Edge 另验 15 个标签及 15 个限定对象的副本。本次仅更新插件源码和离线文件。

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · c3b8814 · 洞察结果支持组织与员工筛选、相同结论合并、证据与提示词查阅、按版本和批次追溯生成任务并返回。只展示本地已完成任务。 Windows Electron 与断网 Edge、Chrome 完成 27 个界面场景，217 项测试通过。窄窗逐条核查 77 条记录。Edge 另验 15 个标签及 15 个限定对象的副本。本次仅更新插件源码和离线文件。

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · b91693e · 标签设计空间的任务中心按六种状态调度洞察，支持三条并行、批量暂停、重试和结果回查。进度仅在本地会话生效。 Windows Electron 与断网 Edge、Chrome 完成 23 个界面场景，210 项范围内测试通过。初次全量检查另有并行测试缺少 dimension-topics.ts。Edge 另验 15 个标签及 15 个限定对象的副本。本次仅更新插件源码和离线文件。

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · d751ce4 · 标签设计空间移除演示标记、路线和整页重置。智询操作、弹窗、页签和独立窗口统一使用头像。离开时确认清空，正式数据不变。 Windows Electron 与断网 Edge、Chrome 完成 20 个界面场景，207 项插件测试通过。Edge 另验 15 个标签及 15 个限定对象的副本。本次仅更新插件源码和离线文件。

P15 · K200 F305 · [全集团绩效与新人](portrait-insight.zh.md) · 2026-12-27。Windows RC2 integrated-ppj4zF 使用公共插件 0e0c62c 的 1.0.16 和 1.0.16-portraits.5，F305 核验两包后采用头像包。三年连续优秀 51 人、连续良好及以上 524 人，新人入职后获过优秀 5 人、获过良好及以上 19 人。源库复算及 202 项插件测试通过。独立 Electron 验证十条追问、自由提问、两档摘要、统计口径、43 个入口、45 条判断和 78 个图组，1276 像素浅色和 766 像素深色无横向溢出。桌面预览 13 项、工作区 171 项通过。首轮构建遇并行提交，重新构建后核对候选和默认程序的集团、部门、员工、口径、对话、下钻与汇报。候选另验员工三张看板、八项装配、智询标识、Word 首页无输入框、Excel、PPT 及 P05 禁装。K201 仅同步一条既有示例中的三年总数与连续优秀人数。底座、H088 至 H092 权限和生命周期不变。旧检出台账有差异，Web 与 Linux 生产待验，未发布。SHA-256 a0d5e3f8be6078ffad817c670300a26290e2bfbc4681afc6067fc61c7b78d9d1

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · c08b629 · 智询用本地模板起草标签和提示词，推荐字段、标色和样本，预审后由人员复核发布。未调用模型。 Windows Electron 与断网 Edge、Chrome 完成 20 个界面场景，207 项插件测试通过。Edge 另验 15 个标签及 15 个限定对象的副本。本次仅更新插件源码和离线文件。

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · 07153bd · 演示标签按事实、达标、关注、预警筛选，按结果条件显示文字和颜色。历史任务保留原规则。 Windows Electron 与断网 Edge、Chrome 完成 17 个界面场景，204 项插件测试通过。Edge 另验 15 个标签及 15 个限定对象的副本。本次仅更新插件源码和离线文件。

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · 98cefb2 · 标签演示改为紧凑清单，逐条保留草稿和刷新配置，发布前核对样本依据，任务按批次回查。 Windows Electron 与断网 Edge、Chrome 完成 14 个界面场景，202 项插件测试通过。Edge 另验 15 个标签及 15 个限定对象的副本。本次仅更新插件源码和离线文件。

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · f14cf0f · 标签演示仅可选定时或手动刷新，目录、详情与任务回显选择，不启动调度。 Windows Electron 与断网 Edge、Chrome 完成 12 个界面场景，插件 198 项测试通过。独立演示文件与插件源码更新，综合包仍为 2fbfd47，未发布。

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · f05bbc2 · 演示版将 11 个来源按关联标签展示字段用途，五类标签可筛选并打开详情抽屉。四步创建固定步骤与操作区，结果按对象复核。演示改名保留字段原名。 Windows Electron 与断网 Edge、Chrome 完成 12 个界面场景，插件 198 项测试通过。独立演示文件与插件源码更新，综合包仍为 2fbfd47，未发布。

P15 · K200 F305 · [洞察阅读布局](portrait-insight.zh.md) · 2026-12-27。Windows RC2 integrated-vrWxpa 先构建公共插件 2fbfd47，再核验 F305 的 1.0.14 和 1.0.14-portraits.5。智询洞察、综合评价、四维或五维切换栏独立，标题、标签、解读、图表和明细分行，维度菜单支持直达。独立插件类型检查、198 项测试和五组 Electron 检查通过，覆盖 43 个入口、45 条判断与 78 个图组。阅读区 1276 像素双列、766 像素单列，深浅主题无横向溢出。桌面预览 13 项、工作区 171 项通过。综合候选和默认程序均复验组织、部门、员工、原生追问、依据、汇报和返回。候选另核对员工基本、成就、投入看板、八项装配、智询标识、Word 首页无输入框、Excel、PPT 与 P05 禁装。随插件包含既有 K201 标签演示入口。仅更新 F305 预装输入，底座、H088 至 H092 权限及会话生命周期不变。旧检出台账摘要与编号有差异。Web 和 Linux 生产未验，未发布。SHA-256 e35d3332ec3ba353f28e54e291c83648d2f2bfe657cbd202f6f62236f9008ae8

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · 25a6d4c · 分析引擎演示版按五个主题展示 15 个标签，支持创建、复核、停启、任务和洞察追溯。使用本次会话的预设案例，不调用模型或写入正式库。 Windows Electron 验证退出与重置，Edge、Chrome 断网验证单文件交互。未更换预装，不涉及发布。

P15 · K200 K201 F305 · [员工五维洞察](portrait-insight.zh.md) · 2026-12-27。Windows RC2 integrated-GEB4a5 先构建公共插件 788a6de，再校验 F305 的 1.0.13 和 1.0.13-portraits.5。七人使用本地情景，保留紧凑首页和原看板。高帆三年绩效、专业和获奖可回查。二部 43 人具备三年记录，5 人连续优秀。独立插件通过 196 项测试、四组 Python 与六组 Electron 检查，覆盖 43 个入口、45 条判断、78 个图组及标签管理。桌面预览 13 项、工作区 171 项。综合候选和默认程序核对原生问答、员工绩效、加班、汇报、二部看板和返回。候选另核对员工基本、成就和投入看板、八项装配、智询标识、Word 首页无对话框、Excel、PPT 和 P05 禁装。仅更新 F305 预装输入，底座和 H088 至 H092 的权限与会话释放方式不变。保留原库、旧标签和用户数据。旧检出台账存在差异。Web 和 Linux 生产未验，未发布。SHA-256 ae5aeaf2c8a4f37b860402082f52ffb25f6475736bb47745186ccda72c169904

P15 · K201 F305 H089 · [欢迎页入口](portrait-local-data.zh.md) · 2026-12-27。948eaf1 · RC2 integrated-9Bkpzh，1.0.12-portraits.5。鼠标悬停与按下、Tab 键与回车、返回及数据源跳转通过。核对桌面快捷方式、八项预装、办公首页、品牌及退役包排除。SHA-256 bac72855c73c99518f4586c1f088f580f259addac1fa7d141ead662d7faa073a。仅开发预览。

P15 · K201 F305 H089 · [按字段制作标签](portrait-local-data.zh.md) · 2026-12-27，RC2 综合预览 integrated-kJc5Qy，1.0.5-portraits.5，源码 4e2c25c。独立候选实测从新建和数据源入口发布三条规则、回读、查看任务。快捷方式菜单启动复核 912 项目录、74 个可计算字段、分页、检索及按部门筛选。核对八项预装、品牌、办公三首页和退役包排除。SHA-256 d6d7b0883b02d1be3192c544c8d9e882836367bc47a4ea065ab2233079e45b24。未发布。

P15 · K201 F305 H089 · [标签分析](portrait-local-data.zh.md) · 2026-12-27，RC2 综合预览 integrated-6UgP2r，1.0.4-portraits.5，源码 5a056fe，测试 21aab4b。桌面菜单启动，八项预装、品牌资源、办公三首页和退役包排除通过。隔离标签库实测四次发布、重启、停用恢复、九个维度和个人依据。SHA-256 959a3596ace4b48ddf6f4c170d27352e4d2d02a4307a4beca064073a6d6ca82e。不更改员工安装与生产。

P15 · K199 F305 · [原生画像会话](portrait-chat.zh.md) · 1.0.2-portraits.5 · a95926b · 取消输入区与计算依据的“本地演示”字样。继续本地回答，无模型开关。 Windows RC2 综合包已通过洞察输入框右对齐、组织和员工无模式标签、切换对象、停止、启动标识、Word 首页和退役包排除检查。Word 新建后旧模板退出初次超时，同包隔离复测通过。已替换默认预览，未改用户数据。Web 和 Linux 未验收，未正式发布。 SHA256 `78a5484a7f2c3c3f6316da99c881d9276237332b26b9211eb34a5793adcc5880`.

P15 · F315 K199 H089 H090 H092 · [原生会话与本地演示](portrait-chat.zh.md) · 1.0.1-portraits.5 · 4854d9a · Windows RC2 综合预览固定本地演示，画像历史按对象隔离。无模型开关、调用或用量。未发布。

2026-12-26 · 插件 main 7bf1033，打包源码 4854d9a。Windows RC2 综合包通过组织回答中切到员工、停止清空、洞察零生成请求、返回主会话和 Word 深浅主题首页检查。P05 成品禁装检查通过。默认程序已替换，保留旧程序，未改用户数据。旧线台账编号和预览摘要有差异，Web 与 Linux 未验收。 SHA256 `6ee0cd3fb9d4eff51ec77467aa5ca523add50e9966249b441156f02c5013d69a`.

F317 · 整机验收成功并切换默认程序后，用 `node --import tsx scripts/zhixun-development-preview.mjs --accept` 追加本轮候选目录和验收记录的 SHA-256。登记后按当前版、一个可用回滚版和明确引用清理。[U04 试点安装包保留](product-capabilities.zh.md)

P15 · [人力画像本地文件](portrait-local-data.zh.md) · 2026-12-25 · 默认菜单程序已换为 0.1.49-portraits.5 综合候选。归档核对两个概览、九维、智询洞察及技能资料。实际安装包从隔离目录核对集团、单位、部门和员工洞察，模型请求为零。花名册通过待轮岗筛选、部门下钻、员工概览和返回。办公首页、表格和 Word 无聊天框，Word 合成文件保存重开。SHA256 为 `fffee0b1bd4e88628eb11a503a8f1993607052f121663b886abe67187876e0b1`。回退包保存在本机归档，默认用户目录的 1,042 项条目核对一致。真实业务数据和 Linux Web 待验，未发布。

2026-12-25 · 桌面 main 汇合 RC2。保留 P15 九维自动装配、原办公包 0.30.21、0.1.15 抽屉、0.7.4 代码知识、桌面字号以及 OpenCode Go。A04 和 A10 的场景按钮与个人设置沿用公共边框、圆角、键盘焦点和触屏悬停规则。合并前验证主题 186 项、抽屉、打包、模型路由和代码知识。使用根目录 pilot 命令构建，独立启动核对八项插件、模型与 44 种画像组合，只有通过后才按摘要切换菜单程序。保留 local-data，回退时使用备份程序。正式预装、公共 Word 源码、宿主权限及接口不变。

P15 · K197、K198 · [双概览和九维](portrait-nine.zh.md) · 0.1.39-portraits.5 · 80ec4ff · Windows 综合预览已更新。桌面快捷方式经启动菜单进入组织概览，隔离验收通过全部 44 种页面组合。

P15 · K197 · [员工与组织专项功能栏](portrait-ribbon.zh.md) · Windows 默认预览 0.1.39-portraits.5，插件 80ec4ff 含 7977831。11 个按钮正常亮度，点击不执行操作。未发布。

P15 · K198 · [男、女通用头像和部门照片](portrait-faces.zh.md) · 0.1.37-portraits.4 · e7b5fdb

[P15 集团画像首次进入](portrait-035.zh.md) · 2026-12-25 · Windows RC2 综合开发预览使用人力画像 0.1.35（d0c303c，验证脚本 e0734dd）。核对八项预装、画像客户端和服务端、十二份方法、九份案例、退役组件、智询标识和 Word 首页。成品独立用户目录从抽屉打开，首次点击组织画像至概览指标可见 588 毫秒，返回再进 77 毫秒。本次快速点击时，打开工作台前完成的画像请求为 0，成品显示智询等待控件，未观察到重复的集团请求。仅为本机单次观测，未计入打开工作台之前的后台准备。保留原快捷方式 preview.cmd --menu。替换前后用户目录文件路径、大小和修改时间一致，保留上一版 0.1.32。未发布。SHA256 df0c5e40ea07f79376c19508eb23bfb880e2d731e2a4b7933cc76fd0a08eeba2

[P15 组织网络与管理分析卡](portrait-032.zh.md) · 2026-12-25 · Windows RC2 综合开发预览使用人力画像 0.1.32（0ebbb80）。核对八项预装、画像客户端和服务端、十二项内置方法、退役组件、智询标识及 Word 首页。独立用户目录运行成品，验证组织分支、正副职筛选、打开人员与返回、工时对照切换。快捷方式保留 preview.cmd --menu，替换前后预览用户目录的文件路径、大小和修改时间一致。保留 0.1.29 回退包。未包含并行开发的 0.1.33。未发布。SHA256 91536584fccb5dd958cf0d57e64ad55349fd0ef94bbcd46743432190369b5de7

[A02 · P15 · 桌面字号与人力画像 0.1.29](portrait-029.zh.md)

Windows 0.3.0-rc.2 综合开发预览已更新桌面字号和人力画像 0.1.29（公共插件 2804436）。检查八项预装、退役组件、Word 首页和智询标识，通过实际客户端核对默认字号、名册、待轮岗、部门、个人返回及再次进入。本次整机名册首次进入 418 毫秒，返回重进 70 毫秒，仅代表单次本机观测。保留上一版及用户目录。SHA256 818d198dd081b45d98e202f2ec384eefcf7dd7be23514097d28157126bc87975

[P15 · 员工花名册与九维缓存 0.1.27](portrait-027.zh.md)

Windows 0.3.0-rc.2 综合开发预览已更新人力画像 0.1.27（公共插件 963f535）。核对八项预装、画像入口和脚本摘要、Word 首页与智询标识、退役组件、整机名册、轮岗筛选、部门下钻与员工返回。保留用户目录与上一版。SHA256 7a4d98e6e059c35733fd2df7719098551b4cdbd193e8aaf1419081d85100717b

[P15 · 传统看板与智能分析卡 0.1.26](portrait-026.zh.md)

Windows 0.3.0-rc.2 综合开发预览已更新人力画像 0.1.26（公共插件 d362e39）。核对八项预装、画像入口和脚本摘要、Word 首页与智询标识、退役组件、实际看板和主题切换。保留用户目录与上一版。SHA256 f0b90b19d7fe6b8e28732e2380ff9ac38bb33606f86b369dc02169a7c9bd2951

[P15 · 洞察布局与默认提示词 0.1.25](portrait-025.zh.md)

Windows 0.3.0-rc.2 综合开发预览人力画像 0.1.25，插件 a280dc5。桌面入口、深浅看板、环图、热图与矩阵、组织导航、工时时间带和按需分析通过。已确认预览与用户数据，未发布。SHA256 d8a7d2aaa2c857fe830ee7028ecf8cc9c56acad51e2f517c13f1ddd9d7cbe19a

[P15 · 数据画布与连续对话 0.1.24](portrait-024.zh.md)

Windows 0.3.0-rc.2 综合开发预览人力画像 0.1.24，插件 ca458bd。桌面入口、深浅看板、环图与矩阵、组织导航、工时时间带和按需分析通过。已确认预览与用户数据，未发布。SHA256 bbf2089dca56215c38bf1e1f0256ef2c51e6fde7f1c8b00bda8879287312da91

[P15 · 流式数据问答与紧凑分析视图 0.1.23](portrait-023.zh.md)

Windows 0.3.0-rc.2 综合开发预览人力画像 0.1.23，插件 23382a6。八项预装版本、退役项、Word 首页、员工概览双主题、员工模型生成与依据、组织生成与专题应用、工时增量对账和换表撤销、三轮启动通过。确认默认预览和用户数据，未发布。SHA256 8a20747280686836f3d768c2f34a355d95eb39a9e6e1bd93bb3437ec156d84de

[P15 · 九维动态分析 0.1.22](portrait-022.zh.md)

Windows 0.3.0-rc.2 综合开发预览人力画像 0.1.22，插件 2fdeb97。八项预装版本、退役项、Word 首页、员工概览双主题、员工模型生成与依据、组织生成与专题应用、工时增量对账和换表撤销、三轮启动通过。确认默认预览和用户数据，未发布。SHA256 a6735bbe086927c9bed8c45431f98bb469c01076d133a823436f0d6918d2f820

[P15 · 工时动态分析与单行工具栏 0.1.21](portrait-021.zh.md)

Windows 0.3.0-rc.2 综合开发预览人力画像 0.1.21，插件 25011e1。八项预装版本、退役项、Word 首页、员工概览双主题、员工模型生成与依据、组织生成与专题应用、工时增量对账和换表撤销、三轮启动通过。确认默认预览和用户数据，未发布。SHA256 cf4e83f06072840626cfc37fb80b7ad1545c5a5ac803785cb23ef6753647d94b

[P15 · 员工概览与分项依据 0.1.17](portrait-017.zh.md)

Windows 0.3.0-rc.2 综合开发预览人力画像 0.1.17，插件 ce7612a。八项预装版本、退役项、Word 首页、员工概览双主题、员工模型生成与依据、组织生成与专题应用、三轮启动通过。确认默认预览和用户数据，未发布。SHA256 42e4018f194d30a737294555a102252f55ff02820ac9f1a4db927deebdaa155b

[P15 · 组织导航、人员工时与模型生成 0.1.15–0.1.16](portrait-015.zh.md)

2026-12-25 · Windows 综合开发预览人力画像 0.1.16，公共插件 a52b935。实机切换模型、Flash 生成并应用组织画像、双主题本地统计回归和三轮启动通过。保留本机用户目录。未发布。SHA256 3bfe19aecc1b01fca22ae74ff4ff9ff94d84c51215c71ee7fbcd7937cc624095

2026-12-25 · P15、K197。Windows 0.3.0-rc.2 综合开发预览人力画像 0.1.14，桌面基线 6d52c1799，公共插件 eae0731。组织四维 12 个和员工五维 14 个专属工具。按当前可见卡片给出区域短结论、依据和核查建议。独立窗口与综合包深浅主题逐个点击，输入 27 个主问题及九个变体，核对图表、统计子项、跨区域隔离、工时六态、员工切换和传统模式。单元测试 28 项通过。独立 Electron 以 MiMo 通用合成短语验证换图及过期回复，综合包未用密钥。复核八项版本、三轮启动、Word 首页、退役项和预览数据。F303 无底座改动，H089 至 H091 复用本机虚拟连接器，权限和模型边界不变。专属动作和解读使用本地规则。未验证任意自由问法、生产权限及用户模型。未发布。SHA256 ec47761dfb5f290b8d4098715d9ed4626f9d365ebd32edf0dfa3fbcb45afec63。

2026-12-25 · P15、K197、H089 至 H091。Windows 0.3.0-rc.2 开发预览人力画像 0.1.13，桌面基线 35764513a，公共插件 3a0d827。三级组织和员工检索、九维 27 组的提示词与局部换图、撤销、14 标签交集和专题复算。轮岗 135 人与累计 822 人按期间分列。资格与 360 交集 71 人。仅一个完整周。独立 Electron 验证 1280 与 1680 双主题、逐组追问、SVG 和 TXT 写出，合成通用问题实测 MiMo 学历环图、转表、下班走势和过期响应。综合包无密钥环境验证双主题、工时六态、换人及范围隔离、传统看板、八项版本、Word 首页、智询标识、退役项、三轮启动与本地数据保留。未验证生产身份授权、用户当前模型、系统另存对话框或跨快照迁移。仅本机虚拟快照，未发布。SHA256 b3eb96e024314797cc8d2c59ce7c8c3c17f3a8bc1b5ba0cdf164c90c48c5abcd。

2026-12-24 · P15、K197、H089、H090。Windows 0.3.0-rc.2 开发预览人力画像 0.1.12，桌面基线 ac22def98，公共插件 2d841d0。组织四维的十张子画布支持连续追问、快捷操作和问句胶囊。核对集团学历 594 / 1532、人员状态、测评、两周周二工时和局部切图。独立 Electron 使用固定通用问题实测 MiMo，核对学历环图、转表、下班趋势和过期响应。模型可能返回重复对象，拒绝执行。综合包在无密钥隔离环境实测双主题、三级范围、工时六态、员工演示和传统看板，核对八项版本、Word 首页、智询标识、退役项、三轮启动和替换前后本地数据。未验证用户当前模型配置。仅桌面虚拟快照，未发布。SHA256 c41af5e9d07ba8e0b17229c3a540297ff6c0403275794f1580a9b996b04d2066。

2026-12-24 · P15、K197、H089。Windows 0.3.0-rc.2 开发预览更新人力画像 0.1.11。基线 7352d975f，公共插件 9ef81ed。综合包核对八个插件，仅人力画像版本变化。实测 WeKnora 集团、本部及交易部，工时六态、深浅主题、专题隔离、员工演示、传统看板和返回。核对 Word 首页、智询标识、退役项、三轮启动和替换前后本地数据。仅虚拟快照，本机只读，不向员工发布。SHA256 08a8c3cdcb7737584d71d347bf7fc922ed93192146dad4a3650432d6db4edb2f。

2026-12-24 · P15、K197。组织画像的工时投入升级至 0.1.10，配套公共插件 188c697 和桌面基线 17eab57b7。默认画布、峰值解读、热力图、追加作息、与人员配置对比、保存专题并恢复默认均已在 Windows x64 综合预览验证。核对深浅主题、专题重开、九维及看板、智询标识、Word 首页、三次启动、八插件与退役项。相对替换前的 a174f800，代码知识 0.7.3 升到 0.7.4，人力画像 0.1.9 升到 0.1.10，其余六项版本保持一致。旧版程序有回退副本，试用数据逐文件核验一致。只更新本机开发预览，未向员工发布。成品 SHA256 `54cc537afea9722e55fcb6954bd75bfb91e582a9353d5e0834e2dfc9fca9aec0`。

[English](windows-development.md) | 中文

F304、F305 · D03、D04 · 2026-12-24

桌面快捷方式一直读取 `dist/dce-super-harness/DCE SUPER HARNESS.exe`。主程序同为 RC2 时，各工作台版本仍可不同。单工作台验收用最小清单，不可覆盖默认预览。Windows pilot 未指定交付目录时，生成在该目标持久目录的 `unsigned-artifacts` 中。显式指定 `DSH_DESKTOP_PILOT_DELIVERY_DIR` 时仍按指定目录输出。标准预装、研发 ZIP、员工安装和生产部署互不切换。

## 组装与验收

P15 · K200 K197 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。Windows RC2 integrated-OJ2zS5，先构建公共插件 be52dbf，再校验 F305 的 1.0.11 与 1.0.11-portraits.5。常用宽度默认显示智询对话，窄窗按需展开，汇报时隐藏。组织四维与员工五维使用原看板和同月依据。插件 193 项、桌面预览 13 项、工作区 171 项及五组独立 Electron 检查通过，覆盖 43 个维度入口、32 条判断、78 个图组、深浅主题和功能栏。综合候选和默认程序验证标题标识、原生问答、汇报、二部工时看板、员工查询与返回主会话。候选另验员工基本信息、工作投入、八项装配、人力摘要、办公标识、Word 首页无对话框、Excel、PPT 及 P05 禁装。只更换 F305 装配输入，底座和 H088 至 H092 权限、会话组件及释放规则不变。保留用户数据。旧检出台账镜像有差异。Web 和 Linux 生产未验，未发布。SHA-256 2ff6f189de8bac447962d742c218b5c0db619c23af108e45d2f212c4fb1da7eb

P15 · K200 K197 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。Windows RC2 integrated-KHxhzJ，公共插件 2bbf8c5，1.0.10-portraits.5，文档 f216b49。独立 Electron 同窗、图文全展开，主区滚动距离由 2425、2111、1642 分别降为 1301、1169、649 CSS 像素，依次为全集团、信息科技二部和高帆。验证页内直达、返回、功能栏换行、深浅主题、43 个维度及 32 条判断。插件 193 项、桌面预览 13 项、工作区 171 项及五组独立窗口检查通过。候选和默认程序实测原入口、汇报、部门下钻、员工搜索及返回主会话。另验八项装配、人力摘要、智询标识、Word 首页无聊天框、Excel、PPT 及 P05 禁装。仅更换 F305 输入，底座行为及 H088 至 H092 权限不变。保留本机数据。旧检出镜像有差异。未发布，Web 和 Linux 生产未验。SHA-256 f25729f1f03dd3459e436bd033405241240db6efb6115a41da0533d6212b6022

P15 · K200 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。Windows RC2 综合预览 integrated-b98vlW，公共插件 d853c2b，1.0.9-portraits.5。组织四维、员工五维统一 11 月底稿，按原入口默认展开完整图文。193 项测试及四组独立 Electron 通过。basis 覆盖 43 个对象维度、32 条综合评价和头像，另验 27 个画面、67 组图表、高帆加班、李安夜班和张晨首月。候选和默认程序实际打开，核对 1,532 人、部门 52 人、七位员工、交接、深浅阅读、试排、汇报和返回主会话。候选另验八项装配、头像包摘要、智询标识、无聊天框的 Word 首页、Excel、PPT 及 P05 禁装。13 项入口与预览测试和 171 项工作区测试通过。F305 只换插件输入，底座清单与 H088 至 H092 的权限及调用路径不变。保留用户数据，旧检出台账有差异。Web、Linux 和生产未验，未发布。SHA-256 4c0675d094048e921931c2d70fd69623b7caa355d14c55172542d07c6770849a

P15 · K200 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。Windows RC2 综合预览 integrated-gxkozd，7f22884，1.0.8-portraits.5。集团、信息科技二部、七位员工从组织选择和花名册直接进入。核对 1,532 人、部门 52 人、姓名与工号、交接下钻、返回、精简与完整、试排和汇报。191 项测试及独立 Electron 三组通过，含 27 个维度页面和 78 组图表。候选和默认程序均已运行，验证工作台抽屉、返回主会话和程序摘要。候选另验八项装配、智询标识、办公首页、Word 首页无聊天框、Excel、PPT 和 P05 排除。保留用户数据。底座、宿主权限及接口未改。旧检出台账仍有差异。Web、Linux 及生产未验，未发布。SHA-256 5f029db6e087bc92e1db6e2090ebf2797b86503a18c420cfc60a4bbc65312879

P15 · K200 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。标准综合预览 integrated-s30qtR，插件 680ba67，1.0.7-portraits.5。分点综合评价，组织四维与员工五维精简、完整同源，依据和专题可达。191 项测试通过。独立 Electron 覆盖集团、七单位、三部门、四员工与九个演示对象，27 个维度画面和 78 组图表解读。Windows RC2 核对应用标识、8 个插件、办公三首页、智询标识、P05 排除、抽屉进入人力、工时比较、趋势月份、交接、试排、汇报、返回主会话及默认程序摘要。原用户数据保留。旧检出台账与 RC2 存在差异，Web、Linux 与生产权限未验。开发预览未发布。SHA-256 96fffd6af1c4940506526dc91d924beb550a4ea900267bfb2deea9454ef45335

P15 · K200 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。标准综合预览 integrated-2Atx2f，1.0.6-portraits.5，插件 f591e61，入口回归 c78b4b5。实测应用标识 com.dceharness.desktop、8 项插件、办公三首页、智询标识、退役包排除及抽屉进入人力。汇报模式、依据、机构下钻、员工和返回主会话通过。快捷方式目标已核对摘要，用户数据保留，未发布。SHA-256 fe90ec52db8146b37f69a9f910bf62695ac3b8f28d8ddd271d53c0ee132fdf64

入口核对须使用标准综合预览。带 --hr-local-data 的离线包使用独立标识 com.dceharness.desktop.offlinehr，单独运行通过，但不能替换快捷方式目标。本轮首次切换因标识不匹配恢复了原程序，随后用标准综合包复验。

使用 Windows x64、仓库要求的 Node 24.22.3 或兼容版本，以及原有离线依赖、发布归档和办公双端对照记录。在桌面根目录运行以下命令。

```powershell
pnpm.cmd run package:desktop:win:x64:pilot
```

F304 / F305 · [P15 · 九维画像打包](portrait-pack.zh.md) · 根目录 Windows pilot 默认装配九维画像。0.1.48 包含 [K200 独立页跨维度总结与依据下钻](portrait-insight.zh.md)，刷新预览构建输入及头像包校验值，保留原技能文件校验。Windows 拟真机另行校验 H091 的 hr-studio-044.py。0.1.48 使用综合 Windows 预览候选，按固定演示的三部门和三员工核对大画布、内部参照与维度依据。

核对安装包里的八个插件与清单一致，检查文档工作台面板摘要、智询图标和四个页面标题。用隔离数据跳过登录，进入文字、表格和演示首页。Word 首页保留模板搜索和文件入口，不能出现聊天输入框或自行弹窗。按[桌面首页](desktop-home.zh.md)核对原智询头像和欢迎语。技能直达技能页，文档、人力、数图各有一个侧栏入口，进入收起侧栏，返回恢复。手动展开时当前项保持选中。抽屉只供旧包复验。重启核对启动页选项，退出后确认临时目录释放。保留旧包和用户数据，仅以实测摘要相同的程序替换快捷方式读取的文件。如其他任务已更新默认程序，先核对新文件，避免覆盖并行改动。

回归命令为 `node --test apps/desktop/tests/desktop-pilot.node.test.mjs scripts/zhixun-alignment/tests/development-preview.spec.ts`。两项变更均在构建侧，不增加插件权限、宿主接口或工作台运行时依赖。

P11 · K093 · [数图首页](../../plugin-project/zx-visual-workbench/docs/PRODUCT-DESIGN.md)。装配时核对 zx-visual-workbench 1.8.126 的客户端摘要。隔离启动后比对文档与数图三张卡片的位置和尺寸，核对趋势线、联动柱线、仪表看板三种不同图形，搜索并返回智询。使用 ZX_VISUAL_DESKTOP_INSTALLER 和 ZX_VISUAL_DESKTOP_EXPECTED_SHA256 指向同一候选，在插件目录执行 node tests/desktop-session.e2e.mjs --studio 及 --gallery，验证重启续编及会话作品。
