# P15 · 画像专用会话

[English](portrait-chat.md) | 中文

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
