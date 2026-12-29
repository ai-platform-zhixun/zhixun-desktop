# 核查与验收记录

F305 · P15 · K202 K203 K204 · H093 · 1.0.104 · 79b26e8 / 8f4592e · 运行 package-windows-preview.spec.ts 和 HR_LAYOUT=talent 的 portrait-electron.mjs。核对 2 至 4 人对比和缩放，复验 Word 打开报表、编辑、保存和重开。 HR main + Windows 377 tests each · Office 5 tests · 66 linked answers · Word 289 paragraphs / 9 tables / 247 cells, saved and reopened · HR SHA256 61c0ab4ece517c3ac1b86dc88b3647c5b9f2a2ef107cce1aa1d7da349c40e83f · RC2 F305 SHA256 d08c8249670a528008c2c7eab35e8e8b2e39ea4caecdf7268419400e3d7c6f15 · Web 582 tests, typecheck and Vite API build · Linux production pending

F305 · P15 · K197 K200 K201 · 1.0.103 · 7e46e89 / 9db583a · HR_LAYOUT=employee-review 运行 node scripts/portrait-electron.mjs。scripts/check-employee.mjs 的 checkEmployeeGrid 按实际坐标复验六卡与双向切换。另验换人、汇报和详情返回。 24 profiles · 11 viewport checks · 7e46e89 main 363 tests · 9db583a Windows 377 tests · preview 8 tests · RC2 F305 SHA256 7b2ca861c02a0514d0f00e51af8e1f6af53b9178087db5cb79e392f8767526b4 · Web 582 tests, typecheck and Vite in-memory build passed · Linux production pending

P15 K204 · H089 · F305 · 1.0.102 · 78d28f2 · 独立窗口、Windows 候选与默认菜单 1 验证四个页签、两端限值、90% 与 125% 详情定位、跨页比例和对比选人保留。 插件 377 项测试通过，独立窗口另验深色窄窗。仅 Windows 开发预览，Web 生产待验。 Windows RC2 SHA-256 82b05f6325a5407c59b976913f9b7c24102223a8bce70f54ef62b048e3476201

F305 · P15 · K197 K200 K201 · 1.0.101 · 73a19f7 / 70dd9b7 · tests/org-dialogue.test.mjs、scripts/check-org-dialogue.mjs、check-peers.mjs 和 check-structure.mjs 验证动态问题、三层范围、图表、刻度、追问、回看和返回。 73a19f7 main 363 tests · 70dd9b7 Windows 373 tests · Electron + Windows three scopes · Windows RC2 F305 SHA256 7ac9c574358936ff80f7dc65fc1ca9f97ad01b2653ff551ff7a1eef4465c8d1a · Web / Linux pending

P15 K204 · H089 · F305 · 1.0.100 · 9ec3939 · 独立窗口、Windows 候选与默认菜单核对双人同排五组图文、切换评价来源、选中月份联动、展开技能、换人与增减至四人。 启用本地数据的插件测试 370 项全部通过。独立窗口另验窄窗深色。仅 Windows 开发预览，Web 生产待验。 Windows RC2 SHA-256 94bcc32812f3048c38b85857e87e459aa9468c42069e0a04d6816c656eb521eb

F305 · P15 · K197 K200 K201 · 1.0.99 · 2dd767a / ca2daf2 · tests/employee-depth.test.mjs 覆盖跨岗、缺月、样本和加权，scripts/check-employee.mjs 核验信息栏和月份。24 名员工 210 次详情检查，四种窗口滚动与测评跳转通过。 Chrome 24 profiles / 7 widths · 2dd767a main 360 tests · ca2daf2 Windows 366 tests · preview 7 tests · RC2 F305 sidebar 653/653 px · SHA256 ada15dedc44b4a1217a0094345753ca14d798828398713455969588c9c0920e3 · Web 582 tests, typecheck and Vite in-memory build passed · Linux production pending

P15 K204 · H089 · F305 · 1.0.98 · 4adefb9 · 独立窗口、Windows 候选及默认菜单复验智能产品部 22 人，智能应用岗与 Python 交集 7 人、并集 18 人，核对选人、换人、只看差异、返回和范围重置。 人力测试通过 357 项，跳过 5 项。窄窗与深色在独立窗口核对。本地数据另验 4 项通过。仅 Windows 开发预览，Web 与 Linux 生产待验收。 Windows RC2 SHA-256 6397e5a5088e01a3907b5e9a9f1db96569529fcc506dce64497d3b1b6a48d62a

F305 · P15 · K197 K200 K201 · 1.0.97 · 26eca83 / f1b1c96 · tests/capability-panels.test.mjs、scripts/check-staff.mjs 和 scripts/check-department-charts.mjs 核对八卡、岗位和技能切换、LoRA 微调目标设为 3 人后首页提取和恢复、图文一致及详情返回。 26eca83 main 356 tests · f1b1c96 Windows 358 tests · Electron 4 widths · Windows RC2 F305 SHA256 a243028262000fddec271ee2e134927b82388d375e862f6e62293c279b90a8da · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.96 · 1350927 / f501f97 · tests/assessment-report.test.mjs 和 tests/employee-executive.test.mjs 检查分组、同分异档和措辞。scripts/check-employee.mjs 核对洞察卡、折线图和心理健康原文。777 组数据、24 人换人阅读均通过。 Chrome 24 / 7 widths · 1350927 main 354 + 5 · f501f97 Windows 356 + 8 · RC2 F305 SHA256 2d7f2cd2c34549b8bc67dd3268c9361b33f079dc92accdf7ddba5fd576521190 · Web / Linux pending

P15 K202 · P07 K203 · H093 · F305 · 1.0.95 / 0.30.22 · 9c8e3cf · Windows 候选核对自动填报的 289 段、9 表、247 格，修改正文和表格后保存，从最近文件重开。菜单选项 1 再验生成和打开。 人力 349 项通过、5 项跳过。办公 467 项通过、2 项跳过。仅本机预览，未接企业数据源，未自动报送。Linux 生产待验收。 Windows RC2 SHA-256 0aaeb2f07fa1c5065ccbcaa46bd3ba588000e9edf071b5258047174369b96c3a

F305 · P15 · K197 K200 K201 · 1.0.94 · c78217a / 33db277 · tests/organization-insights.test.mjs 和 scripts/check-staff.mjs 覆盖 22 人、20 名专业人员、按岗联动、新人下限 65% 和授权 2 人引发两项关注、首页图文一致及恢复推荐值。 352 tests passed · Electron 4 widths · Windows RC2 F305 SHA256 8bc2ebb799008ca99f46fd23ba8568ac3ae3d0ce293a534354fd2acb05850063 · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.93 · 1a1da80 / 9b4e4f2 · tests/assessment-report.test.mjs 检查数据错配。scripts/check-employee.mjs 核对四章、三项心理健康、价值观和建议。实测 777 组合成数据、4 种宽度下 68 次定位及 Windows 候选与菜单入口。 Chrome 24 profiles / 7 widths · 352 + 8 passed · Windows RC2 F305 SHA256 31a18f5025ae41c990fddc581b1c356e88ad8cb8f81f60c06c32271f42ffface · Web / Linux pending

F305 · P15 · K197 K200 K201 · 1.0.91 · 2215bc4 / 411dcaf · scripts/check-employee.mjs 核对完整标题、图上年度、左下判断字号与位置、无右下说明。Windows 菜单验收覆盖换人、两列三行、宽屏切换、汇报和详情。 Chrome 24 × 7 · 350 + 8 passed · Windows RC2 F305 SHA256 ef7c218bf7f6aa0e98ea604178198a994de5b0d64180db7ab41e1e4067491349 · Web / Linux pending

