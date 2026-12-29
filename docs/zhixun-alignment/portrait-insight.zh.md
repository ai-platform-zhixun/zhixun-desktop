# 人力画像工作台 · 智询洞察独立页

F305 · P15 · K202 K203 K204 · H093 · 1.0.104 · 79b26e8 / 8f4592e · 主线与 Windows 预览共用人力插件 1.0.104。合入季度报送、标签找人、多人对比、智能应用分栏与整体缩放。 scripts/zhixun-hr-preview.json 固定主线提交 79b26e8。公共插件 src/QuarterlyTools.tsx、TalentPages.tsx、TalentComparison.tsx、ProfileRibbon.tsx 与 WorkbenchZoom.tsx 随同一归档安装。 替代两份内容不同的 1.0.103。核对归档及 dist/client.js、dist/index.js 摘要。H093 通过 zx-office:quarterly 向 P07 0.30.22 传已保存文件编号。缺少 Word 时可下载文件。沿用原授权、清理和目录限制。 运行 package-windows-preview.spec.ts 和 HR_LAYOUT=talent 的 portrait-electron.mjs。核对 2 至 4 人对比和缩放，复验 Word 打开报表、编辑、保存和重开。 HR main + Windows 377 tests each · Office 5 tests · 66 linked answers · Word 289 paragraphs / 9 tables / 247 cells, saved and reopened · HR SHA256 61c0ab4ece517c3ac1b86dc88b3647c5b9f2a2ef107cce1aa1d7da349c40e83f · RC2 F305 SHA256 d08c8249670a528008c2c7eab35e8e8b2e39ea4caecdf7268419400e3d7c6f15 · Web 582 tests, typecheck and Vite API build · Linux production pending

F305 · P15 · K197 K200 K201 · 1.0.103 · 7e46e89 / 9db583a · 员工综合洞察和汇报默认三列两行。首行展示关键历练、成就信息和工作投入，第二行展示能力素质、性格特点和敬业度。 公共插件 plugins/zx-hr-profile/src/EmployeeDashboard.tsx 初始选择 three，EmployeeCards.tsx 复用当前布局，移除汇报固定两列的设置。 取代 1.0.91 的默认值。保留 employee-dashboard.css 的容器规则，宽度至少 1160 像素默认三列，可切两列。较窄时两列，850 像素及以下单列。F305 核验布局标识。H089、H091、授权、数据及满高竖栏保持不变。 HR_LAYOUT=employee-review 运行 node scripts/portrait-electron.mjs。scripts/check-employee.mjs 的 checkEmployeeGrid 按实际坐标复验六卡与双向切换。另验换人、汇报和详情返回。 24 profiles · 11 viewport checks · 7e46e89 main 363 tests · 9db583a Windows 377 tests · preview 8 tests · RC2 F305 SHA256 7b2ca861c02a0514d0f00e51af8e1f6af53b9178087db5cb79e392f8767526b4 · Web 582 tests, typecheck and Vite in-memory build passed · Linux production pending

P15 K204 · H089 · F305 · 1.0.102 · 78d28f2 · 画像信息栏拆分员工智能应用七项与组织智能应用三项，右上角可缩放整个人力工作台。 四个页签依次为画像、通用工具、员工智能应用和组织智能应用。按钮固定 110 × 64 布局像素并左排，窄窗可横向滚动。标签找人和人才对比可用，原八个未开放入口仍禁用。比例范围 75% 至 125%，每次调 5 个百分点，默认 100%。仅本机保存 zx-hr-profile.view.zoom。 H089 的提供方、调用权限及关闭取消行为不变。缩放由人力插件本地完成，存储受限仍能当次调整。无新增数据请求或宿主授权，不改变文档格式。 升级时一并迁移 ProfileRibbon、WorkbenchViewport、workbench-zoom.ts 和各页入口，保留滚动坐标换算与禁用态。旧版忽略新比例。 见公共插件 docs/portrait-v2.md 的 1.0.102 条目。

F305 · P15 · K197 K200 K201 · 1.0.101 · 73a19f7 / 70dd9b7 · 组织画像按当前洞察推荐问题。集团比较直属单位，公司比较直属部门，部门分析岗位、能力和投入。 公共插件 plugins/zx-hr-profile/src/organization-review.ts、ProfileQuestions.tsx、ProfileDialogue.tsx 和 OrganizationCanvas.tsx 共用同一份分析。左侧智询和右侧图表、判断与建议联动，支持追问依据、数据表和历史回看。 F305 按分支保留 scripts/zhixun-hr-preview.json 的 1.0.101 固定包。员工画像维持原路径，切换组织隔离会话。H089、H091 权限及数据归属不变，无新增模型、联网、存储或工作台依赖。 tests/org-dialogue.test.mjs、scripts/check-org-dialogue.mjs、check-peers.mjs 和 check-structure.mjs 验证动态问题、三层范围、图表、刻度、追问、回看和返回。 73a19f7 main 363 tests · 70dd9b7 Windows 373 tests · Electron + Windows three scopes · Windows RC2 F305 SHA256 7ac9c574358936ff80f7dc65fc1ca9f97ad01b2653ff551ff7a1eef4465c8d1a · Web / Linux pending

P15 K204 · H089 · F305 · 1.0.100 · 9ec3939 · 人才对比默认一人一栏看图，替代原双人长表。可从标签找人带入或独立选择 2 至 4 人。 固定本人头像和姓名，按列对齐能力雷达图、负荷曲线、技能自评、任职年限和三年考核。共享量尺、月份、评价来源和技能顺序。可切换合并图表、逐项对比与只看差异。 H089 仍由人力插件提供，TalentComparison 按所选编号请求 2 至 4 份同版画像。保持个人范围，加入同部门人员需主动操作。换人或退出时取消，核对失败可重试。未扩权、写回或调用外部模型。 同步迁移 TalentPages、TalentComparison、TalentOverview、talent.ts 和 talent.css。保留同轮次样本限制、缺月断线和无登记提示，不生成综合评分。 见公共插件 docs/portrait-v2.md。其他八项仅保留位置。

F305 · P15 · K197 K200 K201 · 1.0.99 · 2dd767a / ca2daf2 · 七维与问答的身份栏在宽屏左侧铺满可视高度，右侧滚动。概览保留完整横卡。可点任期、技能和月份，按任职看绩效，按同轮比较评价。 公共插件 plugins/zx-hr-profile/src/EmployeeDashboard.tsx 观察画布尺寸，EmployeeCards.tsx 与 employee-dashboard.css 在可用宽度不超过 900px 时采用单行。OrgTopics.tsx、AssessmentReport.tsx 按实际遮挡跳转。EmployeeDepth.tsx、EmployeeWorkReview.tsx 与 employee-depth.ts 读取员工分析。 迁移时保留 runtime/portrait_v2.py 的 v2_employee_context 月度汇总，部门、公司中位数至少五人。H089、H091 和人员范围不变，无跨工作台依赖。F305 验证 scripts/zhixun-hr-preview.json 的 ed-side 等九项标记。 tests/employee-depth.test.mjs 覆盖跨岗、缺月、样本和加权，scripts/check-employee.mjs 核验信息栏和月份。24 名员工 210 次详情检查，四种窗口滚动与测评跳转通过。 Chrome 24 profiles / 7 widths · 2dd767a main 360 tests · ca2daf2 Windows 366 tests · preview 7 tests · RC2 F305 sidebar 653/653 px · SHA256 ada15dedc44b4a1217a0094345753ca14d798828398713455969588c9c0920e3 · Web 582 tests, typecheck and Vite in-memory build passed · Linux production pending

P15 K204 · H089 · F305 · 1.0.98 · 4adefb9 · 智能应用开放标签找人和人才对比。可从人力首页、组织或员工画像、花名册进入。 在当前目录按登记技能、岗位、专业方向、职级和重点工作筛选，支持全部或任一。个人入口先限本人，主动选择后可扩到所在部门。对比可带入或更换两人，并排核对经历、技能、上一年度考核和最近可比月份的工作饱和度。返回保留条件和人选，换范围清除人选。 H089 仍由人力插件提供。TalentPages 只读已有目录，TalentComparison 选齐两人才并行读两份员工画像。按人员编号区分人选，检查姓名、档案号、日期与快照。取消或换人释放请求，失败时重试，未登记项不推断。 升级保留 ProfileRibbon、TalentPages、TalentComparison 和 talent.ts 及样式。独立复验筛选、范围与差异，再校验综合包。不增加模型调用、写入、跨工作台依赖或人员评分。 见公共插件 docs/portrait-v2.md。其他八项仅保留位置。

F305 · P15 · K197 K200 K201 · 1.0.97 · 26eca83 / f1b1c96 · 飞创公司智能产品部组织能力四组八项，联动技能分布和分级标准。组织结构、人员配置、组织能力、工作投入统一蓝青卡片。 公共插件 plugins/zx-hr-profile/src/capability-panels.ts、CapabilityReview.tsx、DepartmentReview.tsx 共用详情与首页提取。knowledge/Standards.jsx 先试算再按会话应用。岗位门槛、关键能力人数和战略目标分开判断，未登记不判短缺，0 关闭人数下限。 F305 的 scripts/zhixun-hr-preview.json 按各分支独立验证 1.0.97。保留原岗位设置和员工测评，无数图运行依赖。宿主 H089、H091 权限、持久化和数据归属不变，恢复推荐后再应用可撤销。 tests/capability-panels.test.mjs、scripts/check-staff.mjs 和 scripts/check-department-charts.mjs 核对八卡、岗位和技能切换、LoRA 微调目标设为 3 人后首页提取和恢复、图文一致及详情返回。 26eca83 main 356 tests · f1b1c96 Windows 358 tests · Electron 4 widths · Windows RC2 F305 SHA256 a243028262000fddec271ee2e134927b82388d375e862f6e62293c279b90a8da · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.96 · 1350927 / f501f97 · 心理健康独立于优势与不足。图上展示人际信任、情绪状态和压力反应。详情保留原量表名称、原分与完整评价，取代 1.0.93 的优劣标签。员工洞察卡和汇报用行为描述区分方向。 公共插件 plugins/zx-hr-profile/src/assessment-language.ts 按报告原等级解释岗位能力与十项个性特质。AssessmentReport.tsx 单列三项心理健康，EmployeeCards.tsx、employee-personality.ts 与 employee-brief.ts 共用行为短语。 升级保留原分、排名、旧版中性偏好及独立运行。心理健康不进入任用、排名或问答，权限及 H089 H091 不变。F305 在 scripts/zhixun-hr-preview.json 固定归档和 ar-health-score 等六项标记。 tests/assessment-report.test.mjs 和 tests/employee-executive.test.mjs 检查分组、同分异档和措辞。scripts/check-employee.mjs 核对洞察卡、折线图和心理健康原文。777 组数据、24 人换人阅读均通过。 Chrome 24 / 7 widths · 1350927 main 354 + 5 · f501f97 Windows 356 + 8 · RC2 F305 SHA256 2d7f2cd2c34549b8bc67dd3268c9361b33f079dc92accdf7ddba5fd576521190 · Web / Linux pending

P15 K202 · P07 K203 · H093 · F305 · 1.0.95 / 0.30.22 · 9c8e3cf · 人力首页和画像的通用工具可生成证券公司人力资源季度报告。Word 模板中心也能独立创建空白副本。 固定宽度的查询、图表、上报入口从左排列，移除画像信息栏的重新生成和汇报。读取当前用户配置的公司季度文件，核验汇总后按空白 Word 写入 172 个字段共 192 处。机构代码和签字留空，不混入画像数据。 Word 的人力资源模板按本机配置提供四页预览。人力端先保存新文件，再经 zx-office:quarterly 传编号，用一次性授权打开。已有未保存内容时可稍后重试。 先核对本机母版和季度文件，再分别验证两个插件，最后验联动。缺少办公插件仍可另存 Word。保留原件，不随包分发业务文件。 详见公共插件 zx-hr-profile/docs/portrait-v2.md 与 zx-office/docs/word/QUARTERLY.md。

