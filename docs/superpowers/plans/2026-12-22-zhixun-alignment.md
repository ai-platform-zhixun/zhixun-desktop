# 智询桌面端、Web 与公共插件匹配实施方案（唯一汇总）

> **2026-12-22 范围变更。** 用户已授权备份后在独立检出升级到 Web 当前底座，逐项保留智询功能。暂不替换正在使用的客户端和数据。正式发布另行验收。当前入口为[智询定制目录](../../zhixun-alignment/README.zh.md)。

> **For agentic workers:** REQUIRED SUB-SKILL: 使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务执行。步骤使用 `- [ ]` 复选框跟踪。

**Goal:** 从官方 DSH `0.3.0-rc.2` 重建智询桌面基座，把跨端插件集中到 `zhixun-plugin`，并建立可执行的版本、契约和验收门禁，使 `zhixun-desktop` 与 `zhixun-web` 持续匹配而不再次分叉。

**Architecture:** 官方 DSH 原始源码作为不可混入业务代码的上游；智询自身改动分为共享产品层、桌面载体、Web 载体和少量登记在案的上游补丁。`zhixun-plugin` 只放独立插件工程，按宿主兼容清单分别交付。先完成桌面端升级和插件契约，再把 Web 产品补丁逐项迁到同一基线和共享层；本计划不把会话存储统一作为前置条件。

**Tech Stack:** DSH/Cordis、Electron + DSH Host、React、Vite、Node.js ^24.22.3 或 >=26.13.1（官方 0.3 要求）、pnpm/npm 各仓库既有锁文件、Superpowers 实施流程。

**Spec:** 2026-12-22 用户指定 `release-0.0.1` 为 Web 对齐分支，替代原 `main` 选择和等待合入的条件。依据[工作区规则](D:/AI_Project/AGENTS.md)、[四层架构](D:/AI_Project_Dev/智询设计/智询四层架构.md)、[固定提交的 Web 架构](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/docs/architecture.md)及[升级需求](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/docs/prd/2026-12-20-dsh-0.3.0-rc.2-upgrade.md)。

## 已确认决策

1. **先冻结、再重建、后切换。** `D:\AI_Project\zhixun-desktop` 是唯一正式桌面仓库，先审核并保存当前未提交改动，形成可回退快照。重建使用独立工作区 `D:\AI_Project_Dev\zhixun-desktop-rebuild`，优先由现有仓库的新分支和独立 worktree 承载；其内容从官方 DSH 原始树初始化，不复制旧目录当新项目。不在 `D:\AI_Project` 根目录建立第二个长期同名桌面仓库；重建安装包和完整验收通过后才讨论替换根目录，未获授权不删除旧仓库、不强推远端 `main`。
2. **Web 按 `release-0.0.1` 对齐。** 本轮使用 `c9d271c`，完整记录见[版本基线](../../zhixun-alignment/baselines.md)。后续先比较该分支的新旧提交，再更新版本和证据。分支名称不代表生产发布状态。
3. **独立重建已授权。** Web 锁定 `dsh-v0.3.0-rc.2`。桌面重建时核对官方源码树与 Web 清单，单独登记共享产品层、载体适配和上游补丁。保留桌面旧工程和 Web 补丁作对照。
4. **公共插件集中到 `zhixun-plugin`。** 文档工作台已迁到该仓库的 plugins/zx-office，桌面通过目录联接使用。现有 `zhixun-desktop/plugin-project` 在逐项迁移完成前仍是唯一源码；同一插件不允许旧、新位置同时保持可发布。纯 Web `zhixun.web` 静态站点暂留 `zhixun-web`。每个插件分别声明并实测支持的宿主，不能默认两端都支持。
5. **先对齐版本、能力和插件契约，再谈共享会话。** 桌面与 Web 先说同一官方 DSH 版本线、共享产品行为和相同验收；跨端实时同步会话、统一消息库和 Java/DSH Host 运行时合并单独立项，不塞进客户端升级。
6. **按宿主验证 React。** 当前两端均锁定 React 18.3.1。官方 0.3 桌面工程锁定 19.3.1。Web 保留 Chrome 86、React 18.3.1 与现有 SDK 接口。公共插件使用宿主提供的 React，同一渲染树只加载一份。Task 4 核实两端 API 和插件兼容性。
7. **冻结与重建期间旧系统持续可用。** 所有新工作发生在独立分支或工作树；现有桌面预览、安装包和旧版数据不被清理命令、格式化或迁移脚本覆盖。旧员工数据必须在新基座回归读取、续聊、恢复和回退。

