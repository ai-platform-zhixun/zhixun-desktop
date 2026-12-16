# zx-office 文档工作台

Windows 本机桌面预览 v0.3.5。用桌面快捷方式进入「工作台 → 文档工作台」。抽屉中的蓝色折角文档图标用于识别文档工作台，内部助手继续使用智询标志。首页参考 GenOffice 0.14.0，保留 Word 所需的最近、收藏、AI 问答、文件夹筛选、新建、打开。文件夹按最近的 DOCX 路径分组，不扫描硬盘。收藏标记保存在当前预览的本地配置中，列表取自最多 100 条最近文件。

工具栏放不下时，点右侧箭头查看后面的命令，点左侧箭头返回。工具栏完整显示或折叠时，箭头自动隐藏。

## 同一份文档内协作

- 点「AI 文档」打开空白 Word。直接在左侧「智询」会话输入“在当前文档起草一则周五例会通知，写明下午两点在三楼会议室开会”。确认内容在右侧正文出现，编辑后保存。
- 用合成合同手改 30 天为 45 天，先不要保存。选中 45 天，打开左下角「修订追踪」，输入“把选中的付款期限改为按自然日表述，保留原数字，请直接修改文档”。在审阅中接受或拒绝。默认是否追踪修订沿用文件与编辑器设置，关闭时 AI 直接写入。
- 选中文字后右键打开文档菜单。菜单打开期间暂时隐藏选区旁的 AI 快捷入口，按 Esc 关闭菜单并保留选区。聊天输入框仍使用系统右键菜单。
- 开启修订后，正文保留原生插入下划线、删除线和作者提示。用「审阅 → 显示标记 → 在批注框中显示修订」查看删除和格式气球。悬停、点击或用 Tab 聚焦可操作的气泡，时间位置显示「接受」「拒绝」，较窄时只显示勾、叉。气泡中标为「替换」的智询改动按“原文 → 新文”展示，气泡按钮和该气泡的右键菜单都一次处理这一对，Ctrl+Z 可一起撤销。没有可靠配对时按单条处理。点击气泡可定位正文，点击正文删除标记或已配对的新文字可联动气泡。遇到多个修订共用一个位置等无法唯一定位的情况，请在审阅窗格逐条核对。纯插入不生成气球。用「审阅 → 审阅窗格」查看逐条修订、分类统计和作者图例。左侧保留独立对话。
- 审阅窗格里，同一轮智询的正文插入和删除可折叠。展开一轮可定位首处修改，点击单条可滚动至原文并临时高亮。气球模式下，删除标记和对应气球一同高亮。按 Esc 清除高亮。悬停或通过键盘聚焦后可单独接受或拒绝。「接受本轮」「拒绝本轮」只处理该轮仍待审的文字。重叠修订或带批注的内容逐条核对。工具栏仍可按作者、选区、显示范围或全文处理。
- 「简单标记」精简正文标记，点击正文页边红线返回「所有标记」。关闭修订追踪后，已有修订仍待处理。轮次信息只保留在本机，未加密文档保存后按路径和文件摘要找回分组。外部修改、其他设备或无轮次记录的旧文档按原生修订范围显示。
- 分段同写时，可让智询在文末续写，自己修改前面的原文。长文写作按完整内容块显示。修改正在生成的草稿时，本轮停写并保留当前正文。整篇改写期间编辑原文也会停写，未经手改的临时草稿会撤掉。检查正文后手动保存，继续时请指定起点。发生并发修改时不提供整篇回滚或一键重放。
- 单次模型请求连续 45 秒无正文或工具进展，或总计达到 180 秒时中止。长文写作遇到空结果、网络中断或格式异常且没有有效内容块时，最多自动重试一次。已有完整内容块时，停止或断流可选「采用」或「放弃」。尚未闭合的末段和识别出的工具标记不会写入。采用后检查末段再续写。不会自动合并冲突内容。
- 顶部「智询」回首页，文档标签返回编辑。回主界面时保留同一编辑器。工作台当前为单文档，换文件或退出前先保存。已保存文档按文件路径加载历史。另存时向无历史的新路径复制最近 200 条会话，之后独立记录。原路径消失且卷、文件标识、创建时间、内容摘要均能确认时，同卷改名可沿用会话。跨盘移动、另存到已有历史的目标、改名时文件同时变化等情况请保留原记录。
- 工作台的会话由编辑器本地保存，与智询主界面会话分开。选择 AI 命令或发送消息时，会向 MiMo Token Plan 中国区接口发送指令、文档上下文和必要的历史。仅用有权限处理的材料。当前沿用本机已配置的模型，未配置时默认 mimo-v2.6-flash。Word 和 Excel 输入区均不提供模型选择。凭据来自启动进程的 MIMO_API_KEY，模型地址固定，不将密钥写入设置或交给网页。MCP 保留且关闭。

