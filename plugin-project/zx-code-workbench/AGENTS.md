# 智询代码知识工作台开发规则

- [交付索引](docs/README.md) 记录需求、设计、开发、测试和发布依据。修改接口先补失败测试，更新共享类型、验收用例和变更记录。候选包使用递增版本，禁止覆盖已发布制品。
- 本机试点默认使用 zhixun-desktop 和 zhixun-server。知识写入同级 AI_Project_Dev/knowledge，根导览与项目导览供人阅读。current.json 指示当前图谱，CLI 默认不读笔记。只向工作台开放经宿主授权的项目 ID，禁止从界面直接提交源码路径。
- 在插件根执行 `npm.cmd run knowledge` 生成或更新两个项目的知识。交付前执行 `npm.cmd run pack:release`、`python -X utf8 scripts/verify-release.py` 和 `python -X utf8 scripts/browser-check.py`。通过 `node scripts/package-desktop.mjs` 构建隔离 Windows 候选，再按 [部署与回滚](docs/部署与回滚.md) 对照安装包验证。正式清单独立维护。

- 上级桌面仓库规则适用。首次开发及 SDK 变更时先执行 `npm.cmd run build`。插件必须从独立解包目录运行，修改影响不受画布上限约束。复核同名调用和匿名回调，未确认的关系不得写入调用清单。运行 `npm test` 和 `npm run typecheck` 验证本目录变更。涉及本机 MCP 或 Node 原生能力时运行 `npm run verify:m0`。检验安装包内的 Node 时运行 `npm run verify:installer-runtime`，对照该轮的安装包和 Node 哈希。
- 项目样本、引擎研究依赖和索引在开发资料目录 `AI_Project_Dev/RepoWiki-research`。联调只使用当前项目授权范围内的数据。插件归档不包含研究目录、样本、用户数据、绝对路径、密钥或原始索引。
- 模型选择沿用宿主。工作台自动继承只读当前会话的每轮路由。模型能力、仓库权限和外发权限独立校验。静态调用由直接关系生成，并核对源码位置和索引代次。
- M0 固定样本是回归数据。验收覆盖以 03 文档和实际客户端制品为准。保留必要的证据，清理本轮创建的临时目录和进程。
