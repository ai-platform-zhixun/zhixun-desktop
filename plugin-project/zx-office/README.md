# zx-office 文档工作台

Windows 本机候选 v0.5.0。在「工作台 → 文档工作台」新建 Word、Excel 和 PPT。抽屉只有一个蓝色文档入口。点击「打开本地文件」选择类型后使用原生对话框，也可从最近文件直接打开。首页合并三个编辑器的最近记录，不扫描硬盘。通过首页访问过的项目在本次会话中优先显示，旧记录保留各类型内的顺序。收藏、文件夹和搜索共用。Excel 和 PPT 编辑器首次使用时才加载。

顶部文件标签可以在 Word、Excel 和 PPT 之间切换，每种类型各保留一个编辑现场。切换类型保留未保存内容，同类换文件仍需先保存。聊天按文件独立，Word 问答与版本历史仅作用于 Word。MCP 关闭。

发送与停止使用桌面输入栏的 SVG、圆形按钮样式和深浅色值。点击等待或执行状态可展开处理进度。展示实际事件、耗时和工具摘要，不展示原始模型推理。助手自称智询，模型选择仍显示实际模型标识。


工具栏放不下时，点右侧箭头查看后面的命令，点左侧箭头返回。工具栏完整显示或折叠时，箭头自动隐藏。

## 同一份文档内协作

- 点「AI 文档」打开空白 Word。直接在左侧「智询」会话输入“在当前文档起草一则周五例会通知，写明下午两点在三楼会议室开会”。确认内容在右侧正文出现，编辑后保存。
- 用合成合同手改 30 天为 45 天，先不要保存。选中 45 天，打开左下角「修订追踪」，输入“把选中的付款期限改为按自然日表述，保留原数字，请直接修改文档”。在审阅中接受或拒绝。默认是否追踪修订沿用文件与编辑器设置，关闭时 AI 直接写入。
- 分段同写时，可让智询在文末续写，自己修改前面的原文。长文写作按完整内容块显示。修改正在生成的草稿时，本轮停写并保留当前正文。整篇改写期间编辑原文也会停写，未经手改的临时草稿会撤掉。检查正文后手动保存，继续时请指定起点。发生并发修改时不提供整篇回滚或一键重放。
- v0.4.2 对 Word 包含 write_document 工具的规划请求和长文正文请求分别计时。请求发出后最多等待 180 秒获得首段非空文本或工具调用，主进程等待响应头的上限同步调整为 180 秒，两者从发起请求起算，不叠加。开始输出后，每次有效返回都会重置 90 秒的停顿计时。单次请求最多 600 秒，规划、写作、重试和收尾可涉及多个请求。其他请求保持 45 秒无有效进展、180 秒单次上限。心跳、空白、推理和用量信息均不延长等待。可随时手动停止。网络断开、服务端或网关限时仍可提前结束请求。
- 文末续写仅在明确追加、源文档为多段纯文本且生成开头逐段完整重复原文时过滤重复前缀。含表格或空段、只部分匹配、格式不同或整篇重写时不做此过滤。保存前仍需核对正文。长文验收单独计算续写部分汉字数并逐字核对标题前的原文。
- v0.4.1 新配置在打印布局的「所有标记」下默认在页边列出插入、删除和格式修订。已有配置可选「审阅 → 显示标记 → 在批注框中显示修订」。悬停插入摘要查看全文，单击定位，右键处理。审阅窗格保留完整清单，密集修改在页边放不下时可从这里逐项查看。
- v0.4.0 对 Word 含长文工具的请求、长文正文和 PPT 请求关闭 MiMo 扩展思考。写作模型仅接收正文格式说明，空结果重试时强化完整段落要求。明确要求文末续写时，模型可直接指定文末，无需计数。位置越界或缺失时，在写入前允许模型修正一次，第二次失败时提示重新指定位置。长文写作遇到空结果、网络中断或格式异常且没有有效内容块时，最多自动重试一次。已有完整内容块时，停止或断流可选「采用」或「放弃」。尚未闭合的末段和识别出的工具标记不会写入。采用后检查末段再续写。不会自动合并冲突内容。
- 顶部「智询」回首页，文档标签返回编辑。回主界面时保留同一编辑器。工作台当前为单文档，换文件或退出前先保存。已保存文档按文件路径加载历史。另存时向无历史的新路径复制最近 200 条会话，之后独立记录。原路径消失且卷、文件标识、创建时间、内容摘要均能确认时，同卷改名可沿用会话和版本。跨盘移动、另存到已有历史的目标、改名时文件同时变化等情况请保留原记录。
- 工作台的会话由编辑器本地保存，与智询主界面会话分开。选择 AI 命令或发送消息时，会向 MiMo Token Plan 中国区接口发送指令、文档上下文和必要的历史。仅用有权限处理的材料。默认 mimo-v2.6-flash，可切换 mimo-v2.6-pro。凭据来自启动进程的 MIMO_API_KEY，模型地址固定，不将密钥写入设置或交给网页。MCP 保留且关闭。