## 单文档和保存

- Word 工作台只保留一份当前文档。新建、打开和最近文件都复用同一编辑器。文档未保存时先保存或另存为。返回首页和主会话会保留编辑器。视图中的「拆分」只查看同一份文档的不同位置。已移除新建标签、切换标签、邮件合并和 AI 在另一个标签中创建文件的工具。
- v0.3.5 停用版本历史、自动历史草稿、AI 修改前快照和手动版本。旧记录保留在原配置目录，没有清空。修订分组和改名会话仍用 zx-versions.sqlite 中的独立表。支持撤销。已命名文件继续使用编辑器的原生异常恢复机制，新建未命名文档请及时保存。磁盘原件被其他程序修改、移动或删除时，另存为新文件。
- 「视图 → 标尺」跟随正文纸张。修订和批注并列时按实际合计栏宽校正，关闭气泡时取消偏移。

## Word 外网功能核查（2026-12-16）

按 Word 工作台用户功能归类，同一模型的多条命令合并。以下 8 类是代码中可识别的外网路径，未逐一访问服务，不等于有 8 条连接。排查范围不含桌面主会话、第三方应用自身的网络行为或所有依赖的系统级流量。

| 功能 | 触发和可能发送的内容 | 核对位置 |
| --- | --- | --- |
| 智询模型 | 发送消息、续写、翻译、校对等可能发送指令、上下文和选取的材料，当前固定到 MiMo 中国区 | src/provider.ts、scripts/engine.mjs |
| 网页搜索 | 模型可调用 web_search，查询词交给搜索服务。无付费密钥也可能走 DuckDuckGo | ai/tools.ts、packages/ai-search/src/index.ts |
| 图片搜索 | 模型可调用 image_search，发送图片检索词 | ai/tools.ts、packages/ai-search/src/search-tools.ts |
| 网络图片下载 | 联网插图或粘贴含远程图片的内容时，主进程按图片地址下载 | App.tsx、docs-main.ts 的 ai:fetch-image |
| 外部超链接 | 主动打开网页链接时交由浏览器处理，文档内书签留在本地 | App.tsx、editor/link-actions.ts |
| 图片生成 | 需要可用的媒体服务，可能发送绘图提示词，当前默认不开放 | ai/docs-skill.ts、docs-main.ts 的 docs:ai-generate-image |
| 媒体分析 | 需要可用的媒体服务，可能发送图片、视频或地址和分析要求，当前默认不开放 | ai/docs-skill.ts、docs-main.ts 的 docs:analyze-media |
| Genspark 登录与账号 | 原版保留登录和账号查询分支，需登录操作或已有账号凭据，普通 MiMo 请求不依赖该账号 | AiPanel.tsx、docs-main.ts 的 ai:gsk-login 和 ai:gsk-status |

Zotero 引用通过本机 127.0.0.1 端口 23116 联系桌面程序，见 docs/src/main/zotero-wire.ts。文献库同步取决于 Zotero 自身设置。邮件合并原先读取本地收件人表并输出文件。MCP 和自动更新检查关闭，搜索库的匿名 Parallel MCP 备用请求也已移除。工作台引擎以独立 Electron 源码模式启动，未打包模式下统计客户端没有上报密钥。