P15 · K197 K200 K201 · 1.0.89 · a140354 + 6083b53 / 392899a · tests/portrait-label.test.mjs 检查构建文案。scripts/check-structure.mjs、check-peers.mjs、check-knowledge-entry.mjs、check-employee.mjs 实测顺序、追问、组织范围和试算。350 项通过，Windows 独立 Electron 通过，整机及生产 Web 待验。

F305 · P15 · K197 K200 K201 · 1.0.86 · e24d8b0 / 4629ced · scripts/check-employee.mjs 检查标题与年限坐标。Windows 菜单核对双列、三列、汇报、换人和点击年限进入详情。 Chrome 24 · 350 passed · Windows RC2 F305 SHA256 b62ec356451f953156bf841aee26ed5fdd713f76a880a628be7d5a6ec1674b38 · Web / Linux pending

P15 · K197 K200 K201 · 1.0.88 · 065360a / d8b941b · tests/organization-insights.test.mjs、scripts/check-department-charts.mjs 和 scripts/check-knowledge-entry.mjs 核查分界、缺月、首页与详情、知识库。独立 Electron 与 350 项测试通过。整机和生产 Web 待验。

P15 · K197 K200 · 1.0.87 · 57cfea7 / 4b28b6f · tests/work-priorities.test.mjs、scripts/check-structure.mjs 和 scripts/check-peers.mjs 核查第三卡无提醒，前两卡提醒与明细跳转保留。54 项测试与 Windows 独立 Electron 验证通过，综合包及生产 Web 待验。

P15 · F305 K197 K200 K201 · 1.0.85 · 0c02577 / e620abb · tests/organization-insights.test.mjs、scripts/check-department-charts.mjs 核对筛选、连续性、箭头与首页详情一致。350 项通过，独立 Electron 四种宽度通过。Windows RC2 综合候选包 fcdbbfe15beb 通过包内摘要及智能产品部排名、详情回跳验收。 生产 Web 待验。

F305 · P15 · K197 K199 K200 K201 · H089 H091 · 1.0.84 · 76dd903 / 80a4a4e · tests/employee-visuals.test.mjs 验证月份、布局和演示范围。scripts/check-employee.mjs 验证身份、趋势、技能、档案和问答。Windows 核对八个预装版本、文档入口、两种启动偏好和退出清理。 Chrome 24 × 7 · 6 + 20 prompts · Electron · 347 passed · Windows RC2 F305 SHA256 4c2673d46882cede6e1eeaf90693678b9e674e53dd54dd304808fc4ecec2c0e5 · Web / Linux pending

P15 · K197 K200 K201 · 0df590c · tests/organization-insights.test.mjs 和 scripts/check-structure.mjs、scripts/check-department-charts.mjs 核对定位变化、五张摘要、正常项无建议、首页与详情一致。54 项回归及独立 Electron 验证通过，整机和生产 Web 待验。

P15 · K197 K200 K201 · a523beb · tests/organization-insights.test.mjs 与 scripts/check-department-charts.mjs、scripts/check-knowledge-entry.mjs 检查月末 35 个同班制部门、规则、三卡和图文一致性。54 项回归和独立 Electron 验证通过。整机与生产 Web 待验。

P15 · K197 K199 K200 K201 · H089 H091 · 1.0.83 · 39b4215 / 0f4f9b8 · tests/employee-file.test.mjs、tests/employee-cards.test.mjs 验证档案、月份和技能。scripts/check-employee.mjs 核对六卡、详情与汇报。 Chrome 24 × 7 · 6 + 20 prompts · Electron · 345 passed · F305 / Web pending

P15 · K197 K199 K200 K201 · H089 H091 · 1.0.82 · d1504b1 / 4adbc22 · tests/employee-performance.test.mjs 验证断年和跨岗，tests/product-employee-scenarios.test.mjs 验证全组 22 人、20 个问题与任务明细隔离。 Chrome 24 × 7 · Electron · 338 passed · F305 / Web pending

P15 · K197 K200 K201 · 99b638b · 插件 99b638b 在 Windows 独立 Electron 用 scripts/check-department-charts.mjs、check-knowledge-entry.mjs、check-peers.mjs 核对四图、标准、汇报隐名及直属范围。52 项回归通过。综合包和生产待验收。

P15 · K197 K200 · 1.0.81 · 55b2df8 / 307b4f8 · tests/workbench.test.mjs 对照双入口与汇报状态，tests/organization-navigation.test.mjs 核对正文。 Chrome · Electron · 334 passed · 1 skipped · F305 / Web pending

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.80 · 8c3f055 / ecae25c · tests/employee-executive.test.mjs 逐人检查比较、原始分组及无考勤，tests/verify-personality.py 排除 337 名受保护人员，scripts/check-employee.mjs 检查七维、追问和切人。 P15 1.0.80 · Chrome 23 × 7 · 20 prompts · Windows Electron · F305 / Web pending

P15 · K197 K200 · 428ba83 · tests/work-priorities.test.mjs 与 scripts/check-work.mjs、check-peers.mjs 验证判断顺序、收起重开、知识库联动及直属下钻。20 项测试及 Windows 独立 Electron 通过。整机与生产待验。

P15 · F305 K197 K199 K200 K201 · 1.0.78 · d08ac36 / e1b3c39 · scripts/check-structure.mjs 调用 scripts/check-department-charts.mjs 核对首页四图、图下智询标识与分析建议、切换技能、详情往返和汇报。Windows RC2 integrated-3tVv8T 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.78。332 项插件测试通过，独立窗口深浅主题与名册回归通过。SHA256 68f01cf71a1cb70bfb43fabf47c0715c0115a2f895a97038c5fb82870d9d5137。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 · 1.0.77 · 373242c / 1b3f9e3 · tests/peer-insights.test.mjs、scripts/check-peers.mjs 和 check-work.mjs 验证点击定位、缺报和并列、公司同期、验收条件及知识库隔离恢复。Windows RC2 integrated-yprwiM 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.77。332 项插件测试通过，独立窗口深浅主题与名册回归通过。SHA256 107511c55d7e6b9d6fce23e9a74684e58494501db45bad61d50817691cbc69cc。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 · 1.0.76 · 72c0e42 / e9ffc4b · tests/peer-insights.test.mjs 与 scripts/check-peers.mjs 核验集团五单位、飞创十七部门、本部二十一部门、跨级追问、智能产品部下钻和逐级返回。Windows RC2 integrated-jRWwNW 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.76。328 项插件测试通过，独立窗口深浅主题与名册回归通过。SHA256 a3f432e50a11fddbbd39181d8daf79074491ececadfb0cb290416b2eb3883180。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.75 · ea9fbe6 / 4a08434 · 知识库试算 scripts/check-knowledge-entry.mjs（32b9430 / bbb123f）核对平均关注线上调后保留持续压力。tests/leadership-decisions.test.mjs、employee-insight.test.mjs 与 knowledge.test.mjs 覆盖错岗、持续负荷及单次采纳。Windows 综合候选和默认菜单已验收，Web 与 Linux 待验。 325 tests · 450 + 1000 scoped checks · Windows RC2 integrated-uZStN3 · SHA256 5dd07c376643d3b139a75bb85285a5ffa474ebd4bb762c0f44a068f66a4d7040

P15 · F305 K197 K199 K200 K201 · 1.0.73 · a5b1882 / 5c830c6 · tests/work-priorities.test.mjs 和 scripts/check-work.mjs 核对训练和监查、调配和培养条件、按需展开依据及知识库联动。Windows RC2 integrated-NvXvOx 验证两种启动选项、候选和默认菜单 1 的 8 项预装及 1.0.73。316 项插件测试通过，专项技能筛选和恢复通过。SHA256 58ba3b454096f7bceed18c56efc42092b19110db322689cdb225c625bc8d2ab8。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.72 · 66d8859 · tests/employee-insight.test.mjs 与 scripts/check-employee-dialogue.mjs 核查 20 题、依据对照、停止、回看及换人。HR_VERIFY_DIALOGUE=1 复验。314 项测试、50 人 1,000 组问答和五档窗口通过。综合包员工画布通过，生产待验。

