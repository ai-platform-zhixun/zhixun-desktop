# P15 · 画像专用会话

P15 · K197 K199 K200 H089 H091 · 144b5d1 · [人员队伍两行提示](portrait-insight.zh.md) · 绿点仍显示具体情况。黄点指出无人到岗、缺超、职级分布或年龄提醒，点任一行定位对应证据。不能由岗位人数推断复核职责。 保持独立运行，仅消费已获授权的当前汇总，不新增跨工作台依赖、权限或生命周期。

P15 · F305 K197 K199 K200 H089 H091 · [智能产品部的岗位设置与人员配置](portrait-insight.zh.md) · 1.0.53 · 57249d6

src/ProfileDialogue.tsx 复用原画像对话组件。首项打开左侧会话，支持推荐问题、自由输入、停止、新建、收起和恢复。切换对象清空回答。演示在当前已加载信息上本地作答。未新增模型、权限或依赖。

P15 · K199 K200 H089 · 1.0.41。`ProfileRibbon.tsx` 的智询控制当前对象的对话，智询洞察切回解读页。`Organization.tsx` 根据活动页选择洞察对话或维度对话。汇报期间隐藏对话，退出后恢复。传统看板不新增智询入口。点击更多可查看数据说明及适用的刷新、重生成和专题操作。现有权限、停止、清空、失败恢复和资源释放逻辑不变。`profile-height` 核对焦点、收起、模式恢复和推荐问题。

P15 · K199 H090 H092 · 1.0.40 · 92859db。首屏重排沿用原对话、范围、身份和汇报权限。`HR_LAYOUT=profile-height` 复验组织和员工的智询入口、停止、清空、追问、收起会话、退出汇报后的状态和短窗深色布局。使用演示问答，未接入生产模型。

P15 · K199 K200 · 1.0.38。InsightPage.tsx 将同一对话的入口和汇报动作并入对象工具栏。汇报中显示独立的退出按钮，退出后恢复先前的对话开合状态。profile-height 验证焦点、收起、停止、重新提问和汇报恢复。H090、H092 的模型、身份和会话隔离不变。

[English](portrait-chat.md) | 中文

1.0.36 · 33ba119 · src/review360.ts 用标签名称或分项回答“为什么说有担当精神”等追问。src/reading-basis.ts、能力素质和姓名旁的标签共用当轮评分与反馈，保留上级原文，同级与下级只使用归纳。

1.0.35 · 5f4ab73 · src/demo-playback.ts 的 playDemo 在 chat 模式中按字符数安排本地回答。先显示约 1 秒「智能生成中」，每段约三个字，长答适当加大分段，标点处稍停。从发送到完成按 1450 毫秒加每字 17 毫秒计算，限制在 1650 至 4500 毫秒。点停止或离开时清除待播内容。组织、员工的洞察、概览和各维度共用，无额外接口、数据或工作台依赖。

1.0.34 · 0182f1a · src/InsightPage.tsx 的 useInsightChat 默认收起。通过左上角「智询」和页内追问打开同一洞察会话。收起再展开保留本页对话，切换画像隔离上下文。维度页继续使用原对话。无需新宿主接口或额外工作台。

1.0.32 · d3019a5 · 追问与汇报沿用当前组织和月份。11 月高负荷与连续三个月高负荷分别回答，区分入职事件和新员工现存人数。标签与依据均从同批人员统计读取，沿用本地读取范围。

1.0.31 · bd26f4b · src/InsightPage.tsx 和 src/LeaderBrief.tsx 共用 scopeQuestions。优先展示当前对象有依据的分工、交接、绩效和负荷问题。生成时收起问题，点击可重新展开。

1.0.30 · b7e13a2 · src/scope-insights.ts 的“这项工作下一步看什么？”与近期成果共用个人分工记录。 发问和再次提问仍按 K199 自动收起推荐问题。

## K199 K200 · 1.0.29 · 89321c0 · 推荐问题收放

