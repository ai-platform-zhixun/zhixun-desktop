# P15 · Windows 人力画像打包

F305 · P15 · K202 K203 K204 · H093 · 1.0.104 · 79b26e8 / 8f4592e · 主线与 Windows 预览共用人力插件 1.0.104。合入季度报送、标签找人、多人对比、智能应用分栏与整体缩放。 scripts/zhixun-hr-preview.json 固定主线提交 79b26e8。公共插件 src/QuarterlyTools.tsx、TalentPages.tsx、TalentComparison.tsx、ProfileRibbon.tsx 与 WorkbenchZoom.tsx 随同一归档安装。 替代两份内容不同的 1.0.103。核对归档及 dist/client.js、dist/index.js 摘要。H093 通过 zx-office:quarterly 向 P07 0.30.22 传已保存文件编号。缺少 Word 时可下载文件。沿用原授权、清理和目录限制。 运行 package-windows-preview.spec.ts 和 HR_LAYOUT=talent 的 portrait-electron.mjs。核对 2 至 4 人对比和缩放，复验 Word 打开报表、编辑、保存和重开。 HR main + Windows 377 tests each · Office 5 tests · 66 linked answers · Word 289 paragraphs / 9 tables / 247 cells, saved and reopened · HR SHA256 61c0ab4ece517c3ac1b86dc88b3647c5b9f2a2ef107cce1aa1d7da349c40e83f · RC2 F305 SHA256 d08c8249670a528008c2c7eab35e8e8b2e39ea4caecdf7268419400e3d7c6f15 · Web 582 tests, typecheck and Vite API build · Linux production pending

F305 · P15 · K197 K200 K201 · 1.0.103 · 7e46e89 / 9db583a · 员工综合洞察和汇报默认三列两行。首行展示关键历练、成就信息和工作投入，第二行展示能力素质、性格特点和敬业度。 公共插件 plugins/zx-hr-profile/src/EmployeeDashboard.tsx 初始选择 three，EmployeeCards.tsx 复用当前布局，移除汇报固定两列的设置。 取代 1.0.91 的默认值。保留 employee-dashboard.css 的容器规则，宽度至少 1160 像素默认三列，可切两列。较窄时两列，850 像素及以下单列。F305 核验布局标识。H089、H091、授权、数据及满高竖栏保持不变。 HR_LAYOUT=employee-review 运行 node scripts/portrait-electron.mjs。scripts/check-employee.mjs 的 checkEmployeeGrid 按实际坐标复验六卡与双向切换。另验换人、汇报和详情返回。 24 profiles · 11 viewport checks · 7e46e89 main 363 tests · 9db583a Windows 377 tests · preview 8 tests · RC2 F305 SHA256 7b2ca861c02a0514d0f00e51af8e1f6af53b9178087db5cb79e392f8767526b4 · Web 582 tests, typecheck and Vite in-memory build passed · Linux production pending

P15 K204 · H089 · F305 · 1.0.102 · 78d28f2 · F305 固定人力包 1.0.102、文件摘要与 217 个视图标识。宿主及其他工作台的比例、员工安装和生产配置未变。 升级时一并迁移 ProfileRibbon、WorkbenchViewport、workbench-zoom.ts 和各页入口，保留滚动坐标换算与禁用态。旧版忽略新比例。 Windows RC2 SHA-256 82b05f6325a5407c59b976913f9b7c24102223a8bce70f54ef62b048e3476201

F305 · P15 · K197 K200 K201 · 1.0.101 · 73a19f7 / 70dd9b7 · 组织画像按当前洞察推荐问题。集团比较直属单位，公司比较直属部门，部门分析岗位、能力和投入。 公共插件 plugins/zx-hr-profile/src/organization-review.ts、ProfileQuestions.tsx、ProfileDialogue.tsx 和 OrganizationCanvas.tsx 共用同一份分析。左侧智询和右侧图表、判断与建议联动，支持追问依据、数据表和历史回看。 F305 按分支保留 scripts/zhixun-hr-preview.json 的 1.0.101 固定包。员工画像维持原路径，切换组织隔离会话。H089、H091 权限及数据归属不变，无新增模型、联网、存储或工作台依赖。 tests/org-dialogue.test.mjs、scripts/check-org-dialogue.mjs、check-peers.mjs 和 check-structure.mjs 验证动态问题、三层范围、图表、刻度、追问、回看和返回。 73a19f7 main 363 tests · 70dd9b7 Windows 373 tests · Electron + Windows three scopes · Windows RC2 F305 SHA256 7ac9c574358936ff80f7dc65fc1ca9f97ad01b2653ff551ff7a1eef4465c8d1a · Web / Linux pending

P15 K204 · H089 · F305 · 1.0.100 · 9ec3939 · 开发预览固定人力包 1.0.100、文件摘要及 200 个标识。宿主接口、员工预装及生产配置不变。 同步迁移 TalentPages、TalentComparison、TalentOverview、talent.ts 和 talent.css。保留同轮次样本限制、缺月断线和无登记提示，不生成综合评分。 Windows RC2 SHA-256 94bcc32812f3048c38b85857e87e459aa9468c42069e0a04d6816c656eb521eb

F305 · P15 · K197 K200 K201 · 1.0.99 · 2dd767a / ca2daf2 · 七维与问答的身份栏在宽屏左侧铺满可视高度，右侧滚动。概览保留完整横卡。可点任期、技能和月份，按任职看绩效，按同轮比较评价。 公共插件 plugins/zx-hr-profile/src/EmployeeDashboard.tsx 观察画布尺寸，EmployeeCards.tsx 与 employee-dashboard.css 在可用宽度不超过 900px 时采用单行。OrgTopics.tsx、AssessmentReport.tsx 按实际遮挡跳转。EmployeeDepth.tsx、EmployeeWorkReview.tsx 与 employee-depth.ts 读取员工分析。 迁移时保留 runtime/portrait_v2.py 的 v2_employee_context 月度汇总，部门、公司中位数至少五人。H089、H091 和人员范围不变，无跨工作台依赖。F305 验证 scripts/zhixun-hr-preview.json 的 ed-side 等九项标记。 tests/employee-depth.test.mjs 覆盖跨岗、缺月、样本和加权，scripts/check-employee.mjs 核验信息栏和月份。24 名员工 210 次详情检查，四种窗口滚动与测评跳转通过。 Chrome 24 profiles / 7 widths · 2dd767a main 360 tests · ca2daf2 Windows 366 tests · preview 7 tests · RC2 F305 sidebar 653/653 px · SHA256 ada15dedc44b4a1217a0094345753ca14d798828398713455969588c9c0920e3 · Web 582 tests, typecheck and Vite in-memory build passed · Linux production pending