## 版本历史与恢复

- 选中文字，点浮动的 AI 入口，写明修改要求并选择「加入队列」。重复选取其他段落，核对后在左侧一次发送。第一次调用写入工具前保留「智询修改前」版本，保护失败时拒绝该次写入。可以手动「保留当前版本」。
- 未保存正文停止输入约 1.2 秒、持续输入约 8 秒时尝试更新草稿。输入法组字、加载、保存、智询写作期间暂缓。以「草稿已保留」提示为准，中断前未落盘的编辑仍可能丢失。确认保存后移除本次编辑的自动草稿。默认不把新建文档静默写到磁盘文件。
- 中断后重新连接或重启，从首页或编辑页打开「版本历史」。同一文档展示正文首末差异范围，预览最多 10 万字符。点「打开为副本」前会先保留当前未保存版本。核对副本后另存为新文件，确认无误再手动删除旧草稿。原件在磁盘被改写、移动或删除时，普通保存会被阻止，请另存为新文件。
- 记录在工作台本机配置目录的 zx-versions.sqlite。DOCX 与预览用 AES-256-GCM 加密，从 v0.3.1 起在 Windows 用当前用户的 DPAPI 直接保护每份随机密钥，沿用桌面工程锁定的 koffi 3.1.1。旧记录仍通过 Electron safeStorage 读取。旧版客户端无法读取新版生成的加密快照，回退前请先保存文档。文件名、时间与路径等索引信息未加密。仅适合当前 Windows 用户。单份 DOCX 上限 32 MB，记录负载总计上限 256 MB。每次编辑保留一份自动草稿，每个文档保留最近 20 份其他版本。达到上限时请删除无用版本。密码文档沿用原生恢复机制，不进入历史，需手动保存。
- scripts/history.mjs 对接原生读写、另存和 AI 工具。src/history-store.ts、history-main.ts 与 history-editor.ts 分别负责本地存储、主进程通信和编辑器快照，write-guard.ts 保护 AI 写入，history.tsx 提供版本界面。构建时只改变候选版运行时。

## Excel 工作簿

在文档首页点绿色「Excel 工作簿」进入 KnowWork 原生 Sheets。新建、打开、最近、保存、另存为在顶部。选中连续单元格后核对标题栏显示的范围，再向智询描述要修改的订单号和字段。工作簿和 Word 各有自己的编辑器及会话。生成期间手动改表会拦截后续自动写入，已完成的修改请核对后再保存。处理重要原件先另存一份。最近列表仅记录本地 XLSX 路径，未命名工作簿的恢复依赖原生恢复副本写入完成。

v0.3.1 可用框选的销售明细生成跨表汇总和原生图表。选中含表头的数据，给智询发送「在新表按区域用 SUMIFS 汇总已完成的销售额，再用汇总结果做柱形图」。工具读取数据时优先使用发送时选中的工作表。选区旁显示表名，生成中切换标签仍显示本轮操作的来源。重试失败请求需保留当时的工作表和框选范围。生成的新工作表和图表在原工作簿内，切到新表即可查看。保存前核对金额和公式。图表源范围遵循原版最多 2000 个单元格的限制，建议先汇总大表。

src/sheets.tsx 管理工作台标题栏和最近列表。scripts/sheets.mjs 将 src/sheets-editor.ts、src/sheets-main.ts 接入原生选区、编辑日志、文件选择和保存流程。scripts/sheets-engine.ps1 在本机用 stable MSVC Rust、Visual Studio C++ Build Tools 和两个 Cargo.lock 构建 XLSX 引擎及 Windows 剪贴板助手。默认离线使用 runtime/sheets-vendor 或本机 Cargo 缓存。先运行 npm.cmd run native:sheets 再打包。源码备份不包含原版工程、运行时和编译缓存。

