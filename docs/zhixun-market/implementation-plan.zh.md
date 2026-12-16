# 智询市场企业版实施方案

[English](implementation-plan.md) | 中文

## 目标与范围

在现有 DCE SUPER HARNESS Windows 客户端内交付企业资源市场。员工使用基于 Market Pro 的市场界面，管理员通过管理台及智询管理接口发布资源和策略。独立部署的 `zhixun-server` 提供企业目录、制品、配置、发布、状态和审计。本机 Windows 安装包已验证插件从批准发布、员工安装到按版本紧急下线。 [运维与排障](operations.zh.md)

Windows 预装从原版 Market Pro 1.22.4 源码构建的 `dsh-market-pro`。员工端读取 Desktop Pro 已上架的目录，以及按部门提供的已签名制品、Skill 和无密钥 MCP 模板。目录记录支持查看详情，安装使用 Server 签发的精确版本批准和经过校验的制品。 [当前预装清单](../../apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json) · [市场 Windows 验收](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs) · [Host 准入](../../apps/desktop-host/src/managed-settings.ts)

## 工程归属与复用

| 位置 | 职责 |
| --- | --- |
| `zhixun-desktop/plugin-project/dsh-market-pro/` | 原版 Market Pro 源码及企业客户端入口，提供市场导航、列表、搜索和安装弹窗。 |
| `zhixun-desktop/plugin-project/zx-market/` | 企业 Host 目录、签名制品校验、普通配置确认和停用服务，编入 `dsh-market-pro` 预装归档。 |
| `zhixun-server/vendor/desktop-pro/` | 从 `/admin` 打开 Desktop Pro 控制台。管理台使用 `desktop-pro-state.json` 保存记录。归档审核使用智询管理命令，部门发布和精确版本下线也可由管理 MCP 发起并在管理台确认。 |
| `zhixun-desktop/apps/desktop/src/` | 控制紧急策略获取、验签和持久化，监督 Host 停止与重启。继续承载现有 Windows 软件升级流程。 |
| `zhixun-desktop/apps/desktop-host/src/enterprise-market/` | 接收 Desktop 发来的紧急策略应用请求，由市场插件执行签名校验、安装准入、热停用与启动加载过滤。 |
| 同级工程 `zhixun-server/src/` | 独立部署。使用单实例和文件存储，负责目录、授权、制品、配置、发布、监控和审计。HTTP 与管理 MCP 共用业务服务。部署配置、私钥、运行数据及制品存放在部署目录。 |
| `zhixun-server/packages/protocol/` | 由服务端维护版本化共享协议。桌面和插件消费同一版本，使用相同契约样例。首期定义目录、制品引用、签名禁用策略和执行回执。 |