P15 · F305 K197 K199 K200 K201 · ab9cb74 / dc0983e · scripts/check-work.mjs 复现失焦导致新增失效。独立 Electron 验证单击新增和应用，演示新增至 6 个方向、14 项工作，算法岗模型评测涉及 5 项。切部门、取消、删除和恢复通过。Windows 综合包已验，Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 4beb885 / 73de534 · 综合预览 1.0.72 已验收。 tests/department-decisions.test.mjs 和 tests/organization-review.test.mjs 验证职级与增编分开、异常优先及追问。scripts/check-structure.mjs 检查满编、中级下限、负荷和 20% 到 25% 的条件测算，拒绝试做及排期建议。 314 tests · Electron 1440 / 1240 / 940 / 768 · Windows standalone · Web pending · Windows 综合预览 1.0.72 · 66d8859 / 22671bf · integrated-ctPTG6。候选与默认菜单 1 验证 92 项预装标识及 3 项人力判断，覆盖综合洞察、询问增编、职级测算、知识库、重点工作与员工画布。候选另验办公、启动偏好及禁装项。生产 Web 待验。 SHA-256 945c7f946b281c0ca31759084cd995fae93f375f8eaeda14e0e6f0873df2f8dd

P15 · F305 K197 K199 K200 K201 · 1.0.71 · 5828f4e / b3a612c · check-work.mjs、check-knowledge-entry.mjs 核对卡片定位、分组、技能筛选、修改回显、恢复及部门隔离。Windows RC2 integrated-5cYY0M 核实两种启动选项、候选及默认菜单 1 的 8 项预装和 1.0.71。智能产品部 5 个长期方向、13 项近期工作、4 项模型评测关联及恢复通过。SHA256 991772225a797ff182b2701aecaa5a7d94b6a5957cd53666629569e8f6030451。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.70 · acf5f8e · tests/knowledge.test.mjs 与 scripts/check-knowledge-entry.mjs 验证年龄边界、调标重算、17 个部门、日月口径和恢复。309 项插件测试通过。候选和菜单 1 核验知识库、三维及员工入口，候选另验启动和办公。生产 Web 待验。 1.0.70 · integrated-3NfYhF · SHA-256 0abfadb9647b35fcb6395a4d65fb23183ea612293f18b0dba24bdeb589b5ce4e

P15 · F305 K197 K199 K200 H089 H091 · 1.0.69 · 5b105cf · verify-personality.py、employee-insight.test.mjs、check-employee.mjs 验证 777 组合成测评、337 名册隔离、五档窗口、反馈分歧、汇报和换人。 Windows RC2 候选及默认菜单 1 均通过，68 个界面标记和 21 项技能文件已查。Web 与 Linux 生产待验。 1.0.69 · integrated-Hqd774 · SHA-256 7f6b3ea6cd94f3f1c011452d9ed32776d5e651692e5bf0c16558742d2b4b60f2

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.68 · aa22f97 · check-structure.mjs 实点四项，package-windows-preview.spec.ts 检查旧导航和归档。候选及菜单 1 复验画像、职级试算、技能与工时，候选另验文档和重启。生产 Web 待验。 1.0.68 · integrated-QyVsdA · SHA-256 b43e115c547a8f3aba2775ac18dd58476f11644f04c89c517217ec6457ea2713

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.66 · fdd8999 · organization-review.test.mjs、knowledge.test.mjs、check-structure.mjs 验证职级归属、当日空值与图表联动。独立窗口四档宽度和深浅主题，17 个部门。综合候选核对三卡、试算和能力，运行数据区被标题遮挡，1.0.66 不切默认。回归 98e7fee 在知识库试算切换人员配置后再验三档图。1.0.68 · aa22f97 继承修复，27987ec 独立窗口实点四个数据区与两条入口并核对返回。303 项通过。整机结果另记。生产 Web 待验。 1.0.66 · integrated-HePdLY · SHA-256 d6dfcc5e196578e0b42da1a4feaf65ad52e1b0f15626084b2b005510e9a35acd

P15 · 1.0.65 · F305 K197 K200 · Windows RC2 integrated-TGOthM · SHA256 938abff8fb98a14a5220a7dce4aae6979aea8c7b5603cfb4e434a8d7d3efff19。综合候选及默认菜单 1 核对 8 项预装、43 个原有标记及 4 个员工画像标记、七维、单人汇报、追问、切换员工和原组织研判。候选通过两项启动偏好和文字首页验证。插件 2da0d57，桌面预装 8acbee2fc。未发布，Web 与 Linux 待验。

P15 · F305 K197 K200 · 1.0.65 · 2da0d57 · employee-insight.test.mjs 和 check-employee.mjs 核对登记缺项、任职阶段、雷达、追问及换人。Windows 独立 Electron 五档宽度、1114 名员工和 63 个组织范围只读遍历、7 项入口测试通过。综合预览单独验收。Web 与 Linux 生产待验。

P15 · F305 K197 K200 · 1.0.64 · e84f0f9 · department-decisions.test.mjs 和 check-structure.mjs 区分达标、精确目标和未满足条件。Windows RC2 integrated-NbqkWD 验证启动两选项，综合候选与默认菜单 1 核实 8 项预装，智能产品部试算 11/5/4 和追问。SHA256 b1ded645e3714afa5ddc0665ce58ba20b42e324e6ec72f2c177488ad26f7b970。Web 与 Linux 生产待验。

P15 · F305 K197 K200 · 1.0.63 · 42b6145 · check-structure.mjs 检查四张结构卡在四档窗口的中心偏差不超过 1 像素。Windows RC2 integrated-va1U1z 完整重启验证两种启动选项，候选与默认菜单 1 核实 8 项预装、组织与员工入口、四个洞察框，保留本地数据。程序 SHA256 4fd76e35c682570074ff72b34b8d589f61a589c3263a2f3b2bb674ce911af013。Web 及 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.62 · 39457b1 · knowledge.test.mjs 检查分档与缺口。check-knowledge-entry.mjs 检查切换模板、核对岗位、JD 解析、部门隔离和应用撤回。 Windows RC2 integrated-YxUjUH 与菜单 1 均通过知识管理、标签规则和智能产品部职级核验。8 项预装。SHA-256 为 160617f70524953d720f09269d61a53d8373b6f9aa4f68304476bb93dd918ec5。插件 main 合并 a2bccec。仅本机开发验收，Web 和 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.62-rc.1 · c2343c0 · check-structure.mjs 验证双入口、单一目标、两种主题和四种宽度。Windows RC2 integrated-iAqfEH 与默认菜单 1 核对 8 项预装及智能产品部初中高 10/6/4 对 12/4/4。程序 SHA256 e460c1a49d7a89f35d6bec8decc8b4e6d878fbe4460dc7427741affe0b371039。Web 与 Linux 生产待验。