组织和员工的洞察、概览、维度对话使用 src/ChatQuestions.tsx。新对话和清空后直接显示问题胶囊。输入草稿不改变状态。发出问题或开始生成时只保留“推荐问题”按钮。点开后可查看，生成中不接受重复提交。完成或停止回复都不会主动展开。下一次提问重置手动选择。关闭面板再打开，有记录仍收起。首页正文推荐追问不变。

src/InsightPage.tsx 复用当前生成编号和历史消息编号，src/Organization.tsx 复用 TurnInfo.id。src/Workbench.tsx 和 src/HoursControls.tsx 同步旧面板的交互。升级带入上述入口和 src/chat.css，不新增持久化、网络调用或其他工作台依赖。收起面板、停止、重试及 H088 至 H092 的权限和清理方式不变。

由 scripts/profile-height-check.mjs 调用 scripts/question-toggle-check.mjs。1.0.28 在生成时仍显示八个问题，新版验证空对话、发送、回复完成、手动展开、再发送、停止、重开和清空。

K199 K200 · 1.0.28 · 46f476b。对话默认收起。查询人员状态、出差城市与分组反馈分别使用在册和在岗、按目的汇总的城市记录、上级原文与匿名组归纳。沿用已有会话作用域、生成提示及取消方式。

K197 K199 · 1.0.27 · fe39746。打开和收起对话时员工资料卡跟随画布变化。默认收起、草稿和原生接口 H088 至 H092 不变。HR_LAYOUT=profile-height 检查开合前后边界。

## K199、K197、K200 · 1.0.26 · a70371f · 2026-12-27

本版替代 1.0.11 的宽窗默认展开规则。src/InsightPage.tsx 从关闭状态开始，不根据宽度自动打开。主动展开和追问打开会话。汇报模式临时隐藏面板。src/Organization.tsx 与 src/Workbench.tsx 中的维度助手也默认收起。切换对象重置面板，同一对象内收起后再打开可以继续对话。保留生成反馈、停止、重试、宿主会话工厂和本地回退，模型权限不变。

验收用 scripts/conversation-demo.mjs 验证原生输入和跨对象隔离，scripts/check-ribbon.mjs 验证收起展开保留输入。旧版描述只供追溯。

## K199 · K200 · 1.0.25 · 540b185 · 2026-12-27

本地预览的轮岗追问沿用当前组织或员工上下文。src/InsightPage.tsx 与 src/PortraitConversation.tsx 立即显示智能生成进度，分段显示回答，停止后允许重试。更换对象或关闭后取消未完成的显示任务。静态轮岗问答不调用外部模型，现有会话工厂、权限、输入框回退路径不变。scripts/rotation-check.mjs 核对生成时停止、重试、答案和汇报日期。联动见[智询洞察](portrait-insight.zh.md)。

## 1.0.11 · K200 · be52dbf

组织或员工进入智询洞察后，宽窗左侧直接提供原生对话栏。可收起、重新打开、新建对话、从页尾追问。窄窗默认收起。汇报模式暂时隐藏对话。InsightPage.tsx 和 LeaderBrief.tsx 共用 PortraitConversation，标题复用智询标识。沿用 H092，输入与建议问题使用当前画像范围，切换对象释放当前会话。未增加权限、持久化或模型调用。复验见 [智询洞察](portrait-insight.zh.md)。

## 原输入框 · 1.0.2-portraits.5 · a95926b

Windows RC2 综合包已通过洞察输入框右对齐、组织和员工无模式标签、切换对象、停止、启动标识、Word 首页和退役包排除检查。Word 新建后旧模板退出初次超时，同包隔离复测通过。已替换默认预览，未改用户数据。Web 和 Linux 未验收，未正式发布。 SHA256 `78a5484a7f2c3c3f6316da99c881d9276237332b26b9211eb34a5793adcc5880`.