## 当前下一步

本期只维护[功能索引](../../zhixun-alignment/product-capabilities.zh.md)、[定制台账](../../zhixun-alignment/customization-ledger.yaml)、[路径清单](../../zhixun-alignment/upstream-diff.json)和[验收证据](../../zhixun-alignment/verification.zh.md)。现有版本基线未冻结，不以登记完成推定 M0 通过。旧任务 2 的上游目标影响、自动生成器和任务 3 的独立脚本仍为拟议项，当前核查方法见[维护约定](../../zhixun-alignment/maintenance.zh.md)。

## 首次对齐时的工作区记录

| 工作区 | 当前事实 |
| --- | --- |
| `D:\AI_Project\zhixun-desktop` | 早期对照提交 `3babc803a`。本次盘点 `40512363e`，根版本 `0.2.2-rc.5`，仍有未提交改动。 |
| `D:\AI_Project\zhixun-web` | 跟踪 `origin/release-0.0.1`，本轮 `c9d271c4ca7b4921489c765f951e9dcf726fefc5`。DSH 子模块 `9c4c950` 与[官方清单](D:/AI_Project/zhixun-web/zhixun/upstream/source.json)根树一致。 |
| `D:\AI_Project\zhixun-plugin` | 公共插件仓库，承载 zx-office。桌面只留入口与正式预装选择。 |
| `D:\AI_Project\zhixun-server` | 企业市场、发布与权限服务。本轮不改变其接口；只有后续触达服务端契约时才另行设计。 |

## 范围与成功标准

本计划分阶段交付，第一个可验收阶段是 **M0 定制盘点和基线冻结**，不是升级完成。

- **匹配的第一层定义：** 桌面端与 Web 端使用同一官方 DSH 版本线、同一兼容契约和同一产品验收用例；同一公共插件在声明支持的宿主上通过测试。
- **不包含：** 跨端实时共享会话、统一消息库、Java 与 DSH Host 的运行时合并。它需要单独决定会话权威和远程运行架构，不能作为插件或升级的附属产物。
- **不预设：** 所有现有插件都必须同时进入首期双端范围。带 Host 能力的插件先按桌面插件交付；只有通过公共客户端契约和宿主能力检查后才标记支持 Web。

## Global Constraints

- Web 版本取自 `release-0.0.1` 固定提交的 `zhixun/upstream/source.json` 与 `dsh` 子模块。部门镜像和官方提交号不同，按根树判断源码是否一致。桌面新基座只采用匹配的官方原树，禁止复制已打补丁的 Web 或旧桌面包树。
- 官方桌面目标为 React 19，Web 现行契约要求 React 18 和 Chrome 86。兼容适配留在宿主，公共插件不得私带 React。改变 Web 支持范围须单独评审。
- 升级开发在独立分支或工作树执行。当前工作区的未提交改动先由各自所有者审核并保存，禁止升级命令清理、覆盖或重置它们。
- `zhixun-desktop/plugin-project/` 中现有插件在逐项迁移完成前仍是唯一源码。迁移一个插件时，新增位置和旧位置不得同时保留两份可发布源码；预装清单、构建路径和文档在同一次交付中切换。
- `zhixun-plugin/plugins/` 只放独立插件工程。纯 Web `zhixun.web` 静态站点暂留 `zhixun-web`；是否纳入新仓库由后续决策单独记录。
- 插件只依赖宿主公开 API、声明的共享模块和自身随包资源；禁止从 `zhixun-desktop` 或 `zhixun-web/zhixun/src` 的相对路径导入源码，不保存模型密钥、用户数据或绝对开发机路径。
- 保留既有交付安全规则：工作台运行时零公网依赖，离线归档自足，MCP 保持关闭，模型与身份仅走获准内网服务；不把本轮开发验收写成正式发布。
- 可自动化行为先写失败测试，再实现并复验；构建成功不能替代实际宿主加载、界面操作、保存、重开、卸载或安装包验收。

