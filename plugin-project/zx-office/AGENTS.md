# zx-office 本机预览

- 按 GenOffice 原版的首页、功能区、文档内会话和同页编辑交互实现。工作台抽屉的文档入口在展开和收起时都使用蓝色折角文档图标。首页、Word 功能区和助手侧栏沿用桌面欢迎页的 icon.png，助手名称统一为「智询」，保留 AI 总结等操作名称和文件类型标识，保留许可证与 NOTICE。保持原始基线不变。首页 AI 问答直接进入文档自己的会话。
- 保留人工未保存内容，避免打开新文件后重复执行上一份文档的快捷指令。密钥只在主进程使用，不随源码、日志、截图或配置备份。MCP 预留并默认关闭。
- 仅修改本插件。运行时与独立预览目录按 package.json 版本区分。旧版 runtime/native-brand 仍由 v0.2.1 使用。发布新版本前先递增版本，禁止覆盖已安装版本所引用的运行时。保护正式清单、用户配置、日常预览和可回滚版本的运行时。
- 使用本地锁定依赖。按 README 运行 npm.cmd run engine、npm.cmd run build、npm.cmd test、node scripts/home-test.mjs、node scripts/native-test.mjs、node scripts/native-test.mjs --recovery。版本保护改动用 node scripts/native-test.mjs --history 验证中断恢复、另存与外部变更，用 node scripts/native-test.mjs --live --batch 验证框选批改、写前版本和改名会话。系统对话框验收单独运行，同一版本只留一个测试编辑器。工具栏改动还要用 node scripts/native-test.mjs --ribbon 和 node scripts/desktop-test.mjs --ribbon 验证。打包运行 npm.cmd run dev 和 pwsh -NoProfile -File scripts/package.ps1。候选包运行 node scripts/desktop-test.mjs --live 验证同段冲突与保存重开，按仓库规则核对两种启动页、完整桌面预览与发布哈希。真实模型使用合成样本，在编辑器内输入指令，验证右侧正文、修订、人工修改、保存重开和历史会话。
- 第四阶段在工作台抽屉注册独立的 zx-sheets 入口，使用绿色表格图标。保留 Word 的蓝色折角文档图标。使用固定版 GenOffice-KW Sheets 的编辑器、选区、模型操作、原生恢复与保存流程。禁止修改参考工程。保持工作簿会话独立、MCP 关闭。
- npm.cmd run native:sheets 默认离线按两个 Cargo.lock 编译，保留 runtime/sheets-vendor。重新下载需先确认。npm.cmd run engine 构建三个模块，单独修改表格渲染用 npm.cmd run engine -- sheets，预加载变更用 npm.cmd run engine -- shell --assets-only。发布后禁止覆盖该版本的原生引擎或页面。
- 表格改动串行运行 node scripts/native-test.mjs --sheets --rapid --conflict 和 node scripts/native-test.mjs --sheets --recover-book。后者等待一次原生 30 秒恢复周期，只中断该测试的独立引擎。真实模型验收增加 --live，核对插行后连续填值、公式计算、选区地址、手动修改后撤销失效和历史重开。桌面候选用 node scripts/desktop-test.mjs --sheets --drawer --live --ribbon，安装后用 --published --sheets --drawer 核对。使用合成文件并以本机 Excel 只读复算，记录原件哈希。