F305 · P15 · K197 K200 K201 · 1.0.94 · c78217a / 33db277 · 飞创公司智能产品部按四组查看人员配置八项。只将需要关注的子维度及其图、智询判断和建议提取到洞察首页。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 在智能产品部按在册和专业人员分别汇总。src/StaffReview.tsx、staff-panels.ts、staff-rules.ts 复用八卡，前四项联动岗位。knowledge/StaffSettings.jsx 调整标准后先试算再应用，缺少确认依据不报风险。 沿用会话设置，退出不改库。保留员工测评和既有专业维度，数图无运行依赖，H089 和 H091 无接口、权限或数据归属变更。F305 锁定 scripts/zhixun-hr-preview.json，淘汰旧工作提醒及排名庆祝用语。 tests/organization-insights.test.mjs 和 scripts/check-staff.mjs 覆盖 22 人、20 名专业人员、按岗联动、新人下限 65% 和授权 2 人引发两项关注、首页图文一致及恢复推荐值。 352 tests passed · Electron 4 widths · Windows RC2 F305 SHA256 8bc2ebb799008ca99f46fd23ba8568ac3ae3d0ce293a534354fd2acb05850063 · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.93 · 1a1da80 / 9b4e4f2 · 员工画像的性格特点按报告前 11 页展示综合评价、典型特征、能力分析、动力类型分析。心理健康可直接定位，偏执、抑郁、焦虑各有分数、等级和完整释义。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 在原测评可见且合成快照匹配时只读本人 E47。src/assessment-report.ts 与 E45、E46 核对后，src/AssessmentReport.tsx 显示 17 项释义、典型表现和建议、六项价值观及前三项激励建议。按常驻信息卡下方可见高度定位到整组或选中分项。 升级保留六卡与工作台独立运行。缺明细时沿用原视图。心理健康不用于任用、比较或对话。权限及 H089 H091 不变。F305 由 scripts/zhixun-hr-preview.json 锁定插件摘要及 ar-report。 tests/assessment-report.test.mjs 检查数据错配。scripts/check-employee.mjs 核对四章、三项心理健康、价值观和建议。实测 777 组合成数据、4 种宽度下 68 次定位及 Windows 候选与菜单入口。 Chrome 24 profiles / 7 widths · 352 + 8 passed · Windows RC2 F305 SHA256 31a18f5025ae41c990fddc581b1c356e88ad8cb8f81f60c06c32271f42ffface · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.91 · 2215bc4 / 411dcaf · 员工洞察与汇报默认两列三行。六卡标题只显示维度名，图上保留年份。底部仅在左下加粗显示判断或年限，去掉右下小字。 公共插件 plugins/zx-hr-profile/src/EmployeeCards.tsx 与 EmployeeVisuals.tsx 保留图标和详情入口。employee-dashboard.css 将 ec-foot 摘要加大 2 px、字重 650。宽屏可选三列，汇报与返回时默认两列，宽度不超过 850 px 时单列。 升级保留绩效图各年原岗提示、详情和独立运行。数据、权限、H089 H091 不变。F305 在 scripts/zhixun-hr-preview.json 固定插件摘要与 ex-cards、ec-head、ec-foot。 scripts/check-employee.mjs 核对完整标题、图上年度、左下判断字号与位置、无右下说明。Windows 菜单验收覆盖换人、两列三行、宽屏切换、汇报和详情。 Chrome 24 × 7 · 350 + 8 passed · Windows RC2 F305 SHA256 ef7c218bf7f6aa0e98ea604178198a994de5b0d64180db7ab41e1e4067491349 · Web / Linux pending

P15 · K197 K200 K201 · 1.0.89 · a140354 + 6083b53 / 392899a · 组织画像先列问题再给图和建议，页尾可追问。界面去除样本标记。 公共插件 plugins/zx-hr-profile/src/department-report.ts 令六条能力差距合计一项。src/OrgDashboard.tsx 移除综合横条，重点排名和异常值加粗标红。src/ProfileQuestions.tsx 按当前画像发起本地问答，汇报隐藏。runtime/portrait_v2.py 仅对指定样本的 E61 和 E62 做会话调整，11 月 126.53%，年均 119.95%。 组织、员工、知识库和对话保留日期与缺项提示。runtime/profile_metrics.py 移除旧版工时标记人数字段。继承员工卡布局。独立升级，无新增依赖、模型或数据写入，底座、H089 H091 及 F305 预装不变。 tests/portrait-label.test.mjs 检查构建文案。scripts/check-structure.mjs、check-peers.mjs、check-knowledge-entry.mjs、check-employee.mjs 实测顺序、追问、组织范围和试算。350 项通过，Windows 独立 Electron 通过，整机及生产 Web 待验。

F305 · P15 · K197 K200 K201 · 1.0.86 · e24d8b0 / 4629ced · 员工洞察和汇报把从业年限、司龄从关键历练标题移到时间线左下方，和成就信息的底部标签对齐。 公共插件 plugins/zx-hr-profile/src/EmployeeCards.tsx 在 EmployeeLeadership 的 Experience 后用 ec-foot 渲染年限，复用蓝色标签和整卡跳转。 保留年限计算、缺项省略、独立运行与权限。H089 H091 接口及数据未变。F305 在 scripts/zhixun-hr-preview.json 固定插件摘要并核对 ec-path 和 ec-foot。 scripts/check-employee.mjs 检查标题与年限坐标。Windows 菜单核对双列、三列、汇报、换人和点击年限进入详情。 Chrome 24 · 350 passed · Windows RC2 F305 SHA256 b62ec356451f953156bf841aee26ed5fdd713f76a880a628be7d5a6ec1674b38 · Web / Linux pending

P15 · K197 K200 K201 · 1.0.88 · 065360a / d8b941b · 智能产品部饱和度按集团最高的 10% 重点关注，按持续时间分析压力。 公共插件 plugins/zx-hr-profile/src/department-report.ts 的 workload 按各月部门数向上取整，临界并列纳入，连续 3 个月判为持续高位。缺月中断。超过 110% 独立触发且同月只计一次。src/DepartmentReview.tsx 复用分析，src/knowledge/Standards.jsx 支持比例和持续月份试算。 替代固定前 3 名和跃升措辞。独立插件更新，不改原库、底座权限、H089 H091 或 F305 预装版本。 tests/organization-insights.test.mjs、scripts/check-department-charts.mjs 和 scripts/check-knowledge-entry.mjs 核查分界、缺月、首页与详情、知识库。独立 Electron 与 350 项测试通过。整机和生产 Web 待验。

P15 · K197 K200 · 1.0.87 · 57cfea7 / 4b28b6f · 组织画像首排仅人员队伍和运行情况显示提醒。 公共插件 plugins/zx-hr-profile/src/WorkPriorities.tsx 的 PriorityCard 保留方向、近期工作、分类占比和年度明细，移除底部提问。src/OrgDashboard.tsx 和 src/PeerBoard.tsx 同步去除第三卡提示。标题继续定位下方重点工作分析和证据。 独立插件升级时继承。未更改知识库、数据权限、底座、H089 H091 或 F305 预装配置。 tests/work-priorities.test.mjs、scripts/check-structure.mjs 和 scripts/check-peers.mjs 核查第三卡无提醒，前两卡提醒与明细跳转保留。54 项测试与 Windows 独立 Electron 验证通过，综合包及生产 Web 待验。

P15 · F305 K197 K200 K201 · 1.0.85 · 0c02577 / e620abb · 运行卡显示当月和年均饱和度、与集团均值的差距及集团饱和度排名。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 的 v2_recent_run 按统计月组织归属对有有效工时的集团部门排名，年均按年初至当月累计核实工时与可用工时之比计算。src/OrgDashboard.tsx 的 Saturation 标注百分点。src/department-report.ts 区分本月跃升和持续高位，src/knowledge/Standards.jsx 默认前 3 名提醒、连续 3 个月判断持续，缺月不推断。 scripts/zhixun-hr-preview.json 将 F305 独立综合候选输入更新为 e620abb 的 1.0.85 包 7bc79108d7ea。保留员工画像更新及独立安装，H089 H091、底座权限和默认快捷方式不变。 tests/organization-insights.test.mjs、scripts/check-department-charts.mjs 核对筛选、连续性、箭头与首页详情一致。350 项通过，独立 Electron 四种宽度通过。Windows RC2 综合候选包 fcdbbfe15beb 通过包内摘要及智能产品部排名、详情回跳验收。 生产 Web 待验。

F305 · P15 · K197 K199 K200 K201 · H089 H091 · 1.0.84 · 76dd903 / 80a4a4e · 员工常驻卡左置竖版职业照，右列基本资料和任职信息。完整档案放大照片。六卡中工作投入逐月标值，登记技能按熟练度排成可筛选的词云。 公共插件 plugins/zx-hr-profile 的 src/EmployeeCards.tsx、EmployeeFile.tsx 显示两种档案。runtime/portrait_v2.py 仅为指定演示库的智能产品部 24 人匹配合成照。src/EmployeeVisuals.tsx 保留缺月空档，实测字宽避让。 F305 通过 scripts/zhixun-hr-preview.json 锁定包、视图和文件摘要。先核验独立包，再用 Windows 候选及默认菜单验证。保留七维、独立运行、H089 H091 权限、名册隔离和预览数据。 tests/employee-visuals.test.mjs 验证月份、布局和演示范围。scripts/check-employee.mjs 验证身份、趋势、技能、档案和问答。Windows 核对八个预装版本、文档入口、两种启动偏好和退出清理。 Chrome 24 × 7 · 6 + 20 prompts · Electron · 347 passed · Windows RC2 F305 SHA256 4c2673d46882cede6e1eeaf90693678b9e674e53dd54dd304808fc4ecec2c0e5 · Web / Linux pending

P15 · K197 K200 K201 · 0df590c · 智能产品部首页与四维先显示摘要，正常项保留图表，只有关注项显示智询分析和建议。 公共插件 plugins/zx-hr-profile/src/department-report.ts 的 summaries 读取已应用的部门标签、重点工作和专业维度计数。src/DepartmentReview.tsx 的 BriefCard 位于标题下。src/StructureReview.tsx 按 warning 控制分析，正常项保留图表和事实。 沿用 P15 四维顺序、会话标准与名册权限。独立升级，不改底座、H089 H091 或 F305。 tests/organization-insights.test.mjs 和 scripts/check-structure.mjs、scripts/check-department-charts.mjs 核对定位变化、五张摘要、正常项无建议、首页与详情一致。54 项回归及独立 Electron 验证通过，整机和生产 Web 待验。

P15 · K197 K200 K201 · a523beb · 智能产品部三卡后仅提取当期关注图文，第四维更名为工作投入。 公共插件 plugins/zx-hr-profile/src/department-report.ts 用 departmentReport 汇总结构四项及其余三维各八项。src/DepartmentReview.tsx 复用详情，按同岗证据给出综合建议。src/knowledge/Standards.jsx 的标准在本次会话应用。runtime/portrait_v2.py 的 v2_attendance_day 仅在指定演示快照整天无明细时构造 12 月 28 日考勤，按 20 人现场、1 人休假、1 人出差展示智能产品部。 保留旧键及其他组织路径，原库只读，关怀名单汇报隐名。独立插件升级，底座、H089 H091 及 F305 装配不变。 tests/organization-insights.test.mjs 与 scripts/check-department-charts.mjs、scripts/check-knowledge-entry.mjs 检查月末 35 个同班制部门、规则、三卡和图文一致性。54 项回归和独立 Electron 验证通过。整机与生产 Web 待验。

P15 · K197 K199 K200 K201 · H089 H091 · 1.0.83 · 39b4215 / 0f4f9b8 · 员工基本信息常驻顶部，履历、绩效、投入、技能、性格和敬业度六卡直达详情。卡下问题打开员工对话并更新分析。 公共插件 plugins/zx-hr-profile 的 src/EmployeeCards.tsx 默认两列，宽屏可选三列。src/EmployeeFile.tsx 展示完整档案。runtime/portrait_v2.py 的 v2_leader_employee 提供 file 和 cards，src/ProfileDialogue.tsx 按员工隔离问题与等待状态。 保持七维编号、独立运行、H089 H091 权限和名册隔离。测评同版比较，敬业度按 360 与领导评价各半演示。补充库缺失降级，少于五人不排名。底座和 F305 预装不变。 tests/employee-file.test.mjs、tests/employee-cards.test.mjs 验证档案、月份和技能。scripts/check-employee.mjs 核对六卡、详情与汇报。 Chrome 24 × 7 · 6 + 20 prompts · Electron · 345 passed · F305 / Web pending

P15 · K197 K199 K200 K201 · H089 H091 · 1.0.82 · d1504b1 / 4adbc22 · 员工画像收起事务记录，按任职阶段展示专业经历。首页突出绩效持续性，成就信息展示同年分布与独立潜力九宫格。 公共插件 plugins/zx-hr-profile 的 runtime/portrait_v2.py 在 v2_leader_employee 返回 employeeContext.performance。src/employee-performance.ts 要求同标准三年优秀才标持续高绩效。src/EmployeePerformance.tsx 与 src/employee-review.ts 共用原岗、跨岗及现岗判断。 保持独立安装、H089 H091 查询权限和资料名册隔离。只读 E53，E56 演示盘点可选，缺任一轴不定位。未改底座、F305 预装或宿主协议。 tests/employee-performance.test.mjs 验证断年和跨岗，tests/product-employee-scenarios.test.mjs 验证全组 22 人、20 个问题与任务明细隔离。 Chrome 24 × 7 · Electron · 338 passed · F305 / Web pending