P15 K204 · H089 · F305 · 1.0.98 · 4adefb9 · 仅更新开发预览的人力包、文件摘要和 180 个核对项。宿主授权、员工预装和生产配置不变。 升级保留 ProfileRibbon、TalentPages、TalentComparison 和 talent.ts 及样式。独立复验筛选、范围与差异，再校验综合包。不增加模型调用、写入、跨工作台依赖或人员评分。 Windows RC2 SHA-256 6397e5a5088e01a3907b5e9a9f1db96569529fcc506dce64497d3b1b6a48d62a

F305 · P15 · K197 K200 K201 · 1.0.97 · 26eca83 / f1b1c96 · 飞创公司智能产品部组织能力四组八项，联动技能分布和分级标准。组织结构、人员配置、组织能力、工作投入统一蓝青卡片。 公共插件 plugins/zx-hr-profile/src/capability-panels.ts、CapabilityReview.tsx、DepartmentReview.tsx 共用详情与首页提取。knowledge/Standards.jsx 先试算再按会话应用。岗位门槛、关键能力人数和战略目标分开判断，未登记不判短缺，0 关闭人数下限。 F305 的 scripts/zhixun-hr-preview.json 按各分支独立验证 1.0.97。保留原岗位设置和员工测评，无数图运行依赖。宿主 H089、H091 权限、持久化和数据归属不变，恢复推荐后再应用可撤销。 tests/capability-panels.test.mjs、scripts/check-staff.mjs 和 scripts/check-department-charts.mjs 核对八卡、岗位和技能切换、LoRA 微调目标设为 3 人后首页提取和恢复、图文一致及详情返回。 26eca83 main 356 tests · f1b1c96 Windows 358 tests · Electron 4 widths · Windows RC2 F305 SHA256 a243028262000fddec271ee2e134927b82388d375e862f6e62293c279b90a8da · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.96 · 1350927 / f501f97 · 心理健康独立于优势与不足。图上展示人际信任、情绪状态和压力反应。详情保留原量表名称、原分与完整评价，取代 1.0.93 的优劣标签。员工洞察卡和汇报用行为描述区分方向。 公共插件 plugins/zx-hr-profile/src/assessment-language.ts 按报告原等级解释岗位能力与十项个性特质。AssessmentReport.tsx 单列三项心理健康，EmployeeCards.tsx、employee-personality.ts 与 employee-brief.ts 共用行为短语。 升级保留原分、排名、旧版中性偏好及独立运行。心理健康不进入任用、排名或问答，权限及 H089 H091 不变。F305 在 scripts/zhixun-hr-preview.json 固定归档和 ar-health-score 等六项标记。 tests/assessment-report.test.mjs 和 tests/employee-executive.test.mjs 检查分组、同分异档和措辞。scripts/check-employee.mjs 核对洞察卡、折线图和心理健康原文。777 组数据、24 人换人阅读均通过。 Chrome 24 / 7 widths · 1350927 main 354 + 5 · f501f97 Windows 356 + 8 · RC2 F305 SHA256 2d7f2cd2c34549b8bc67dd3268c9361b33f079dc92accdf7ddba5fd576521190 · Web / Linux pending

P15 K202 · P07 K203 · H093 · F305 · 1.0.95 / 0.30.22 · 9c8e3cf · 综合预览锁定人力归档和公共办公配套包。仅沿用面板选择和本机编辑授权，底座、员工预装及生产权限不变。 先核对本机母版和季度文件，再分别验证两个插件，最后验联动。缺少办公插件仍可另存 Word。保留原件，不随包分发业务文件。 Windows RC2 SHA-256 0aaeb2f07fa1c5065ccbcaa46bd3ba588000e9edf071b5258047174369b96c3a

F305 · P15 · K197 K200 K201 · 1.0.94 · c78217a / 33db277 · 飞创公司智能产品部按四组查看人员配置八项。只将需要关注的子维度及其图、智询判断和建议提取到洞察首页。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 在智能产品部按在册和专业人员分别汇总。src/StaffReview.tsx、staff-panels.ts、staff-rules.ts 复用八卡，前四项联动岗位。knowledge/StaffSettings.jsx 调整标准后先试算再应用，缺少确认依据不报风险。 沿用会话设置，退出不改库。保留员工测评和既有专业维度，数图无运行依赖，H089 和 H091 无接口、权限或数据归属变更。F305 锁定 scripts/zhixun-hr-preview.json，淘汰旧工作提醒及排名庆祝用语。 tests/organization-insights.test.mjs 和 scripts/check-staff.mjs 覆盖 22 人、20 名专业人员、按岗联动、新人下限 65% 和授权 2 人引发两项关注、首页图文一致及恢复推荐值。 352 tests passed · Electron 4 widths · Windows RC2 F305 SHA256 8bc2ebb799008ca99f46fd23ba8568ac3ae3d0ce293a534354fd2acb05850063 · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.93 · 1a1da80 / 9b4e4f2 · 员工画像的性格特点按报告前 11 页展示综合评价、典型特征、能力分析、动力类型分析。心理健康可直接定位，偏执、抑郁、焦虑各有分数、等级和完整释义。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 在原测评可见且合成快照匹配时只读本人 E47。src/assessment-report.ts 与 E45、E46 核对后，src/AssessmentReport.tsx 显示 17 项释义、典型表现和建议、六项价值观及前三项激励建议。按常驻信息卡下方可见高度定位到整组或选中分项。 升级保留六卡与工作台独立运行。缺明细时沿用原视图。心理健康不用于任用、比较或对话。权限及 H089 H091 不变。F305 由 scripts/zhixun-hr-preview.json 锁定插件摘要及 ar-report。 tests/assessment-report.test.mjs 检查数据错配。scripts/check-employee.mjs 核对四章、三项心理健康、价值观和建议。实测 777 组合成数据、4 种宽度下 68 次定位及 Windows 候选与菜单入口。 Chrome 24 profiles / 7 widths · 352 + 8 passed · Windows RC2 F305 SHA256 31a18f5025ae41c990fddc581b1c356e88ad8cb8f81f60c06c32271f42ffface · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.91 · 2215bc4 / 411dcaf · 员工洞察与汇报默认两列三行。六卡标题只显示维度名，图上保留年份。底部仅在左下加粗显示判断或年限，去掉右下小字。 公共插件 plugins/zx-hr-profile/src/EmployeeCards.tsx 与 EmployeeVisuals.tsx 保留图标和详情入口。employee-dashboard.css 将 ec-foot 摘要加大 2 px、字重 650。宽屏可选三列，汇报与返回时默认两列，宽度不超过 850 px 时单列。 升级保留绩效图各年原岗提示、详情和独立运行。数据、权限、H089 H091 不变。F305 在 scripts/zhixun-hr-preview.json 固定插件摘要与 ex-cards、ec-head、ec-foot。 scripts/check-employee.mjs 核对完整标题、图上年度、左下判断字号与位置、无右下说明。Windows 菜单验收覆盖换人、两列三行、宽屏切换、汇报和详情。 Chrome 24 × 7 · 350 + 8 passed · Windows RC2 F305 SHA256 ef7c218bf7f6aa0e98ea604178198a994de5b0d64180db7ab41e1e4067491349 · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.86 · e24d8b0 / 4629ced · 员工洞察和汇报把从业年限、司龄从关键历练标题移到时间线左下方，和成就信息的底部标签对齐。 公共插件 plugins/zx-hr-profile/src/EmployeeCards.tsx 在 EmployeeLeadership 的 Experience 后用 ec-foot 渲染年限，复用蓝色标签和整卡跳转。 保留年限计算、缺项省略、独立运行与权限。H089 H091 接口及数据未变。F305 在 scripts/zhixun-hr-preview.json 固定插件摘要并核对 ec-path 和 ec-foot。 scripts/check-employee.mjs 检查标题与年限坐标。Windows 菜单核对双列、三列、汇报、换人和点击年限进入详情。 Chrome 24 · 350 passed · Windows RC2 F305 SHA256 b62ec356451f953156bf841aee26ed5fdd713f76a880a628be7d5a6ec1674b38 · Web / Linux pending