## Review Focus

- 未提交改动和旧会话在升级中的保留：先有快照与恢复入口，再改基座；不能因切换分支或格式化丢失员工数据。
- 同一公共插件分别在 Web React 18 与目标桌面 React 19 验证。Web 覆盖 Chrome 86 和现代内核，缺少证据时不声明双端支持。
- 旧 API 的表面兼容：`ctx.sessions.fork`、`setExecutor`、`session/canOpenWorkspacePath` 等已知调用要被台账点名并迁移，不能只让类型检查通过。
- 插件跨宿主能力：纯客户端界面不等于 Host 服务；Web 没有 DSH Host 时，不得宣称桌面 Host 插件已经支持 Web。
- 声明与证据：每个“已支持/已兼容”的格子必须链接实测环境和版本；未测就保持待验收。

## 执行方法与工具前置（Superpowers / Codex）

- 本轮在 Codex 使用 Superpowers 方法。DSH 内的技能发现和加载另行验证，不影响版本核对。
- 方案按需求探索、计划、执行、测试驱动和完成前验证推进。任务范围以用户授权为准。
- 若要让后续 DSH 会话原生加载：把每个技能展开为 `~/.dsh/skills/<skill-name>/SKILL.md`（或项目 `.agents/skills/<skill-name>/SKILL.md`）可发现的一层目录，不能直接放入 `superpowers/skills/...` 嵌套树；同时把 Codex 专用工具名和 `superpowers:xxx` 引用适配到 DSH 的 `skill`、`subagent`、`todo_write` 等能力。也可做成 `zhixun-plugin` 中的技能插件统一分发。
- 安装或启用后必须在新的 DSH 会话核对技能名出现在会话目录、`skill` 工具能加载正文、引用资源可读取；未通过前只按文档方法人工执行。此准备不阻塞 Task 1 冻结，也不改变任何业务功能。

---

## M0 · 基线、定制盘点和运行边界

交付物：可重跑的差异清单、按能力归属的定制台账、运行基线决策记录。完成这些后再写迁移代码。

### Task 1：冻结桌面基线并登记三仓版本

**Files:**
- Create: `docs/zhixun-alignment/baselines.md`
- Create: `docs/zhixun-alignment/baselines.json`
- Create: `scripts/zhixun-alignment/verify-baselines.ts`
- Test: `scripts/zhixun-alignment/tests/verify-baselines.spec.ts`

**Interfaces:**
- Produces `BaselineRecord`：三仓入口、捕获时间、桌面快照提交、Web 分支/提交、官方 DSH 标签/提交、Web 子模块提交和插件仓库首个提交。
- 后续任务只读该记录确定比较目标。

- [x] 先让校验测试覆盖缺失字段、无效提交格式、桌面目标和 Web 上游版本不一致三种失败。
- [ ] 由改动所有者审核并保存当前桌面未提交工作，建立可回查快照；不把快照提交混入升级实现。
- [x] 写入三仓当前版本和恢复方法。`zhixun-plugin` 尚无首个提交时明确记录空仓库，不伪造版本。
- [x] 核对 `release-0.0.1` 远端、本地跟踪、完整提交、子模块指针、源码树、React 锁版和浏览器目标。
- [x] 运行 `node --import tsx scripts/zhixun-alignment/verify-baselines.ts`，有效记录退出 0，损坏记录退出非 0。
- [x] 提交基线文档与校验器；报告实际取得的提交和任何未冻结项。

