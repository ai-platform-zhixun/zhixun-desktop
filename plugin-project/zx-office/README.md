# zx-office 文档工作台

Windows 本机候选预览 v0.2.3。用桌面快捷方式进入「工作台 → 文档工作台」。首页参考 GenOffice 0.14.0，保留 Word 所需的最近、收藏、AI 问答、文件夹筛选、新建、打开。文件夹按最近的 DOCX 路径分组，不扫描硬盘。收藏标记保存在当前预览的本地配置中，列表取自最多 100 条最近文件。

工具栏放不下时，点右侧箭头查看后面的命令，点左侧箭头返回。工具栏完整显示或折叠时，箭头自动隐藏。

## 同一份文档内协作

- 点「AI 文档」打开空白 Word。直接在左侧「智询」会话输入“在当前文档起草一则周五例会通知，写明下午两点在三楼会议室开会”。确认内容在右侧正文出现，编辑后保存。
- 用合成合同手改 30 天为 45 天，先不要保存。选中 45 天，打开左下角「修订追踪」，输入“把选中的付款期限改为按自然日表述，保留原数字，请直接修改文档”。在审阅中接受或拒绝。默认是否追踪修订沿用文件与编辑器设置，关闭时 AI 直接写入。
- 分段同写时，可让智询在文末续写，自己修改前面的原文。长文写作按完整内容块显示。修改正在生成的草稿时，本轮停写并保留当前正文。整篇改写期间编辑原文也会停写，未经手改的临时草稿会撤掉。检查正文后手动保存，继续时请指定起点。发生并发修改时不提供整篇回滚或一键重放。
- 单次模型请求连续 45 秒无正文或工具进展，或总计达到 180 秒时中止。长文写作遇到空结果、网络中断或格式异常且没有有效内容块时，最多自动重试一次。已有完整内容块时，停止或断流可选「采用」或「放弃」。尚未闭合的末段和识别出的工具标记不会写入。采用后检查末段再续写。没有自动合并或进程崩溃后找回未保存文档的保证。
- 顶部「智询」回首页，文档标签返回编辑。回主界面时保留同一编辑器。工作台当前为单文档，换文件或退出前先保存。已保存文档按文件路径加载历史。另存新路径、移动和改名后不保证沿用原会话。
- 工作台的会话由编辑器本地保存，与智询主界面会话分开。选择 AI 命令或发送消息时，会向 MiMo Token Plan 中国区接口发送指令、文档上下文和必要的历史。仅用有权限处理的材料。默认 mimo-v2.6-flash，可切换 mimo-v2.6-pro。凭据来自启动进程的 MIMO_API_KEY，模型地址固定，不将密钥写入设置或交给网页。MCP 保留且关闭。

## 开发和测试

Node 24.22.2。使用本机已有依赖、同级 KnowWork-research/GenOffice-KW 五补丁版 c5fe4804f1f54c0a79defd3c9160983946ee7359、Electron 43.8.10、桌面打包缓存 zx-code-workbench-candidate-011 与 visual-studio-1.8.123 的预览清单。保留本机目录，安装包引用这里的运行时。无需重新安装依赖。

```powershell
$env:npm_config_offline='true'
$env:COREPACK_ENABLE_NETWORK='0'
npm.cmd run engine
npm.cmd run build
npm.cmd test
node scripts/home-test.mjs
node scripts/native-test.mjs
node scripts/native-test.mjs --recovery
node scripts/native-test.mjs --ribbon
npm.cmd run dev
pwsh -NoProfile -File scripts/package.ps1
node scripts/desktop-test.mjs --ribbon
```

工具栏复用同级 KnowWork-research/GenOffice 的 RibbonEdgeScroll、样式和动效检测，固定至 fa5b3a04aaaa15781f5ec38645cbbb2f7bb7490f。src/ribbon.css 对接当前主题和功能区高度。--ribbon 验收溢出时的箭头和横向滚动。

scripts/engine.mjs 在构建阶段把 src/editor.ts 与 src/provider.ts 分别接入编辑器及主进程。scripts/writing.mjs 在固定版本的 DraftLanding、AiPanel、tools 和 IPC 传输中接入保护，src/writing.ts 校验长文片段。只写 runtime/native-brand-0.2.3，不修改参考工程和 v0.2.1 的 runtime/native-brand。保留许可证与 NOTICE。src/index.ts 管理本地服务和进程，src/client.tsx、src/home.tsx 和 src/office.css 提供页面。构建插件到 dist、release。安装包在 apps/desktop/.desktop-build/zx-office-0.2.3/unsigned-artifacts 内，构建命令不替换默认桌面预览。

tests/preview.test.mjs 与 scripts/probe.mjs 检查来源、同页读写和过期修订。home-test.mjs 和 native-test.mjs 使用模拟的工作台宿主、真实编辑器、隔离配置和合成文档，记录在 .evidence。--recovery 只模拟模型 IPC，在真实编辑器核对冲突、重试、停止、部分采用、文档重开及历史。tests/writing.test.mjs 使用虚拟时钟验证超时和取消。预期输出 PASS。以下四条会消耗真实模型用量，按验收需要运行。

```powershell
node scripts/native-test.mjs --live
node scripts/native-test.mjs --live --blank
node scripts/native-test.mjs --live --presets
node scripts/native-test.mjs --live --overlap
```

scripts/inspect.mjs 和 scripts/dialog.ps1 仅用于独立验收桌面实例，edit 步骤会调用真实模型。对照原版.cmd 启动独立原版进行对照。scripts/reference.mjs --upstream --home 记录原版首页。

此预览尚未接入聊天附件直达、主会话同步、企业知识库和其他办公类型。关闭客户端前请保存。

## v0.2.1 历史基线

2026-12-15 在隔离的 Word 编辑器中，使用真实 MiMo 做分段同写测试。第 26 秒正文已出现验收细则，键盘在第一段输入 HUMAN-，第 47 秒写作结束。保存后通过桌面安装版重新打开 overlap.docx，核对首段、合同编号、续写标题和末行。另有一次草稿出现工具调用文字、一次等待 110 秒未写入，均未保存。尚未验证同一草稿内的并发合并。