P15 · F305 K197 K200 K201 · 1.0.85 · 0c02577 / e620abb · 运行卡显示当月和年均饱和度、与集团均值的差距及集团饱和度排名。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 的 v2_recent_run 按统计月组织归属对有有效工时的集团部门排名，年均按年初至当月累计核实工时与可用工时之比计算。src/OrgDashboard.tsx 的 Saturation 标注百分点。src/department-report.ts 区分本月跃升和持续高位，src/knowledge/Standards.jsx 默认前 3 名提醒、连续 3 个月判断持续，缺月不推断。 scripts/zhixun-hr-preview.json 将 F305 独立综合候选输入更新为 e620abb 的 1.0.85 包 7bc79108d7ea。保留员工画像更新及独立安装，H089 H091、底座权限和默认快捷方式不变。 tests/organization-insights.test.mjs、scripts/check-department-charts.mjs 核对筛选、连续性、箭头与首页详情一致。350 项通过，独立 Electron 四种宽度通过。Windows RC2 综合候选包 fcdbbfe15beb 通过包内摘要及智能产品部排名、详情回跳验收。 生产 Web 待验。

F305 · P15 · K197 K199 K200 K201 · H089 H091 · 1.0.84 · 76dd903 / 80a4a4e · 员工常驻卡左置竖版职业照，右列基本资料和任职信息。完整档案放大照片。六卡中工作投入逐月标值，登记技能按熟练度排成可筛选的词云。 公共插件 plugins/zx-hr-profile 的 src/EmployeeCards.tsx、EmployeeFile.tsx 显示两种档案。runtime/portrait_v2.py 仅为指定演示库的智能产品部 24 人匹配合成照。src/EmployeeVisuals.tsx 保留缺月空档，实测字宽避让。 F305 通过 scripts/zhixun-hr-preview.json 锁定包、视图和文件摘要。先核验独立包，再用 Windows 候选及默认菜单验证。保留七维、独立运行、H089 H091 权限、名册隔离和预览数据。 tests/employee-visuals.test.mjs 验证月份、布局和演示范围。scripts/check-employee.mjs 验证身份、趋势、技能、档案和问答。Windows 核对八个预装版本、文档入口、两种启动偏好和退出清理。 Chrome 24 × 7 · 6 + 20 prompts · Electron · 347 passed · Windows RC2 F305 SHA256 4c2673d46882cede6e1eeaf90693678b9e674e53dd54dd304808fc4ecec2c0e5 · Web / Linux pending

P15 · K197 K199 K200 K201 · H089 H091 · 1.0.83 · 39b4215 / 0f4f9b8 · 员工基本信息常驻顶部，履历、绩效、投入、技能、性格和敬业度六卡直达详情。卡下问题打开员工对话并更新分析。 公共插件 plugins/zx-hr-profile 的 src/EmployeeCards.tsx 默认两列，宽屏可选三列。src/EmployeeFile.tsx 展示完整档案。runtime/portrait_v2.py 的 v2_leader_employee 提供 file 和 cards，src/ProfileDialogue.tsx 按员工隔离问题与等待状态。 保持七维编号、独立运行、H089 H091 权限和名册隔离。测评同版比较，敬业度按 360 与领导评价各半演示。补充库缺失降级，少于五人不排名。底座和 F305 预装不变。 tests/employee-file.test.mjs、tests/employee-cards.test.mjs 验证档案、月份和技能。scripts/check-employee.mjs 核对六卡、详情与汇报。 Chrome 24 × 7 · 6 + 20 prompts · Electron · 345 passed · F305 / Web pending

P15 · K197 K199 K200 K201 · H089 H091 · 1.0.82 · d1504b1 / 4adbc22 · 员工画像收起事务记录，按任职阶段展示专业经历。首页突出绩效持续性，成就信息展示同年分布与独立潜力九宫格。 公共插件 plugins/zx-hr-profile 的 runtime/portrait_v2.py 在 v2_leader_employee 返回 employeeContext.performance。src/employee-performance.ts 要求同标准三年优秀才标持续高绩效。src/EmployeePerformance.tsx 与 src/employee-review.ts 共用原岗、跨岗及现岗判断。 保持独立安装、H089 H091 查询权限和资料名册隔离。只读 E53，E56 演示盘点可选，缺任一轴不定位。未改底座、F305 预装或宿主协议。 tests/employee-performance.test.mjs 验证断年和跨岗，tests/product-employee-scenarios.test.mjs 验证全组 22 人、20 个问题与任务明细隔离。 Chrome 24 × 7 · Electron · 338 passed · F305 / Web pending