P15 · K197 K200 K201 · 99b638b · 部门洞察一图对应关注点，关怀名单按需展开。 公共插件 plugins/zx-hr-profile/src/StructureReview.tsx、ProfessionalReview.tsx 和 OrgSections.tsx 将职级差距归入结构，分岗显示新老搭配、关键技能和工时参照。runtime/portrait_v2.py 只读投影智能应用岗及智能应用开发。skill-coverage.ts 在高级人员登记齐全时判断精通覆盖。集团同班制部门排名和当月集团均值分列，持续三个月超过 110% 的名单只在部门按需显示。 沿用 P15 独立安装，保留原库和详情入口。底座、H089 H091 接口、权限和 F305 预装不变。 插件 99b638b 在 Windows 独立 Electron 用 scripts/check-department-charts.mjs、check-knowledge-entry.mjs、check-peers.mjs 核对四图、标准、汇报隐名及直属范围。52 项回归通过。综合包和生产待验收。

P15 · K197 K200 · 1.0.81 · 55b2df8 / 307b4f8 · 员工和组织画像的顶部智询洞察恢复蓝色双星，智询对话按钮及正文洞察沿用智询 Logo。 公共插件 plugins/zx-hr-profile/src/ProfileRibbon.tsx 的首维使用 Charts.tsx 的 sparkle，正文保留 InsightLogo.tsx。 沿用原导航权限和独立安装方式。仅调整插件内图形，底座、宿主接口、F305 预装及数据不变。 tests/workbench.test.mjs 对照双入口与汇报状态，tests/organization-navigation.test.mjs 核对正文。 Chrome · Electron · 334 passed · 1 skipped · F305 / Web pending

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.80 · 8c3f055 / ecae25c · 员工首页先看成长轨迹、原岗绩效、用人判断、技能、性格测评和工作投入，再看部门和公司对比。七维按需展开。 公共插件 plugins/zx-hr-profile/src/EmployeeLeadership.tsx 和 employee-brief.ts 使用 runtime/portrait_v2.py 的 v2_employee_context。E32 同技能登记及 E34 同轮同事评价分开，少于 5 人只给人数。E45 取报告等级，E61 和 E63 汇总饱和度、休假、出差。 沿用 P15 单独安装与 H089 H091 只读查询、重试及释放。仅合成人员使用独立演示结果。缺失时保留旧量表中性描述，不生成正负标签。无新开关、权限或底座修改。未替换 F305 默认预装。 tests/employee-executive.test.mjs 逐人检查比较、原始分组及无考勤，tests/verify-personality.py 排除 337 名受保护人员，scripts/check-employee.mjs 检查七维、追问和切人。 P15 1.0.80 · Chrome 23 × 7 · 20 prompts · Windows Electron · F305 / Web pending

P15 · K197 K200 · 428ba83 · 组织洞察底部重点工作先显示判断和建议，查看证据展开清单。 公共插件 plugins/zx-hr-profile/src/OrgSections.tsx 用 work-priorities.ts 的 workFinding 区分按时有条件通过与未按期，结合共享技能研判。WorkPriorities.tsx 的 WorkProof 和 PeerBoard.tsx 按需展开部门事项或直属组织证据，收起时清除技能筛选。 插件开发源码 428ba83，沿用只读数据和会话计划，独立运行。未调整底座、F305 预装或 H089 H091 接口。 tests/work-priorities.test.mjs 与 scripts/check-work.mjs、check-peers.mjs 验证判断顺序、收起重开、知识库联动及直属下钻。20 项测试及 Windows 独立 Electron 通过。整机与生产待验。

P15 · F305 K197 K199 K200 K201 · 1.0.78 · d08ac36 / e1b3c39 · 部门智询洞察首页四个维度均展示图表、分析、建议和维度详情。 公共插件 plugins/zx-hr-profile/src/StructureReview.tsx 在岗位树中区分核编、在册及在岗，分组柱和堆叠条对照部门目标与岗位梯队。ProfessionalReview.tsx 按技能联动判断，OrgSections.tsx 呈现半年工时与同月岗位负荷，FocusBoard.tsx 沿用无部门标准时的已有证据。 F305 的 scripts/zhixun-hr-preview.json 从 122 项升级为 126 项标识，固定 1.0.78 d08ac36（插件 main e1b3c39）。P15 独立运行，沿用只读数据，未调整底座开关、权限或 H089 与 H091 接口。 scripts/check-structure.mjs 调用 scripts/check-department-charts.mjs 核对首页四图、图下智询标识与分析建议、切换技能、详情往返和汇报。Windows RC2 integrated-3tVv8T 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.78。332 项插件测试通过，独立窗口深浅主题与名册回归通过。SHA256 68f01cf71a1cb70bfb43fabf47c0715c0115a2f895a97038c5fb82870d9d5137。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 · 1.0.77 · 373242c / 1b3f9e3 · 直属组织三卡补齐分类关注、工时参照、条件验收和知识库联动。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 将有条件通过与未按期分开。src/peer-insights.ts 按组织去重、按有效工时加权。PeerBoard.tsx 三行分别跳至结构、配置、能力。ProfileDialogue.tsx 共用判断，WorkPriorities.tsx 仅同步已应用的本年度部门事项。 F305 的 scripts/zhixun-hr-preview.json 固定 1.0.77 373242c（插件 main 1b3f9e3）及 122 项标识。数据库只读，工作计划按单位、部门和年度限定在会话内。P15 独立运行，不变更底座开关、授权或 H089 H091 调用。 tests/peer-insights.test.mjs、scripts/check-peers.mjs 和 check-work.mjs 验证点击定位、缺报和并列、公司同期、验收条件及知识库隔离恢复。Windows RC2 integrated-yprwiM 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.77。332 项插件测试通过，独立窗口深浅主题与名册回归通过。SHA256 107511c55d7e6b9d6fce23e9a74684e58494501db45bad61d50817691cbc69cc。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 · 1.0.76 · 72c0e42 / e9ffc4b · 集团和飞创画像只比较直属组织，逐级进入下层。 公共插件 plugins/zx-hr-profile/runtime/portrait_v2.py 按统计期汇总直属组织，src/PortraitSession.tsx 校验路径、层级及人数。PeerBoard.tsx、peer-insights.ts、ProfileDialogue.tsx 在三卡、综合判断、四维、重点工作、汇报与追问使用相同范围。缺工时不记零，比较高负荷与交付偏差后分别提出用人建议。 F305 由 scripts/zhixun-hr-preview.json 固定 1.0.76 72c0e42（插件 main e9ffc4b）和 115 项标识。P15 原库只读、独立运行，旧快照兼容。H089 H091 无新增调用，宿主接口、权限和底座开关不变。 tests/peer-insights.test.mjs 与 scripts/check-peers.mjs 核验集团五单位、飞创十七部门、本部二十一部门、跨级追问、智能产品部下钻和逐级返回。Windows RC2 integrated-jRWwNW 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.76。328 项插件测试通过，独立窗口深浅主题与名册回归通过。SHA256 a3f432e50a11fddbbd39181d8daf79074491ececadfb0cb290416b2eb3883180。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.75 · ea9fbe6 / 4a08434 · 组织与员工洞察先说明调配、授权或培养条件。年龄、单次采用和延期都不足以证明缺人或胜任。 公共插件 plugins/zx-hr-profile/src 内 org-reading.ts 与 workload-policy.ts 区分持续及单月负荷，knowledge/notices.mjs 与画像共用判断。focus-reading.ts 先匹配完整岗位，employee-reading.ts 限定授权证据。 F305 继承独立装配及 108 项预装核查。H089/H091 只读权限、失败重试及退出释放沿用原实现。替代 1.0.74 候选，保留 1.0.73 回退包。 知识库试算 scripts/check-knowledge-entry.mjs（32b9430 / bbb123f）核对平均关注线上调后保留持续压力。tests/leadership-decisions.test.mjs、employee-insight.test.mjs 与 knowledge.test.mjs 覆盖错岗、持续负荷及单次采纳。Windows 综合候选和默认菜单已验收，Web 与 Linux 待验。 325 tests · 450 + 1000 scoped checks · Windows RC2 integrated-uZStN3 · SHA256 5dd07c376643d3b139a75bb85285a5ffa474ebd4bb762c0f44a068f66a4d7040

P15 · F305 K197 K199 K200 K201 · 1.0.73 · a5b1882 / 5c830c6 · 重点工作解释对部门用人决策的影响，数字收进判断依据。 公共插件 src/work-priorities.ts 和 WorkPriorities.tsx 区分跨方向、单项、缺少依据与达到参考的情况。筛选技能后重算，收起旧依据。自评和事项数不直接用于增编判断。 F305 继承 1.0.73 a5b1882（插件 main 5c830c6）和 scripts/zhixun-hr-preview.json 102 项标记。沿用人力知识库会话，退出恢复，不改变权限、接口、数据库或独立运行方式。 tests/work-priorities.test.mjs 和 scripts/check-work.mjs 核对训练和监查、调配和培养条件、按需展开依据及知识库联动。Windows RC2 integrated-NvXvOx 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.73。316 项插件测试通过，专项技能筛选和恢复通过。SHA256 58ba3b454096f7bceed18c56efc42092b19110db322689cdb225c625bc8d2ab8。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.72 · 66d8859 · 领导在员工画像追问选人授权、调配、梯队和任职评价，画布按问题重组图表与建议。 公共插件 src/ProfileDialogue.tsx 在答复末尾提供 20 题。employee-review.ts 只读本人授权快照，EmployeeDashboard.tsx 重排相关图表。左右同步等待，可追问依据、停止并回看。 tests/employee-insight.test.mjs 与 scripts/check-employee-dialogue.mjs 核查 20 题、依据对照、停止、回看及换人。HR_VERIFY_DIALOGUE=1 复验。314 项测试、50 人 1,000 组问答和五档窗口通过。综合包员工画布通过，生产待验。

P15 · F305 K197 K199 K200 K201 · ab9cb74 / dc0983e · 人力在组织能力按岗位查看技能对应的重点工作。 公共插件 src/knowledge/Standards.jsx 和 WorkPlanEditor.tsx 以当前岗位技能对照部门本期工作，同名技能关联的事项去重。未匹配的技能单列。输入后可单击新增或应用，候选用“选技能”显式展开。 F305 综合包继承 ab9cb74（插件 main dc0983e）。独立运行，关闭编辑丢弃草稿，退出工作台释放试算，不写 DuckDB。未改宿主接口、权限及任职评定。 scripts/check-work.mjs 复现失焦导致新增失效。独立 Electron 验证单击新增和应用，演示新增至 6 个方向、14 项工作，算法岗模型评测涉及 5 项。切部门、取消、删除和恢复通过。Windows 综合包已验，Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 4beb885 / 73de534 · 综合预览 1.0.72 已验收。 综合洞察先判断用人结构和增编依据。试接产品线、排期及按交付结果增编的旧建议停用。 公共插件 plugins/zx-hr-profile/src/OrgDashboard.tsx 与 focus-reading.ts 共用 org-reading.ts 的 diagnose。应用岗职级差额仅在任职评估通过后测算，review-evidence.ts 将单项投入留在工时分析，knowledge/notices.mjs 以专业评定指导培养。 F305 综合预览沿用 P15 独立装配，后续版本继承插件 4beb885。H089 和 H091 继续只读授权部门汇总。无新增开关、权限、接口或写入，原失败重试及会话释放不变。 tests/department-decisions.test.mjs 和 tests/organization-review.test.mjs 验证职级与增编分开、异常优先及追问。scripts/check-structure.mjs 检查满编、中级下限、负荷和 20% 到 25% 的条件测算，拒绝试做及排期建议。 314 tests · Electron 1440 / 1240 / 940 / 768 · Windows standalone · Web pending · Windows 综合预览 1.0.72 · 66d8859 / 22671bf · integrated-ctPTG6。候选与默认菜单 1 验证 92 项预装标识及 3 项人力判断，覆盖综合洞察、询问增编、职级测算、知识库、重点工作与员工画布。候选另验办公、启动偏好及禁装项。生产 Web 待验。 SHA-256 945c7f946b281c0ca31759084cd995fae93f375f8eaeda14e0e6f0873df2f8dd