组织和员工概览、九维追问、智询洞察和共用的空模型目录均不显示模式标签。保留对象名和数据日期，发送与停止仍靠右。旧宿主回退输入框使用相同布局。

src/ModelPicker.tsx 空目录返回 null，src/Organization.tsx 和 src/InsightPage.tsx 只呈现依据。src/insight-page.css 给单独的发送按钮自动起始边距。H089、H090、H092 及桌面会话工厂未变。只更新 F305 的两份归档和文件摘要，升级时继续验证空目录、403 和对象隔离。

Windows RC2 插件类型检查和 182 项测试通过。独立 Electron 覆盖原生组件和模拟流。移除标签后曾测得发送按钮右侧留白 246 像素，修正后 conversation-demo.mjs 验证为 0 至 24 像素。

## 工作台演示范围 · 1.0.1-portraits.5 · 4854d9a

2026-12-26 · 插件 main 7bf1033，打包源码 4854d9a。Windows RC2 综合包通过组织回答中切到员工、停止清空、洞察零生成请求、返回主会话和 Word 深浅主题首页检查。P05 成品禁装检查通过。默认程序已替换，保留旧程序，未改用户数据。旧线台账编号和预览摘要有差异，Web 与 Linux 未验收。 SHA256 `6ee0cd3fb9d4eff51ec77467aa5ca523add50e9966249b441156f02c5013d69a`.

Windows RC2 综合预览固定本地演示，画像历史按对象隔离。无模型开关、调用或用量。未发布。

从组织画像或员工画像打开智询洞察，选择预设问题。也可在组织概览输入“统计人员状态”，核对当前在册人数、在岗率、分段正文和可展开的本地依据。停止后不再续写，新建对话清空当前记录。九维追问保留原有对象限制和答案。切换对象或卸载取消定时器。旧宿主回退普通输入。

先部署 RC2 的 ScopedDraft、ScopedTurn 和 token-meter，再装配插件。H092 复用 DraftEditor、AssistantMarkdown、ProcessHeader 和 TurnProcessControl。禁用文件图片加载、主会话历史及通用工具。H089 公开 apply 忽略 scopedChat，两个目录均为空，H090 生成返回 403。真实流和用量代码仅供隔离测试进程通过 registerProfile 注入合成读取器。此规则取代下文各旧版的模型入口。

F296 保留 preview.cmd --menu，优先显式数据目录和解释器。F305 以 scripts/zhixun-hr-preview.json 固定基础和头像包及文件摘要。并行开发目录版本不同，打包时将 ZHIXUN_PLUGIN_ROOT 指向已核验的插件 main 输入目录。只更新本机预览，不修改预装、Web 或 Linux 环境。

插件类型检查、181 项测试、独立 Electron 本地回放和模拟流通过。桌面原生组件 48 项及启动菜单测试通过。 在插件目录以 HR_LAYOUT=conversation-demo 运行 scripts/desktop-test.mjs，参数依次为桌面检出、候选 EXE 和 SHA256。

## 原生过程与拟真模型对照

P15 · F315 K199 H089 H090 H092。先部署 RC2 的 ui-chat 与 token-meter，再使用公共插件 1.0.0 源码 af88590。默认预览及安装包未更新。上轮模拟验证仍为离线回归基线。

ScopedTurn.tsx 和主界面共享 AssistantMarkdown、TurnProcessControl、ProcessHeader、ReasoningRow、RunningStatus 与 TurnUsagePanel。按宿主显示策略折叠过程，完成后可展开耗时栏、已完成分析和思考。停止保留已显示正文。token-meter/src/turn-usage.ts 的 deriveScopedTokenUsage 与主会话共用 normalizeUsage 和 aggregateAttempts。每次调用取最后一份计量，校验重试纳入本轮。缺失或矛盾时隐藏用量。升级时保留客户端导出和根工厂的 turnId、historical、failed、attempts 参数。无插槽时回退插件界面。

