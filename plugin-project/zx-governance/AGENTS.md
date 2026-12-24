# 数据治理工作台

- 本目录维护独立插件 zx-governance。主面板与抽屉目录同名，选装和候选预览与正式预装清单分开。运行时遵循上层零公网要求，MCP 关闭。只连宿主批准的本机 WeKnora 隔离候选库，模型用宿主企业通道，演练记录和实库记录分开。
- 变更步骤、检索、模型或授权时先补 tests 用例。Node.js 24 下执行 npm.cmd test、npm.cmd run typecheck、npm.cmd run verify:browser 和 npm.cmd run pack:offline。构建后执行 node scripts/remote-browser.mjs，使用随机本机端口及隔离合成数据验证库接口、六步模拟模型调用、暂停续跑与撤回。Windows 候选包按 scripts/manifest.mjs 生成清单并从 scripts/desktop.mjs 验收。脚本使用独立员工配置，禁止写默认预览。
- 首次进入语料工作区，批次检查以当前筛选范围内的已锁定原件为准。企业 AI 补充分析只在员工显式选择后执行。修改清单、证据定位或检索预览时先运行 node --test tests/desk.test.mjs，检查引用过期拒绝、无效建议过滤和预览不写决定。单件助手按需展开。收件、风险排序、后台预审或签收连办变更先运行 node --test tests/triage.test.mjs。预审与前台录入分开校验任务和修订号。预审仅在导入前勾选或经办人单件触发时调用企业模型。复核建议不能覆盖原件、登记值或人工决定。真实开发探针 node scripts/synthetic-model.mjs --triage-proof 仅使用内置合成制度，重开时断开外部模型。
- 治理对话随任务保存。用 node --test tests/assistant.test.mjs 验证引用、追问、重置和中止。浏览器核对原件与对话双向定位、窄屏切换、返回续办和离线提示。引用只接受员工选定的行或可在原件唯一定位的逐字片段。模型返回的行号不可直接驱动界面或签收。开发模型只用 scripts/synthetic-model.mjs 内的固定合成材料。
- 语料库按员工配置和任务 ID 隔离，禁止按标题覆盖。导入后原件锁定，清洗只写处理决定。涉及收件与清洗时先执行 node --test tests/cleaning.test.mjs tests/library.test.mjs。保留正常续行、空条与重号、标题丢失、页脚、附件、模型建议、跨窗口和批量撤销测试。变更诊断时禁止让建议直接写入决定或复核理由。
- 批量评测每题保存一次，续跑从已保存题数开始。重测不得复用人工评分。浏览器验收可用 ZX_GOV_CHALLENGE 指向本地 28 题扩展集，用 ZX_GOV_REPORT 指向工作区外的截图目录，核对异常优先、窄屏当前步骤和不达标禁止开通。
- 制度正文、人工评测记录、企业配置与验收截图保留在本地。合成服务、固定演练和企业实库验收分开报告。复核材料必须包含错版、无依据和命中同词但条件不同的问题。
