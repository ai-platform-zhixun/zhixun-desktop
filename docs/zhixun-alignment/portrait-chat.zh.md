# P15 · 画像专用会话

[English](portrait-chat.md) | 中文

## 当前输入框 · 1.0.2-portraits.5 · a95926b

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

## 使用和边界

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