### Task 2：生成机器可读的上游差异清单

**Files:**
- Create: `scripts/zhixun-alignment/generate-inventory.ts`
- Create: `docs/zhixun-alignment/upstream-diff.json`
- Test: `scripts/zhixun-alignment/tests/generate-inventory.spec.ts`

**Interfaces:**
- Input：桌面快照树、官方标签 `dsh-v0.2.2-rc.5` 的原始树。
- Produces：每项 `{ path, status: modified|added|deleted|renamed, upstreamTargetTouched }`；重命名同时保留源和目标。

- [x] 用固定小样本验证修改、新增、删除、重命名及上游也修改同一路径的分类。
- [x] 比较范围固定为 `apps`、`packages`、`vendor` 和根级构建/配置文件；`plugin-project`、产品文档和本地生成物另列，不混入基座差异数。
- [x] 生成清单并记录基线差异数。本次重跑为 503 个核心路径、18 个构建路径和 131 个支撑路径，其中 272 个核心路径与上游重叠。此前静态核对为 501 个差异路径（339 修改、162 新增），其中 272 个修改路径在官方 `0.3.0-rc.2` 也发生变化；新快照若有未提交改动，以重跑结果为准。
- [x] 运行生成器两次，输出完全一致；提交脚本、测试和汇总清单，原始大文件不进入 Git。

### Task 3：建立能力台账和处置规则

**Files:**
- Create: `docs/zhixun-alignment/customization-ledger.yaml`
- Create: `scripts/zhixun-alignment/verify-ledger.ts`
- Test: `scripts/zhixun-alignment/tests/verify-ledger.spec.ts`

**Interfaces:**
- 每条能力：`id`、`title`、`requirement`、`paths`、`category`、`disposition`、`targetOwner`、`verification`、`status`。
- `disposition` 只允许 `reuse-upstream`、`config`、`shared-plugin`、`shared-patch`、`desktop-only`、`web-only`、`retire`。 本轮字段仅为建议，企业服务按现有职责登记，未批准迁移或淘汰。

- [x] 测试拒绝没有去向、引用不存在路径、未知分类、未覆盖差异路径和重复编号的台账。
- [ ] 按能力归并路径，不按单文件逐个造条目；共享界面交互、桌面载体、领域插件、企业市场和真正缺少扩展点的补丁分别标注。
- [ ] 每个 `shared-plugin` 和 `shared-patch` 条目必须写出对应验收场景；仅说明“界面改动”不通过。
- [x] 台账覆盖 `upstream-diff.json` 的所有差异路径，完成度由脚本检查而不是人工勾数。
- [ ] 按优先级给出首批迁移列表：外壳/品牌/配置 → 会话与输入 → 文件预览 → 工作台抽屉与入口 → 企业市场和桌面安装能力。

### Task 4：确认共享运行时和协议边界决策

**Files:**
- Modify: `docs/superpowers/plans/2026-12-22-zhixun-alignment.md`（回填下方“运行时与协议决策结论”）

**Interfaces:**
- Produces：桌面目标与 Web 现有运行时、最低浏览器版本、上游锁版、公共 API 差异与验证结论。Web 宿主测试结果决定 Web 兼容声明。

- [ ] 比较官方桌面 React 19.3.1 与 Web React 18.3.1，验证依赖宿主共享模块和分别构建两种方案的成本、API 边界和回退方式。
- [ ] 优先验证公共源码适配两端宿主。若无法共用产物，分别构建、标明支持范围，保留 Chrome 86 的独立回归。
- [ ] 写明本轮只做代码/版本/交互匹配，不承诺跨端共享会话，并链接后续独立方案入口占位。
- [ ] 将 Web 现代浏览器、Chrome 86 与实际后端联调纳入 M3 验收。分开记录桌面官方骨架、公共 API 与 Web 验收结果。
- [ ] 将确认后的版本、浏览器和协议边界回填下表，不在其他文件另建平行决策计划。