src/index.ts 的 registerProfile 在宿主显式配置 scopedChat=true 后允许 scope=portrait 目录和无 audience 的 NDJSON 常规问答。默认目录为空，生成返回 403。src/generation.ts 核对对象及 P1 simulation 快照，按本地人数算占比，真实思考事件触发状态，basis 提供模型公开的分析依据。原始推理、主会话历史、文件和工具不接入。当前对象内存保留最近 40 轮，新建清空，切换或卸载取消请求。并发三次，155 秒超时，可重试。关掉配置并重载即恢复离线。九维、独立洞察、制表和语义模型权限不变。

Windows Node 24 下按插件 docs/streaming-insights.md 运行 conversation-live.mjs 对应的 Electron 检查。MiMo-V2.6-Flash 同题，桌面主界面和画像都返回在岗 80%、出差 20%，可展开过程、查看用量和停止。主界面使用现有独立预览，画像用 RC2 源码工厂测试环境和合成数据。另一次主界面调用工具超过 75 秒，未计入成功轮次。桌面 scoped-turn、chat-view、turn-usage-panel、turn-usage 和 scoped 共 251 项，插件 184 项通过。模拟检查覆盖换对象、重试、深浅色和回退。整机装配、Web、Linux 未验收，未发布。

## 1.0.0 本地文件版 · 常规画像对话

P15 · F315 K199 H092 · [画像专用会话](portrait-chat.zh.md) · 1.0.0 源码 a0ea951 与 RC2。Windows 隔离 Electron 复验原生编辑器、模拟思考和正文、用量、停止、重试、切换对象及独立回退。未启用模型或更新安装包。

先接入桌面 ui-conversation 和 ui-chat，再配套 zx-hr-profile。ScopedConversation.tsx 收到 draft 才使用 ScopedDraft.tsx，复用 DraftEditor 和独立 Lexical 撤销栈。register-node-renderers.ts 注册根工厂 conversation.chat.scoped-turn。ScopedTurn.tsx 使用 UserMessageBubble、ReasoningRow、MarkdownText、RunningStatus、MessageIconActions 和 TurnUsagePanel。缺少工厂时回到插件编辑器和消息。保留问题胶囊和依据，不接入主会话、文件、工具或其他工作台。新建和切换对象重建编辑器，卸载取消请求。九维和独立洞察保持本地演示。

H089/H090 仍按 src/index.ts 返回空目录并拒绝生成，模型身份只读当前选项。模拟器在测试层传入 thinking、text、usage 和终态。无思考或用量的数据不生成对应行。禁止把原始推理块透传到显示协议。旧版实测只说明历史行为。

Windows Node 24。运行 `pnpm.cmd exec vitest run packages/client/ui-chat/tests/scoped-turn.client.spec.tsx packages/client/ui-conversation/tests/scoped.client.spec.tsx`。连同输入及思考回归共 240 项通过。插件 176 项通过。按公共插件 docs/streaming-insights.md 运行两次 Electron，HR_CHAT_FIXTURE 指向 packages/client/ui-chat/tests/scoped-electron.mjs 时使用桌面源码和模拟工厂分发，移除变量复测独立回退。原生路径检查 1720 浅色和 1280 深色、展开思考、两次正文更新、用量、上翻、停止、清空、失败重试和跨对象隔离。整机、Web 和 Linux 未验收。升级保留两个工厂及无模型接口测试。

## 0.1.40 历史行为

组织和员工画像各用一个会话输入框，保留快捷问题、当前对象和画像模型。主界面与画像共用输入卡片样式、嵌入式会话布局和发送、停止图形。胶囊仍按当前维度提问或操作图表。模型身份从本地目录读取，选择只影响画像。常规问答按真实分片显示。专业评价在完整校验后显示，避免部分语句被误读。

