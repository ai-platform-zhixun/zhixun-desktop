# Web 与桌面端版本基线

自 2026-12-23 起，桌面唯一开发基线为 DSH 0.3.0-rc.2，工程 `D:/AI_Project_Dev/zhixun-desktop-rebuild`，分支 `upgrade/desktop-web-rc2-20261222`。所有桌面功能、修复、测试、打包、验收和主台账更新从这里开始。进入后先核对 git rev-parse --show-toplevel、git branch --show-current 与 package.json 的版本。旧工程 `D:/AI_Project/zhixun-desktop` 仅供回滚、比较和既有台账镜像核对，禁止在旧线继续开发、用其打包或覆盖旧预览及用户数据。保留并行改动。

这是首次 Web 参照的历史记录。[当前定制版本与范围](versions.zh.md)单独登记桌面后续提交和开发增量。当前桌面开发基线为 DSH 0.3.0-rc.2。旧工作区及安装包保留。快照和纯上游树见 [机器记录](baselines.json)，下表为首次核查记录。

2026-12-22 用户确定 Web 按 [release-0.0.1](https://github.com/ai-platform-zhixun/ai-web/tree/release-0.0.1) 对齐。以[本轮提交](https://github.com/ai-platform-zhixun/ai-web/commit/c9d271c4ca7b4921489c765f951e9dcf726fefc5)复核差异。完整提交号见[版本记录](baselines.json)，后续工作见[实施方案](../superpowers/plans/2026-12-22-zhixun-alignment.md)。

| 对象 | 本轮证据 | 边界 |
| --- | --- | --- |
| Web | `origin/release-0.0.1@c9d271c`，主站包版本 `0.1.0`，React 与 React DOM 18.3.1，构建目标 Chrome 86 | 本机已核对跟踪分支与远端提交。分支名、包版本和线上部署是三项独立信息 |
| DSH | 官方标签 `dsh-v0.3.0-rc.2` 对应清单提交 `3c8592f`，部门子模块 `9c4c950` 的实际根树与清单 `9b84a48` 一致 | 本轮按 Web 锁定的清单验证。未另行下载官方仓库 |
| 桌面 | 已提交参照 `3babc803a`，DSH `0.2.2-rc.5`，桌面锁定 React 与 React DOM 18.3.1。目标官方桌面锁定 19.3.1 | 初查有 60 项修改及 56 项未跟踪记录。既有业务改动未纳入本轮备份，`snapshot` 保持空值 |
| 公共插件 | `zhixun-plugin` 已有本地文件，无首个提交、无远端 | 插件源码仍以桌面 `plugin-project` 为准。当前无双端验收结论 |

## 优先核对的差异

1. **会话分支。** [现有桌面入口](../../packages/client/ui-chat/src/client/apply.ts)直接调用 `ctx.sessions.fork`。Web 固定的 DSH 0.3 原树在同路径通过 `ctx.uiWorkspace.forkSession` 进入工作区，内部仍调用会话服务。迁移时核对分支位置、聚焦、草稿、附件和失败重试，避免只改方法名。Web 业务行为另按主站与 SDK 验证。
2. **运行时。** 当前两端 React 相同，升级桌面后才出现主版本差异。保留 Web 的 Chrome 86 和 React 18 要求。公共插件分别检查宿主依赖、挂载、卸载、切换身份与撤权，未验证前不扩大支持声明。
3. **补丁。** 当前 `zhixun/upstream/product.patch` 有 116 个不同的源文件路径、423 个差异块，其中 112 个文件在 `packages/client` 下。按本轮补丁文件头及差异块统计，后续逐项判断归属。桌面基座保留官方原树。

## 本轮实测

Windows 本机使用已有 Node 24.24.0 完成 Web 测试、类型检查、构建和浏览器检查。npm 11.19.1 按锁文件安装 404 个包。系统默认 Node 24.22.2 可执行本轮桌面检查，但不满足官方 0.3 根工程的 `^24.22.3 || >=26.13.1` 要求。

| 范围 | 结果 |
| --- | --- |
| Web 源码与构建 | `verify:dsh` 校验 25,980 条 Git 记录并成功回放产品补丁。类型检查通过。Vite 构建通过，保留大分块警告 |
| Web 自动化 | 主站与 SDK 共 575 项通过，0 跳过。首次并行出现端口 24678 占用提示，串行复测 575 项通过，未复现 |
| Chrome 159.0.8154.108，构建产物与模拟接口 | `verify-iam-login.mjs` 通过登录、租户选择、身份过期、重试和退出。 `verify-personal-memory.cjs` 通过 14 次读和 12 次写。 `verify-branches.cjs` 通过建分支、历史、草稿、重试、关闭恢复、删除和嵌套拒绝。三组均在本机执行 |
| 桌面当前工作区 | `ui-chat` 的 `chat-branch-tails`、`user-content`、`chat-view` 三个测试文件共 241 项通过。未在升级后的安装包中执行 |
| 基线工具 | 4 项测试及严格类型检查通过。正常工作区返回 0，隔离副本误设为 `main` 时返回 1 |

待验收包括实际 Chrome 86、浏览器连接 Linux 后端、Windows 新安装包、旧会话升级与回退、公共插件双宿主验收。上述结果不能证明已上线。

## 复核与恢复

以下命令对应[首次对齐工具备份](https://github.com/ai-platform-zhixun/zhixun-desktop/tree/296124006a7733d85e20015c96a158297b0fee69/scripts/zhixun-alignment)。只在本地已有对应工具的工作区执行。当前台账复核见[维护约定](maintenance.zh.md)，无需联网或切换分支。核对远端时使用 `Phil-Ko`。

```powershell
git -C zhixun-web fetch --no-tags --no-recurse-submodules origin refs/heads/release-0.0.1:refs/remotes/origin/release-0.0.1
node zhixun-desktop/scripts/zhixun-alignment/verify-baselines.ts
node --test zhixun-desktop/scripts/zhixun-alignment/tests/verify-baselines.spec.ts
```

已有锁定的子模块和 npm 依赖时，在 `zhixun-web/zhixun` 复测。会话分支脚本的 `ZX_BASE` 需指向本地构建预览的 `/zhixun_dsh/`。其余两组浏览器脚本自带测试服务或请求拦截。

```powershell
npm.cmd run verify:dsh
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
node scripts/verify-iam-login.mjs
node scripts/verify-personal-memory.cjs
```

分支前移先比较新旧提交、子模块、锁文件、补丁和验收用例，重新验证对应变化后更新记录。若需恢复旧代码，先确认恢复范围并取得授权，在隔离工作树按完整提交复核。未提交的桌面文件和插件骨架无法从上述提交恢复，需先按归属保存。校验器只核对记录和当前 Web 检出，不替代桌面快照、实际构建或功能验收。