Market Pro 提供员工界面及本机热停用的参考。Desktop Pro 提供 Ed25519 签名、规范化 JSON、配置版本同步和回执的参考。移植前固定上游提交并登记许可证。Desktop Pro 的同步实现操作自己的 `web` Profile。DCE SUPER HARNESS 的停用和加载准入接入当前托管的 `desktop` Profile。设备注册和模型网关保持各自既有归属，LiteLLM 继续提供模型访问。 [Market Pro 停用源码](https://github.com/bruc3van/dsh-market-pro/blob/master/src/installed.ts) · [Desktop Pro 签名源码](https://github.com/bruc3van/dsh-desktop-pro/blob/main/packages/protocol/src/signing.ts) · [Desktop Pro 插件同步源码](https://github.com/bruc3van/dsh-desktop-pro/blob/main/src/main/enterprise/plugin-sync.ts) · [DCE SUPER HARNESS Host 启动入口](../../apps/desktop-host/src/index.ts)

开发阶段在本地运行。服务端注入固定测试员工、部门和管理员，业务接收服务端解析的授权上下文。用两个样例部门验证服务端隔离。企业身份由后续统一接入的适配器提供。

## Server 技术栈和 Linux 部署

`zhixun-server` 沿用 Node.js 和 TypeScript，采用原生 HTTP 和项目维护的共享校验函数。DCE SUPER HARNESS 通过 HTTP 和 JSON 接入，双方通过版本化的协议和样例验证兼容性。

| 部分 | 选型和职责 |
| --- | --- |
| 语言与运行时 | TypeScript 和 Node.js 24。按实际部署机型验证 Linux 系统版本和 CPU 架构。 [Node.js 24 平台要求](https://github.com/nodejs/node/blob/v24.x/BUILDING.md#platform-list) |
| HTTP | 用 `node:http` 承载管理、员工目录和客户端回执接口。参考 Desktop Pro 的轻量路由，统一处理请求体大小限制、超时、鉴权入口和错误响应。 [Desktop Pro HTTP 源码](https://github.com/bruc3van/dsh-desktop-pro/blob/main/apps/server/src/http.ts) |
| JSON 与校验 | 在 `packages/protocol` 维护 TypeScript 类型、运行时校验函数和请求、响应样例。Server 和 Desktop 共用规则，用契约测试验证字段、版本与签名处理。 [Desktop Pro 校验源码](https://github.com/bruc3van/dsh-desktop-pro/blob/main/packages/protocol/src/validation.ts) |
| 存储与签名 | 单实例使用 JSON 快照和制品目录，以原子替换保存市场状态和审计。使用 Node.js `crypto` 实现 Ed25519 与 SHA-256，用同一份样例验证 Server 签发和桌面验签。 |
| 管理 MCP | 使用 TypeScript MCP SDK 的 Streamable HTTP 接入管理服务，支持查询、登记草稿和提交待管理员确认的操作。 [管理 MCP](../../../zhixun-server/README.md#本机管理-mcp) |

按 Linux 目标机准备应用包、锁定的运行依赖和开源许可清单，验证断开公网仍可启动、安装和管理资源。第三方组件的下载或环境安装沿用本地开发约定。

<a id="emergency-withdrawal-and-ordinary-configuration"></a>

## 紧急下线与普通配置

**普通配置**由员工确认后执行下载和应用。**紧急下线**由单独授权的管理员触发，按插件 ID 和精确版本执行，并支持整包禁用。同一变更立即从目录撤下目标版本、拒绝直接下载并发布独立签名策略。服务端记录操作者、影响版本、策略序号和时间。

Desktop 主进程验签并持久化策略后通知 Host。Host 在安装、加载和新调用前执行准入。已成功记录的禁用跨重启保留，普通配置和较旧策略无法解除它。只有经过授权且序号更新的有效策略可以解除禁用。

运行中的实例优先通过原生机制停用。插件清理报错、超过停用等待时间或原 Host 仍有子进程时，Desktop 确认旧 Windows Job 的进程全部退出，再用已持久化的策略启动 Host。新 Host 在加载插件前排除受影响版本，确认前保留失败或待处理状态。卸载归档和释放磁盘空间可在确认停用后处理。

管理端分别记录等待客户端确认、已停用和失败。只有客户端确认受影响实例已停止，且禁用规则已经生效，才上报已停用。离线客户端保留待确认状态，并标明最后在线时间。首期每 30 秒检查紧急策略版本，版本变化时才下载完整签名策略。试点目标为在线且能访问市场服务的终端在 2 分钟内确认停用，从管理员发布禁用起算。超时的终端保持待确认或失败，并记录实际状态。若需达到秒级通知，再评估只给紧急策略启用长轮询。

**离线处置**继续执行已验签的缓存禁用。管理员发布企业插件时可为该版本启用运行授权。授权有效期为服务端最后一次签发后的 24 小时，在线时复用策略检查每 2 分钟续签。当前客户端进程离线时可以运行至授权到期。到期后回收运行该插件的 Host 进程树，并阻止再次加载。退出并重新启动客户端后须联网获取新授权。联网恢复时，仍在授权范围且已启用的版本可以恢复。紧急禁用优先。

插件凭据泄露时撤销对应凭据。已有客户端无法执行隔离时，通过软件最低版本策略进入升级流程。资源禁用策略和软件版本分别管理。

## 实施阶段及验收

### 阶段 0 · 固定现有基线和首期接口

- [x] 在同级 `zhixun-server/README.md` 记录本地预览、上游版本和提交、Windows 交付入口、原生插件服务、Host 停止入口及开发环境。现有离线归档已通过校验，Linux 部署验证使用 Node.js 24。
- [x] 在同级 `zhixun-server/packages/protocol/` 定义首期资源目录、制品引用、签名禁用策略和回执。Server 和 Desktop 共用 `examples/plugin-lifecycle.json` 中的协议与验签样例。
- [x] 定义本地测试员工、部门和管理员的授权上下文，以及上传、审核、发布和禁用的请求与响应。用 `examples/admin-lifecycle.json` 与员工侧样例验证同一个插件版本。

### 阶段 1 · 企业市场及紧急下线闭环

- [x] 本地 Server 提供原生 HTTP 发布、目录、下载、签名禁用策略和回执接口。现有市场 Host 已接入远程目录，验证发布后可见、按部门拒绝下载、下线后撤出目录及重启后保留禁用。
- [x] 本地管理命令支持上传归档、独立审批、指定部门发布和按版本禁用，用于 Windows 联调。
- [x] 本地管理员界面和员工市场完成同一插件的上传、审批、按版本发布、目录、详情、下载、安装、紧急下线和回执。Windows 联调包验证了私有依赖随主归档交付并运行。
- [x] `zx-market` 纳入 Windows 预装清单并接通远程目录和受控 Host 安装。验证 22 项 Skill 和按部门授权的无密钥 MCP 模板目录、详情及制品校验。
- [x] 在同一 DCE SUPER HARNESS Windows 安装包中实测热停用、Host 回收与进程树退出。验证篡改签名、服务端回传旧策略、普通配置覆盖和离线加载被篡改的缓存批准均被拒绝。隔离失败通过专项测试验证上报 `failed`，恢复确认后才更新为 `deactivated`。
- [x] 用两个部门样例验证目录、详情和直接下载的隔离。以同机两份隔离 Windows Desktop Profile 验证在线实例停用、离线实例待确认和恢复联网后的停用回执。

本机结项验收使用 SHA-256 为 `dff8c8ef274affa0856cbb01e150dc261bb819940deaf67c4d66f6ace646a76a` 的安装包。北京时间 2026-12-08 21:37:38.978 发布策略 1，21:38:02.647 收到在线停用回执，耗时 23.669 秒。复验入口见 [Windows 实包验收脚本](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs)。

### 阶段 2 · 普通企业配置闭环

管理员在「场景设置」选择全员或指定部门，从场景包模板或已批准资源生成发布清单。员工在「插件 · 技能 → 企业配置」核对变更和版本后确认应用。Server 将模板、发布记录和回执保存在 `market-state.json`，Host 按紧急策略和制品批准执行安装准入。

- [x] 增加全员和部门 Profile、差异预览、冲突拒绝、签名 DesiredState 和配置处理回执。员工确认后下载制品并执行幂等应用。紧急策略优先于普通配置。
- [x] 验收员工取消时本地状态保持原状，重复应用同版本时安装只执行一次，部分失败时最后成功 Revision 保持原值，普通配置无法恢复紧急禁用资源。

本机验收使用 SHA-256 为 `8a9fec144ceb055ac008d06d5f12e76e7c7f35a90fed40c2a157451cc11fa94a` 的 Windows 安装包。后台浏览器验收通过「员工配置」界面发布部门配置。实包验收覆盖暂缓、应用、同版本识别和紧急禁用后的普通配置回执。 [Windows 实包验收](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs)

### 阶段 3 · 客户端监控

- [x] 验证实例标识、最后在线时间、客户端与运行时版本、配置 Revision 及失败摘要。终端监控复用现有策略检查，管理入口为「设备与接入 → 智询终端监控」。Windows 实包 `7bd2b4bf8f832c473bbef171eab3bd30ac31390c81c776facfe8a67b66c965a8` 已验证两个终端上报版本和在线状态。
- [x] 核对终端心跳和诊断字段。心跳上报实例标识、应用与运行时版本和策略序号。后台根据已有回执显示配置版本、处理状态、失败项标识和紧急停用失败码。 [终端监控](../../apps/desktop/src/enterprise-market/sync.ts)

当前由统一渠道分发 Windows 客户端安装包，手动更新。软件发布源和最低版本策略已通过本机接口验证。安装器的 11 项隔离测试覆盖正常替换、文件占用、失败恢复以及升级和回退时保留 `local-data` 内的技能文件。 [安装器目录验收](../../apps/desktop/scripts/smoke-installer-directories.ps1)

### 阶段 4 · AI 管理与 MCP

- [x] 本机管理 MCP 复用管理 HTTP 的管理员角色和业务查询，覆盖插件发布、员工配置、终端监控和指定版本的紧急下线回执。已用本机 MCP 客户端和 HTTP 对照同一终端记录，验证管理员查询和员工拒绝。 [管理 MCP 验收](../../../zhixun-server/test/admin-mcp.test.ts)
- [x] 管理 MCP 支持登记插件草稿。登记来源、管理员和上传编号写入审计。控制台的「MCP 库 → 管理 MCP → 近期插件登记」展示进度。验收了重试复用原编号，以及从草稿到制品校验、审核、发布的审计关联。
- [x] 管理 MCP 使用专用令牌准备发布、紧急下线和员工配置回退。管理员在「MCP 库 → 管理 MCP → 管理操作」核对范围和资源变更后确认。已验证确认前后状态、重复确认和审计。员工配置回退生成新签名版本并由员工确认应用，仍受紧急禁用规则约束。

### 阶段 5 · 整体验收

- [x] 在当前交付安装包的两个本机隔离实例中验证部门配置确认、插件安装、Skill 安装移除、MCP 测试连接、部门隔离和紧急下线回执。本次在线终端在策略发布后 5.391 秒回报停用。已核对离线待确认、重新联网及重启后的准入。 [Windows 实包验收](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs)
- [x] 本机复核员工配置回退和管理 MCP 确认。11 项 Windows 安装器目录测试通过，覆盖替换、回退和 `local-data` 保留。6 项桌面预览数据测试通过。两个服务端文件数据目录从隔离备份恢复，验证了目录、制品哈希、签名、配置和部门访问。 [服务端备份恢复](../../../zhixun-server/README.md)
- [x] 交付安装包 SHA-256 为 `e464f020cf9b48d1db44c7501322142b59ae159573ecf2d76408c61a9b6e55e8`。11 个预装归档通过校验。 [智询 Windows 交付流程](../../README.zhixun.md)
- [x] 验收管理员指定企业插件版本的 24 小时离线授权。实包将测试授权缩短为 55 秒，Host 和脱离的测试子进程在到期后 165 毫秒内确认退出。离线重启保持拦截，重新联网后恢复仍获授权的版本。 [Windows 实包验收](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs)

<a id="production-release-checklist"></a>

## 正式发布待办

阶段 5 的结项范围为本机整体验收。正式发布时，企业市场、模型网关和客户端软件更新分别配置和检查。市场与软件更新可由同一个 `zhixun-server` 提供，通过各自的接口访问。模型访问权限在网关侧执行。

本机 Windows 安装包 `724ab4bec948f7f5522408a8c43142fd9f6ceb7c31f8dbe606dd0c95d7eac0b3` 验证了非法市场地址与 Host 项目 `.env` 同时存在时，工作区仍可打开，「插件 · 技能」显示配置错误。企业签名发布包的端到端验收见下列待办。 [Windows 实包验收](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs)

- [x] 企业签名包的打包流程将固定内网 IP 和端口、组织 ID 与验签公钥写入 `resources/enterprise-market.json`。Desktop 用该资源的配置同步策略和连接 Host 市场，启动环境中的旧市场地址无法覆盖它。安装器目录测试验证升级替换资源、回退恢复其对应版本，以及保留 `local-data`。统一身份接入前，员工凭据通过启动环境单独提供。 [客户端配置](../../apps/desktop/README.zh.md#enterprise-market-policy)
- [x] 将市场配置错误限制在「插件 · 技能」内。市场不可达时允许打开工作区，聊天按网关状态运行。市场界面说明连接或配置问题，暂停需要服务端确认的资源变更。已验签的禁用和受控插件的运行授权继续生效。Host 替换可能中断正在执行的任务，要求任务不中断时需进一步隔离受控插件进程。
- [ ] 在正式签名 Windows 包中配置固定内网 IP 和端口的 HTTPS 更新源。用两个签名版本验收检查、下载、发布者校验、安装确认、失败恢复与 `local-data` 保留。更新源暂不可达时显示「暂时无法检查更新」，在未收到强制更新要求时继续使用当前版本并重试。当前本机验收包通过手工替换安装包更新。 [软件更新发布与 IP 迁移](../../../zhixun-server/README.md#终端监控与软件发布源)
- [ ] 在本地保存已确认的最低客户端版本要求。当前版本低于该要求时，断网或重启后仍显示升级界面并限制工作区。验收已确认要求后断网及重启，以及联网下载并安装合规版本。当前强制更新状态保留在本次客户端进程内。 [强制更新策略](../../apps/desktop/README.zh.md#mandatory-update-policy)
- [ ] 接入统一身份，并由发布管理员在实际 HTTPS 入口复验员工部门隔离、管理员授权及客户端更新。当前开发入口使用回环地址和测试身份。 [正式接入与排障](operations.zh.md#connections)