### 运行时与协议决策结论

| 范围 | 目标运行时/版本 | 状态与依据 |
| --- | --- | --- |
| 桌面端 | 现有 `0.2.2-rc.5`、React 18.3.1，目标 `0.3.0-rc.2`、React 19.3.1 | 已核对两份桌面锁文件。原生基座在 Windows、Node 24.24.0、pnpm 11.28.5 上 build:artifacts 通过 8 项，build:desktop 成功。缺 .NET SDK，未编译 Computer Use 动画。启动另验 |
| Web 端 | `release-0.0.1@c9d271c`，DSH `0.3.0-rc.2`，React 18.3.1，Chrome 86 | 已通过本地 Chrome 159 三组模拟接口验证，Chrome 86 和浏览器连接 Linux 后端待验收 |
| `zhixun-plugin` 公共插件 | 以官方目标基座的公开 API 与共享运行时为准 | 待 Task 6；只登记实测宿主 |
| 会话/身份/文件数据 | 本轮只做契约隔离与界面匹配，不统一存储权威 | 跨端共享会话单独立项 |

**M0 完成门禁：** 差异清单可重跑、台账对全部差异有去向、桌面与共享插件的运行基线已批准。未达成不开始替换桌面依赖；Web 专属结论缺失只阻塞 M3 和 Web 兼容声明，不阻塞 M1 官方桌面骨架。

---

## M1 · 官方 0.3 干净基座和插件工作区

### Task 5：在隔离分支建立官方 0.3 桌面骨架

**Files:**
- Create (isolated worktree/branch): `D:\AI_Project_Dev\zhixun-desktop-rebuild` 中的官方 `dsh-v0.3.0-rc.2` 原树（核对根树 `9b84a48b023148cdd088045346d0829b2f43b9cd`）
- Create: `scripts/zhixun-alignment/verify-upstream.ts`
- Create: `docs/zhixun-alignment/upstream-patches.yaml`
- Test: `scripts/zhixun-alignment/tests/verify-upstream.spec.ts`

**Interfaces:**
- `upstream-patches.yaml` 每项：`id`、`upstreamCommit`、`reason`、`paths`、`tests`、`upstreamIssue`、`removalCondition`。
- 初始条目为空；任何上游包差异必须有且只有一条登记。

- [x] 更新测试证明未登记差异、补丁路径越界、缺少回归测试会失败；原始官方树校验通过。
- [x] 使用 Node `^24.22.3 || >=26.13.1`，以现有仓库的新分支在 `D:\AI_Project_Dev\zhixun-desktop-rebuild` 建立独立工作树并从官方标签放入原始树，不改写现有 `main` 工作区或创建第二个根目录桌面仓库。
- [ ] 先按官方说明安装、构建并启动桌面/Web 相关基座；记录实际命令、结果、环境版本。官方自身失败先作为上游问题记录，不带业务补丁掩盖。
- [x] 建立上游差异校验，确保未经登记的 `packages/`、`apps/`、`vendor/` 修改无法通过检查。
- [ ] 提交干净骨架、校验器与证据说明。

### Task 6：完成 `zhixun-plugin` 开发骨架

**Files:**
- Modify: `../zhixun-plugin/README.md`
- Modify: `../zhixun-plugin/AGENTS.md`
- Create: `../zhixun-plugin/package.json`
- Create: `../zhixun-plugin/templates/plugin/`（`package.json`、`cordis.patch.yml`、`src/index.ts`、`src/client.tsx`、`scripts/build.mjs`、`tests/`、`README.md`）
- Create: `../zhixun-plugin/scripts/verify-plugin.mjs`
- Create: `../zhixun-plugin/docs/compatibility.md`
- Create: `../zhixun-plugin/docs/development.md`