P15 · F305 K197 K199 K200 K201 · 1.0.71 · 5828f4e / b3a612c · 部门重点工作从长期方向追到近期事项、阶段目标及所需技能。 1.0.71 · OrgDashboard.tsx、WorkPriorities.tsx 第三卡直达末节分组表。work-priorities.ts 按工作所需技能对照岗位记录，自评仅作验证线索。WorkPlanEditor.tsx 在知识管理按部门配置。 F305 继承 5828f4e（插件 main b3a612c） 和 scripts/zhixun-hr-preview.json 的 84 项标记。工作台会话内按单位、部门和年度隔离，支持恢复原方案。无方案沿用交付记录。未增独立维度、宿主接口、权限或跨插件依赖，不写 DuckDB。 check-work.mjs、check-knowledge-entry.mjs 核对卡片定位、分组、技能筛选、修改回显、恢复及部门隔离。Windows RC2 integrated-5cYY0M 核实两种启动选项、候选及默认菜单 1 的 8 项预装和 1.0.71。智能产品部 5 个长期方向、13 项近期工作、4 项模型评测关联及恢复通过。SHA256 991772225a797ff182b2701aecaa5a7d94b6a5957cd53666629569e8f6030451。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.70 · acf5f8e · 人力知识库按组织结构、人员配置、组织能力和运行情况试算。年龄标签不增加风险，缺勤数据不完整时显示缺失。 1.0.70 · plugins/zx-hr-profile/src/knowledge/Standards.jsx、TrialResults.jsx 复用 config.mjs 和 notices.mjs 的部门试算。技能标准变动后按登记分档重算，不沿用旧的关联人数。 公共插件 main 290b546 及验收脚本 12ffb47 先行，scripts/zhixun-hr-preview.json 锁定 acf5f8e。F305 继承综合装配。H089 和 H091 的授权范围、失败重试、部门隔离和退出清除保持不变。无新接口、开关、依赖或写入。 tests/knowledge.test.mjs 与 scripts/check-knowledge-entry.mjs 验证年龄边界、调标重算、17 个部门、日月口径和恢复。309 项插件测试通过。候选和菜单 1 核验知识库、三维及员工入口，候选另验启动和办公。生产 Web 待验。 1.0.70 · integrated-3NfYhF · SHA-256 0abfadb9647b35fcb6395a4d65fb23183ea612293f18b0dba24bdeb589b5ce4e

P15 · F305 K197 K199 K200 H089 H091 · 1.0.69 · 5b105cf · 员工五因素模拟自评与他人反馈分列，按共同交付和人才培养实绩讨论授权。 EmployeePersonality.tsx 展示雷达、分组评价和主管观察。employee-personality.ts 按同轮行为解释分歧，下级和同事各至少三人。runtime/portrait_v2.py 的 v2_demo_factors 仅为获准单人读取 E44。 verify-personality.py、employee-insight.test.mjs、check-employee.mjs 验证 777 组合成测评、337 名册隔离、五档窗口、反馈分歧、汇报和换人。 Windows RC2 候选及默认菜单 1 均通过，68 个界面标记和 21 项技能文件已查。Web 与 Linux 生产待验。 1.0.69 · integrated-Hqd774 · SHA-256 7f6b3ea6cd94f3f1c011452d9ed32776d5e651692e5bf0c16558742d2b4b60f2

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.68 · aa22f97 · 三卡直达全宽洞察。运行卡四项数据可进入工时详情。职级调整按人员配置评价。 OrgDashboard.tsx 和 org-insights.css 提升运行数据区的点击层级。Standards.jsx 对齐试算状态。年度事项与当月验收分列。 公共插件 main fe1f3d6 先行，scripts/zhixun-hr-preview.json 固定 1.0.68。scripts/package-windows-preview.mjs 拒绝旧的重复导航。权限、接口及离线数据不变。 check-structure.mjs 实点四项，package-windows-preview.spec.ts 检查旧导航和归档。候选及菜单 1 复验画像、职级试算、技能与工时，候选另验文档和重启。生产 Web 待验。 1.0.68 · integrated-QyVsdA · SHA-256 b43e115c547a8f3aba2775ac18dd58476f11644f04c89c517217ec6457ea2713

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.66 · fdd8999 · 人员配置接收专业职级，组织能力区分自评与评定，运行情况分开展示当日出勤和已核月份负荷。 1.0.66 · plugins/zx-hr-profile/src/OrgDashboard.tsx 运行卡去掉折线。ProfessionalReview.tsx、StructureReview.tsx、review-evidence.ts 与 knowledge/notices.mjs 计算提醒及试算。runtime/portrait_v2.py 仅在授权范围汇总，1.0.66 数据不全显示待核，1.0.68 显示横线及当日记录不全。 公共插件先合入 main 6ce3962。后续综合版通过 scripts/zhixun-hr-preview.json 继承源码、归档和十项页面检查。F305 复用综合预装。H089 和 H091 复用画像查询和授权边界，新增可选 review、run.day，失败可重试，无新开关、外部服务或持久化。 organization-review.test.mjs、knowledge.test.mjs、check-structure.mjs 验证职级归属、当日空值与图表联动。独立窗口四档宽度和深浅主题，17 个部门。综合候选核对三卡、试算和能力，运行数据区被标题遮挡，1.0.66 不切默认。回归 98e7fee 在知识库试算切换人员配置后再验三档图。1.0.68 · aa22f97 继承修复，27987ec 独立窗口实点四个数据区与两条入口并核对返回。303 项通过。整机结果另记。生产 Web 待验。 1.0.66 · integrated-HePdLY · SHA-256 d6dfcc5e196578e0b42da1a4feaf65ad52e1b0f15626084b2b005510e9a35acd

P15 · F305 K197 K200 · 1.0.65 · 2da0d57 · 从同岗登记、现岗履职和历年绩效判断内部人选、培养方向与跨部门调配条件。 1.0.65 · plugins/zx-hr-profile/src/EmployeeDashboard.tsx 展示三卡、综合洞察、七维和汇报。employee-reading.ts 为追问复用同一判断。runtime/portrait_v2.py 区分现岗验收与原岗绩效。基本名册沿用独立编号，不拼接合成评价。 共享插件 2da0d57 先合入 main 0aa0953，F305 经 scripts/zhixun-hr-preview.json 固定版本及摘要。数图无需安装。H089、H091 和宿主接口清单不变，仍为只读本机范围，无新增权限、模型调用或写回。 employee-insight.test.mjs 和 check-employee.mjs 核对登记缺项、任职阶段、雷达、追问及换人。Windows 独立 Electron 五档宽度、1114 名员工和 63 个组织范围只读遍历、7 项入口测试通过。综合预览单独验收。Web 与 Linux 生产待验。

P15 · F305 K197 K200 · 1.0.64 · e84f0f9 · 组织洞察按管理层级分析人员结构、持续压力和交付情况，分开说明判断及建议。 1.0.64 · department-decisions.ts 根据授权岗位汇总和职级标准试算符合容差与岗位下限的最少转级人数。StructureReview.tsx、org-reading.ts 和 focus-reading.ts 分别展示部门建议、跨指标判断及同口径追问。 F305 继承共享插件 e84f0f9 和 scripts/zhixun-hr-preview.json。独立本地计算，无外送、人员审批或写库，缺失条件时不推算转级。宿主契约不变。 department-decisions.test.mjs 和 check-structure.mjs 区分达标、精确目标和未满足条件。Windows RC2 integrated-NbqkWD 验证启动两选项，综合候选与默认菜单 1 核实 8 项预装，智能产品部试算 11/5/4 和追问。SHA256 b1ded645e3714afa5ddc0665ce58ba20b42e324e6ec72f2c177488ad26f7b970。Web 与 Linux 生产待验。

P15 · F305 K197 K200 · 1.0.63 · 42b6145 · 智询洞察复用本机智询标识，图下的标题与整段分析垂直居中。 1.0.63 · ProfileRibbon.tsx 和结构页 StructureReview.tsx 使用 InsightLogo.tsx 及 brand.png。structure-review.css 按整段内容居中，保留专业维度图标、返回与重新生成操作。 继承共享插件 42b6145 与 scripts/zhixun-hr-preview.json，F305 继续使用综合预览。数据与宿主契约不变。 check-structure.mjs 检查四张结构卡在四档窗口的中心偏差不超过 1 像素。Windows RC2 integrated-va1U1z 完整重启验证两种启动选项，候选与默认菜单 1 核实 8 项预装、组织与员工入口、四个洞察框，保留本地数据。程序 SHA256 4fd76e35c682570074ff72b34b8d589f61a589c3263a2f3b2bb674ce911af013。Web 及 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.62 · 39457b1 · 人力知识库的知识管理支持按标签配置部门和岗位。选择部门定位、核对岗位与人员、试算确认，原标签维护在标签规则中。knowledge.test.mjs 检查分档与缺口。check-knowledge-entry.mjs 检查切换模板、核对岗位、JD 解析、部门隔离和应用撤回。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.62-rc.1 · c2343c0 · 部门组织结构分析从信息栏和洞察详情进入。智询结论放在各卡片下方，正常项也说明依据。 1.0.62-rc.1 · PortraitSession.tsx 与 StructureReview.tsx 复用 structure-review.ts 判断。portrait_v2.py 在授权部门内汇总岗位、在岗和专业职级。管理上限首档 30 人 2 名，之后每 15 人加 1 名。职级归组织结构。飞创 17 个部门的 O30 采用知识库目标，智能产品部初中高 50/30/20。取消双来源选择，浅底分层显示目标与实际。 同步共享插件和 scripts/zhixun-hr-preview.json。F305 用该提交的隔离构建包。H089、H091 保留只读授权、释放和异常处理。Python 与 bridge.mjs 增加 ce7cb0ef 快照许可，保留旧摘要。缺部门汇总时保留原入口。 check-structure.mjs 验证双入口、单一目标、两种主题和四种宽度。Windows RC2 integrated-iAqfEH 与默认菜单 1 核对 8 项预装及智能产品部初中高 10/6/4 对 12/4/4。程序 SHA256 e460c1a49d7a89f35d6bec8decc8b4e6d878fbe4460dc7427741affe0b371039。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.60 · 2a3f847 · 人力知识库沿用原 AI 分析引擎，首页点击后直接显示标签总览。数据源管理更名为语料管理。check-knowledge-entry.mjs 检查首页直达 36 个标签、五个模块、语料查询及返回。tag-demo-check.mjs 验证发布、任务和结果。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.59 · ac2bce6 · 人力画像欢迎页的组织选择区默认展示组织结构图，仍可切换左侧导航并搜索单位和部门。workbench.test.mjs 与 check-local-book.mjs 在点击前核对结构图选中和全部单位，再验证左侧导航往返。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.58 · e5663a0 · 飞创、飞泰、研究中心和行政服务公司的花名册与员工页头共用男女两款默认头像。集团本部仍按页读取照片。organization-insights.test.mjs、check-local-book.mjs 和 package-windows-preview.spec.ts 覆盖 777 名员工、337 张本部照片与包内头像标识。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.57 · beaec5a · 员工花名册沿用工作台主题与原表格，姓名可点开查看。左侧按集团、单位、部门浏览，移除搜索和筛选项。源码升级不再拦截已验收的桌面预览。preview-hr.spec.ts 核对开发版本漂移可启动、错误数据目录拒绝，package-windows-preview.spec.ts 核对入口版本，check-local-book.mjs 校验目录、本部照片与人员归属。集团 57 个部门、1,114 人，飞泰 8 个部门、165 人。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.55 · be8564a · Windows 综合预览与独立入口共用共享插件 data/engine。默认启动核对数据库文件、源码、预装清单、包内版本及客户端与服务端摘要。preview-entry.spec.ts、preview-hr.spec.ts 和 package-windows-preview.spec.ts 验证旧库、版本及摘要偏差。飞创 435 人，智能产品部在册 22、在岗 21。

P15 · K197 K199 K200 H089 H091 · 1.0.55 · be8564a · 飞创按 O30 计划与 E21 主岗职务核对管理职数，产假占编不在岗。专业档位剔除正副职，按在册、在岗分母分别核对。花名册可筛现岗技能和轮岗经历，E37 可溯源至学习、外部经历和历任主岗。新设部门不作同比。 本轮由公共插件承接 144b5d1 的队伍卡，使用配套 staffing 模块。按部门在册每 20 人一档计算可设上限，计划缺口不与空编合计。智能产品部正副各一，按计划配齐，专业在册高、中、初三档为 4、4、12，实际在岗为 4、4、11。18 人从数据产品部轮入。保留四个专业页的暂停状态。个人薪酬福利保持缺失。

plugins/zx-hr-profile/runtime/portrait_v2.py · v2_staffing / v2_skill_history · src/StaffingEvidence.tsx · src/staffing.ts · src/PortraitSession.tsx · src/LocalRoster.tsx · 继承本机名册授权和完整摘要校验。无 O30 不给参考值，无 E37 不开技能阶段。只读会话结束即释放，校验失败拒读。