P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.60 · 2a3f847 · check-knowledge-entry.mjs 检查首页直达 36 个标签、五个模块、语料查询及返回。tag-demo-check.mjs 验证发布、任务和结果。 Windows RC2 integrated-bp685W 与菜单 1 均从欢迎页直达标签总览，查岗返回后保留语料搜索。核对 8 项预装。SHA-256 为 60911310b9e893b4313cfb7e663c7c3690c2baef744dad9172cd1e446e2d072f。插件 main 合并 71d2551。仅本机开发验收，Web 和 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.59 · ac2bce6 · workbench.test.mjs 与 check-local-book.mjs 在点击前核对结构图选中和全部单位，再验证左侧导航往返。 Windows RC2 integrated-0mXveu 与菜单 1 首屏均见 5 家单位、57 个部门，搜索和切换通过，核对 8 项预装。SHA-256 为 97cc3c4a6fd58e9229d10b28d14300ffc033c8ad68db93cb566cf806fab590c3。插件 main 合并 a8156ae。仅本机开发验收，Web 和 Linux 生产待验。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.58 · e5663a0 · organization-insights.test.mjs、check-local-book.mjs 和 package-windows-preview.spec.ts 覆盖 777 名员工、337 张本部照片与包内头像标识。 Windows RC2 integrated-DwU481 与默认菜单 1 均通过头像和详情返回核验，8 项预装。程序 SHA-256 为 c4debc14c8359153460fa5d5fc136370b49831978de3d13947035fb371d024ff。插件 main 合并 e16d284。Web 和 Linux 生产待验收。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.57 · beaec5a · preview-hr.spec.ts 核对开发版本漂移可启动、错误数据目录拒绝，package-windows-preview.spec.ts 核对入口版本，check-local-book.mjs 校验目录、本部照片与人员归属。集团 57 个部门、1,114 人，飞泰 8 个部门、165 人。 Windows RC2 integrated-GajqNr 与菜单 1 均验证同名部门隔离、翻页返回、原主题和飞创画像。8 项预装，程序 SHA-256 为 4acc20283c269e71e265379c100fd007da1408bf63eb09a4499319a5eb697372。插件 main 合并 e7c6131。仅开发预览，Web 和 Linux 生产待验收。

P15 · F305 K197 K199 K200 H089 H091 · 1.0.55 · be8564a · preview-entry.spec.ts、preview-hr.spec.ts 和 package-windows-preview.spec.ts 验证旧库、版本及摘要偏差。飞创 435 人，智能产品部在册 22、在岗 21。 Windows RC2 integrated-SprScJ 与默认程序 SHA-256 均为 7744658e127cdc2e2394e2ddf68e11c250b0e711dd34b9c1fc2f17a212755308。8 项预装与菜单 1 已核对。插件主分支合并 563a963。本机开发验收，Web 和 Linux 生产未验收。

P15 · K197 K199 K200 H089 H091 · 144b5d1 · [人员队伍两行提示](portrait-insight.zh.md) · 离线快照与内存样本。280 项通过，2 项库测试跳过。单独 Electron 和 Chrome 验证两行跳转，5 个场景各 10 种宽度。未切换 F305 默认预览，未验实时库、Web 或 Linux。 `node --test tests/insight-level.test.mjs tests/organization-navigation.test.mjs tests/focus-reading.test.mjs` · `scripts/profile-focus-check.mjs`

P15 · F305 K197 K199 K200 H089 H091 · [智能产品部的岗位设置与人员配置](portrait-insight.zh.md) · 1.0.53 · 57249d6

运行 npm.cmd test 时设 HR_VERIFY_V2=1 并指向合成月报。HR_LAYOUT=portrait-v2 验证独立入口。package-windows-preview.spec.ts 核对预装。整机按菜单 0 和 1 复查，保留用户数据。旧检出台账的预览摘要和编号与 RC2 已有差异。

插件 57249d6 含合成月报 272 项、独立 Electron 与 15 种宽度通过。综合候选 integrated-ppN5Kk 与默认菜单 1 摘要一致 03a8b44ed085f748366943f695bc434f1de81037fd727a598685eff32b22eba8。核对 7 家单位、飞创 16 个部门、4 类岗位、3 年目标、4 种人员分组、智询、员工七维与退出释放。Web 和 Linux 待验，未发布。

P15 · F305 K197 K199 K200 H089 H091 · 2026-12-28 · [组织画像的队伍、运行与交付](portrait-insight.zh.md) · 1b33d82 · 插件 b3d99f8、1b33d82 的 268 项测试与独立 Electron 通过。55 表合成样本覆盖 72 个组织，224 次定位通过。综合候选 integrated-FiyeL3 和菜单 1 验证相同摘要 67bf7cdd58614144bcaae99d334ff6210da32f71a82fe8ea4fd1c1baed33dc4f。Windows 开发预览已签收，Web 与 Linux 待验，未发布。 测试二部在岗和核定均为 22，两个岗位分别多 1 与少 1。智能产品部两项交付排期冲突。交割部年龄构成及产业部差旅可回查。

P15 · F305 K197 K199 K200 H089 H091 · 2026-12-28 · [组织智询洞察按主题导航](portrait-insight.zh.md) · 4e77fe7 · 插件 268 项测试与独立 Electron 通过。1.0.46 综合候选 integrated-OzzQWL 先验收年度规划。1.0.47 在 Windows RC2 integrated-q6QIdV 及默认菜单 1 复验三卡、按期率、主题和下钻。仅开发预览，未发布，Web 与 Linux 待验。 Chrome 离线实样核对 13 种宽度，70 个组织切换 280 次，旧版另查员工 360。开发菜单未执行重置。

P15 · F305 K197 K198 · 2026-12-28。266 项插件测试，独立窗口六种宽度。Windows RC2 integrated-vIckoJ 候选和默认菜单 1 均核对单份图像、三个入口、组织四维和员工七维。仅开发预览，未发布。 安装程序 SHA-256 为 `9ebbc770485bd6288b7ff43284a449163e46358e7e284beaad82b34f22b902d0`。H089 H091 未修改，服务端摘要相同。候选和默认预览均正常退出，临时目录释放，见[光影版核验](portrait-pack.zh.md)。

P15 · F296 F305 K197 K198 K199 K200 K201 H089 H091 · 2026-12-28。桌面 Windows RC2 综合候选 integrated-zaBpvW 与默认菜单 1 实测 1.0.44（36e33c4），安装程序 SHA-256 为 `b4f985383f4ade8aabb12030252e0fc2e5e940f5c2aecf30915f8444cecbba3f`。集团三卡切换后查看七家单位，飞创列十四部门，智能产品部核实人员，员工七维返回通过。临时解压目录已释放。未发布。见[分层画像及验收](portrait-pack.zh.md)。旧线镜像与 RC2 既有编号和预览摘要不一致，跨检出检查单列，未改旧线。

A01 · F138 · 2026-12-28 · 桌面 1e467cadd。Windows x64 0.3.0-rc.2 开发预览 SHA-256 `81db9310f8594e86a8ef13b376e374e0d005baa9fec1836dfd946d66a6c4eb0f`。实机明暗两种主题下文字与输入框中心均为 776.67 CSS 像素，误差小于 0.01。重启核对欢迎页和上次会话，草稿、技能、文档首页和人力入口通过。按要求未运行数图功能用例。验收脚本补充响应类型检查。浏览器一次重连，独立复验通过，脚本静态检查通过。员工安装、Web 和 Linux 后端未变。

A01 · F138 · 2026-12-28 · [欢迎语居中](desktop-home.zh.md)。Windows 本机 Chrome。760 像素宽时原文字中心向右偏 22 CSS 像素。使用 desktop-greeting 容器后，390、760、1000、1440 宽度通过位置断言，文字与输入框中心误差不超过 1 CSS 像素，窄窗头像上置，明暗主题和减少动态效果符合预期。运行 `node --import tsx scripts/zhixun-alignment/verify-bundles.mjs --alone=zx-office --browser`，两组品牌和会话组件测试合计 56 项通过。仅改主聊天 CSS，插件能力清单与宿主接口清单无变化。上游清单合并重复路径并补齐两份既有聊天测试路径，复查通过。旧版检出的预览摘要及 F、K 水位仍有差异。