## PPT 演示文稿

从「文档首页 → PPT 演示文稿」进入 KnowWork 原生 Slides。上方显示文件名和当前页码。新建、打开、最近、保存、另存为沿用 Excel 的文件栏。最近列表最多显示原生最近十条记录中仍存在的 PPTX 文件。回到智询再进入会保留当前页面。换稿前先保存文字和备注，等待生成、版式检查完成或停止。另存到新路径会尝试复制最多 200 条历史，已有历史的文件保留自己的记录。

用合成演示文稿试发“保留原页，在末尾追加一页，标题为交付复盘，正文写完成验收，转入试运行”。检查新页文字、页数、原页和备注，确认后保存。生成期间请避免手改同一页。生成页暂存在编辑器中，关闭前请保存。新文稿首次手动保存会选择路径。重要原件请先另存副本。选择自动保存后，已命名文件按原生策略写入。模型生成采用本地 PPTX 引擎，不自动检索网页和图片。版式检查可将生成页的截图或布局信息发给当前模型。仅使用获授权的材料。

scripts/slides.mjs 在编译时接入 src/slides-editor.ts、原生保存和演示文稿会话。主进程限制生成缓存为 128 MB，单页中间结果十分钟后释放。版式检查仅允许读取页面和执行版式脚本。src/sheets.tsx 共用文件栏，工作簿、文稿各自持有独立的编辑器和会话。MCP 关闭。

## 开发和测试

