# zx-office 文档工作台

Windows 本机预览插件 v0.1.1，当前范围为 Word。首次进入显示融合首页，从编辑页返回智询时保留文档。先保存再退出客户端。选择单段中的唯一文字，使用“修订替换”输入新内容，到“审阅”接受或拒绝。此阶段使用确定性编辑命令，尚未连接模型。

本地开发使用 Node 24.22.2、智询已安装的依赖和同级 GenOffice-KW 研究目录的锁定依赖。在本目录依次运行 npm.cmd run engine 和 npm.cmd run dev。前者生成隔离的本机编辑运行目录，后者复用本机已有的打包缓存与数图 1.8.123 预览清单组装独立桌面预览运行时。需要保留实验目录中的 Electron 43.8.10 及运行目录，本包仅供本机预览。

GenOffice-KW 基线 c5fe4804f1f54c0a79defd3c9160983946ee7359。构建转换保留原工程，变更涉及宿主消息、原生文件选择、回环服务和进程退出。随附上游 LICENSE 与 NOTICE。

## 复现与对照

在本目录用 PowerShell 运行以下命令。所有构建输入使用本机缓存，脚本不会替换桌面预览。

```powershell
$env:npm_config_offline='true'
$env:COREPACK_ENABLE_NETWORK='0'
npm.cmd run engine
npm.cmd run dev
npm.cmd test
node scripts/home-test.mjs
node scripts/reference.mjs --upstream
pwsh -NoProfile -File scripts/package.ps1
```

- scripts/engine.mjs 在构建时接入 src/editor.ts，仅输出到 runtime/home。src/index.ts 启动本机进程，src/client.tsx 注册工作台并保留同一个编辑器。src/office.css 是外层操作条样式。
- scripts/build.mjs 与 scripts/preview.mjs 按本机路径打包。桌面输入位于 apps/desktop/.desktop-build 下的 zx-code-workbench-candidate-011、visual-studio-1.8.123 与 electron-builder-cache。临时清单和候选安装包在 zx-office-local 下。保留原来的正式预装清单。
- tests/preview.test.mjs 使用脚本 scripts/probe.mjs 启动本机 Electron 和模拟的智询父页面。预期两项通过。scripts/inspect.mjs 与 scripts/dialog.ps1 只用于独立验收实例和合成样本。不要连接日常预览调试。
- 双击“对照原版.cmd”在独立配置中打开 GenOffice 0.14.0。首次从 DualWriteLab/word-run-q6UhC4/original.docx 创建一份副本，之后不覆盖。对照时请另存修改。
- 案例一，将“30 天”手改成“45 天”，不保存，选中“45 天”，用“修订替换”改为“45 个自然日”。再另存为新文件并重开，看审阅记录和人工输入是否都在。
- 案例二，打开修订替换后先继续修改正文，再提交原修订。应提示重新选取。只支持同一段中唯一的短语，尚未接入智询对话。MCP 默认关闭。


## 融合首页

- 新建 Word、打开本地文件、最近文档共用同一编辑器。首页只取本机编辑器保存的 DOCX 历史，按文件名或路径搜索。重新打开时只接受本轮列表中生成的标识。
- “文档首页”暂时隐藏编辑器。“继续编辑”恢复原文和人工修改。单文档有修改时，工作台会阻止新建和换档，请先回编辑器保存。退出应用前仍须保存。
- “带到智询”把要求写入当前主对话的空输入框。主对话已有草稿或附件时不覆盖。需要用户确认发送，不自动读取当前文档，不自动调用模型。首页文本只在本次运行中保留。
- 运行 node scripts/home-test.mjs，用临时配置、合成合同、真实编辑器及模拟对话检查草稿冲突、搜索、新建、恢复和窄窗。预期输出 PASS。验收客户端使用独立配置，scripts/inspect.mjs 支持 start、handoff、open、home、recent、new、edit、saveas 和 reopen。
- 当前没有多标签、成果卡直达、附件直接编辑或知识库接入。保留 v0.1.0 的 runtime/shell 和 runtime/docs 供上个桌面包回滚使用。