P11 · K093 H016 H035 · 2026-12-28 · [数图候选](../../plugin-project/zx-visual-workbench/docs/PRODUCT-BACKLOG.md) 4367ba572，数图 1.8.126，Windows RC2 综合包 SHA-256 `4831e2380b623e8286ca9c3c204b8ffdd94332597350c33ad038da474612d168`。独立资料目录下实测文档与数图三卡等宽等高、横向对齐，纵向差小于 1 像素。返回恢复主聊天输入，启动偏好及单图、图组、看板搜索和重启续编通过。扩展检查发现无数图前缀的原生会话仍出现在主聊天历史，项目对话未找到预览按钮。按要求停止数图测试，保留候选，未登记整机通过或替换默认预览。

P11 · K093 H016 H035 · 2026-12-28 · [数图首页](../../plugin-project/zx-visual-workbench/docs/PRODUCT-DESIGN.md) 1.8.126。Windows 本机 Chrome，构建和两组测试分别通过 16、220 项，零跳过。覆盖三张原创图卡、360 至 1200 像素、明暗主题、真实排序、模板排除、重试、检索和重开。首轮示例检查与重新打包重叠，分开执行后通过。画布对比度在主题动画结束后按 4.5 复核。单装仅加载侧栏与数图，第一次出现一次重连警告，同配置重测通过。开发归档、预装六包布局、卸载重装和 25 项启动测试通过。首页严格类型检查通过，整个插件客户端额外检查与 5ae879851 同有 31 条诊断。旧检出台账的预览摘要和编号水位仍不一致。

P15 · K197 K198 K199 K200 K201 H089 H091 F305 · 2026-12-28。1.0.41 插件 7651e3a。类型检查、263 项单测通过。标准与头像包独立 Electron 检查两种组织选择、七家单位、81 个部门、搜索返回、智询首键、标题居中、九维、360、36 项标签和深浅色。另验读取失败恢复、键盘、16 组边界、375 至 3440 像素首页。两包分别核验 16 项名称和 23 份文件。RC2 预览 7 项、隔离数据 6 项、打包回归 84 项、构建 11 项通过。integrated-WNWx5l。Windows RC2 综合验收及默认菜单 1 启动通过，已签收。旧线目录对照仍显示台账上限 F315、K199 与 RC2 F317、K201 及默认摘要差异，本轮前已存在。正式发布、Web 与 Linux 生产环境未验。

A01 A02 A04 A05 P01 · 2026-12-28 · [首页整机复验](desktop-home.zh.md)。桌面 7ee78e230 和公共插件 3bacd9b、127cf22。缺少工作区时鼠标和回车可从输入框打开选择器，取消保留输入框，相关单测总计 1,161 项通过。Windows RC2 integrated-uUDgzn 实测三个独立入口、手动展开时当前文字页选中、四个办公首页、合成 DOCX 保存重开和两种启动偏好。重新启动测试与其他预览串行。更新人力 7651e3a 后，在 integrated-WNWx5l 核对进程和内置运行时 0.3.0-rc.2、八项装配、P05 排除、技能直达、44 像素动画、26 像素欢迎语、草稿、折叠与返回。办公 0.30.21、人力 1.0.41-portraits.5、数图 1.8.125。复验三次启动，默认入口与候选摘要一致。仅开发预览，未发布。SHA-256 958aee9dbb4a016efaf9fba81b9d68ba33e1b8cd181c141318c02be1d006a87d

A01 A02 A04 A05 P01 · 2026-12-28 · [桌面首页](desktop-home.zh.md)。先同步公共插件 3bacd9b 的验收脚本。Windows 本机 RC2，43 个测试文件 1,160 项、桌面预览 25 项、离线生命周期与卸载重装通过。Chrome 各验单装与组合清单共六组，文档 0.21.8、人力 1.0.41、数图 1.8.125。核对 760 像素静图、1000 及 1440 像素深浅主题、原动画、44/26 像素欢迎区、普通聊天输入、技能直达和三项面板进入及收起。首次单装文档有一次回环服务重连告警，原断言未变，六组重跑通过。F158 F161 的专属会话排除及保留原数据由导航与列表单测覆盖。台账与编号本机核查通过，旧检出的摘要与 F、K 编号上限有差异。此处仅记录源码和浏览器，Windows 成品单独核对，Web 与 Linux 生产未验，未发布。

P15 · K197 K198 K199 K200 K201 H089 H091 F305 · 2026-12-28。1.0.40 插件 92859db，类型与 262 项单测通过，独立 Electron 验证标准包与头像包。核对 375 至 3440 像素布局、组织全图、两个员工、36 项标签、旧书签、月度读数、证据和 503 重试。RC2 预览 7 项、隔离数据 6 项、打包回归 84 项、构建 11 项通过。Windows 候选 integrated-vClp95 和默认程序已验收。综合程序实测八个插件版本、四个办公首页、七单位、81 个部门、九维画像、智询、汇报、知识库和返回主会话。开发预览已登记。生产与正式发布待验。目录与 6 项用例、12 组双语配对、P15 的 17 个定位和 8 个新增文件定位通过。全仓 verify-ledger 及其旧检出对照在并行改动的 F155 SidebarRoot.tsx 定位 launchers.sort 处停止。目录对照另报旧检出默认摘要、F 与 K 编号上限差异。未修改侧栏和旧检出。

K201 · 5353f83 · 1.0.39。K197 K200 H091 F305。scripts/reorganize-feichuang.py 将飞创 402 人归入 14 个直属部门。runtime/profile_queries.py 按首次入集团日期计新人，src/scope-insights.ts 显示智能产品部 20 人中 10 人为新人。 升级配套 FC14 批次，保留旧库及个人标签库。按批次隔离结果，内部调动不重置入职日期。 K201 · 插件 6688a94 的 tests/feichuang_test.py、portrait_source_test.py、profile_coverage_test.py 和 260 项测试通过。Windows RC2 integrated-rCvJyv 及快捷方式核对部门人数、50% 新人和员工归属。 仅本机开发预览，未发布。Linux 生产待验收。

P15 · K197 K198 K199 K200 K201 H089 H091 F305 · 2026-12-28。插件 302aef8，回归 c3f0c37。1.0.38 类型、260 项单测、两个包的独立 Electron、1450/1060/760 布局与键盘、花名册两单位、360 标签与汇报退出、对话及引擎通过。RC2 预览测试 7 项、数据隔离 6 项、打包回归 84 项和构建 11 项通过。integrated-2iOPY9 隔离实机验收通过，四个办公首页、抽屉、7 个单位和 88 个具名部门、集团三卡、九维、搜索返回、36 项标签、返回主会话均正常。更换默认程序后已登记回执。无 Linux 生产或正式发布结论。 RC2 主台账和目录用例通过。与旧检出的两项 --compare 均因默认程序摘要和 F、K 编号上限不同而未通过。旧线未修改。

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

P15 · K200 K197 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。Windows RC2 integrated-OJ2zS5，先构建公共插件 be52dbf，再校验 F305 的 1.0.11 与 1.0.11-portraits.5。常用宽度默认显示智询对话，窄窗按需展开，汇报时隐藏。组织四维与员工五维使用原看板和同月依据。插件 193 项、桌面预览 13 项、工作区 171 项及五组独立 Electron 检查通过，覆盖 43 个维度入口、32 条判断、78 个图组、深浅主题和功能栏。综合候选和默认程序验证标题标识、原生问答、汇报、二部工时看板、员工查询与返回主会话。候选另验员工基本信息、工作投入、八项装配、人力摘要、办公标识、Word 首页无对话框、Excel、PPT 及 P05 禁装。只更换 F305 装配输入，底座和 H088 至 H092 权限、会话组件及释放规则不变。保留用户数据。旧检出台账镜像有差异。Web 和 Linux 生产未验，未发布。SHA-256 2ff6f189de8bac447962d742c218b5c0db619c23af108e45d2f212c4fb1da7eb

