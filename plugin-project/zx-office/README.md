# zx-office 文档工作台

Windows 本机候选预览 v0.3.4。用桌面快捷方式进入「工作台 → 文档工作台」。抽屉中的蓝色折角文档图标用于识别文档工作台，内部助手继续使用智询标志。首页参考 GenOffice 0.14.0，保留 Word 所需的最近、收藏、AI 问答、文件夹筛选、新建、打开。文件夹按最近的 DOCX 路径分组，不扫描硬盘。收藏标记保存在当前预览的本地配置中，列表取自最多 100 条最近文件。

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
- 顶部「智询」回首页，文档标签返回编辑。回主界面时保留同一编辑器。工作台当前为单文档，换文件或退出前先保存。已保存文档按文件路径加载历史。另存时向无历史的新路径复制最近 200 条会话，之后独立记录。原路径消失且卷、文件标识、创建时间、内容摘要均能确认时，同卷改名可沿用会话和版本。跨盘移动、另存到已有历史的目标、改名时文件同时变化等情况请保留原记录。
- 工作台的会话由编辑器本地保存，与智询主界面会话分开。选择 AI 命令或发送消息时，会向 MiMo Token Plan 中国区接口发送指令、文档上下文和必要的历史。仅用有权限处理的材料。当前沿用本机已配置的模型，未配置时默认 mimo-v2.6-flash。Word 和 Excel 输入区均不提供模型选择。凭据来自启动进程的 MIMO_API_KEY，模型地址固定，不将密钥写入设置或交给网页。MCP 保留且关闭。

## 版本历史与恢复

- 选中文字，点浮动的 AI 入口，写明修改要求并选择「加入队列」。重复选取其他段落，核对后在左侧一次发送。第一次调用写入工具前保留「智询修改前」版本，保护失败时拒绝该次写入。可以手动「保留当前版本」。
- 未保存正文停止输入约 1.2 秒、持续输入约 8 秒时尝试更新草稿。输入法组字、加载、保存、智询写作期间暂缓。以「草稿已保留」提示为准，中断前未落盘的编辑仍可能丢失。确认保存后移除本次编辑的自动草稿。默认不把新建文档静默写到磁盘文件。
- 中断后重新连接或重启，从首页或编辑页打开「版本历史」。同一文档展示正文首末差异范围，预览最多 10 万字符。点「打开为副本」前会先保留当前未保存版本。核对副本后另存为新文件，确认无误再手动删除旧草稿。原件在磁盘被改写、移动或删除时，普通保存会被阻止，请另存为新文件。
- 记录在工作台本机配置目录的 zx-versions.sqlite。DOCX 与预览用 AES-256-GCM 加密，从 v0.3.1 起在 Windows 用当前用户的 DPAPI 直接保护每份随机密钥，沿用桌面工程锁定的 koffi 3.1.1。旧记录仍通过 Electron safeStorage 读取。旧版客户端无法读取新版生成的加密快照，回退前请先保存文档。文件名、时间与路径等索引信息未加密。仅适合当前 Windows 用户。单份 DOCX 上限 32 MB，记录负载总计上限 256 MB。每次编辑保留一份自动草稿，每个文档保留最近 20 份其他版本。达到上限时请删除无用版本。密码文档沿用原生恢复机制，不进入历史，需手动保存。
- scripts/history.mjs 对接原生读写、另存和 AI 工具。src/history-store.ts、history-main.ts 与 history-editor.ts 分别负责本地存储、主进程通信和编辑器快照，write-guard.ts 保护 AI 写入，history.tsx 提供版本界面。构建时只改变候选版运行时。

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
node scripts/native-test.mjs --history
node scripts/native-test.mjs --history --fresh-profile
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

scripts/engine.mjs 在构建阶段把 src/editor.ts 与 src/provider.ts 分别接入编辑器及主进程。scripts/writing.mjs 在固定版本的 DraftLanding、AiPanel、tools 和 IPC 传输中接入保护，src/writing.ts 校验长文片段。只写当前 package.json 版本的 runtime/native-brand 目录，不修改参考工程和 v0.2.1 的 runtime/native-brand。保留许可证与 NOTICE。src/index.ts 管理本地服务和进程，src/client.tsx、src/home.tsx 和 src/office.css 提供页面。构建插件到 dist、release。安装包在 apps/desktop/.desktop-build/zx-office-0.3.1/unsigned-artifacts 内，构建命令不替换默认桌面预览。

tests/preview.test.mjs 与 scripts/probe.mjs 检查来源、同页读写和过期修订。home-test.mjs 和 native-test.mjs 使用模拟的工作台宿主、真实编辑器、隔离配置和合成文档，记录在 .evidence。--recovery 只模拟模型 IPC，在真实编辑器核对冲突、重试、停止、部分采用、文档重开及历史。tests/writing.test.mjs 使用虚拟时钟验证超时和取消。预期输出 PASS。--history 在合成样本上中断独立编辑器，验证重连、恢复副本、外部变更拦截和人工内容保留。以下命令会消耗真实模型用量，按验收需要运行。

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

--analysis 在独立配置中创建合成工作簿，核对工作表、SUMIFS 结果和图表缓存，--immediate 会在改完明细后立刻保存。--history --fresh-profile 只将隔离测试的版本数据库复制到新配置再启动，验证旧会话无须原浏览器配置即可解密新草稿。

scripts/inspect.mjs 和 scripts/dialog.ps1 仅用于独立验收桌面实例，edit 步骤会调用真实模型。对照原版.cmd 启动独立原版进行对照。scripts/reference.mjs --upstream --home 记录原版首页。

此预览尚未接入聊天附件直达、主会话同步、企业知识库和 PPT 编辑。关闭客户端前请保存。

## v0.2.1 历史基线

2026-12-15 在隔离的 Word 编辑器中，使用真实 MiMo 做分段同写测试。第 26 秒正文已出现验收细则，键盘在第一段输入 HUMAN-，第 47 秒写作结束。保存后通过桌面安装版重新打开 overlap.docx，核对首段、合同编号、续写标题和末行。另有一次草稿出现工具调用文字、一次等待 110 秒未写入，均未保存。尚未验证同一草稿内的并发合并。