**Interfaces:**
- 插件目录：`plugins/<plugin-id>/`，沿用 `plugin-project` 独立工程习惯：`src/`、`scripts/build.mjs`、`tests/`、`cordis.patch.yml`、`package.json`、`README.md`。
- 每个插件在 `docs/compatibility.md` 登记实际验证的桌面版本、Web 版本、DSH 版本和宿主类型；验证前写 `pending`。

- [ ] 先写布局校验器测试：有效模板通过，缺少补丁/入口/测试、声明绝对路径或依赖兄弟仓库源码时失败。
- [ ] 以旧 `plugin-project/zx-governance` 的独立工程结构为参考，模板只使用目标官方基座的公开接口；不把旧版本构建包装成 0.3 已验证。
- [ ] 根工具只负责验证/枚举/构建各插件，不把所有插件的运行依赖合并成一份；锁文件、离线归档和产物留在插件目录并遵守忽略规则。
- [ ] 测试模板在目标官方基座可构建、可加载、可卸载；验证脚本对故意破坏的副本返回失败。
- [ ] 提交工作区工具和文档；插件列表仍为空或只含不发布的验证样例。

### Task 7：建立第一条跨仓垂直链路

**Files:**
- Create (temporary, not shipped): `../zhixun-plugin/plugins/plugin-probe/` 全部插件文件
- Create: `scripts/zhixun-alignment/verify-plugin-probe.ts` 或宿主现有验收脚本的扩展
- Test: `../zhixun-plugin/plugins/plugin-probe/tests/`、桌面端宿主加载验收记录

**Interfaces:**
- Probe 只依赖公开插槽/服务，验证注册、可见、交互、卸载、重载；不写入用户业务数据。

- [ ] 用新插件仓库的构建脚本产出归档，通过桌面端正式插件安装/授权路径加载到干净 0.3 骨架。
- [ ] 核对宿主正常启动、贡献只出现一次、卸载后入口与订阅消失、重载恢复、窗口最小宽度与深浅主题。
- [ ] Web 仅在任务 4 的运行时决策和任务 12 的共享基线接入完成后使用同一 probe；未接入前不得标记浏览器支持。
- [ ] 记录归档 SHA-256、宿主版本、实际日志与截图证据；临时 probe 不加入正式预装清单。

**M1 完成门禁：** 官方 0.3 桌面骨架可构建、启动、通过上游冒烟；插件工作区能产出并在真实宿主加载一个独立包；没有复制旧基座文件。

---

## M2 · 桌面产品层和现有插件迁移

### Task 8：按能力迁回桌面产品层

**Files:**
- 按 `customization-ledger.yaml` 分批建立共享产品包/局部插件与桌面载体适配
- Modify: `docs/zhixun-alignment/customization-ledger.yaml` 状态
- Test: 对应共享包单测、桌面宿主集成与界面验收

**Interfaces:**
- 先迁配置、品牌、中文壳层和设置分组；再迁会话、输入、模型选择、历史与预览交互；工作台抽屉和主面板最后接入。
- 无公开扩展点时才允许 `shared-patch`，并必须在 `upstream-patches.yaml` 登记。

- [ ] 先跑通一条真实链路：启动 → 主聊历史可见 → 输入与模型选择 → 一轮回复/停止/恢复 → 打开工作台抽屉与一个已有入口。
- [ ] 每批交付附台账编号、测试命令、实际宿主结果、未迁移项；不复制旧代码到新分支后留下死实现。
- [ ] React 18 插件迁到 React 19 时修复 ref、默认属性、已移除 API 和类型变化；不为旧插件额外打包一份 React。
- [ ] 检查常见宽度、键盘/焦点、深浅主题、切换身份/工作台后的清理，保持现有用户入口和文案规则。
- [ ] 首批产品层通过完整桌面验收后再开始下一批，避免一次性合入全部业务。

### Task 9：将插件迁入 `zhixun-plugin` 并建立源码唯一性