P15 · K200 K197 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。Windows RC2 integrated-KHxhzJ，公共插件 2bbf8c5，1.0.10-portraits.5，文档 f216b49。独立 Electron 同窗、图文全展开，主区滚动距离由 2425、2111、1642 分别降为 1301、1169、649 CSS 像素，依次为全集团、信息科技二部和高帆。验证页内直达、返回、功能栏换行、深浅主题、43 个维度及 32 条判断。插件 193 项、桌面预览 13 项、工作区 171 项及五组独立窗口检查通过。候选和默认程序实测原入口、汇报、部门下钻、员工搜索及返回主会话。另验八项装配、人力摘要、智询标识、Word 首页无聊天框、Excel、PPT 及 P05 禁装。仅更换 F305 输入，底座行为及 H088 至 H092 权限不变。保留本机数据。旧检出镜像有差异。未发布，Web 和 Linux 生产未验。SHA-256 f25729f1f03dd3459e436bd033405241240db6efb6115a41da0533d6212b6022

P15 · K200 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。Windows RC2 综合预览 integrated-b98vlW，公共插件 d853c2b，1.0.9-portraits.5。组织四维、员工五维统一 11 月底稿，按原入口默认展开完整图文。193 项测试及四组独立 Electron 通过。basis 覆盖 43 个对象维度、32 条综合评价和头像，另验 27 个画面、67 组图表、高帆加班、李安夜班和张晨首月。候选和默认程序实际打开，核对 1,532 人、部门 52 人、七位员工、交接、深浅阅读、试排、汇报和返回主会话。候选另验八项装配、头像包摘要、智询标识、无聊天框的 Word 首页、Excel、PPT 及 P05 禁装。13 项入口与预览测试和 171 项工作区测试通过。F305 只换插件输入，底座清单与 H088 至 H092 的权限及调用路径不变。保留用户数据，旧检出台账有差异。Web、Linux 和生产未验，未发布。SHA-256 4c0675d094048e921931c2d70fd69623b7caa355d14c55172542d07c6770849a

P15 · K200 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。Windows RC2 综合预览 integrated-gxkozd，7f22884，1.0.8-portraits.5。集团、信息科技二部、七位员工从组织选择和花名册直接进入。核对 1,532 人、部门 52 人、姓名与工号、交接下钻、返回、精简与完整、试排和汇报。191 项测试及独立 Electron 三组通过，含 27 个维度页面和 78 组图表。候选和默认程序均已运行，验证工作台抽屉、返回主会话和程序摘要。候选另验八项装配、智询标识、办公首页、Word 首页无聊天框、Excel、PPT 和 P05 排除。保留用户数据。底座、宿主权限及接口未改。旧检出台账仍有差异。Web、Linux 及生产未验，未发布。SHA-256 5f029db6e087bc92e1db6e2090ebf2797b86503a18c420cfc60a4bbc65312879

P15 · K200 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。标准综合预览 integrated-s30qtR，插件 680ba67，1.0.7-portraits.5。分点综合评价，组织四维与员工五维精简、完整同源，依据和专题可达。191 项测试通过。独立 Electron 覆盖集团、七单位、三部门、四员工与九个演示对象，27 个维度画面和 78 组图表解读。Windows RC2 核对应用标识、8 个插件、办公三首页、智询标识、P05 排除、抽屉进入人力、工时比较、趋势月份、交接、试排、汇报、返回主会话及默认程序摘要。原用户数据保留。旧检出台账与 RC2 存在差异，Web、Linux 与生产权限未验。开发预览未发布。SHA-256 96fffd6af1c4940506526dc91d924beb550a4ea900267bfb2deea9454ef45335

P15 · K200 F305 · [智询洞察](portrait-insight.zh.md) · 2026-12-27。标准综合预览 integrated-2Atx2f，1.0.6-portraits.5，插件 f591e61，入口回归 c78b4b5。实测应用标识 com.dceharness.desktop、8 项插件、办公三首页、智询标识、退役包排除及抽屉进入人力。汇报模式、依据、机构下钻、员工和返回主会话通过。快捷方式目标已核对摘要，用户数据保留，未发布。SHA-256 fe90ec52db8146b37f69a9f910bf62695ac3b8f28d8ddd271d53c0ee132fdf64

入口核对须使用标准综合预览。带 --hr-local-data 的离线包使用独立标识 com.dceharness.desktop.offlinehr，单独运行通过，但不能替换快捷方式目标。本轮首次切换因标识不匹配恢复了原程序，随后用标准综合包复验。

2026-12-27 · P15 / K200 · [智询洞察](portrait-insight.zh.md) · 1.0.6，f591e61。Windows 独立 Electron 通过集团、七个单位、本部三个部门、四名员工、深浅主题，九维共 27 页和 78 个图组。188 项测试通过。未调用真实模型，Web、Linux、实际阅读时间和发布待验。

P15 · K201 F305 H089 · [按字段制作标签](portrait-local-data.zh.md) · 2026-12-27，RC2 综合预览 integrated-kJc5Qy，1.0.5-portraits.5，源码 4e2c25c。独立候选实测从新建和数据源入口发布三条规则、回读、查看任务。快捷方式菜单启动复核 912 项目录、74 个可计算字段、分页、检索及按部门筛选。核对八项预装、品牌、办公三首页和退役包排除。SHA-256 d6d7b0883b02d1be3192c544c8d9e882836367bc47a4ea065ab2233079e45b24。未发布。

P15 · K201 F305 H089 · [标签分析](portrait-local-data.zh.md) · 2026-12-27，RC2 综合预览 integrated-6UgP2r，1.0.4-portraits.5，源码 5a056fe，测试 21aab4b。桌面菜单启动，八项预装、品牌资源、办公三首页和退役包排除通过。隔离标签库实测四次发布、重启、停用恢复、九个维度和个人依据。SHA-256 959a3596ace4b48ddf6f4c170d27352e4d2d02a4307a4beca064073a6d6ca82e。不更改员工安装与生产。

P15 · K199 F305 · [原生画像会话](portrait-chat.zh.md) · 1.0.2-portraits.5 · a95926b · 取消输入区与计算依据的“本地演示”字样。继续本地回答，无模型开关。 Windows RC2 插件类型检查和 182 项测试通过。独立 Electron 覆盖原生组件和模拟流。移除标签后曾测得发送按钮右侧留白 246 像素，修正后 conversation-demo.mjs 验证为 0 至 24 像素。 Windows RC2 综合包已通过洞察输入框右对齐、组织和员工无模式标签、切换对象、停止、启动标识、Word 首页和退役包排除检查。Word 新建后旧模板退出初次超时，同包隔离复测通过。已替换默认预览，未改用户数据。Web 和 Linux 未验收，未正式发布。 SHA256 `78a5484a7f2c3c3f6316da99c881d9276237332b26b9211eb34a5793adcc5880`.

P15 · F315 K199 H089 H090 H092 · [原生会话与本地演示](portrait-chat.zh.md) · 1.0.1-portraits.5 · 4854d9a · Windows RC2 综合预览固定本地演示，画像历史按对象隔离。无模型开关、调用或用量。未发布。 插件类型检查、181 项测试、独立 Electron 本地回放和模拟流通过。桌面原生组件 48 项及启动菜单测试通过。

2026-12-26 · 插件 main 7bf1033，打包源码 4854d9a。Windows RC2 综合包通过组织回答中切到员工、停止清空、洞察零生成请求、返回主会话和 Word 深浅主题首页检查。P05 成品禁装检查通过。默认程序已替换，保留旧程序，未改用户数据。旧线台账编号和预览摘要有差异，Web 与 Linux 未验收。 SHA256 `6ee0cd3fb9d4eff51ec77467aa5ca523add50e9966249b441156f02c5013d69a`.

P15 · F315 K199 H092 · [画像专用会话](portrait-chat.zh.md) · 1.0.0 源码 a0ea951 与 RC2。Windows 隔离 Electron 复验原生编辑器、模拟思考和正文、用量、停止、重试、切换对象及独立回退。未启用模型或更新安装包。