be8564a · Windows 独立版通过类型检查、284 项测试、62 个组织和 1,114 份员工画像只读核对、浅深主题及原月报兼容。飞创 435 人在册、434 人在岗，副职计划 30 名、实配 28 名。智能产品部核编与在册各 22 人、实际在岗 21 人。未变更默认综合预览。Web 与生产未验收。 配套 RC2 b2efddf29。仅独立工作台与授权本机库。底座开关、宿主权限、工作台装配、综合预装与生产接口均无变化。软件包不含名册、照片和数据库。

HR_VERIFY_SKILLS=1 · npm.cmd test · tests/verify-local-book.py · scripts/check-local-book.mjs · zx-hr-profile-1.0.55.tgz · SHA-256 3c84da136ff73bdae04aae4bc6f357e4486b544ec0cdd71885a47302ae74adc2

be8564a · RC2 目录、台账、6 个目录测试与 4 组双语校验通过。旧检出对照在综合预览摘要及编号上限 F315 / F317、K199 / K201 处失败。仅更新 RC2 的 P15，保留其他变更。

P15 · K197 K199 K200 H089 H091 · 144b5d1 · 插件预览按直属单位、部门、岗位逐层展示人员队伍、运行情况、重点工作和综合洞察。队伍固定两行，按可用编制看空岗和缺超、按职级或年龄看配置。月度流动单列。专业四维保留入口，暂不呈现旧内容。 绿点仍显示具体情况。黄点指出无人到岗、缺超、职级分布或年龄提醒，点任一行定位对应证据。不能由岗位人数推断复核职责。

src/OrgDashboard.tsx TeamRow、src/org-reading.ts diagnose 和 staffingSignal、src/focus-reading.ts organizationReply。 保持独立运行，仅消费已获授权的当前汇总，不新增跨工作台依赖、权限或生命周期。

离线快照与内存样本。280 项通过，2 项库测试跳过。单独 Electron 和 Chrome 验证两行跳转，5 个场景各 10 种宽度。未切换 F305 默认预览，未验实时库、Web 或 Linux。 `node --test tests/insight-level.test.mjs tests/organization-navigation.test.mjs tests/focus-reading.test.mjs` · `scripts/profile-focus-check.mjs`

P15 · F305 K197 K199 K200 H089 H091 · 1.0.53 · [Windows RC2](portrait-pack.zh.md)

P15 · 1.0.53 · 57249d6 · F305 K197 K199 K200 H089 H091。Windows RC2 默认开发预览先看组织结构与人员配置。左选飞创公司仅切换右侧部门。智能产品部按年比较核编、在岗和规划，核查岗位职责、队伍构成与接续。组织其他维度暂隐。大图标智询打开当前画像对话，加载显示智能生成中。

智能产品部默认看 2027 年，年度切换只改变目标。核编 20、在岗 20，2026 至 2028 年目标依次为 20、40、50。评测从 2 到 10 的相对增幅最大，应用从 10 到 20 的人数增量最大。先复核职责和带教分工。入职年限、年龄、性别、党员分布只提供群体证据，不能单凭占比认定问题。切换人员分析角度后进入详情保留选择。

插件 57249d6 含合成月报 272 项、独立 Electron 与 15 种宽度通过。综合候选 integrated-ppN5Kk 与默认菜单 1 摘要一致 03a8b44ed085f748366943f695bc434f1de81037fd727a598685eff32b22eba8。核对 7 家单位、飞创 16 个部门、4 类岗位、3 年目标、4 种人员分组、智询、员工七维与退出释放。Web 和 Linux 待验，未发布。

P15 · 1.0.54 · 5f6c062 · K197 K199 K200 H089 H091

P15 · 1.0.54 · 5f6c062 · Windows 独立入口按年度查看岗位、编制与休假汇总。 飞创公司 11 月末 433 人，12 月新增 2 人。组织结构核对年度建设与增编，人员配置核对管理分工、职级、入职和实际可到岗。员工七维沿用既有授权。 沿用 57249d6 双维入口。旧月报继续隔离，禁止名册随包。

定位 · HR_VERIFY_ANNUAL=1，tests/verify-local-book.py 和 scripts/check-annual-book.mjs。275 项测试、62 个组织、1,114 份员工画像和独立 Electron 入口通过。智能产品部核编与在岗各 22 人，可到岗 21 人。 本机运行 preview-portrait.cmd --smoke，包内 31 项，无业务库、名册及照片。未改底座开关、宿主接口权限或默认预览。 综合预览及 Linux Web 未更新。

P15 · 1.0.49 · 1b33d82 · [Windows RC2](portrait-pack.zh.md)

P15 · 1.0.49 · 1b33d82 · F305 K197 K199 K200 H089 H091。Windows RC2 默认开发预览先看人员队伍、运行情况、重点工作，再读一条综合洞察。左栏定位同页，组织结构、人员配置与组织能力依次左图右文。集团只比较直属单位，单位只比较所属部门，部门按岗位与任务复核。1.0.50 至 1.0.52 的本机花名册和飞创重点工作仍作独立预览。

标题同时显示公司和部门。编制使用率按月末在岗除以核定编制，补员另扣冻结，逐岗分列缺额和超额。与上月、去年同期对比，负荷再与集团对照。结构图直接选择下一级。年龄、性别及党员均为群体分布，单月快照不判定老龄化趋势。只在有依据时提示。

OrgDashboard.tsx、OrgSections.tsx 和 org-reading.ts 使用本地规则。E61 超过 110% 才计高负荷，逐月检查三个月。E63 当月未取消出差至少三次提示轮换。O31 与 E51 核对按期验收，O32、O33 查同一经办的排期冲突。缺历史不补零，分母为零不绘环。追问仍走原智询。

P15 · 1.0.52 · 77cfd35 · K197 K199 K200 H089 H091。本部只保留有照片且无姓名冲突的记录。完整名册先核对冲突组，排除缺照片、测试账号和冲突组全员，按员工编号保留其余原图与资料。独立入口只保留一份本机名册，飞创及其他单位不变。

1.0.52 Windows 独立预览通过类型检查、268 项测试和 Electron 验收。逐页解码 337 张照片，核对 1,081 人、62 个组织，34 个已排除编号无法读取个人画像及照片。未改底座、F305 预装及模型权限。综合桌面与 Web/Linux 未验此批，未发布。

P15 · 1.0.51 · f489e09 · K197 K199 K200 H089 H091。飞创公司 402 人、17 个部门。技术平台部 36 人专职上云，独立质控部 8 人承担质量管理、效能与发布评审。领导在重点工作查看部门年度方向，点击部门核查计划和交接条件。

1.0.51 在 Windows 独立预览通过类型检查、268 项回归和 Electron 核查。验证 17 个工作方向、18 项计划和 11 项交接，原本部照片与记录未变。未改底座、F305 默认预装、权限或模型。综合桌面、Web 和 Linux 后端未验本批，未发布。

P15 · 1.0.50 · b3096de · K197 K199 K200 H089 H091。授权本机的独立工作台从欢迎页进入员工花名册。当前组织保留五个单位。本部按独立编号显示人员、原图和履历，同名待核，缺项留空。页面和汇报均不按批次标来源。集团只汇总可核实的人数和部门。

1.0.50 独立预览通过类型检查、268 项测试和 Electron 花名册复验。核对 1,115 份个人与 62 份组织画像，346 张照片逐字节一致。仅本机授权路径读取，插件包无个人资料。未改 F305 预装和底座、默认菜单或模型权限。综合桌面、Web 与 Linux 生产未验收，未发布。

P15 · 1.0.47 · 4e77fe7 · Windows RC2 · [Windows RC2](portrait-pack.zh.md)

P15 · 1.0.47 · 4e77fe7 · Windows RC2 · F305 K197 K199 K200 H089 H091。继承 1.0.46 年度规划与岗位接续。三卡下默认对比直属组织，选择管理主题显示判断和依据。取消组织洞察深浅切换、旧四维下拉与全局版本开关。保留员工画像、智询和汇报。

集团、单位分别只看所属单位、部门。部门先看近期交付及经办接续，可切到岗位与年龄构成、能力梯队、负荷出勤。左侧选择和三卡标题共用主题。可用宽度不超过 1050 像素时移到表格上方，570 像素及以下分两行。入离职用数字，按期率与互斥构成用环图，能力可重叠用条形，半年投入走势用折线。无到期任务不绘比例。

a69fe36 引入 O16 至 O19、O25 的岗位分工与年度任务，按经办记录和授权判断接续。1.0.47 沿用其运行时和本机批次校验。src/OrgTopics.tsx、OrgComparison.tsx、OrgInsights.tsx 和 PortraitSession.tsx 只切换当前组织的已有响应。LeaderBrief.tsx 保留员工五维。主题不新增接口、不改变授权。

P15 · 1.0.48 · e669801 · K197 K199 K200 H089 H091。插件独立预览按岗位职责、行政关系和送测范围显示组织结构。人员配置列名额与实际任职。花名册按申报技能检索，组织能力核对同人同项独立履职证据。保留 1.0.46 智能产品部年度规划与 1.0.47 主题导航。

1.0.48 单独验收。Windows 下 268 项插件测试、72 个组织及 1,532 名员工通过。Electron 实测测试二部稳定性测试登记 4 人、同项独立记录 0 人。独立入口及只读摘要通过，F305 综合预览固定版本不在本次变更内。Linux 浏览器和发布未验收。

P15 · 1.0.45 · 88e14b9 · K197 K198 F305 · [Windows 预览](portrait-pack.zh.md)

采用用户选定的第二种光影设计。人力画像首页三张入口卡从左至右依次为建筑立面、阳光中庭与书架，分别直达集团画像、员工花名册和人力知识库。标题和操作由按钮文本呈现，整卡支持点击和键盘。窄窗标题靠下，隐藏次级动作，图像缺失时仍可读。深浅主题共用一张本地原图，退出后沿用宿主样式释放机制。建筑与人物均为概念素材。

仅调整首页入口，保留组织结构图、左侧导航、画像下钻和智询。H089、H091 使用原只读接口与数据，服务端摘要、身份与授权均未变。系统快捷方式和工作台侧栏标识未改。独立 Electron 检查 320 至 1440 像素的六种布局。组织画像其余部分仍按下文 1.0.44 执行。

P15 · 1.0.44 · 36e33c4 · K197 K199 K200 K201 H089 H091 · [Windows 预览](portrait-pack.zh.md)

集团领导打开画像先判断月度变化，再确定核实对象。1.0.44 在居中双楼标题下直接放置人员流动、重点工作和运行情况，撤下旧的组织基本指标与特点、关注栏。点击首组卡片标题切换下方直属单位对比。集团只展示本部、直属公司等七家单位。进入飞创公司只列其十四个部门。进入部门后才核实岗位、任务重叠、独立履职和备选安排。表格之下保留初步与深度研判，员工首屏不受此删减影响。

沿用 1.0.43 的集团 V2.1、组织四维和员工七维。Home.tsx 选择路径，OrgComparison.tsx 渲染上两级，OrgInsights.tsx 展示部门，runtime/portrait_v2.py 按下属范围汇总。维度、追问和汇报与当前层级一致。独立花名册仍可查找员工。界面收敛未改变授权。各工作台可独立使用。读文件失败需核对已登记批次后重试。无月报的原库不反推离职，没有分母的比例不显示为零。

2026 年 11 月合成月报为 1,532 人，入职 16、离职 10，净增 6，同比增加 21。集团内部调入调出相抵。按承诺日期计，175 项中 168 项按时完成且通过验收。投入率用核实工时合计除以扣除休假后的应出勤工时合计，为 108.6%，环比增加 1.9 个百分点。演示结论由本机规则产生。工作量和人员安排只用于核实，未接入真实人事决策。

复验时在公共插件运行 npm.cmd run typecheck、HR_VERIFY_V2=1 下的 npm.cmd test 和 HR_LAYOUT=portrait-v2 的独立窗口。检查数据库摘要、四维七维返回、标题后紧接三卡、查看直属组织、员工入口、知识库、深浅主题和无横向溢出。Windows 候选、默认入口、生产状态见[打包记录](portrait-pack.zh.md)。下文保留早期分支设计。

P15 · K197 K200 K201 · 1.0.41。`OrganizationDesk.tsx` 默认组织结构图，集团、单位、具名部门以常显箭头直达。左侧导航的展开键切换部门，名称进入画像。首页去掉人数、趋势和关注摘要，组织选择只保留查找与定位。`GroupTitle.tsx` 单独呈现居中的“大连商品交易所集团画像”和本地双楼矢量示意。下方保留编制、特点、关注及人员队伍、重点工作、运行情况三卡。月度演示计划移入 `reading-examples.ts`。花名册、评价、雷达、证据和人力知识库保留原入口。用 `leadership` 复验跳转、主题和返回状态。