P15 · K197 K200 · 1.0.81 · 55b2df8 / 307b4f8 · 员工和组织画像的顶部智询洞察恢复蓝色双星，智询对话按钮及正文洞察沿用智询 Logo。 公共插件 plugins/zx-hr-profile/src/ProfileRibbon.tsx 的首维使用 Charts.tsx 的 sparkle，正文保留 InsightLogo.tsx。 沿用原导航权限和独立安装方式。仅调整插件内图形，底座、宿主接口、F305 预装及数据不变。 tests/workbench.test.mjs 对照双入口与汇报状态，tests/organization-navigation.test.mjs 核对正文。 Chrome · Electron · 334 passed · 1 skipped · F305 / Web pending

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

P15 · F305 K197 K200 · 1.0.65 · 2da0d57 · 共享插件 2da0d57 先合入 main 0aa0953，F305 经 scripts/zhixun-hr-preview.json 固定版本及摘要。数图无需安装。H089、H091 和宿主接口清单不变，仍为只读本机范围，无新增权限、模型调用或写回。 employee-insight.test.mjs 和 check-employee.mjs 核对登记缺项、任职阶段、雷达、追问及换人。Windows 独立 Electron 五档宽度、1114 名员工和 63 个组织范围只读遍历、7 项入口测试通过。综合预览单独验收。Web 与 Linux 生产待验。

P15 · F305 K197 K200 · 1.0.64 · e84f0f9 · 组织洞察按管理层级分析人员结构、持续压力和交付情况，分开说明判断及建议。 1.0.64 · department-decisions.ts 根据授权岗位汇总和职级标准试算符合容差与岗位下限的最少转级人数。StructureReview.tsx、org-reading.ts 和 focus-reading.ts 分别展示部门建议、跨指标判断及同口径追问。 F305 继承共享插件 e84f0f9 和 scripts/zhixun-hr-preview.json。独立本地计算，无外送、人员审批或写库，缺失条件时不推算转级。宿主契约不变。 department-decisions.test.mjs 和 check-structure.mjs 区分达标、精确目标和未满足条件。Windows RC2 integrated-NbqkWD 验证启动两选项，综合候选与默认菜单 1 核实 8 项预装，智能产品部试算 11/5/4 和追问。SHA256 b1ded645e3714afa5ddc0665ce58ba20b42e324e6ec72f2c177488ad26f7b970。Web 与 Linux 生产待验。

P15 · F305 K197 K200 · 1.0.63 · 42b6145 · 智询洞察复用本机智询标识，图下的标题与整段分析垂直居中。 1.0.63 · ProfileRibbon.tsx 和结构页 StructureReview.tsx 使用 InsightLogo.tsx 及 brand.png。structure-review.css 按整段内容居中，保留专业维度图标、返回与重新生成操作。 继承共享插件 42b6145 与 scripts/zhixun-hr-preview.json，F305 继续使用综合预览。数据与宿主契约不变。 check-structure.mjs 检查四张结构卡在四档窗口的中心偏差不超过 1 像素。Windows RC2 integrated-va1U1z 完整重启验证两种启动选项，候选与默认菜单 1 核实 8 项预装、组织与员工入口、四个洞察框，保留本地数据。程序 SHA256 4fd76e35c682570074ff72b34b8d589f61a589c3263a2f3b2bb674ce911af013。Web 及 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.62 · 39457b1 · 人力知识库的知识管理支持按标签配置部门和岗位。选择部门定位、核对岗位与人员、试算确认，原标签维护在标签规则中。 1.0.62 · AnalysisDemo.tsx 提供两个入口。src/knowledge 在本机读取部门岗位汇总，按标签推荐职级目标、专家要求和新入职比例。岗位 JD 在本机解析。 继承共享插件、职级预设、H089 和 H091。核对 scripts/zhixun-hr-preview.json 与 DuckDB 职级目标。退出清空试算，数据库只读，缺项不补值。 Windows RC2 integrated-YxUjUH 与菜单 1 均通过知识管理、标签规则和智能产品部职级核验。8 项预装。SHA-256 为 160617f70524953d720f09269d61a53d8373b6f9aa4f68304476bb93dd918ec5。插件 main 合并 a2bccec。仅本机开发验收，Web 和 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.62-rc.1 · c2343c0 · 部门组织结构分析从信息栏和洞察详情进入。智询结论放在各卡片下方，正常项也说明依据。 1.0.62-rc.1 · PortraitSession.tsx 与 StructureReview.tsx 复用 structure-review.ts 判断。portrait_v2.py 在授权部门内汇总岗位、在岗和专业职级。管理上限首档 30 人 2 名，之后每 15 人加 1 名。职级归组织结构。飞创 17 个部门的 O30 采用知识库目标，智能产品部初中高 50/30/20。取消双来源选择，浅底分层显示目标与实际。 同步共享插件和 scripts/zhixun-hr-preview.json。F305 用该提交的隔离构建包。H089、H091 保留只读授权、释放和异常处理。Python 与 bridge.mjs 增加 ce7cb0ef 快照许可，保留旧摘要。缺部门汇总时保留原入口。 check-structure.mjs 验证双入口、单一目标、两种主题和四种宽度。Windows RC2 integrated-iAqfEH 与默认菜单 1 核对 8 项预装及智能产品部初中高 10/6/4 对 12/4/4。程序 SHA256 e460c1a49d7a89f35d6bec8decc8b4e6d878fbe4460dc7427741affe0b371039。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.60 · 2a3f847 · 人力知识库沿用原 AI 分析引擎，首页点击后直接显示标签总览。数据源管理更名为语料管理。 1.0.60 · Home.tsx 直接进入 AnalysisDemo.tsx。SourceBrowser.tsx 保留字段语义与来源配置，集团用户可在语料管理内查询岗位与能力要求。 继承共享插件和 scripts/zhixun-hr-preview.json 的版本锁定，旧离线入口继续支持 #sources。标签会话沿用原模板，H089、H091 数据、权限和恢复流程不变。 Windows RC2 integrated-bp685W 与菜单 1 均从欢迎页直达标签总览，查岗返回后保留语料搜索。核对 8 项预装。SHA-256 为 60911310b9e893b4313cfb7e663c7c3690c2baef744dad9172cd1e446e2d072f。插件 main 合并 71d2551。仅本机开发验收，Web 和 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.59 · ac2bce6 · 人力画像欢迎页的组织选择区默认展示组织结构图，仍可切换左侧导航并搜索单位和部门。 1.0.59 · OrganizationDesk.tsx 中 tree 初始为 false，首次按集团、单位和部门展示。手动切换只影响当前页。 更新共享插件和 scripts/zhixun-hr-preview.json，核对综合包。H089、H091 的数据、权限和失败处理不变，员工花名册仍用左栏。 Windows RC2 integrated-0mXveu 与菜单 1 首屏均见 5 家单位、57 个部门，搜索和切换通过，核对 8 项预装。SHA-256 为 97cc3c4a6fd58e9229d10b28d14300ffc033c8ad68db93cb566cf806fab590c3。插件 main 合并 a8156ae。仅本机开发验收，Web 和 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.58 · e5663a0 · 飞创、飞泰、研究中心和行政服务公司的花名册与员工页头共用男女两款默认头像。集团本部仍按页读取照片。 1.0.58 · portrait_v2.py 按核准数据修订、主岗单位及 E11 登记值提供可选 defaultPortrait。PortraitSession.tsx 和 LocalRoster.tsx 复用 Illustration，不写入照片表。 先核对插件与 scripts/zhixun-hr-preview.json，后验收综合包。原照片权限、数据路径和启动条件不变。缺值不推断。 Windows RC2 integrated-DwU481 与默认菜单 1 均通过头像和详情返回核验，8 项预装。程序 SHA-256 为 c4debc14c8359153460fa5d5fc136370b49831978de3d13947035fb371d024ff。插件 main 合并 e16d284。Web 和 Linux 生产待验收。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.57 · beaec5a · 员工花名册沿用工作台主题与原表格，姓名可点开查看。左侧按集团、单位、部门浏览，移除搜索和筛选项。源码升级不再拦截已验收的桌面预览。 1.0.57 · PortraitSession.tsx 的 RegisterV2 按授权组织路径定位人员，LocalRoster.tsx 按页取照片。bridge.mjs 与 portrait_v2.py 校验本机库，飞泰 jobSkills 按岗位编码取登记技能与要求的交集。preview-pilot.ts 调用 preview-hr.ts 的 verifyPreviewPeople 仅核对共享数据路径及两个非空文件，缺失时在重置前退出。 版本与摘要由 package-windows-preview.mjs 在打包和验收时核对，启动不读取开发版本和清单。先升级共享插件与 scripts/zhixun-hr-preview.json，再切换已核对的本机库和综合包。保留原权限、标签与旧库回退点。 Windows RC2 integrated-GajqNr 与菜单 1 均验证同名部门隔离、翻页返回、原主题和飞创画像。8 项预装，程序 SHA-256 为 4acc20283c269e71e265379c100fd007da1408bf63eb09a4499319a5eb697372。插件 main 合并 e7c6131。仅开发预览，Web 和 Linux 生产待验收。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.55 · be8564a · Windows 综合预览与独立入口共用共享插件 data/engine。默认启动核对数据库文件、源码、预装清单、包内版本及客户端与服务端摘要。 preview.cmd · apps/desktop/scripts/preview-hr.ts · verifyPreviewPeople 在清空或启动前检查，异常退出并释放临时目录。 先更新插件和 scripts/zhixun-hr-preview.json，再验收候选和菜单 1。保留本机库和标签，月报仅显式测试。 Windows RC2 integrated-SprScJ 与默认程序 SHA-256 均为 7744658e127cdc2e2394e2ddf68e11c250b0e711dd34b9c1fc2f17a212755308。8 项预装与菜单 1 已核对。插件主分支合并 563a963。本机开发验收，Web 和 Linux 生产未验收。