短会话靠底部排列，新消息从输入框上方进入。Enter 发送，Shift+Enter 换行，输入法确认不发送。向上翻动暂停跟随，点击向下箭头回到最新消息。停止保留已经展示的片段。新建会话清空本轮对话和草稿。只保留同一挂载范围内最近 40 轮显示记录。追问沿用当前画像、卡片和图表口径。切换对象重建会话，普通会话历史、通用工具和文件上传不接入。

## 实现和升级

先安装公共插件 zx-hr-profile 0.1.40（958dba4），再接入 RC2。F315 在 ui-conversation 的 ScopedConversation.tsx、ComposerGlyph.tsx、InputBar.tsx 复用主界面展示。H092 由 apply.ts 和 contract/slots.ts 注册 conversation.scoped，作用域 root。K199 在插件 client.tsx、PortraitConversation.tsx、Organization.tsx、portrait-chat.ts、chat.css 使用。插件只交付消息、编辑器、工具区和发送停止回调，缺少工厂时使用内置输入框。卸载停止请求并释放观察器。H089、H090 保留画像范围校验和模型目录，未开放普通代理。F304、F305 在 scripts/zhixun-hr-preview.json 固定普通包与本机演示包校验值。升级保留插槽缺失回退和目录隔离。

## 验收

Windows 开发环境。插件 npm.cmd run typecheck、npm.cmd test 160 项通过。设置 HR_LAYOUT 为 conversation、HR_ELECTRON 为本机现有 Electron 后运行 node scripts/portrait-electron.mjs。模拟流验证模型身份、重复提问、分片、停止、上翻、回底、清空和胶囊。桌面执行 pnpm.cmd exec vitest run packages/client/ui-conversation/tests/scoped.client.spec.tsx packages/client/ui-conversation/tests/skeleton.client.spec.tsx packages/client/ui-conversation/tests/input-bar.client.spec.tsx，198 项通过。首页标题测试按现有品牌插槽约定渲染回退内容。综合包结果单列。Linux 后端和 Web 生产未验收，未发布。

## Windows 综合包实测

2026-12-25，RC2 基线 ca2637213，8 个插件。0.1.40-portraits.5 成品 23 项摘要通过。安装包 SHA256 37cc27c5a58e9fe8914c4cacdc3b3fb5131bbda8b9737447254d7452db9b4f89。独立预览菜单显示启动、清空后启动及取消，选择 0 正常退出。保留原有默认预览和数据。

隔离启动成品确认主会话输入卡片仅一个。选择 OpenCode Go 的 DeepSeek V4.1 Flash，问“你是什么模型？”，界面显示“当前画像使用 DeepSeek V4.1 Flash（OpenCode Go）。”，无生成请求。组织工时问题调用选中模型，界面收到 4 次正文更新，保留依据和快捷问题。上翻、回底、新建、停止下一轮和员工画像历史隔离通过，测试进程已退出。工时问答里仍有偏硬的管理建议，评价文案质量不在此次会话验收范围。开发机证据在 AI_Project_Dev/outputs/hr-chat-1225，见 live.log、native-light.png、native-analysis.png。

## 合入主分支并更新桌面预览

2026-12-25。公共插件默认分支 feat/office-dual-host 合入 b7331e4，画像子树与 958dba4 一致。桌面 main 及 RC2 合入 c07abc682。按 main 固定清单复验上述综合包，核对 8 个插件版本及办公和画像客户端摘要后原包更新至默认桌面预览，取代此前的独立验收状态。本轮未带入并行开发的洞察版本。

成品桌面测试 41 项通过，无跳过。Word、Excel、PPT 首页及智询标识通过。隔离复测 OpenCode Go 的 DeepSeek V4.1 Flash，正文记录到 10 次更新。桌面快捷方式显示原菜单，选 1 启动 RC2，运行中 8 个插件版本与清单相同。退出后临时目录释放，保留原有本地数据。证据和上一版安装程序在 AI_Project_Dev/outputs/hr-chat-1225/main。未发布到生产。