P15 · K197、K198 · [双概览和九维](portrait-nine.zh.md) · 0.1.39-portraits.5 · 80ec4ff · Windows 综合预览已更新。桌面快捷方式经启动菜单进入组织概览，隔离验收通过全部 44 种页面组合。

P15 · K197 · [员工与组织专项功能栏](portrait-ribbon.zh.md) · Windows 默认预览 0.1.39-portraits.5，插件 80ec4ff 含 7977831。11 个按钮正常亮度，点击不执行操作。未发布。

P15 · K198 · [男、女通用头像和部门照片](portrait-faces.zh.md) · 0.1.37-portraits.4 · e7b5fdb

F304 / F305 · [P15 · 九维画像打包](portrait-pack.zh.md) · 根目录 Windows pilot 默认装配九维画像，正式预装不变。

2026-12-24 Windows x64 本地预览 · 桌面 93a92e114，公共插件 1c8a5b5，文档工作台 0.30.21。F296、K194、K195 实测通过。先验独立候选再替换默认程序，SHA256 `03225b61d3ddc1eb9b0bba1a23f3fac6930c68d30733148dfb76998abc7de821`。原 0.30.20 文件摘要 `8634d5dda817a524ee9bb0104690badf1b8c3c581123d6a7ffdaa4208c0ccd0b`，已留存供回滚。对照七个插件，只有办公版本变化。办公首页图片与智询标识逐字节核对，深浅色及返回首页通过。核对三种专业页图标、四个打包标题和退役记忆包禁装。预览数据校验一致。未更改正式预装，未发布。

P07–P10 K194–K195 · [文档工作台 0.30.21 智询标识](../../plugin-project/zx-office/docs/architecture/OFFICE-BRAND.md)。双端首页共享本地图标，编辑器标题由插件构建。升级复验摘要和标题，冻结旧包保留 K162、K163。底座及宿主接口未变。

A09 · C02 · D03 · F298–F301 · H087　[Windows 独立研发包](research-edition.zh.md)　分开记录源码检查、ZIP 实测与未测范围。

P07–P10 K190–K193 · [公共办公 0.30.20 操作权限](../../plugin-project/zx-office/docs/verification/OFFICE-AUTHORITY.md)。只读禁写，原生工具按本轮授权执行。升级复验回放和保存。底座、宿主接口、预装不变，生产待验。

P07 K188、P08 K189 · [公共办公 0.30.19 开发验证](../../plugin-project/zx-office/docs/verification/WORD-FONT-PICKER.md)。Windows 文件框临时置前。明确的选区字体要求直接设置字符格式，原文不变。升级复验取消、选区漂移、修订和另存重开。底座、宿主接口和预装不变，RC2 隔离整机专项通过，生产待验。

[English](verification.md) | 中文

**统一台账 · 2026-12-24**　63 个主项，590 条明细，936 个双向关联。底座 F001–F305，插件 K001–K197，宿主 H001–H088。原有 512 条、RC2 新增 41 条、公共办公新增 35 条、公共人力新增 2 条。不同版本的记录可以一起检索，生效范围和验收结果须按版本判断。 [编号迁移与核查](maintenance.zh.md)

## 2026-12-24 桌面启动菜单与本机端口

F296 · 本机快捷方式由最小化直启改为正常窗口显示菜单。按快捷方式保存的路径及参数实测，提示默认 1，输入 0 正常退出。未执行清空。脚本回归覆盖显式菜单、无参数菜单和直启。未重打包，插件装配和宿主接口不变。

Windows x64 隔离预览包摘要前缀为 9a0ab9c9c498。Electron 文件版本 0.3.0-rc.2，日志显示的 127.0.0.1:61010 由该进程的 profiles/desktop 子进程监听，端口随启动变化。官方基线同样使用本机宿主，转发其启动输出。不要分享带 token 的地址。此检查不代表所有网络请求均只访问本机。

## 2026-12-24 桌面记忆插件退役

P05、D03 · F297、K013–K016、K038–K049、K156、K183、H027、H077、H085。起点 `ef3ec80e9`。新版 Windows x64 桌面和后续升级不再安装 dsh-mnemon、dsh-mnemon-source-runtime、dsh-mnemon-source-documents 或 dsh-mnemon-strategy-default-three-tier。移除摘要授权、构建入口、市场候选、Cordis 及提示顺序适配。历史归档、旧版回滚和用户数据保留。旧聊天修复仅作历史记录。

`node --import tsx scripts/zhixun-alignment/verify-mnemon.mjs` 现检查退役状态。标准版 5 个插件、6 个归档，冻结预览 7 个插件、9 个归档，其他冻结输入逐字段不变。两组桌面集成检查通过。候选和装配测试 30 项，对齐测试 14 项。离线归档验证通过，额外源码布局检查缺少侧栏开发目录 dist/index.js，未重编侧栏。静态检查仍有原有诊断。

Windows 预览 SHA256 `9a0ab9c9c4981698d8e2e94d64ee4b63738e292dae1ce9a66c375f8152d3cc5d`。设置 ZHIXUN_DESKTOP_TEST_RESOURCES 后，检查在旧包检出记忆主包，在新包确认依赖、运行时、归档及本地市场均无记忆包。成品测试 36 项通过。新配置未生成记忆目录，MiMo 合成对话先答 123，重启恢复会话和草稿后追问得到 456。欢迎页启动进入不同空会话。旧配置原有“更多”及记忆入口均已消失，历史会话从 321 续答 654，原有错误和提示保留。新会话答 789，两种配置的新对话日志均无记忆提示段。旧配置 10 个记忆文件的内容及修改时间摘要一致。

本机隔离验收证据 `AI_Project_Dev/outputs/desktop-web-rc2-20261222/retire-memory-20261224`。Windows 本机预览，未发布。没有测试员工数据、生产市场或 Web。

## 2026-12-23 桌面聊天写入修复

D03、P05 · F297 · K183 · H085　Windows x64，DSH 0.3.0-rc.2，开发分支 `upgrade/desktop-web-rc2-20261222`，改动前提交 `4b2a49685`。旧 RC2 包 `3774afdad328` 在隔离配置跳过登录后，首轮报 `session event "system/message" carries non-JSON-serializable data`。会话中该轮以错误结束，没有系统消息和模型请求。原因与退出条件见[插件契约](plugin-contracts.zh.md)和[升级复核](upgrade-runbook.zh.md)。

当时使用旧版核查脚本和本地冻结的 dsh-mnemon 0.5.45 及实际 RC2 会话存储运行 `node --import tsx scripts/zhixun-alignment/verify-mnemon.mjs`。原包全开、无策略、关闭路由均拒写，无视图成功。候选副本四例均写入一条。候选测试 8 项、桌面对齐测试 14 项、成品测试 36 项通过。冻结组合检查覆盖 8 个插件和 13 个归档。打包同时补齐台账核查函数已有的第三个可选参数类型声明，不改变运行逻辑。

默认 Windows 预览包 SHA256 为 `1350fb696be34a59ca7ea916083926c054df03ed361e94597504e174bb4e08b2`。隔离配置中，MiMo-V2.6-Flash 对合成首问回答 123，按每位加 3 的追问回答 456。F158 选择上次会话，完整重启后恢复原 ID、两轮消息和草稿，继续追问得到 789。解压会话日志可见历史、策略、路由顺序为 148、149、150，三轮均完成。切回欢迎页重启进入不同空会话，无原草稿。更换默认包后用原失败配置打开同一会话，再发合成请求得到 321。历史错误保留，新增轮次完成。