实测已发布启动包，合成合同打开、编辑、保存和重开时，Word 渲染页发往外部的 HTTP(S) 请求为 0。仅测量此页面流程，不涵盖主进程、外部浏览器或模型调用。证据在 .evidence/published-single-035.log。上述相对原版文件路径位于固定的 GenOffice-KW 工程，未改动参考源码。

## Excel 工作台

桌面「工作台 → Excel 工作台」使用绿色表格图标，直接进入 KnowWork 原生 Sheets。新建、打开、最近、保存、另存为在顶部。选中连续单元格后核对标题栏显示的范围，再向智询描述要修改的订单号和字段。工作簿和 Word 各有自己的编辑器及会话。生成期间手动改表会拦截后续自动写入，已完成的修改请核对后再保存。处理重要原件先另存一份。最近列表仅记录本地 XLSX 路径，未命名工作簿的恢复依赖原生恢复副本写入完成。

v0.3.1 可用框选的销售明细生成跨表汇总和原生图表。选中含表头的数据，给智询发送「在新表按区域用 SUMIFS 汇总已完成的销售额，再用汇总结果做柱形图」。工具读取数据时优先使用发送时选中的工作表。选区旁显示表名，生成中切换标签仍显示本轮操作的来源。重试失败请求需保留当时的工作表和框选范围。生成的新工作表和图表在原工作簿内，切到新表即可查看。保存前核对金额和公式。图表源范围遵循原版最多 2000 个单元格的限制，建议先汇总大表。

src/sheets.tsx 管理工作台标题栏和最近列表。scripts/sheets.mjs 将 src/sheets-editor.ts、src/sheets-main.ts 接入原生选区、编辑日志、文件选择和保存流程。scripts/sheets-engine.ps1 在本机用 stable MSVC Rust、Visual Studio C++ Build Tools 和两个 Cargo.lock 构建 XLSX 引擎及 Windows 剪贴板助手。默认离线使用 runtime/sheets-vendor 或本机 Cargo 缓存。先运行 npm.cmd run native:sheets 再打包。源码备份不包含原版工程、运行时和编译缓存。

## 工作台聊天记录

本机桌面预览的默认会话目录为 `dist/dce-super-harness/preview/local-data/profile/zx-office/word-preview/projects/default/chats/`（相对桌面仓库根目录）。Word 和 Excel 共用该存储服务，工作簿会话按工作簿路径解析。项目索引 `projects/index.json` 记录路径映射。每个会话记录为本地 JSONL，重开文件读取最近 200 条消息。未命名文件先使用临时会话，首次保存后再绑定文件。首个问题通常在助手回复时一起写入。Word 的「新对话」会重置屏幕和当前对话上下文，保留磁盘历史，重开原文件仍可见。发送文档本身不会带上本机聊天记录。主页面的 `profile/sessions/` 独立管理，不同步工作台聊天。保护本机配置目录，日志可能包含输入内容和文档片段。

## 开发和测试

Node 24.22.2。使用本机已有依赖、同级 KnowWork-research/GenOffice-KW 五补丁版 c5fe4804f1f54c0a79defd3c9160983946ee7359、Electron 43.8.10、桌面打包缓存 zx-code-workbench-candidate-011 与 visual-studio-1.8.123 的预览清单。保留本机目录，安装包引用这里的运行时。无需重新安装依赖。

更新本机桌面预览的 Word 或 Excel 页面时，分别运行 `npm.cmd run preview:docs` 或 `npm.cmd run preview:sheets`。脚本单独构建页面，校验并写入新资源，最后切换入口。旧入口保留在 `.evidence`，已打开的文档仍使用原资源。保存后退出并重开桌面预览即可生效，无需重新打包安装。用 `node scripts/native-test.mjs --turn --review-focus` 验证人机同写、修订定位、气泡替换及撤销，用 `node scripts/native-test.mjs --markup-pages` 验证分页、单条删除和格式修订。所有预览窗口退出后可用 `node scripts/desktop-test.mjs --published --turn --review-focus` 在独立数据目录验收桌面版。

完整开发与打包流程使用下列命令。