**Files:**
- Move/Create: `../zhixun-plugin/plugins/<plugin-id>/`（每次一个插件）
- Modify: 该插件的预装/构建/归档引用路径与文档
- Modify: `zhixun-desktop/apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json`（仅涉及实际迁移的版本）
- Test: 插件自带测试与安装包验收

**Interfaces:**
- 每次迁移声明 `supportedHosts` 和实测版本；桌面 Host 插件在未具备 Web 服务前只能标 `desktop`。

- [ ] 从台账选择首个真实插件：优先独立性强、宿主接口少、能在桌面端完整验收的插件，先迁客户端入口与 Host 入口并验证打包。
- [ ] 插件只通过公开 DSH 模块与 Host 接口工作，移除对旧 `../../vendor/...` 或主仓库私有文件的编译依赖；需要宿主提供的能力写成显式接口。
- [ ] 同一次变更中删除旧 `plugin-project` 活动源码或改为仅文档指针，更新预装清单与离线归档验证，保留原有许可证/第三方声明。
- [ ] 运行插件单测、构建、离线打包、桌面启动/停用/重装，并核对正式安装包引用同一归档 SHA-256。
- [ ] 双端共用插件只有在 Web 同级验证通过后才把 `web` 加入支持声明；桌面-only 插件不阻塞 Web 迁移也不冒充匹配。

### Task 10：恢复桌面交付完整性

**Files:**
- Modify: 桌面安装、更新、企业市场、原生 Office、凭据与本地数据适配中受影响部分
- Create/Update: `docs/zhixun-alignment/desktop-parity-evidence.md`

**Interfaces:**
- 每条原能力对应台账编号、验收环境和结果；没有证据的功能标待验收。

- [ ] 核对原会话数据可读取、续聊、停止、恢复；检查旧工作区、设置、技能、市场授权和本地文件仍可找到。
- [ ] 在隔离数据目录核对登录/Key、模型选择、预装插件、抽屉、Office 文件与侧栏预览、企业市场签名策略及紧急停用。
- [ ] 确认主进程、渲染页和插件子进程运行时不新增公网依赖；归档许可证、离线依赖和 SHA-256 可复现。
- [ ] 用最终 Windows 候选安装包验收启动、重启、升级/回退目录保留与卸载重装；仅测试树或本机预览不写成正式发布。

**M2 完成门禁：** 新桌面基座覆盖台账中所有 `desktop-only` 与共享能力；至少一个真实插件从 `zhixun-plugin` 交付；旧插件路径不再有活动副本；同包哈希验收通过。

---

## M3 · Web 对齐、公共插件与版本门禁

### Task 11：冻结 Web 行为参照并形成双端用例集

**Files:**
- Create: `docs/zhixun-alignment/parity-cases.md`
- Create/Update: 桌面与 Web 各自运行脚本/测试入口
- Read: `../zhixun-web/zhixun/docs/architecture.md`、`release-0.0.1` 对应的工作台、文件预览和 SDK 测试及[版本证据](../../zhixun-alignment/baselines.md)

**Interfaces:**
- 每个用例有稳定 ID、前置身份、操作步骤、期望、允许差异、两端证据链接；共享用例不为某一端私改判据。

- [x] 在 `release-0.0.1@c9d271c` 完成 Web 单测、类型检查、构建及可用现代浏览器的三组受控验证，详见[基线](../../zhixun-alignment/baselines.md)。Chrome 86 和真实后端仍待验收。
- [ ] 先冻结公共壳层/身份/首问/回答/失败恢复/文件预览/工作台入口的核心用例，再扩展到插件挂载、卸载、切换和撤权。
- [ ] 区分两端真实差异（桌面本机文件与 Office、Web IAM/静态工作台）与不应存在的差异（文案、导航、状态归属）。

### Task 12：把 Web 收敛到共同基线和共享层