本机证据在 `AI_Project_Dev/outputs/desktop-web-rc2-20261222/chat-event-20261223`，核对 chat.jsonl、events.jsonl、before-session.json 和 recovery.jsonl。仅验收桌面预览。未使用员工数据、未测试生产身份或 Web，未发布。

## 此前默认入口切换记录

D04、D02、P12 · F296　原应用包未重编。新启动器在相邻服务目录缺失时通过 Git 公共目录定位开发市场公钥和代码工作台项目，保留显式配置。仅变更桌面开发入口和基线，插件装配、宿主接口、员工安装和 Web 均未变。

Windows x64 实测。桌面快捷方式启动智询，进程文件版本 0.3.0-rc.2，窗口响应正常。4 个子进程引用新版数据目录，未见旧目录引用。旧快捷方式副本与原件逐字节一致，旧包摘要未变。启动器回归及 20 项成品测试通过。退出后本轮临时解压目录已回收。未运行旧用户配置，未验证开发市场和服务端业务。

F158 在独立数据目录完整退出重启。有历史轮次时，上次的会话恢复原 ID 和合成草稿，欢迎页进入另一空会话。只有未发送草稿且从未开始轮次时，欢迎页可复用该空会话并显示原草稿。跳过登录后提交合成消息，客户端报告 system/message 序列化错误，当时未能验证模型回答。后续修复与复测见上文 F297。

核查范围。两份台账均有 562 条明细、888 个主项关联，14 项桌面对齐测试通过。全工作区核查仍因 Web 当前分支与锁定分支不同而失败，未切换 Web。仓库级文档检查另有类型对照、文档预算、历史链接、双语配对及生成目录等问题。局部通过不代表全仓通过。

## 统一清单时的历史验收

本轮仅统一文档和检查工具。两份中英文清单逐行比对通过，三处旧编号已迁移。RC2 源码核对涵盖 70 个试点字段、18 个受管规则和 473 个定位项。112 行提供相关测试文件路径。文件存在不证明行为覆盖，本轮未重做桌面整机或 Web 验收。

Windows，Node 24。两份台账经 verify-ledger.ts --compare 核对，各自覆盖 652 和 607 条桌面路径，14 对文档在两个检出中分别通过翻译一致性检查。RC2 的 13 项对齐检查与 desktop-pilot.node.test.mjs 的 20 项测试通过。Vitest 通过 managed-settings 3 项、main-startup 209 项、pilot-candidate 8 项、pilot-cleanup 5 项。在 plugin-project/dsh-context 单跑 packageMeta.spec.ts 通过 4 项。旧线另跑 10 项对齐检查，含重复用例，不合并计数。

桌面 0.3.0-rc.2 原树与冻结快照匹配。全工作区 verify-baselines.ts 因本地 Web 分支 feat/office-history-web 与锁定分支 release-0.0.1 不同而未通过。保留现状，未切换分支或改写 Web。

以下旧记录保留当时统计。

本页保留历史依据。新版的版本边界、复核命令和待验收项见[桌面 0.3.0-rc.2 升级记录](desktop-rc2.zh.md)。

2026-12-23　在 Windows 本机用隔离宿主与 Chromium 分别启动默认、集成、冻结开发、治理和业务本体清单，验证办公场景和合成记忆写入。详见[新版实测与边界](desktop-rc2.zh.md)，安装版和生产环境待验收。

[总目录](README.zh.md) · [版本](versions.zh.md) · [跨端用例](parity-cases.zh.md)

## 2026-12-22 定制盘点

**三张清单核查。** 62 项对应底座 284 条、插件 155 条、宿主及配套接口 73 条，共 512 条明细、769 个双向关联。试点覆盖文件展开 69 个字段，其中 26 个为组件 disabled 值。另核对个人可写范围和远程受管动作。内存样例分别删关联、加未知编号、翻转开关、漏白名单行、错挂接口和改写拒绝前缀，六例均被拒绝。复验见[维护约定](maintenance.zh.md)。此结果只说明所列范围的静态一致性，未运行新版、安装包、双端联调或生产权限测试。

| 范围 | 证据与当前结论 | 仍需确认 |
| --- | --- | --- |
| 桌面文件级核查 | 旧官方 Git 树与 本次基准 的 607 个差异路径登记到主查组，另核对插件目录、包声明、预装版本和未提交路径 | 文件级定位未验证所有业务语义。尤其是存储、权限、测试快照缺项和编译产物 |
| D03 整合预览 | 盘点前执行整合清单装配，工作台抽屉 0.1.13 与锁定 0.1.12 不一致，在版本检查处停止。办公存在独立差异 | 未生成可验收的全量预览，未修订版本。以签名制品及终端实测重新确认 |
| U01、U06 办公 | 本机开发记录 `plugin-project/zx-office/docs/verification/OFFICE-DUAL-RUNTIME.md` 含 Windows 候选 0.29.54 和分阶段 Linux 试验。单列于工作区 | 未覆盖全部文档操作，不能据此推定 Web 生产或当前桌面全量版本已通过 |
| S01 至 S05 | 核对治理服务源码、协议和控制台说明，定位 66 个源文件 | 未连接真实服务，未验证现场权限、制品或终端回执 |
| P01 至 P14 | 12 个源码目录、两份市场源码共用制品、办公多个功能共用一包，见[插件关系](plugin-contracts.zh.md) | 无公共插件双宿主整链路通过结论，选装与实际部署按环境核实 |

## 复用的历史证据

以下来自[此前对齐核查](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/alignment/web-release-0.0.1-20261222/docs/zhixun-alignment/baselines.md)。本轮未重跑业务回归，也未升级客户端。

| 对象 | 已记录结果 | 不可外推的范围 |
| --- | --- | --- |
| Web c9d271c · Windows | DSH 25,980 项校验和补丁重放通过，主站和 SDK 测试 575 项通过，类型检查与 Vite 构建通过。曾有并行端口提示，串行复测通过 | 不代表实际 Chrome 86 或 Linux 生产后端通过 |
| W01、W04、W06 · Chrome 159 | 本地构建配合模拟接口验证身份、个人记忆、会话分支 | 只覆盖对应脚本中的合成场景 |
| 桌面 首次对齐基准 所在工作区 | ui-chat 三个测试文件 241 项通过 | 未在 本次基准 的完整安装包上复测，不代替员工现场验收 |
| 办公专业场景 | [文档总验收](../../plugin-project/zx-office/docs/verification/OFFICE-VERIFICATION.md)、[文件回访](../../plugin-project/zx-office/docs/verification/OFFICE-CONVERSATIONS.md)、[Word 试点](../../plugin-project/zx-office/docs/verification/WORD-PILOT.md)、[Excel 评测](../../plugin-project/zx-office/docs/verification/EXCEL-EVALUATION.md) | 各文档按实际记录的包、软件、数据和分支判断，不把单项结果合并为全量发布 |

## 后续新增记录

每批按编号追加日期、关联需求、仓库和提交、制品版本与摘要、宿主与后端、测试身份类别、使用的合成样本、操作、期望、实测、恢复结果、证据位置和未覆盖项。复测追加新记录，保留失败结论及适用版本。敏感材料、完整日志、用户数据和原始截图只留在受控本地目录。

## 公共办公开发记录

**P07、P09、U01**　K180 至 K182、K165 至 K168、H081 和 H082。0.30.16 两端程序处理同一 XLSX，得到 15 和 27，文本、布尔、错误、原件校验通过。试用加载实际 Web 包和 Linux 引擎，使用模拟 Java 和部分替代内核。完整宿主、真实身份和内网部署待验。底座清单无变化，F209 预装与入口校验未改。

**P07、P09、U01**　[K169 至 K173、H083 和 H084](office-independent-0.30.17.zh.md)。核对独立构建、三类文件和双端包，见本轮增量台账。底座 F209、预装与授权入口均未修改。正式企业身份和独立 Linux 环境仍待验证。