P15 · K197 K198 K200 K201 · 1.0.40 · 92859db。首页按列对比七家单位的在册人数、重点工作验收和工时饱和度。趋势支持鼠标和方向键逐月查看。灾备演练和产区调研延期分别进入信息科技二部和研究中心，高负荷进入商务运营公司。`src/ReadingPanels.tsx` 将身份与特点、关注分区，`src/DecisionCards.tsx` 以人员、工作、运行三张卡显示关键数字和变化，点击查看依据。保留组织四维、员工五维、360 雷达图和标签分行。`src/AnalysisDemo.tsx` 入口改称人力知识库，保留 36 项标签、数据源、任务与结果。`scripts/build-tag-demo.mjs` 生成新离线入口并为旧书签保留跳转。`HR_LAYOUT=leadership` 检查深浅主题、不同宽度、搜索返回、趋势、下钻和九维。

P15 · K197 K199 K200 K201 · 1.0.38（302aef8）。V1.1 组织四维、员工五维的首屏改为三卡。组织看人员队伍、重点工作、运行情况，员工看能力表现、近期成果、工作投入。人数、饱和度按月比较，考核按年。点击查依据，展开读完整解读。组织结构先列完整单位与具名部门，成员另行展开。沿用原图表、360 三组雷达、特点与关注分行、专题下钻和智询。HR_LAYOUT=leadership、profile-height、roster-sample 复验。下文旧概览、欢迎页和默认长文展开已替代。

[English](portrait-insight.md) | 中文

1.0.36 · 33ba119 · 员工姓名旁保留一至两项 360 特点与其他维度重点。在能力素质点击“有担当精神”可查主动担当的三组评分与相应事例。src/review-traits.ts 在同轮每组至少 3 人、两组或以上、加权分达到 90、组间差小于 8 分时生成分项特点。行为标签要求分项与反馈组至少 80 分、组间差小于 8 分且有肯定评语。建议与否定不作依据。最大分差达到 8 分或最低分低于 80 分时提示关注，同项合并。保留上级原文，同级与下级只展示归纳。

1.0.35 · 5f4ab73 · 左侧发送和推荐追问立即显示问题，先显示约 1 秒「智能生成中」。本地回答按字数分段，40 字约 2.13 秒，100 字约 3.15 秒。src/InsightPage.tsx 将非问题操作传给 canvas 模式。首屏、切换专题、下钻和重新生成保留原时长。停止后不再补发内容。

1.0.34 · 0182f1a · 在组织和员工洞察中，点击顶部导航最左侧带图标的「智询」打开对话并聚焦输入框。收起后恢复按钮。移除标题栏「展开对话」。汇报时隐藏按钮和对话，退出后恢复进入前的状态。保留标题标识、追问和分析内容。

1.0.33 · a9c26a8 · 组织「工时投入」保留「工时与作息」首组，员工「工作投入」保留「工时与打卡」首组。地图补在「出差与休假」或「差旅与休假」的原图表和解读后。src/Layered.tsx 按区域标识 travel、trip 定位，src/TopicBoard.tsx 在对应图组末尾显示一次。保留两档解读、统计口径、地图选择和原有首页。

1.0.32 · d3019a5 · 集团、单位和部门先按工号、月份汇总，再由 src/personnel-rollup.ts 供首页、精简版、完整版及维度使用。11 月当月高负荷 312 人，其中 40 人连续三个月达到标准。信息科技二部 9 人中 3 人连续达标。年内入职 16 人、离开集团 4 人，净增 12 人，入职后仍在册 14 人。人员流动按事件统计，合同、营收和重点工作保留业务口径。

K200 K201 · 1.0.31 · bd26f4b · 部门按人区分已完成、试运行及推进中，轮岗同时列计划和接手情况。员工分列年度考核和当期贡献。月度高负荷统计要求有效工作日至少 10 天，单月与连续三个月分开。标签、明细、追问和汇报复用当前范围。

src/scope-insights.ts 的 assignmentProgress 按工号取最近分工。交易部 11 人已完成交付或成果获采用，2 人的工作在试运行，1 人仍在推进。信息科技二部点开 3 人查看连续记录，新增差旅地点不改变工时明细。src/reading-basis.ts 隔离每次打开的依据。src/executive-reading.ts 按情景标识关联汇报，姓名相同不能命中固定案例。

K200 K201 · 1.0.31 · tests/insight-consistency.test.mjs 核对分工、短月、同名隔离和重复打开。scripts/scope-links-check.mjs 验证交易部 14 人中 3 人待跟进，筛选后下钻并返回。scripts/roster-ui-check.mjs 验证绩效依据和汇报。

K200 K201 · 1.0.30 · b7e13a2 · 固定 V1.3 批次覆盖集团本部 372 人和飞创公司 402 人。保留 27 个既有案例。runtime/roster_cases.py 按单位、部门与岗位分配 747 份个人工作，src/scope-insights.ts 和 src/review360.ts 关联五维、评语、标签与追问。仅在会话内补充，不改轮岗计划、所重点工作数和源库。

取代此前只补花名册前 20 人和科技二部 7 人的范围。飞创有 10 人缺部门，按原单位及岗位展示。部门跟踪个人分工，不折算成所重点工作。带队员工按上级、同级和下级展示，未带队和跟岗人员不补下级。保留同一套年度绩效，入职首年待考核。整月工作日不足 10 天且无其他可比完整月时只列出勤与工时。集团有院校记录 1,521 人，其中 472 人有名校经历，占 31.0%。

K200 K201 · 1.0.30 · tests/roster_sample_test.py 核对两单位总数与 11 名抽样人员，scripts/roster-ui-check.mjs 通过 HR_LAYOUT=roster-sample 从花名册打开商品一部总监及飞创开发工程师，验证五维、分工、评语和成果。见 portrait-insight.zh.md。

K199 K200 · 1.0.29 · 89321c0 · [对话内推荐问题](portrait-chat.zh.md)只在空对话默认展开。手动展开后再次提问会收起。首页正文“推荐追问”、更多追问、维度证据及内容不变。

## K197 K200 K201 · 1.0.28 · 46f476b · 九维管理洞察

集团结构对照本部与所属机构到岗年限，本部 66 人现岗不足三年，其中 35 人在集团满三年。人员配置看轮岗与退休日期冲突，能力看成果使用，工时看高负荷是否集中。部门与个人结合交付、岗位和可替班时间。综合判断和首页共用依据，计算过程在链接内。

员工第三维显示能力素质。360 同屏列出上级、同级、下级与六项综合分。上级展示固定原文，另两组给意见归纳。少于三人或无适用组不展示分数。考核按人员和方案补齐首末年度之间的缺口，未参加者不补。三年可比 1,398 人，连续良好及以上 558 人，含连续优秀 51 人。

TravelMap 在工时投入和工作投入展示城市、目的、人次和人天。按出发月切换 11 月和年内累计，地图与排行双向选择。空月份可查年内。固定 V1.3 临时投影不写库，无网络地图和工作台依赖。角色样本不进入其他批次。沿用 K197 员工资料卡尺寸、K199 收起对话及既有权限。

独立 HR_LAYOUT=profile-height 核对四次看板切换、三张雷达图、地图和资料卡。scripts/basis-check.mjs 逐项检查首页到图组。测试、综合包验收和发布分别记入 verification.zh.md。

## K197、K200 · 1.0.27 · fe39746 · 员工基本信息卡

员工五维与概览的 Identity 资料卡按当前 main 的可用高度排版，页签下留 6 像素或沿用更大的看板间距。替代固定顶部 86 像素和视口减 240 像素的上限。src/Organization.tsx 只在员工分析页观察滚动区和页签变化，退出时释放。src/portrait.css 保持头像大小并把余量分给资料行，短窗可独立滚动查看现岗。宽度不超过 780 像素时恢复顶部摘要。src/boards.css 让员工明细的容器查询在传统模式也生效。

设 HR_LAYOUT=profile-height，通过 scripts/portrait-electron.mjs 和 scripts/desktop-test.mjs 从花名册进入高帆。scripts/profile-height-check.mjs 检查六页的 12 个字段、卡底与画布下边距误差不超过 2 像素、滚动、开合对话及返回。独立环境另核明暗、宽窄和短屏。传统看板首页及主洞察不改布局。

## K200、K197、K199、K201 · 1.0.26 · a70371f · 阅读与配色

2026-12-27。进入组织、员工或维度时先用全宽阅读。该默认值替代 1.0.11 宽窗直接展开对话的行为。展开对话、追问智询和推荐问题都可以打开对话。右侧汇报和重新生成入口保留。切换对象重新收起，汇报退出恢复原选择。详见[画像会话](portrait-chat.zh.md)。

沿用工作台功能栏蓝色和智询标识。src/views.css 的主按钮色为 #1859bb，链接沿用 blueText，深色读图用 #8ebaff。src/leader.css 与 src/reading-density.css 保留墨蓝数字和蓝色趋势，智询图标使用橙色点缀。欢迎页、花名册、看板、图表对照、分析引擎的组织与成果标识同步。事实、达标、关注和预警继续沿用原色及图形提示。保留原始轮岗数据、360评价和权限。

用 scripts/executive-check.mjs 核对打开、关闭、明暗主题、汇报和缩放，scripts/rotation-check.mjs 核对逐级下钻，scripts/basis-check.mjs 核对九维图表、依据和追问。

## K200、K197、K199 · 1.0.25 · 540b185 · 下钻反馈与轮岗

2026-12-27，根据人力画像工作台需求评审和公共插件 docs/insight-page.md 更新。领导在人员配置看谁将换岗、接手人是否明确，在个人关键历练看原岗位、日期、去向和接下来要完成的任务。首页保留两档阅读，维度保留原图。选择轮岗安排可以从集团、本部或机构逐层进入部门，筛选一季度或待定接手人后进入员工画像。个人轮岗记录可回看实际生效的变动，缺失去向时只展示已有内容。

指定 V1.3 本地批次共 5 人年内正式轮岗，涉及 7 次记录。至 2027 年底安排 135 人，37 人在一季度。107 人原岗接手已定，28 人待定，4 人同期预计退休。二部 3 人列入计划，易鸿宇的提前交流单列，高帆计划 3 月 1 日转入交易系统恢复验证，原岗接手待定。交易部 1 人已轮岗、2 人列入计划。使用 runtime/portrait_source.py 的临时表，runtime/profile_queries.py 依当前范围取数。集团与机构不返回姓名和工号。仅在部门和员工范围展示相关个人。其他数据版本和标签筛选不引入这批安排，不把空白当作应当轮岗。

src/rotation.ts、src/RotationPanel.tsx 共用摘要、标签、名单和汇报。src/Loading.tsx 为依据、明细、下钻、草拟、对话和汇报提供进度，关闭或切换后清理待显示内容。原地筛选、返回、取消和编辑立即生效。无其他插件、联网或新增授权依赖。验收用 tests/rotation.test.mjs、tests/profile_coverage_test.py --ui-data、scripts/rotation-check.mjs 和 scripts/dimension-insight-check.mjs，核对明细与汇总、停止与重试、主题和窄窗。见[画像会话](portrait-chat.zh.md)和[打包](portrait-pack.zh.md)。

## K200 与 K197 · 1.0.24 · 76136b2 · 首页与九维看板

员工第三维统一为 360评价。头像旁保留核心标签，第三维给出六项综合雷达与分组对比。综合与角色切换保留分数标尺。选择不同员工时清除分组选择。同一员工切换解读深度或视角时保留分组选择，始终只显示一张雷达图。上级、同级、下级或其他评价方按已有反馈分组，缺成绩的固定批次补独立评分。新人注明跟岗反馈。原技能、资格、课程和项目图表保留为工作记录。九维解读直接说明谁、什么时间、有什么变化。没有具体行动时省略关注。

src/review360.ts 只在固定 V1.3 且无标签筛选的单人画像提供本地合成评分。每组至少三人，每项按人数加权，六项等权，满分 100。高分项达到 90 标绿，组间差至少 8 分或单项低于 80 标黄。现有明确预警标红，普通事实用中性色。只用业务事项匹配建议，学历、工时、绩效和培训均不参与计分。对话、汇报、明细沿用同轮结果。保留旧源字段、原分项和专项测评，缺失不伪造真实结果。不新增宿主、服务端、写权限或外部请求。