P15 · F305 K197 K199 K200 H089 H091 · [智能产品部的岗位设置与人员配置](portrait-insight.zh.md) · 1.0.53 · 57249d6

按顺序使用插件 57249d6a5a53ecff0af97bd04bc7362365665def、Windows RC2 96e806b54 与本次预装清单。scripts/zhixun-hr-preview.json 固定归档 85a81294ad1de60158eb7439527fda73f668a405a68de67d25d27ff9fea71c23。不随包交付数据和规划原件，保留上一版 1.0.49。并行的 1.0.54 及十二月本机数据仅用于独立入口。

插件 57249d6 含合成月报 272 项、独立 Electron 与 15 种宽度通过。综合候选 integrated-ppN5Kk 与默认菜单 1 摘要一致 03a8b44ed085f748366943f695bc434f1de81037fd727a598685eff32b22eba8。核对 7 家单位、飞创 16 个部门、4 类岗位、3 年目标、4 种人员分组、智询、员工七维与退出释放。Web 和 Linux 待验，未发布。

P15 · F305 K197 K199 K200 H089 H091 · [组织画像的队伍、运行与交付](portrait-insight.zh.md) · 1.0.49 · 2026-12-28

Windows RC2 构建基线 be6a502af。插件 6ecb8cd 后接 b3d99f8 和 1b33d82。锁定 1.0.49，归档 SHA-256 966f458c61daed88742a3c715c59c4fe66388af8d928844768e7a858fb2b0b43。复测页底定位后签收 integrated-FiyeL3。仅本机月报目录换用 55 表合成数据，保留 1.0.47 及其 53 表样本配套回退。并行 1.0.50 至 1.0.52 及其数据不进入本次整机。

插件 b3d99f8、1b33d82 的 268 项测试与独立 Electron 通过。55 表合成样本覆盖 72 个组织，224 次定位通过。综合候选 integrated-FiyeL3 和菜单 1 验证相同摘要 67bf7cdd58614144bcaae99d334ff6210da32f71a82fe8ea4fd1c1baed33dc4f。Windows 开发预览已签收，Web 与 Linux 待验，未发布。

P15 · F305 K197 K199 K200 H089 H091 · [组织智询洞察按主题导航](portrait-insight.zh.md) · 2026-12-28

基线 76c49a947。年度规划 a69fe36 对应 1.0.46，先验收候选 SHA-256 da26ba84454a06920a83a2dd3761061eb1b0017245f91ceed3c080b2c1313501。再用 4e77fe7 的 1.0.47 归档 b62c7f0efbd421cf701c9ccd1175f0fa1add53e5b20340a2b2449c3f713400e7，以 scripts/zhixun-hr-preview.json 固定客户端与 21 项技能摘要。通过同一 Windows 综合打包流程验收后替换默认程序，保留 1.0.45 与原月报恢复点。3bf1860 仅更新回归脚本。1.0.48 独立插件未装入此包。

插件 268 项测试与独立 Electron 通过。1.0.46 综合候选 integrated-OzzQWL 先验收年度规划。1.0.47 在 Windows RC2 integrated-q6QIdV 及默认菜单 1 复验三卡、按期率、主题和下钻。仅开发预览，未发布，Web 与 Linux 待验。 SHA-256 46a3969c476f135618a1443d34c926c93531ee7f17366cae52aae3aebefa8ff2.