**Files:**
- Modify（从核对过的 `release-0.0.1` 提交创建独立开发分支）: `zhixun/` 构建与产品适配
- Modify: `zhixun/upstream/product.patch` 或其后续更明确的补丁清单
- Modify: `docs/zhixun-alignment/customization-ledger.yaml`（登记 Web 补丁去向）
- Create: `docs/zhixun-alignment/web-parity-evidence.md`（仅记实际验收证据，不另建实施计划）

**Interfaces:**
- 对 `product.patch` 每个补丁块登记去向：官方已有、共享层替代、Web-only、移除。官方基座继续由 `verify:dsh` 核对。

- [ ] 按 Task 4 的宿主边界复核 Web React 18、Chrome 86 和现代浏览器。禁止在同一渲染树混载多个 React 版本。
- [ ] 先把通用前端能力抽入共享层，再由 Web 与桌面共同消费；Java/IAM、静态工作台、Chromium 兼容继续留在 Web 载体。
- [ ] 每删除一个产品补丁，先有官方/共享实现的对应用例由失败变通过；保留旧版回退路径与 Java 业务协议兼容。
- [ ] 在现代 Chromium 和仍承诺支持的旧内核分别回归；记录真实 Java 服务与受控测试的边界，不把受控结果称为生产通过。
- [ ] 将 Web 最终清掉的补丁数量、保留的 Web-only 项及原因写回台账。

### Task 13：建立三仓版本与插件兼容门禁

**Files:**
- Create: `scripts/zhixun-alignment/check-matching.ts`
- Create: `docs/zhixun-alignment/matching-matrix.yaml`
- Create/Modify: 三仓 CI 或本地验收入口，引用同一门禁
- Test: `scripts/zhixun-alignment/tests/check-matching.spec.ts`

**Interfaces:**
- `matching-matrix.yaml` 登记支持的 `{ dshVersion, desktopVersion, webVersion, pluginVersion, host, evidence }` 组合。
- 门禁读取三仓实际锁版和插件包声明的 `engines.dsh`/宿主兼容范围。

- [ ] 先测四类拒绝：桌面与 Web 上游版本不同、插件声明不支持任一宿主、共享插件缺少某端实测证据、矩阵引用不存在的包版本。
- [ ] 测试有效矩阵通过。把门禁接入桌面发布前、插件打包前和 Web 合并前；CI 无权跑的真实服务验收保留为人工门禁项。
- [ ] 建立 `zhixun-plugin` 的双宿主兼容测试：按插件 `supportedHosts` 在桌面宿主真实加载；Web 可运行插件在 Web 宿主真实加载，不可运行时明确列出原因。
- [ ] 记录一次插件升级的发布顺序与回退：先升级兼容宿主/共享模块，再升级插件；失败恢复到原宿主与插件组合并复核数据保留。

### Task 14：固化升级运行手册和最终验收

**Files:**
- Create: `docs/zhixun-alignment/upgrade-runbook.md`
- Update: `docs/zhixun-alignment/customization-ledger.yaml`、`matching-matrix.yaml`

**Interfaces:**
- 每次官方 DSH 升级或产品层改动都按手册生成新矩阵行，不复用旧证据。

- [ ] 在目标 Windows 安装包执行桌面端全链路验收；在独立浏览器环境连接真实/受控服务执行 Web 对应用例；分别记录，不互相替代。
- [ ] 核对台账无未处理项、矩阵证据齐全、所有共享插件均有构建归档与许可证、无单一 Web-only 补丁泄漏到桌面基座。
- [ ] 明确本期完成、待验收、未发布项；保留旧版基线与旧归档作为回退，不覆盖同版本已发布制品。
- [ ] 审查最终差异并清理本轮临时克隆、安装器、测试目录和脚本创建的进程；只清理可确认归属的产物。

**最终完成门禁：** 官方 0.3 基线在桌面与 Web 各自可构建运行；公共层和兼容矩阵有可执行校验；真实用户关键路径在目标桌面安装包和浏览器环境通过；所有例外有编号、期限和回退办法。否则只报告阶段完成，不标记整体完成。