```powershell
$env:npm_config_offline='true'
$env:COREPACK_ENABLE_NETWORK='0'
npm.cmd run native:sheets
npm.cmd run engine
npm.cmd run build
npm.cmd test
node scripts/home-test.mjs
node scripts/native-test.mjs
node scripts/native-test.mjs --recovery
node scripts/native-test.mjs --context-menu
node scripts/desktop-test.mjs --published --context-menu
node scripts/native-test.mjs --composer
node scripts/native-test.mjs --sheets --composer
node scripts/native-test.mjs --turn
node scripts/native-test.mjs --turn --live
node scripts/native-test.mjs --single
node scripts/desktop-test.mjs --published --single --ribbon
node scripts/native-test.mjs --ribbon
node scripts/native-test.mjs --sheets --rapid --conflict
node scripts/native-test.mjs --sheets --analysis
node scripts/native-test.mjs --sheets --analysis --immediate
node scripts/native-test.mjs --sheets --recover-book
npm.cmd run dev
pwsh -NoProfile -File scripts/package.ps1
node scripts/desktop-test.mjs --ribbon
```

工具栏复用同级 KnowWork-research/GenOffice 的 RibbonEdgeScroll、样式和动效检测，固定至 fa5b3a04aaaa15781f5ec38645cbbb2f7bb7490f。src/ribbon.css 对接当前主题和功能区高度。--ribbon 验收溢出时的箭头和横向滚动。

scripts/engine.mjs 在构建阶段把 src/editor.ts 与 src/provider.ts 分别接入编辑器及主进程。scripts/writing.mjs 在固定版本的 DraftLanding、AiPanel、tools 和 IPC 传输中接入保护，src/writing.ts 校验长文片段。只写当前 package.json 版本的 runtime/native-brand 目录，不修改参考工程和 v0.2.1 的 runtime/native-brand。保留许可证与 NOTICE。src/index.ts 管理本地服务和进程，src/client.tsx、src/home.tsx 和 src/office.css 提供页面。构建插件到 dist、release。安装包在 apps/desktop/.desktop-build/zx-office-0.3.5/unsigned-artifacts 内，构建命令不替换默认桌面预览。

tests/preview.test.mjs 与 scripts/probe.mjs 检查来源、同页读写和过期修订。home-test.mjs 和 native-test.mjs 使用模拟的工作台宿主、真实编辑器、隔离配置和合成文档，记录在 .evidence。--recovery 只模拟模型 IPC，在真实编辑器核对冲突、重试、停止、部分采用、文档重开及历史。tests/writing.test.mjs 使用虚拟时钟验证超时和取消。预期输出 PASS。--single 检查单文档、未保存保护、停用的入口和零新增版本。以下命令会消耗真实模型用量，按验收需要运行。

```powershell
node scripts/native-test.mjs --live
node scripts/native-test.mjs --live --blank
node scripts/native-test.mjs --live --presets
node scripts/native-test.mjs --live --overlap
node scripts/native-test.mjs --live --batch
node scripts/native-test.mjs --sheets --live
node scripts/native-test.mjs --sheets --analysis --live
node scripts/desktop-test.mjs --live --ribbon --drawer --sheets --analysis
```

--analysis 在独立配置中创建合成工作簿，核对工作表、SUMIFS 结果和图表缓存，--immediate 会在改完明细后立刻保存。

scripts/inspect.mjs 和 scripts/dialog.ps1 仅用于独立验收桌面实例，edit 步骤会调用真实模型。对照原版.cmd 启动独立原版进行对照。scripts/reference.mjs --upstream --home 记录原版首页。

此预览尚未接入聊天附件直达、主会话同步、企业知识库和 PPT 编辑。关闭客户端前请保存。

## v0.2.1 历史基线

2026-12-15 在隔离的 Word 编辑器中，使用真实 MiMo 做分段同写测试。第 26 秒正文已出现验收细则，键盘在第一段输入 HUMAN-，第 47 秒写作结束。保存后通过桌面安装版重新打开 overlap.docx，核对首段、合同编号、续写标题和末行。另有一次草稿出现工具调用文字、一次等待 110 秒未写入，均未保存。尚未验证同一草稿内的并发合并。