P15 · 1.0.45 · [光影入口](portrait-insight.zh.md) · F305 K197 K198

公共插件 88e14b9 在 Windows RC2 桌面基线 165dc8521 上装配。scripts/zhixun-hr-preview.json 固定归档 bd8b7d053d5b06d384baf646613ae9a13817f3c487e785f43d12a5b3b5630abd 和客户端 1fce6451d0517adb097530e6cd523ecb2787681604f9785ab3fe4bfd8822b4de。index.js 与 1.0.44 相同。保留 18 个入口和维度名称及 21 份技能。用 npm.cmd run pack:release --offline 生成标准归档，再在桌面根目录用 pnpm run package:desktop:win:x64:pilot 构建综合预览。保留本机数据与原默认回退包。单独安装不需要其他工作台。

266 项插件测试，独立窗口六种宽度。Windows RC2 integrated-vIckoJ 候选和默认菜单 1 均核对单份图像、三个入口、组织四维和员工七维。仅开发预览，未发布。 实际安装程序 SHA-256 为 9ebbc770485bd6288b7ff43284a449163e46358e7e284beaad82b34f22b902d0。在候选和默认应用的 app.asar 中核对 src/entry-light.png 的字节在客户端仅出现一次。使用 HR_VERIFY_LIGHT_ENTRY=1 运行 portrait-v2-check.mjs 复核按钮、三幅图片、花名册、知识库和组织返回。沿用 1.0.44 的数据配置及签收流程。

P15 · 1.0.44 · [分层画像](portrait-insight.zh.md) · F296 F304 F305 K197 K198 K200 H089 H091

插件 ad3fa58（1.0.43）先完成 integrated-nJehub 整机复验，上一默认包 integrated-0854MO 已签收。随后同步 36e33c4（1.0.44）及 scripts/zhixun-hr-preview.json。保留 1.0.43 的 V2 单包校验，标准包 SHA-256 为 ac04c17f361be82d9bf59ed50e5288fdb5efac57f8e44a2080373cea5e7977b2。装配检查 18 个名称、21 份技能和客户端及服务端文件摘要。旧头像包不参与选择。独立插件不依赖办公和数图。正式预装未修改。

在桌面根目录运行 pnpm run package:desktop:win:x64:pilot。综合候选 integrated-zaBpvW 不内置演示库和 Python。未显式设置 ZHIXUN_HR_DATA_DIR 及 ZHIXUN_HR_PYTHON，且本机 data/monthly/engine 双库与 data/python/Scripts/python.exe 齐备时，preview.cmd 优先选该月报。缺件继续原逻辑。数据与解释器不上 Git。本机原库和历史目录保持独立，不清理 local-data。打包内置数据的单独模式未改为默认。

P15 · 1.0.44 · 36e33c4。266 项测试，70 个组织、1,532 名员工逐一读取。组织层级、月报与三卡切换在 Windows RC2 integrated-zaBpvW 候选及默认菜单 1 验收通过。未发布，Web 与 Linux 待验。 实机核对编排清单、P05 禁装、Word 首页和智询标识、数图启动、人力知识库、直属单位和所属部门、进入员工再返回、窗口退出及解压目录释放。候选与默认 SHA-256 一致，签收记录为 b4f985383f4ade8aabb12030252e0fc2e5e940f5c2aecf30915f8444cecbba3f。运行 node --import tsx scripts/zhixun-development-preview.mjs --accept 加本轮候选绝对路径和上述摘要。复验见 node --test scripts/zhixun-alignment/tests/preview-entry.spec.ts scripts/zhixun-alignment/tests/package-windows-preview.spec.ts。更早版本记录如下。

P15 · K198 F305 · 1.0.41。先用插件 7651e3a 生成标准包和本机头像包。`scripts/zhixun-hr-preview.json` 固定版本和摘要。`scripts/package-windows-preview.mjs` 检查 16 项界面名称与 21 份技能文件，组织结构图、左侧导航、集团标题取代组织名录、集团趋势和本月关注。`node --test scripts/zhixun-alignment/tests/package-windows-preview.spec.ts` 复核拒收旧包和缺项。综合候选通过后再更新默认程序并执行 `--accept`。

P15 · K198 F305 · 1.0.40 · 插件 92859db。先离线构建基础包和本机专用头像包，再由 `scripts/zhixun-hr-preview.json` 固定两包及前后端 SHA-256。`scripts/package-windows-preview.mjs` 继续核对 21 份技能文件，在原 12 个标题上增加人力知识库、组织名录、集团趋势、本月关注。`node --test scripts/zhixun-alignment/tests/package-windows-preview.spec.ts` 覆盖两包的 16 个标题、缺项和摘要变化。预览独立目录验收后再更新默认程序并执行 `--accept`。此次改版不新增插件依赖。

K201 · 5353f83 · 1.0.39。K197 K200 H091 F305。scripts/reorganize-feichuang.py 将飞创 402 人归入 14 个直属部门。runtime/profile_queries.py 按首次入集团日期计新人，src/scope-insights.ts 显示智能产品部 20 人中 10 人为新人。 升级配套 FC14 批次，保留旧库及个人标签库。按批次隔离结果，内部调动不重置入职日期。 K201 · 插件 6688a94 的 tests/feichuang_test.py、portrait_source_test.py、profile_coverage_test.py 和 260 项测试通过。Windows RC2 integrated-rCvJyv 及快捷方式核对部门人数、50% 新人和员工归属。 仅本机开发预览，未发布。Linux 生产待验收。

P15 · K198 F305 · 1.0.38。先离线构建公共插件 302aef8 的普通包和本地头像包，再由 scripts/zhixun-hr-preview.json 固定两份归档与前后端摘要，保留 21 份技能文件。scripts/package-windows-preview.mjs 核对组织画像、员工画像、智询洞察和九维，不再要求两项旧概览。c3f0c37 只补验收脚本和开发说明。HR_LAYOUT=leadership 分别验两个包，头像文件和演示库留在本机。

K201 · aa75450 · 1.0.37 的 src/demo-rules.ts 通过 managedPortraitKeys 只将 21 条可复用画像摘录与 15 项基础规则加入预置目录。总览、管理和引用共 36 项，员工 20 项、组织 16 项。81 条描述仅供画像追溯。 升级保留画像历史别名和规则依赖。年龄结构按本组织原文占比取值，净增保留人数。 K201 · node --test tests/portrait-tags.test.mjs 核对九维数量、前台证据和阈值。断网 Edge 检查三处目录，独立插件核对默认 36 项。 Windows RC2 开发包。仅预置目录收录范围调整，用户复制和新建的标签继续可用，未发布。