升级时一起迁移 src/ReviewRadar.tsx、src/review360.css、src/client.tsx、src/insight-signals.ts、src/dimension-insights.ts、src/scope-insights.ts 和 F305 清单。按 tests/review-360.test.mjs、scripts/scope-links-check.mjs、scripts/dimension-insight-check.mjs 和 scripts/basis-check.mjs 验证分数、切换、标签颜色、分组隐私、原图、问题和依据。Windows 开发版，生产待验。

## K200 与 K197 · 1.0.23 · cf74f8b · 首页与九维看板

以下记录保留 1.0.23 的五维名称。自 1.0.24 起，第三维入口、结论与评分采用上文的 360评价，其他维度及既有图表继续适用。

1.0.23 从组织树或花名册直接进入。V1.3 固定批次按单位和部门定位 7 个单位、88 个具名部门，未分部门的 23 人保留在单位汇总。组织结构按人数或占比对比男女、党员及硕博，可点下属组织。党员为独立构造的组织汇总，含预备党员，无个人党籍记录。性别和党群只说明构成。按在册周岁核准信息科技二部 40 岁以下 16 / 52 人。本月高负荷和连续三个月高负荷分开标明。

默认花名册前 20 人有各自的工作、分工、进展和贡献。交易部 14 项、人力资源部 6 项，同一事项可由组织能力进入员工成就信息。按工号关联，试运行、推进中与已完成分别统计。首页通常最多 6 枚核心标签，保留全部预警。各子维度依据当前对象和实际图表补充有判断依据的标签。点击可查来源、条件和事实。业务库只读，其他批次和筛选范围沿用原分析。见公共插件 plugins/zx-hr-profile/docs/insight-page.md 和 scripts/scope-links-check.mjs。

首页、综合洞察、子维度、依据和汇报以领导为读者，说明谁承担了哪一环、结果和后续影响。高帆组织业务补测，灾备组负责系统切换。林嘉宁任前考核与任内团队交付分别解读。个人贡献表与成果应用表仅在展示层还原员工署名，原始记录不变。保留“我的专题”等操作者入口。加粗数字用墨蓝 #103d60，深色下用 #dcefff，正文用 #415065 和 #c6d1dd。交互、图形及标签保留语义。两档核对时仅将旧表名“本人分工与成果”映射到“个人分工与成果”。

1.0.22 保留 1.0.16 全面版的组、图、表及原序。组织四维和员工五维使用紧凑图，宽窗双列，窄窗单列。两种深度始终显示完整看板。子维度按钮随滚动保留，按实际工具栏高度定位，方向键和 Home、End 切换焦点，回车到达。合用图组的多个判断分别直达。首页进入维度不自动展开计算，点击“查看依据”才显示来源、方法、补充图和记录。全面解读补充业务影响或后续安排。集团和二部各有 20、31、20、28 张，高帆有 15、17、21、19、19 张。其余人员按各自记录核对。

首页和维度共用标签。按主体、期间和规则取证，灰色事实、绿色达标、黄点关注、红色警示预警。概况按可用宽度并排或分行，点击可核对条件、数据与来源，Esc 关闭。高帆核准加班 32、35、38 小时与日均连续达 8.5 小时分开判断。部门汇总 3 人仅标关注。到期未验收与兼岗冲突分别按 K201 对应条件预警。无对应规则不推断风险。

从全集团、信息科技二部或员工画像进入智询洞察，第一行切换员工和组织，第二行显示图标与命令。使用 [K197 两行功能栏](portrait-ribbon.zh.md)。综合评价保留五条判断。组织四维和员工五维从上到下阅读，智询发现、重点关注、动态依次排列。宽窗在同一维度内并排放图与分析，窄窗按顺序换行。精简与完整共用判断，展开后可核对构成、趋势和原始依据。本版替代旧版左右并列的维度及单行功能栏。

| 范围 | 子维度如何组织 |
|---|---|
| 组织结构 | 集团看岗位分布、年龄与专业、跨单位协作。二部看分工、一线构成、年轻骨干牵头。 |
| 人员配置 | 对照在册增减、人员去向、空编和退休轮岗接续。年度晋升单列。 |
| 组织能力 | 集团看持续表现和新人、重点工作、研发、签约与营收、调研采纳。二部看交易保障、绩效、独立操作与成果应用。 |
| 工时投入 | 饱和度用集团均值作中线，标明百分点差。继续看持续负荷、出差目的、休假和替班。集团出差用人次，二部用人天。 |
| 基本信息、关键历练 | 先列教育背景、主责和协作，再对照任职轨迹与该员工承担的任务。 |
| 能力素质、成就信息 | 记录独立或协作完成的任务、待验证环节和满足条件的分角色反馈。沿用考核口径区分个人贡献、结果及后续验证。 |
| 工作投入 | 对照有效人日、折算饱和度和核准加班，拆分时间去向。高帆可核对两小时冲突。张晨只显示入职后记录。 |

从维度进入看板，综合洞察取自首页同一对象。每个子维度显示一条洞察及适用的比较、拆分、关联、缺口。点击图可查看数据并返回图表。切换对象会重置局部明细。打开维度就读取完整图表，加载中保留基础图，失败可重试。范围外沿用已有图组和当前对象记录，培训图组只采用培训证据。数据与角色权限不变，无新增模型请求或跨工作台依赖。

独立插件先跑 npm test 和 npm run typecheck。HR_LAYOUT 取 ribbon、executive、basis、dimension-insights、insight，运行 scripts/portrait-electron.mjs，按 [验收记录](verification.zh.md) 区分插件、桌面和生产。

## K200 · 1.0.16 · 0e0c62c · 全集团持续表现与新人

进入组织画像 → 全集团 → 四维洞察 → 组织能力。集团领导通过同一张表读到持续表现和新人表现，右侧可对照调研获奖和实际采用。展开统计口径查看考核覆盖，按 Esc 回到原阅读位置。精简版和完整版沿用同一结论，只有展开深度不同。部门和员工继续显示各自的年度考核。

| 统计范围 | 优秀 | 良好及以上 |
| --- | ---: | ---: |
| 2023—2025 年连续三年，1,281 人记录完整 | 51 人 | 524 人 |
| 新人入职后至少一次，37 人中 27 人有考核 | 5 人 | 19 人 |

按 2026 年 11 月 30 日在册人员去重。新人自 2023 年 11 月 30 日起首次加入集团，内部调动不重新计时，仅用加入后已有的年度考核。良好及以上包含优秀，各格不能相加。无记录的 10 名新人单列。只使用与该批次绑定的汇总值，不根据绩效推断能否带队。替代原年度优秀组织数和未启用的 1.0.15 首次带队方案。

集团四维首页去掉绿色建议行。推荐追问按 V1.1 展示延期进度、交接、绩效、替班，展开共十题。保留单机构自由提问、图表、原生对话、详情和报告。src/group-insights.ts 和 src/group-performance.json 共用同一份人数，src/demo-catalog.ts 的 K201 独立标签案例只同步三年记录总数与连续优秀人数。src/LeaderBrief.tsx 和 src/ReadingPanels.tsx 管理弹窗及表格。切换对象或重新生成不改变统计规则。其他批次沿用原有读取逻辑。

先在公共插件运行 npm.cmd run typecheck、npm.cmd test、python tests/portrait_source_test.py，再独立验证 scripts/executive-check.mjs。核对年度覆盖、首次加入、两档交集和缺失，复验十条追问、手工提问、深浅主题与宽窄窗口。升级时核对 F305 两份固定包及内容摘要。未通过时保留当前默认程序。没有新增底座开关、宿主接口、权限、模型调用或跨工作台依赖。

## K200 · 1.0.14 · 2fbfd47 · 组织和员工洞察阅读布局

2026-12-27。集团领导从组织或员工原入口进入，沿用智询标识、头像与原生对话。概况先列对象、特点与基本规模。智询洞察标题下独立展示综合评价，右上角可只看综合评价。四维或五维洞察另起一行，点击标题可直达各维度、发现与关注、追问，按 Esc 可关闭菜单。精简和完整切换只影响分析深度，默认完整。单项可以收展。取代 1.0.10 合并标题、宽窗标签和名称同排、雷达图与任务明细并排及滚动距离硬上限。

`src/LeaderBrief.tsx`、`src/leader.css` 与 `src/reading-density.css` 在原阅读区中分行显示维度标题与操作、标签、概要、图表、明细、建议和分析入口。组织结构与人员配置并列，组织能力和工时投入分别通栏。员工前四维两两并列，工作投入通栏。发现和重点关注在左，动态在右，推荐追问另列。阅读区不超过 840 像素时维度单列。保留七人情景、历史绩效、原九维看板及本地回答。对话仍随工作台宽度自动开合，可手动收起获得整幅阅读区。

先在公共插件运行 `npm.cmd run typecheck`、`npm.cmd test` 和 `scripts/portrait-electron.mjs` 的 executive、basis、insight、dimension-insights、ribbon 检查，再更新 F305 的基础包与头像包摘要。宽窗同屏可见五条判断、第一对维度和图表起始区域。验证直达、回顶、深浅主题、追问、汇报和回查。未改底座行为、模型调用、文件权限和 H088 至 H092 的宿主接口。Windows 综合预览结果见[验收记录](verification.zh.md)。Web、Linux 生产未验，未发布。

## K200 / K201 · 1.0.13 · 788a6de · 员工五维洞察

从花名册或二部直接点姓名。高帆的本科网络工程、工商管理硕士、近三年良好、良好、优秀和今年补测分别可查。林沐展示年度晋升和首次带队，周远航展示独立交付，林嘉宁分任前考核及任内带教，李安三年两优，陈岳关注交接，张晨先看跟岗。普通员工按本人材料显示。精简和完整保持同一判断，详版展示院校、历练、资格、年度等级和分数、奖励、分角色建议、工作去向和出勤。汇报、对话与原数据看板沿用同一份证据。

员工数据由 src/employee-evidence.ts 组织，src/reading-basis.ts 合并任务，src/LeaderBrief.tsx 和 src/ReadingPanels.tsx 呈现，src/Layered.tsx 和 src/layered-employee.ts 复用。方案变化、缺年和等级冲突中止连续判断。未到考核周期不计为低绩效。360 按角色汇总，不展示评价人。版本升级先验证[本机数据](portrait-local-data.zh.md)，再更新 RC2 的 scripts/zhixun-hr-preview.json。沿用原权限与对话释放逻辑。

K200 K201 · 插件 196 项测试。portrait_source_test.py 核对二部 43 人有三年记录、其中 5 人连续优秀。tag_workflow_test.py 核对重新计算。basis-check.mjs 核对 43 个维度和 45 条判断。executive-check.mjs 复验问答与汇报，dimension-insight-check.mjs 核对 78 个图组。在插件目录执行 npm.cmd run typecheck、npm.cmd test。按 HR_LAYOUT 分别执行 executive、basis、insight、dimension-insights、ribbon 对应的 node scripts/portrait-electron.mjs，使用本机 Electron。开发状态见[验收记录](verification.zh.md)。

## K200 / K197 · 1.0.11 · be52dbf · 智询对话和维度看板

组织和员工洞察标题使用工作台 brand.png。[画像对话](portrait-chat.zh.md)在页面内容宽度达到 1040 像素时自动显示，较窄时点击“展开对话”。手动输入与推荐追问共用当前窗口的画像对话。切换汇报时隐藏，退出汇报恢复。阅读区继续使用紧凑图文和页内直达。

首页进入分析和顶部页签使用同一看板。Organization.tsx 移除指定对象的 SubjectCanvas 分流，概览复用 GroupBoard、EmployeeOverview，维度复用 Layered 和员工 Identity，全部信息回到原有网格。支持指标卡、图组、明细、视角和精简或全面切换。传统看板开关独立保留。集团、信息科技二部和七名员工的 11 月判断和记录在“查看依据”核查。全面明细按月份合并本期数据，保留其他历史月份和单独的当周信息。缺失测评年度显示“年度未登记”。

独立 Electron 验证 executive、basis、dimension-insights、insight、ribbon，覆盖 43 个维度入口、32 条判断、78 个图组、窄窗对话、汇报与返回。安装和生产验收分开记录。以下保留 1.0.10 的紧凑首页依据，维度排版以本节为准。

P15 / K200 / K197 · 2bbf8c5 · 1.0.10 减少画像阅读的纵向滚动

2026-12-27。组织和员工沿用原入口，默认完整图文。保留综合评价、标签、全部数字、图表、头像、分析依据和生成汇报。合并重复的智询洞察和维度标题行，阅读深度与评价放在同一栏。宽窗并排放置维度名称、标签、操作，个人能力雷达与任务明细并排。点击综合评价栏的直达按钮可定位到当前页各维度、发现与关注或推荐追问，不改变展开状态。底部可返回页首。上方原有维度标签仍用于进入详细分析。

