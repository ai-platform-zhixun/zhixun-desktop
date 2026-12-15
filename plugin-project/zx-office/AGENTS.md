# zx-office 本机预览

- 首页采用融合方案，保留写作要求、新建 Word、打开本地文件和最近文档。继续编辑必须复用原编辑器，切换文件前保护未保存内容。
- 仅修改本插件。构建生成 runtime/home、dist、release 和独立预览清单，保留上游参考工程、正式预装清单及用户数据。MCP 预留并默认关闭。
- 使用本地锁定依赖。按 README 运行 npm.cmd run engine、npm.cmd run dev、npm.cmd test、node scripts/home-test.mjs 和 pwsh -NoProfile -File scripts/package.ps1。更新桌面前按仓库 AGENTS.md 验收两种启动页、对话草稿、原生文件选择、首页返回重开及修订保存，核对安装包哈希。