K201 · 5057ff1 · 103fbe1 · 1.0.36 的 Workbench.tsx 直接加载 AnalysisDemo.tsx，点击 AI 分析引擎即显示标签总览。取消离开保留现场，确认返回清除本次操作。 升级沿用单入口，移除旧工作区及返回工作区按钮。保留原双库和预览数据。 HR_LAYOUT=engine 运行 scripts/portrait-electron.mjs，复验五项导航、117 张标签卡及返回重进。 P15 F305 · 桌面快捷方式菜单 1 实测直达新版总览。Windows RC2 综合候选实测差旅和财务字段复用、四步创建、执行任务、生成两条组织洞察及回查依据。仅本机会话，未发布。 成品 SHA-256 df44d34965e5dd96077006936291f151ad1848820326ef560f85f84b76032852

1.0.36 · 33ba119 · scripts/zhixun-hr-preview.json 绑定普通包与头像包。升级时运行 node --test tests/review-traits.test.mjs，核对有效分组、评分门槛、建议与否定、标签及追问。HR_LAYOUT=profile-height 运行 scripts/profile-height-check.mjs 复验员工、组织的标签分行和依据。

1.0.35 · 5f4ab73 · 升级时核验 scripts/zhixun-hr-preview.json 两个归档。node --test tests/demo-playback.test.mjs tests/rotation.test.mjs 校验回复和下钻时长及停止。HR_LAYOUT=profile-height 通过 scripts/question-toggle-check.mjs 记录组织洞察和员工维度从发送到首段及完成的耗时。

1.0.34 · 0182f1a · 升级后按 scripts/zhixun-hr-preview.json 核验两包，以 HR_LAYOUT=profile-height 运行 scripts/profile-height-check.mjs。检查组织和员工洞察共用左侧按钮、焦点、收起重开、汇报恢复和旧入口移除。

1.0.33 · a9c26a8 · scripts/zhixun-hr-preview.json 固定两包摘要。升级或换包后运行 HR_LAYOUT=profile-height，在 scripts/profile-height-check.mjs 核对组织与员工首组、差旅地图数量和顺序，复验城市与期间选择。

1.0.32 · d3019a5 · scripts/zhixun-hr-preview.json 固定两个归档和源码，先运行 npm.cmd test 和 data/python/Scripts/python.exe scripts/personnel-rollup.py，再核对 HR_LAYOUT 的 scope-coverage、executive、roster-sample。仅抽查员工，不遍历画像。沿用综合包独立验收和默认程序摘要核对。

K200 K201 F305 · 1.0.31 · bd26f4b · scripts/zhixun-hr-preview.json 同步两包，沿用 portraits.5。独立插件用 HR_LAYOUT=scope-coverage 和 executive，综合候选与默认程序用 roster-sample 检查两名员工的五维、绩效依据、生成汇报和追问。Windows 开发预览，未发布。

K200 K201 · 1.0.30 · b7e13a2 · F305 · 普通包和头像包分别离线构建，scripts/zhixun-hr-preview.json 固定版本、前后端和参考资料。独立插件、候选和默认预览采用 HR_LAYOUT=roster-sample。每次在花名册仅抽两人核对五维。

P15 K199 K200 F305 · 1.0.29 · 89321c0。普通包和头像包分别构建，再由 scripts/zhixun-hr-preview.json 锁定。先验独立插件，Windows 综合候选与默认程序运行 executive 和 profile-height。沿用 RC2 入口和独立预览数据。

P15 · K197 K200 K201 F305 · 1.0.28 · 46f476b。保留 RC2 开发基线，先构建普通版和 portraits.5，再由 scripts/zhixun-hr-preview.json 锁定版本、能力素质页签和摘要。独立插件先验，综合候选包与默认程序分别运行 executive 与 profile-height。保留原快捷方式及 local-data。

P15 · K197 F305 · 1.0.27 · fe39746。先验证普通包和头像包，再同步 scripts/zhixun-hr-preview.json。综合包和默认程序分别运行 HR_LAYOUT=profile-height。与上次一致的预览入口、隔离数据及权限。

P15 · K197 K199 K200 K201 F305 · 2026-12-27。先从公共插件 1.0.26 · a70371f 构建两包，核对 scripts/zhixun-hr-preview.json 和九维资源后打 Windows 综合预览。普通包 SHA-256 `1ef809eb7eca42f9b210f4397e060d0c00d0a6c32bd30382a465a2772049f4fa`，1.0.26-portraits.5 为 `2823ca4ff50622ebe2fe363d84b7bc3eac07d2db0fbb7deffabd6e532d89789d`。复验[收起对话与配色](portrait-insight.zh.md)。本地开发预览，保留原数据与可用回退包。

P15 · K197 K199 K200 F305 · 2026-12-27。先构建公共插件 1.0.25 · 540b185 的普通包和头像包。核对 scripts/zhixun-hr-preview.json 的九维视图、脚本与包摘要，再打 Windows 综合包并复验[轮岗和生成反馈](portrait-insight.zh.md)。普通包 SHA-256 为 `dd4cafbb428043c6b523c690f045e0ae827fedaab067410c0643a7f108d69711`，1.0.25-portraits.5 为 `024d4ad0dc83a2c86fd19260631479fe700b94e8f4476e58642f361ab395911d`。仅限本机开发预览。跳过未通过摘要核对的候选，保留既有数据和已验收的回退版。

P15 · K200 K197 F305 · [360评价与九维解读](portrait-insight.zh.md) · 公共插件 76136b2。scripts/zhixun-hr-preview.json 固定第三维名称、hr-competency 的技能及案例、普通包和头像包。综合预览使用头像版。沿用本地只读数据，不上传本地人员及评分样本文件。

1.0.24 · `064b6c6be3bb4190623f8c620615eeeda0770648ad754a3c0b1ea3b60bae0560` · 1.0.24-portraits.5 · `c080ef1d08ad25c8a8481fdc100f0526e7b9194c9e0729e0f481a1a3084dbc65`

P15 · K200 K197 F305 · [部门与人员九维联动](portrait-insight.zh.md) · 2026-12-27。按公共插件 cf74f8b 核对 1.0.23 与 1.0.23-portraits.5，scripts/zhixun-hr-preview.json 固定双包和前后端摘要。Windows RC2 综合预览装配头像版。维持 K201 及双库边界。对照 1.0.16 的两档原图顺序，复验组织构成至个人贡献的路径。摘要不符则中止替换。状态见[开发预览](windows-development.zh.md)。