`src/Organization.tsx` 将洞察和指定画像明细标记为阅读区。K197 复用 `src/ProfileRibbon.tsx`，通过 `src/reading-density.css` 在宽窗将命令与分类合并为单行，在窄窗换行。`src/LeaderBrief.tsx` 按实际工具栏高度定位并移动焦点。保留 1.0.9 的数据、权限、模型、主题和非阅读区行为。配套文档 f216b49。先升级插件，再核对 F305 双包摘要。可退回上一版综合预览。

Node 24.22.2。执行 npm.cmd run build、npm.cmd run typecheck、npm.cmd test。HR_LAYOUT 分别为 executive、basis、ribbon、insight、dimension-insights，按下节方法执行。独立 Electron 窗口设置 1440 × 900，实测内容区 1442 × 901。以完整展开的主滚动区 scrollHeight 减 clientHeight 计 CSS 像素。1.0.9 至本版，集团 2425 → 1301，信息科技二部 2111 → 1169，高帆 1642 → 649。功能栏 119 → 38。核对回到顶部、导航焦点、图表、窄窗换行和键盘。Windows 开发预览，未发布。

### 1.0.9 历史记录

P15 / K200 · d853c2b · 1.0.9 同期洞察与九维依据

2026-12-27。沿用组织选择、部门名单与花名册，默认展开完整图文。集团和信息科技二部并排展示组织结构与人员配置，组织能力、工时投入接续展示。员工概况展示头像、姓名、组织、岗位、职级与入职时间。点击综合评价、特征标签、图表和分析依据可逐步核对原事项。窄窗单列，保留深色、精简版、逐维展开、追问、汇报及返回。两种深度共享判断。无额外入口，界面保留业务口径和统计日。按月趋势图的数值一行显示，能力雷达每项分别说明任务、本人操作及分工。

原 1.0.8 的 12 月快照不再用于这九个对象的洞察依据。指定 V1.3 批次内，`src/reading-basis.ts` 按对象和 2026-11-30 截止日统一判断、月度台账、标签和专题。人日和有效工时决定饱和度，加班取审批记录，排班和休假分别核对。高帆 9—11 月 32、35、38 小时，李安夜班集中，张晨只有首月数据。员工头像沿用当前资料，缺图使用插画。数据补充只用于指定批次，原库和权限不变。未覆盖对象按原有记录进入。

`src/LeaderBrief.tsx`、`src/ReadingPanels.tsx`、`src/ReadingVisuals.tsx` 和 `src/reading-density.css` 复用工作台主题。先升公共插件 d853c2b，后核 F305 清单两份包摘要。保留上一综合预览用于回退。Node 24.22.2 执行 npm.cmd run typecheck、npm.cmd test、node scripts/verify-evidence.mjs。HR_LAYOUT 设为 basis、executive、insight 或 dimension-insights，HR_LIVE=0，运行 node scripts/portrait-electron.mjs。核对 43 个维度页面、32 条评价、7 人搜索、标签与口径、无跨对象或未登记月份。真实数据、Web 和 Linux 单独验收。

### 1.0.8 历史记录

P15 / K200 · 7f22884 · 1.0.8 直接显示当前对象的智询洞察。

2026-12-27。组织画像默认打开全集团。用原有组织选择器依次选择集团本部、信息科技二部，或从集团重点工作进入部门。点击部门名单、关注事项中的姓名或花名册搜索结果可查看员工。返回保留上级页面和原筛选。移除 1.0.7 的样稿入口、对象切换栏和退出按钮。四维组织、五维员工共用分点综合评价，精简与完整只改变分析深度。单维展开、追问、图表、试排、汇报、依据和专题继续可用。

`runtime/read_profile.py` 校验拟真库后，`runtime/portrait_source.py` 仅对指定批次在会话临时表映射七人的姓名、现岗与工作组，沿用原工号。集团 1,532 人，部门 52 人。未改业务库、标签库或其他履历。`src/executive-reading.ts` 的 `selectedExample` 结合批次、路径、人数或员工归属选取 11 月情景。`src/LeaderBrief.tsx` 在部门名册唯一匹配后按工号下钻，失败时不打开其他人。其他对象保持按记录分析，原依据和专题仍用 12 月 19 日快照。正式数据不复用本映射。

先更新公共插件 7f22884，再核 F305 的普通包、头像包与脚本摘要。保留上个综合预览用于回退，无需迁移数据。K199、H089 至 H092 和底座无变更，继续独立运行，无新增权限或跨工作台依赖。核验路径见[验收记录](verification.zh.md)。未发布。

### 1.0.7 历史入口（由 1.0.8 取代）

P15 / K200 · 680ba67 · 1.0.7 集团、机构、部门四维及员工五维共用分点综合评价与分层阅读。

2026-12-27。全景先显示对象、特征标签、基本情况和分项判断。只看综合评价可收起维度。精简版保留逐维分析，完整版增加图形、来源与行动建议，也可单独展开。通过“分析依据与专题”回到原画布。重新生成、追问、下钻、返回以及 Esc 退出汇报沿用原入口。集团、单位、部门和员工分别按当前对象统计。

指定的未筛选拟真快照可切换 11 月演示，查看全集团、信息科技二部及七位员工。人员变化切换近 6 或 12 个月，交接追踪、替班试排、示例追问和文本汇报仅在本机处理。退出演示或切换业务范围恢复当前画像。未登记的业务结论不会使用样稿代填。示例标签随场景显示，当前范围的提示由登记事实计算，正式标签规则不变。

先更新公共插件 680ba67，再同步 F305 的 `scripts/zhixun-hr-preview.json`，同时核对普通包、头像包与技能摘要。工作台源码见 `src/InsightPage.tsx`、`src/LeaderBrief.tsx`、`src/ReadingVisuals.tsx`、`src/executive-reading.ts` 和 `src/reading-examples.ts`。K199 与 H089 至 H092 的会话、读取权限、失败处理与退出释放不变，未变更底座、插件清单、宿主接口或 Web。原包可用于回退。开发验证见[核查与验收记录](verification.zh.md)，未发布。

### 1.0.6 及以前

P15 / K200 · K200 · f591e61 · 1.0.6 领导阅读布局，组织同月比较、个人面谈要点、汇报模式与九维依据。

组织和员工进入未筛选全景后，先看月度判断、趋势、关键指标和比较，再看完整总结与专题。集团对照各单位，本部和机构优先对照部门，部门对照上个完整月，个人逐月对照同部门其他员工中位数。每有效工作日按 7 小时折算，仅供核对。比较行可进入下级或计算依据。1.3 员工按已登记资料读取五维，未登记的编制、评价来源不补造。原概览序号、标签、独立运行和宿主权限不变。以下为历史版本记录。

升级保留公共插件中的 src/InsightPage.tsx、LeaderBrief.tsx、leader.ts、leader.css、Layered.tsx 和 cross-dimension-insight.ts。切换开发包时按 scripts/zhixun-hr-preview.json 复核两种归档和资源摘要。执行 HR_LAYOUT=executive、insight、dimension-insights 对应的 portrait-electron.mjs，检查汇报与 Esc、依据、跨层返回和重新生成。底座和 H089 至 H092 的接口、权限、会话释放无变化，未变更生产装配。

[P15 / K200](plugin-capabilities.zh.md) · 插件 0.1.48 · 27408ab · Windows RC2 开发验收

组织及员工画像默认打开「智询洞察」。原概览在第二项，旧链接、历史专题、全部信息及传统看板沿用原目标。首屏在一张画布内显示编号总结、优势、变化和需关注，每条可在原范围查看依据。载入先显示生成状态，画布下的问题胶囊可触发固定追问，对话内也提供推荐。组织覆盖集团、本部、各分公司和本部目录前三个部门，员工覆盖花名册默认排序前三位，其余对象照常打开原画像。组织结构为核心图表，部门先看折算饱和度。

集团演示核对交接、工时变化和空编分布。员工演示结合项目采用和退回、考核及 360 反馈。完整演示限定在核实的固定拟真范围。结论及题目回答按当前对象由本地规则组织，缺少资料时作对应限制说明。新增页签不改变原概览序号和保存格式。固定问答沿用 K199 和 H092 的输入区，业务数据沿用原接口。底座定制和宿主接口的契约、权限及失败恢复规则保持原记录。

在公共插件执行 `npm.cmd run typecheck` 和 `npm.cmd test`。Windows Electron 设置 `HR_LAYOUT=insight` 与 `HR_LIVE=0` 后运行 `scripts/portrait-electron.mjs`。预览候选的整机验收以 `scripts/desktop-test.mjs` 及包摘要为准。Windows 开发状态与浏览器连接 Linux 后端的生产状态分别记录。

0.1.43 在组织画布补充同月单位和部门折算饱和度、出差次数和每百人频次、工时构成和培训项目交集。仅本部三个演示部门的无筛选范围可以回查达到样本及差值条件的员工姓名。员工将本人月度投入变化与在研项目和分工关联，建议聚焦交付或覆盖。H091 使用独立校验的 hr-studio-043.py，旧版连接器可并存。底座与宿主授权契约沿用现有记录。

Windows Electron 记录覆盖集团、集团本部、员工、主题、依据、停止和窄窗深色。插件 165 项测试通过。

0.1.44 组织画布补充学历、40 岁以下人员、轮岗及饱和度的集团内参照。工作投入以同层单位或部门中位数定位，集团列本部、飞创、飞泰、行政服务本级。员工展示逐年连续考核、同部门投入基准及固定的上级、下级或同级反馈。既有历次 360 分项独立回查。开发预览实测，综合安装包单独验收。

0.1.45 复用智能生成中组件。首次打开、专题、追问、图表下钻及重新生成分别模拟 1.3 至 1.65 秒的等待。问题结论与对应图表一并更新。停止恢复上一份结果，切换对象取消当前生成。Windows 开发预览验证工时增量和单位对照、图表下钻到本部及部门、出差和 360，模型调用为零。H091 继续使用 hr-studio-044.py，宿主接口与底座契约沿用。

0.1.46 在演示对象的每个维度和图组下方统一显示「智询洞察」。维度先归纳判断及关注事项，图组在本组的数据期间和口径内解释结果。组织展示集团内部构成与轮岗对照、同层工时中位数、符合条件的高投入员工与培训项目覆盖。员工展示现岗、经历、项目、连续考核、分角色 360 与同部门投入比较。

Windows Electron 复验 27 个对象维度和 78 个图组、依据、页级和组级重新生成及侧栏推荐追问。共用「智能生成中」，重新生成等待 1.45 秒，侧栏追问等待 1.65 秒。零模型请求，其他范围原有功能沿用。实现位于 src/Layered.tsx、src/DimensionInsight.tsx、src/dimension-insights.ts 和 src/Organization.tsx。复验使用 HR_LAYOUT=dimension-insights。H091、H092 和底座契约沿用，本轮交付 Windows 开发预览。

0.1.47 将「需关注」的标题及关键数字加粗，每条加浅琥珀色底和左侧标记，依据入口保留文字和右箭头。组织四维、员工五维演示中的关注段落采用同样标记。连续完整月可比时，工作投入的工时指标用中性上下箭头表示方向，旁边保留比较月份、方向和幅度。风险提示的颜色区分阅读层级，沿用原有判断和排序。Windows Electron 验证浅色和深色、组织和员工、图组重点和箭头方向，底座、宿主与数据接口沿用。

0.1.46 的公共插件来源为 6a63e4f54c4e00112058b74e4773f78af597211a。本版已补齐该版本的来源记录。

0.1.48 独立页直接综合三个本部部门的四维与花名册前三位员工的五维。组织给出整体情况、近期变化和需关注，学历、年龄及轮岗比例对照集团，工时对照同层中位数。员工给出岗位历练、核心优势、待发展及工作投入，结合考核、项目分工和分角色反馈。每条可点击关联维度并展开依据，保留原专题、追问、图表下钻与统一等待。固定演示零模型调用。H091、H092 与底座契约沿用。

Windows 综合候选由 main 322c98528 构建为桌面 0.3.0-rc.2、人力画像 0.1.48-portraits.5。独立 Electron 核对三个部门和三位员工的跨维度和依据路径。成品核对八项插件、画像源码及资源和 Office 运行时。SHA256 `f03c6450bca14ba564a86ff6bcb63d6ed7ec57438afbe1d5d109e8a9ed0b77f9`。后续记录 59f052895 已验证隔离环境的集团、七个单位、三个部门与三名员工、零模型请求和 Word 首页，完成默认切换。切换前后原有 870 个文件清单和元数据摘要一致。