Node 24.22.2。使用本机已有依赖、同级 KnowWork-research/GenOffice-KW 五补丁版 c5fe4804f1f54c0a79defd3c9160983946ee7359、Electron 43.8.10、桌面打包缓存 zx-code-workbench-candidate-011 与 visual-studio-1.8.123 的预览清单。保留本机目录，安装包引用这里的运行时。无需重新安装依赖。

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
node scripts/native-test.mjs --review
node scripts/native-test.mjs --review --fixture
node scripts/native-test.mjs --history
node scripts/native-test.mjs --history --fresh-profile
node scripts/native-test.mjs --ribbon
node scripts/native-test.mjs --sheets --rapid --conflict
node scripts/native-test.mjs --sheets --analysis
node scripts/native-test.mjs --sheets --analysis --immediate
node scripts/native-test.mjs --sheets --recover-book
node scripts/native-test.mjs --slides
node scripts/native-test.mjs --sheets --rapid --conflict
node scripts/native-test.mjs --integrated
npm.cmd run dev
pwsh -NoProfile -File scripts/package.ps1
node scripts/desktop-test.mjs --ribbon
node scripts/desktop-test.mjs --review
```

超时策略集中在 scripts/writing.mjs 的 wordStream。更改后依次执行 npm.cmd run engine -- docs、npm.cmd run engine -- shell、npm.cmd run build 和 npm.cmd test。单独运行 node --test tests/writing.test.mjs 使用虚拟时钟测试慢首包、流中停顿、总时限和取消。node scripts/native-test.mjs --live --overlap --timing --long 使用真实 MiMo 核对长文与异段同写。更换模型时应重新测量首个工具调用、首个正文片段和连续输出间隔，并核对网关配置。本版本没有切换模型供应方。

页边修订由 scripts/revision-details.mjs 接入原生标记层，src/revision-details.css 跟随纸张颜色与作者颜色。只改此处时使用 npm.cmd run engine -- docs 和 npm.cmd run build。用 node scripts/native-test.mjs --review --show 在独立开发窗口查看副本，关闭时提示先保存。完整桌面候选使用 node scripts/desktop-test.mjs --review --show，已有预览运行时请保留该窗口。默认重放本机 .evidence/人机同写-保留修订.docx，文件缺失或加 --fixture 时离线构造短样本。两种样本均应显示人工一条、智询八条，点击摘要选中正文。--review 自动测试仅在临时副本上接受标题和拒绝末句。

真实同写演示用 node scripts/desktop-test.mjs --demo，需要已配置的 MIMO_API_KEY。它在合成合同上明确指定文末长文工具，生成中用键盘模拟人工在第一段补充联系人，检查正文、两位作者及保存后的 DOCX，预览保留至关闭。演示副本保存在 .evidence 下。普通 --live 的同段冲突测试主动中断生成，不能用作续写长度验收。

工具栏复用同级 KnowWork-research/GenOffice 的 RibbonEdgeScroll、样式和动效检测，固定至 fa5b3a04aaaa15781f5ec38645cbbb2f7bb7490f。src/ribbon.css 对接当前主题和功能区高度。--ribbon 验收溢出时的箭头和横向滚动。

scripts/engine.mjs 在构建阶段把 src/editor.ts 与 src/provider.ts 分别接入编辑器及主进程。scripts/writing.mjs 在固定版本的 DraftLanding、AiPanel、tools 和 IPC 传输中接入保护，src/writing.ts 校验长文片段。只写 runtime/native-brand-0.5.0，不修改参考工程和 v0.2.1 的 runtime/native-brand。保留许可证与 NOTICE。src/index.ts 管理本地服务和进程，src/client.tsx、src/home.tsx 和 src/office.css 提供页面。构建插件到 dist、release。执行打包命令后，安装包在 apps/desktop/.desktop-build/zx-office-0.5.0/unsigned-artifacts 内，构建命令不替换默认桌面预览。

tests/preview.test.mjs 与 scripts/probe.mjs 检查来源、同页读写和过期修订。home-test.mjs 和 native-test.mjs 使用模拟的工作台宿主、真实编辑器、隔离配置和合成文档，记录在 .evidence。--recovery 只模拟模型 IPC，在真实编辑器核对冲突、重试、停止、部分采用、文档重开及历史。tests/writing.test.mjs 使用虚拟时钟验证超时和取消。预期输出 PASS。--history 在合成样本上中断独立编辑器，验证重连、恢复副本、外部变更拦截和人工内容保留。以下命令会消耗真实模型用量，按验收需要运行。

```powershell
node scripts/native-test.mjs --live
node scripts/native-test.mjs --live --blank
node scripts/native-test.mjs --live --presets
node scripts/native-test.mjs --live --overlap --timing
node scripts/native-test.mjs --live --overlap --timing --long
node scripts/native-test.mjs --slides --live
node scripts/desktop-test.mjs --slides --live --drawer --ribbon
node scripts/native-test.mjs --live --batch
node scripts/native-test.mjs --sheets --live
node scripts/native-test.mjs --sheets --analysis --live
node scripts/desktop-test.mjs --live --ribbon --drawer --sheets --analysis
```

--analysis 在独立配置中创建合成工作簿，核对工作表、SUMIFS 结果和图表缓存，--immediate 会在改完明细后立刻保存。--history --fresh-profile 只将隔离测试的版本数据库复制到新配置再启动，验证旧会话无须原浏览器配置即可解密新草稿。

scripts/inspect.mjs 和 scripts/dialog.ps1 仅用于独立验收桌面实例，edit 步骤会调用真实模型。对照原版.cmd 启动独立原版进行对照。scripts/reference.mjs --upstream --home 记录原版首页。

此预览尚未接入聊天附件直达、主会话同步和企业知识库。关闭客户端前请保存。

## 续写与演示文稿验收

Word 的 --long 使用约 1200 字合成请求，在写作期间改首段，保存重开后核对标题、末行、人工输入和至少 900 个汉字。--timing 区分工具规划、正文和收尾，统计事件时间与长度。工具返回提前结束时，桌面脚本报告助手终态。

PPT 的 --slides 通过原生另存对话框写入合成两页文稿，使用模拟的模型流追加第三页，并在版式检查阶段模拟重复请求。加 --live 使用真实 MiMo。验证保存前原件未变、备注母版主题独立、三页中的文本可编辑、最近和系统打开可恢复会话。关闭其他 PowerPoint 实例后，使用以下命令以只读方式在本机 PowerPoint 中验证最近一次成功验收的文件，文本修改仅在内存中进行。

```powershell
$sample = Get-ChildItem -LiteralPath .evidence -Filter 'slides-*.pptx' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
pwsh -NoProfile -File scripts/powerpoint-test.ps1 -Sample $sample.Name
```

## v0.2.1 历史基线

2026-12-15 在隔离的 Word 编辑器中，使用真实 MiMo 做分段同写测试。第 26 秒正文已出现验收细则，键盘在第一段输入 HUMAN-，第 47 秒写作结束。保存后通过桌面安装版重新打开 overlap.docx，核对首段、合同编号、续写标题和末行。另有一次草稿出现工具调用文字、一次等待 110 秒未写入，均未保存。尚未验证同一草稿内的并发合并。