P15 · K200 K197 F305 · [领导视角与扫读配色](portrait-insight.zh.md) · 2026-12-27。公共插件 45afd2f 接续 1.0.21 的 K201 共享来源。先核对 1.0.22 和 1.0.22-portraits.5，再按 scripts/zhixun-hr-preview.json 固定来源与文件摘要，综合预览只装配头像包。标签条件、双库与宿主权限保持原值。按原序复验两档图表和贡献表改名。若摘要不符，保留已验程序并中止替换。整机状态见[开发预览](windows-development.zh.md)。

P15 · [分析引擎](portrait-local-data.zh.md) · 2026-12-27。K201 · 642ddc6 · P15 F305 Windows RC2 综合预览用 1.0.21-portraits.5 替换 1.0.20，保留双库与预览数据。数据源管理配置差旅与财务样例，跨标签复用字段。 先构建插件 642ddc6，再按 scripts/zhixun-hr-preview.json 固定通用及头像包。候选 integrated-olY02E 与快捷方式运行同一成品。核对八项预装、P05 禁装、办公首页和智询标识。启动菜单选 1，创建高负荷团队差旅复核，复核两个组织，执行任务 #72，查看两条洞察并回查生成任务和引用系统。233 项插件和 29 项预览测试通过。退出后两个临时程序目录释放。SHA256 19db50de2514dc9504190953612a264874037540623304f9c062943c324f34e1。本地样例，不调用真实 MCP，未发布。

[English](portrait-pack.md) | 中文

## 需求评审
开发人员在 RC2 或 main 运行根目录的 Windows pilot 打包命令，一次得到带有组织、员工双概览及九个维度的综合候选。无需再次手工装配。不得修改正式预装、清空预览数据、提交本机照片或切换数据来源。明确指定清单时保留单项验收。缺失或者同版本包内容变化时报告原因并停止，修正本地归档后重试。

## 设计
F304、F305 复用综合清单与独立交付目录。K197、K198 按已验收归档摘要装配人力画像。F303 与 H089 至 H091 的权限和宿主接口保持不变。模型服务和缓存不参与构建。正常开发包优先选择本机头像归档，无照片时使用通用头像。只在独立目录验证，不自动替换桌面快捷方式。

## 实施与验收
先测默认和例外路径、过期包及缺失分区，再接入根命令，核对最终安装程序内客户端、服务端和解读技能。用主分支独立构建和真实桌面预览切换 44 种组合。开发验收不代表员工发布。

## 打包操作

从桌面仓库根目录运行 `pnpm.cmd run package:desktop:win:x64:pilot`。使用现有 Windows x64 离线构建环境。工作区并列放置公共插件工程，或设置 ZHIXUN_PLUGIN_ROOT 和 ZHIXUN_OFFICE_SOURCE。公共办公归档、版本对照报告、已登记抽屉、代码知识和数图离线输入按 [Windows 综合预览](windows-development.zh.md) 准备。

脚本 scripts/package-windows-preview.mjs 从公共插件 plugins/zx-hr-profile/release 读取一个已经验收的本机包。优先选择 zx-hr-profile-0.1.40-portraits.5.tgz，不存在时选择通用头像包 zx-hr-profile-0.1.40.tgz。没有归档时，在公共插件的 zx-hr-profile 目录用已安装依赖运行 `npm.cmd run pack:release --offline`。照片、人员映射、固定快照、安装程序和本机环境文件均不入库。不接入自动刷新，不请求模型或 WeKnora。新机器没有原有数据连接和固定快照时，仅安装客户端无法提供业务数据。

根命令在 apps/desktop/.desktop-build/integrated-* 下生成输入副本、plugins.json 和 environment.json，综合候选为 desktop/DCE SUPER HARNESS.exe。仅验收通过后生成 people-verified.json。归档不符时重新提供与 scripts/zhixun-hr-preview.json 匹配的归档，不能静默降级。升级时先核验新版本 44 种组合和 21 份解读资源，再按实测结果调整摘要及源码提交。保留原进程、快捷方式、local-data 和上次通过的程序，验收后按 F304 单独替换。

## 适用范围

显式指定 DSH_DESKTOP_PLUGINS_MANIFEST 时沿用原单项或自定义流程。标准五插件 Windows 试点通过 `pnpm.cmd run package:desktop:win:x64:pilot:standard` 生成，原 apps/desktop 的 package:win:x64:pilot 及正式预装清单不变。禁止将本机演示候选作为员工包。仅指定交付目录而缺清单时停止。H089 至 H091 的 API、访问权限、缓存范围与异常恢复不变，K197、K198 无新增运行依赖。F304、F305 仅调整根命令装配和校验。恢复标准模式使用显式标准命令，无需改动用户目录。

自动检查用 `node --test scripts/zhixun-alignment/tests/package-windows-preview.spec.ts`。使用验证过的本地 7za 提取成品 app.asar，核对插件身份、客户端、服务端、两个概览、九个维度和技能文件，检查后回收解压副本。运行时页面验收和应用包摘要检查分开记录。

在已有系统 SDK 的机器上继续使用原环境。离线机器可以在忽略目录 apps/desktop/.desktop-build 下放置 windows-offline-tools.json，其中 offlineRoot 为绝对目录，内含 dotnet/dotnet.exe、nuget 与 offline-feed。设置只用于本次综合构建的子进程，已设置 DOTNET_ROOT 时优先沿用宿主环境。

## Windows 验收

2026-12-25 · 基于桌面 main f56b701f0 的独立 Windows x64 检出 bdf6c0da6。公共插件 80ec4ff。常规根命令生成 8 个插件的候选，11 项构建检查通过，成品 SHA256 为 `a203c6ab5c04b1de509034946ce50bc77b5535c5723639211914554d4938d0de`。核验实际封装版本、程序摘要、21 份资源和退役插件禁装。启动隔离预览，核对智询标识与 Office 三个首页，组织及员工双概览和九个维度的精简及全面版各切换两个视角，共 44 种组合。解读区、6 张部门照片、部门工时比较及返回花名册通过。无照片路径另验 8 项装配清单，未重复整机打包。构建主机 Node 24.22.2 有引擎版本警告，包内运行时 24.22.3。保留桌面原程序与数据。未复核业务数据、在线模型及 Linux，未发布。

[0.1.49 本地数据文件](portrait-local-data.zh.md)作为后续综合候选的输入。默认入口从公共插件 data 目录读取，归档只收录目录说明。
