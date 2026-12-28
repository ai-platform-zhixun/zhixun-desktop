# 宿主接口清单

[English](host-interfaces.md) | 中文

**统一编号。** 下表同时收录历史底座、RC2 新增项与公共办公开发增量。首列编号可用 [维护命令](maintenance.zh.md) 查询适用范围。字段表示核对试点配置，配置表示比对宿主允许和拒绝清单，定位表示只查源码路径和定位词。点号后是行为回归目标，括号内为相关测试文件。实际覆盖和通过情况查[验收记录](verification.zh.md)。

[总目录](README.zh.md) · [台账](customization-ledger.yaml) · [底座定制清单](base-customizations.zh.md) · [插件能力清单](plugin-capabilities.zh.md) · [版本](versions.zh.md) · [维护与核查](maintenance.zh.md)

按提供方和使用方核对实际接入。宿主项涵盖桌面服务与内部调用。插件项由插件提供或注册。联动项要验证服务缺席时的退路。装配项只确认清单关系。网页与服务项分别核验浏览器和后端。开发项仍需配套版本。这里列出的内部方法不自动成为公开 SDK 承诺。

使用方沿关联编号查需求和复验。重点检查注册、调用、失败和释放。H012 当前只保存一个提供方，后注册覆盖先注册，先到者退出不得清空新提供方。H019 是抽屉插件能力，不能要求其他工作台依赖它。H030 的独立首页仍待验。企业市场的管理 MCP 与编辑器内部工具分别授权。

查法为明细编号 → 原台账编号 → 需求、版本和复验。路径首段为台账中的仓库别名。定位列可在源码内搜索。最后一列的检查动作均为复验要求，实测结论查[验收记录](verification.zh.md)。

## 启动、身份和模型

| 明细 | 台账 | 归属 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H001 | C01 D03 | 宿主 | `desktop/apps/desktop-host/src/index.ts` | `loadProfileDirectory` | 宿主按 bundles 与个人设置加载受管配置，缺清单拒绝启动 | 宿主配置装载 | 移植覆盖优先级与失败处理 | 定位 · 对比有无覆盖与损坏配置 |
| H002 | C01 A11 | 宿主 | `desktop/apps/desktop-host/src/managed-settings.ts` | `registerInvocationGuard` | 网关向守卫传端点和参数，受管拒绝不依赖界面 | 调用前守卫 | 覆盖新版写入口并释放注册 | 定位 · 直调拒绝项并检查卸载后监听 |
| H003 | A01 A09 | 宿主 | `desktop/apps/desktop/src/ipc.ts` | `employeeKey` | 主窗口可选 read、reveal、save，错误不回显到日志 | 员工身份读取桥 | 保留凭证归属与验证时序 | 定位 · 模拟未验证、过期及换号 |
| H004 | A09 S01 | 宿主 | `desktop/apps/desktop/src/ipc.ts` | `employeeIdentity` | 主窗口调用 status，登出后清除旧权限 | 员工身份读取桥 | 保留凭证归属与验证时序 | 定位 · 模拟未验证、过期及换号 |
| H005 | A09 C02 | 宿主 | `desktop/apps/desktop-host/src/employee-key.ts` | `readEmployeeKey` | 宿主提供员工凭据读取，缺失按空值处理 | 员工身份读取桥 | 保留凭证归属与验证时序 | 定位 · 模拟未验证、过期及换号 |
| H006 | A10 S01 | 宿主 | `desktop/packages/client/ui-settings-general/src/types.ts` | `PersonalBridge` | 设置调用 read、save、onIdentityChange，切人注销监听，冲突不得静默覆盖 | 个人偏好桥与提示装配 | 保持用户隔离及卸载清理 | 定位 · 两用户切换并比较提示 |
| H007 | A10 C03 | 宿主 | `desktop/apps/desktop-host/src/index.ts` | `installPersonalPrompt` | 宿主向执行侧安装个人提示，切身份检查旧内容消失 | 个人偏好桥与提示装配 | 保持用户隔离及卸载清理 | 定位 · 两用户切换并比较提示 |
| H008 | C02 | 宿主 | `desktop/apps/desktop-host/src/index.ts` | `restoreManagedPreference` | 启动恢复受管偏好，核对撤权和空目录 | 受管模型选择接口 | 对齐可选目录和恢复顺序 | 定位 · 模拟模型下架后重启 |
| H009 | C02 A03 | 宿主 | `desktop/packages/client/ui-model-selection/src/client/service.ts` | `setManagedModel` | [OpenCode Go](opencode-go.zh.md) · F054 允许选择新路由，切换后按 H008 恢复。 选择器传 sessionId、provider、model，复验拒绝与下一轮实际调用 | 受管模型选择接口 | 对齐可选目录和恢复顺序 | 定位 · 模拟模型下架后重启 |

## 会话与文件历史

| 明细 | 台账 | 归属 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H010 | A03 A06 | 宿主 | `desktop/packages/client/ui-chat/src/client/apply.ts` | `sessions.fork` | 消息菜单传会话和序号，创建回调接收子 ID，失败不跳转 | 工作区会话分支接口 | 改接工作区服务并保留分支节点 → `ctx.uiWorkspace.forkSession` | 定位 · 比较分支点前后历史 |
| H011 | A05 A06 | 宿主 | `desktop/packages/client/ui-workspace/src/client/index.ts` | `uiWorkspace.deleteSession` | 确认后才传会话 ID，失败核对原件与搜索 | 会话删除接口 | 对齐事件和删除完成信号 | 定位 · 取消、失败再试并检查通知次数 |
| H012 | A05 P07 | 宿主 | `desktop/packages/client/ui-workspace/src/client/navigation.ts` | `registerWorkbenchHistory` | 办公注册并获得释放函数，当前单槽覆盖，测先注册方退出不误清后者 | 工作台历史提供方 | 保留不透明键、类型及注销语义 | 定位 · 替换提供方后卸载旧实例再查找打开 |
| H013 | A05 P07 | 宿主 | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `sessionIds` | 提供隐藏集合给主聊投影，核对不删除会话 | 工作台历史提供方 | 保留不透明键、类型及注销语义 | 定位 · 替换提供方后卸载旧实例再查找打开 |
| H014 | A05 P07 | 宿主 | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `search` | 查询、取消信号、上限返回带 key 的结果，允许无 sessionId | 工作台历史提供方 | 保留不透明键、类型及注销语义 | 定位 · 替换提供方后卸载旧实例再查找打开 |
| H015 | A05 P07 | 宿主 | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `open` | 按不透明 key 回访，缺失或撤权时不得用同名文件替代。共享实现与冻结版分开验。 | 工作台历史提供方 | 保留不透明键、类型及注销语义 | 定位 · 替换提供方后卸载旧实例再查找打开 (`plugin/plugins/zx-office/tests/conversation-history.test.mjs`) |

## 面板、抽屉和独立入口

| 明细 | 台账 | 归属 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H016 | A02 P01 P07 P11 P12 P13 P14 | 宿主 | `desktop/packages/client/ui-layout/src/client/service.ts` | `selectPanel` | 工作台传主面板 ID 或 null，检查切换前未保存内容 | 面板与可选抽屉服务 | 适配服务出现、缺席和释放 | 定位 · 单装再加载抽屉，卸载后核对订阅。P11 · 数图顶栏经 returnToSession 调用 selectPanel(null)，核对返回主聊、还原侧栏与未发输入 |
| H017 | A02 P01 | 宿主 | `desktop/packages/client/ui-layout/src/client/service.ts` | `panelInfo` | 原生侧栏通过 panelInfo 显示当前插件，面板卸载后释放订阅 | 智询侧栏按 main 已注册键筛选 | 保留插件身份、权限及数据，退出时撤销入口 | 定位 · 枚举主导航并检查无旧抽屉、无重复项 (`desktop/apps/web/tests/zhixun-pilot.e2e.ts`) |
| H018 | P01 A02 | 调整 | `desktop/plugin-project/dsh-worktable/01_content/src/client/index.tsx` | `sidebar.footer.action` | 智询侧栏不再声明底部抽屉动作槽，通用宿主保持原有注册 | 智询侧栏按 main 已注册键筛选 | 保留插件身份、权限及数据，退出时撤销入口 | 定位 · 枚举主导航并检查无旧抽屉、无重复项 (`desktop/apps/web/tests/zhixun-pilot.e2e.ts`) |
| H019 | P01 P11 P12 P13 P14 | 插件 | `desktop/plugin-project/dsh-worktable/01_content/src/client/index.tsx` | `worktableDrawer` | 智询不激活抽屉服务，独立插件按 main 注册存在与否显示 | 智询侧栏按 main 已注册键筛选 | 保留插件身份、权限及数据，退出时撤销入口 | 定位 · 枚举主导航并检查无旧抽屉、无重复项 (`desktop/apps/web/tests/zhixun-pilot.e2e.ts`) |
| H020 | P11 P01 | 联动 | `desktop/plugin-project/zx-visual-workbench/src/client.ts` | `sidebar.panellist` | 数图备用图标仍可注册，智询按同一面板键只显示一个入口 | 智询侧栏按 main 已注册键筛选 | 保留插件身份、权限及数据，退出时撤销入口 | 定位 · 枚举主导航并检查无旧抽屉、无重复项 (`desktop/apps/web/tests/zhixun-pilot.e2e.ts`) |
| H021 | P12 P01 U03 | 联动 | `desktop/plugin-project/zx-code-workbench/src/client.tsx` | `internal/service` | 监听服务变化，代码侧栏序号 43，卸载要释放 | 面板与可选抽屉服务 | 适配服务出现、缺席和释放 | 定位 · 单装再加载抽屉，卸载后核对订阅 |
| H022 | P13 P01 U02 | 联动 | `desktop/plugin-project/zx-governance/src/client.tsx` | `internal/service` | 治理侧栏序号 44，抽屉装卸时只保留一处 | 面板与可选抽屉服务 | 适配服务出现、缺席和释放 | 定位 · 单装再加载抽屉，卸载后核对订阅 |
| H023 | P14 P01 | 联动 | `desktop/plugin-project/zx-data-workbench/src/client.tsx` | `internal/service` | 本体侧栏序号 45，核对单装和动态切换 | 面板与可选抽屉服务 | 适配服务出现、缺席和释放 | 定位 · 单装再加载抽屉，卸载后核对订阅 |

## 侧栏、技能和记忆

| 明细 | 台账 | 归属 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H024 | P02 A08 | 插件 | `desktop/plugin-project/dsh-better-sidebar-original/src/client/index.tsx` | `betterSidebar` | 侧栏服务由插件发布，消费前查可用性，卸载勿保留旧实例 | 面板与可选抽屉服务 | 适配服务出现、缺席和释放 | 定位 · 单装再加载抽屉，卸载后核对订阅 |
| H025 | P03 A11 | 联动 | `desktop/plugin-project/dsh-context/src/client.ts` | `configForms` | 上下文按表单服务接入设置，缺服务验命令路径 | 上下文配置表单 | 逐键适配表单和默认值 | 定位 · 提交再重开表单 |
| H026 | P04 C03 | 插件 | `desktop/plugin-project/dsh-skills-manager-original/src/client.ts` | `skills/catalog-invalidated` | 技能变更通知目录失效，查停用后下一次调用 | 技能目录失效事件 | 映射通知及取消订阅 | 定位 · 变更技能并检查仅刷新一次 |
| H027 | P05 C03 | 退役 | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-bundle` | 历史行为已停用。依赖随包来源与策略，逐个核对注册与离线加载，接口细节待实测 | 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |

## 文件操作与办公运行时

| 明细 | 台账 | 归属 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H028 | P07 A08 | 宿主 | `desktop/plugin-project/zx-office/src/client.tsx` | `deliverables.file.actions` | 主聊成果文件动作交给办公，释放槽后重开不重复 | 办公操作和面板接口 | 保留单装入口与可选侧栏 | 定位 · 无侧栏打开成果再关闭面板 |
| H029 | P07 A03 | 宿主 | `desktop/plugin-project/zx-office/src/client.tsx` | `conversation.chat.assistant-actions` | 挂载回答动作，停用不破坏原回答 | 办公操作和面板接口 | 保留单装入口与可选侧栏 | 定位 · 无侧栏打开成果再关闭面板 |
| H030 | P07 A05 | 宿主 | `desktop/plugin-project/zx-office/src/client.tsx` | `main` | 文档插件注册 zx-office 后直接进入文档首页，缺席不补空入口 | 智询侧栏按 main 已注册键筛选 | 保留插件身份、权限及数据，退出时撤销入口 | 定位 · 枚举主导航并检查无旧抽屉、无重复项 (`desktop/apps/web/tests/zhixun-pilot.e2e.ts`) |
| H031 | P07 A08 | 联动 | `desktop/plugin-project/zx-office/src/client.tsx` | `sidebarPanelPreview` | 按可选服务增强，缺失仍需验证本职任务 | 办公操作和面板接口 | 保留单装入口与可选侧栏 | 定位 · 无侧栏打开成果再关闭面板 |
| H032 | P07 P08 P09 P10 U01 | 插件 | `plugin/plugins/zx-office/src/index.ts` | `/api/zx-office` | 办公通过 POST JSON 调用，检查来源、不缓存、取消和非授权请求 | 办公请求桥 | 保留来源校验和取消信号 | 定位 · 模拟非法来源和中途取消 |
| H033 | P07 P08 P09 P10 U01 | 插件 | `plugin/plugins/zx-office/src/word-client.tsx` | `officeRequest` | 请求合并取消信号与 35000 毫秒超时，失败保留编辑 | 办公请求桥 | 保留来源校验和取消信号 | 定位 · 模拟非法来源和中途取消 |

## 专业工作台接入

| 明细 | 台账 | 归属 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H034 | P11 | 插件 | `desktop/plugin-project/zx-visual-workbench/src/index.ts` | `session/event` | 数图订阅会话，检查项目归属和卸载释放 | 数图会话与注册桥 | 对齐项目范围和订阅释放 | 定位 · 切换项目再卸载检查事件 |
| H035 | P11 | 插件 | `desktop/plugin-project/zx-visual-workbench/src/index.ts` | `connection.fetch.register` | P11 · src/host/routes.ts 的 projects-list 接收 excludeTemplateSeeds=true，gallery-workbenches-list 仅返回当前数图工作区成果 | GalleryWelcome.tsx 经 src/client/api.ts 按页签读取，沿用宿主身份和归档边界。条目走原 openProject 或 openSessionWork | 保留回执与不可变版本。错误重试，切换页签或退出终止请求，卸载按原注册释放 | 定位 · node --test tests/gallery-browser.test.mjs，指定 ZX_EDITOR_CHROMIUM，检查排除模板、排序、会话隔离、失败重试 |
| H036 | P12 U03 | 插件 | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `connection.fetch.register` | 代码服务注册 POST，核对项目边界和终止任务 | 代码知识请求接口 | 保留项目范围与请求格式 | 定位 · 用两个项目验证请求隔离 |
| H037 | P13 U02 | 插件 | `desktop/plugin-project/zx-governance/src/index.ts` | `connection.fetch.register` | 治理 POST 要求 JSON，拒绝过大请求，检查失败不写库 | 治理面板与草稿接口 | 保持草稿权限和可选联动 | 定位 · 单装后模拟拒绝创建草稿 |
| H038 | P13 U02 | 联动 | `desktop/plugin-project/zx-governance/src/client.tsx` | `requestDraftInitialization` | 传 prompt 并保持现有草稿，未应用时不强写 | 治理面板与草稿接口 | 保持草稿权限和可选联动 | 定位 · 单装后模拟拒绝创建草稿 |
| H039 | P14 | 插件 | `desktop/plugin-project/zx-data-workbench/src/index.ts` | `fetch.register` | 样品 POST 只使用当前身份目录。切换身份与退出时取消旧请求，缺身份返回 403。复验 B 不可见 A 的草稿。 | 数据身份上下文 | 换号取消旧请求并清缓存 | 定位 · 模拟 403 与旧响应迟到 (`desktop/plugin-project/zx-data-workbench/tests/profile.test.mjs`) |

## 更新、租约与管理

| 明细 | 台账 | 归属 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H040 | D02 S03 | 宿主 | `desktop/apps/desktop/src/ipc.ts` | `updates` | 更新桥只读状态、打开和订阅，产品页不得指定包地址和授权 | 企业策略与更新接口 | 核对身份、租约和管理权限 | 定位 · 模拟过期租约和普通身份 |
| H041 | D02 S03 | 服务 | `desktop/apps/desktop/src/enterprise-market/protocol/runtime-lease.ts` | `verifyRuntimeLease` | 验租约有效性和离线到期，按服务端协议复核 | 企业策略与更新接口 | 核对身份、租约和管理权限 | 定位 · 模拟过期租约和普通身份 |
| H042 | D02 S03 | 服务 | `server/src/upgrade-policy.ts` | `pluginUpgradePath` | 策略和回执核对设备、序列、版本及终端结果 | 企业策略与更新接口 | 核对身份、租约和管理权限 | 定位 · 模拟过期租约和普通身份 |
| H043 | S04 C04 | 服务 | `server/src/admin-mcp.ts` | `adminMcpPath` | 管理路径只按管理权限验，不能推定工作台内 MCP 开放 | 企业策略与更新接口 | 核对身份、租约和管理权限 | 定位 · 模拟过期租约和普通身份 |

## 企业市场 CatalogService

| 明细 | 台账 | 归属 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H044 | P06 D02 S02 | 插件 | `desktop/plugin-project/zx-market/src/local-host.ts` | `browse` | 返回目录，查身份、离线和授权 | 市场只读目录 | 保留身份过滤和离线返回 | 定位 · 对照授权前后及离线目录 |
| H045 | P06 D02 S02 | 插件 | `desktop/plugin-project/zx-market/src/local-host.ts` | `listSkills` | 传取消信号，核对部分列表与错误 | 市场只读目录 | 保留身份过滤和离线返回 | 定位 · 对照授权前后及离线目录 |
| H046 | P06 D02 S02 | 插件 | `desktop/plugin-project/zx-market/src/local-host.ts` | `installApproved` | 传批准安装请求，校验签名和终端结果 | 市场变更请求 | 逐方法复核授权和撤销 | 定位 · 模拟未批准、已批准和失败回滚 |
| H047 | P06 D02 S02 | 插件 | `desktop/plugin-project/zx-market/src/local-host.ts` | `listInstalled` | 返回本机状态，核对版本和是否启用 | 市场只读目录 | 保留身份过滤和离线返回 | 定位 · 对照授权前后及离线目录 |
| H048 | P06 D02 S02 | 插件 | `desktop/plugin-project/zx-market/src/local-host.ts` | `changeInstalled` | 传受管变更，复查禁用后保留数据 | 市场变更请求 | 逐方法复核授权和撤销 | 定位 · 模拟未批准、已批准和失败回滚 |
| H049 | P06 D02 S02 | 插件 | `desktop/plugin-project/zx-market/src/local-host.ts` | `installSkill` | 传批准请求及取消信号，查安装状态 | 市场变更请求 | 逐方法复核授权和撤销 | 定位 · 模拟未批准、已批准和失败回滚 |
| H050 | P06 D02 S02 | 插件 | `desktop/plugin-project/zx-market/src/local-host.ts` | `uninstallSkill` | 传批准请求返回布尔值，检查撤销 | 市场变更请求 | 逐方法复核授权和撤销 | 定位 · 模拟未批准、已批准和失败回滚 |
| H051 | P06 D02 S04 | 插件 | `desktop/plugin-project/zx-market/src/local-host.ts` | `manageMcp` | 只接受批准动作，独立核对工作台限制 | 市场变更请求 | 逐方法复核授权和撤销 | 定位 · 模拟未批准、已批准和失败回滚 |
| H052 | P06 D02 S04 | 插件 | `desktop/plugin-project/zx-market/src/local-host.ts` | `previewConfiguration` | 预览可为空，检查不落地 | 配置预览与确认 | 保留提交前确认和过期判断 | 定位 · 修改预览后尝试提交旧值 |
| H053 | P06 D02 S04 | 插件 | `desktop/plugin-project/zx-market/src/local-host.ts` | `confirmConfiguration` | 确认请求后检查生效范围及失败恢复 | 配置预览与确认 | 保留提交前确认和过期判断 | 定位 · 修改预览后尝试提交旧值 |

## 网页主站和 SDK

| 明细 | 台账 | 归属 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H054 | W01 W06 | 网页 | `web/zhixun/src/app/verified-identity.mjs` | `verifyIdentity` | 浏览器验证身份再恢复管理入口，过期撤权，Linux 后端待验 | 网页身份与插件装载 | 按宿主版本映射访问边界 | 定位 · 模拟未认证及未安装包 |
| H055 | W07 | 网页 | `web/zhixun/src/plugins/host.jsx` | `pluginHost` | 按当前身份装配插件，换人释放旧实例 | 网页身份与插件装载 | 按宿主版本映射访问边界 | 定位 · 模拟未认证及未安装包 |
| H056 | W07 | 网页 | `web/zhixun/src/plugins/installed-directory.mjs` | `installedDirectory` | 按授权读取目录，取消时终止 | 网页身份与插件装载 | 按宿主版本映射访问边界 | 定位 · 模拟未认证及未安装包 |
| H057 | W07 | 网页 | `web/zhixun/src/plugins/workbench-access.mjs` | `openStaticAccess` | 按作用域和请求 ID 启动静态访问，查超时 | 网页身份与插件装载 | 按宿主版本映射访问边界 | 定位 · 模拟未认证及未安装包 |
| H058 | W07 | 网页 | `web/zhixun/src/plugins/workbench-access.mjs` | `validateBootstrap` | 验证引导与访问范围，拒绝错误来源 | 网页身份与插件装载 | 按宿主版本映射访问边界 | 定位 · 模拟未认证及未安装包 |
| H059 | W07 | 网页 | `web/zhixun/src/plugins/workbench-http.mjs` | `installWorkbenchHttp` | 请求代理默认不放行本机模式，查解绑和非授权地址 | 网页身份与插件装载 | 按宿主版本映射访问边界 | 定位 · 模拟未认证及未安装包 |
| H060 | W07 W08 | 网页 | `web/zhixun/src/plugins/chat-access.mjs` | `registerChatAccess` | 问答访问绑定工作台 ID 和取消信号，撤权清除 | 网页聊天与成果桥 | 保持会话归属和注销 | 定位 · 换会话重开成果并检查释放 |
| H061 | W02 W03 W04 W07 | 网页 | `web/zhixun/src/plugins/chat-commands.mjs` | `chatCommands` | 核对发送、轮次及撤权归属，旧结果不得跨人 | 网页聊天与成果桥 | 保持会话归属和注销 | 定位 · 换会话重开成果并检查释放 |
| H062 | W07 W08 | 网页 | `web/zhixun/src/plugins/chat-result-source.mjs` | `installHostResultSource` | 按主站身份绑定业务结果，开关关闭时不加载 | 网页聊天与成果桥 | 保持会话归属和注销 | 定位 · 换会话重开成果并检查释放 |
| H063 | W07 W08 | 网页 | `web/sdk/web-sdk/src/adapters/workbench/bridge.mjs` | `connectWorkbench` | 连接传 appId、instanceId 和宿主来源，拒绝过期实例 | 网页聊天与成果桥 | 保持会话归属和注销 | 定位 · 换会话重开成果并检查释放 |
| H064 | W08 | 网页 | `web/sdk/web-sdk/src/bridge/index.mjs` | `getToken` | 按取消信号取凭据，过期时停止，不写日志 | 网页令牌及环境接口 | 保持令牌边界和订阅释放 | 定位 · 模拟过期和重连后注销 |
| H065 | W08 | 网页 | `web/sdk/web-sdk/src/bridge/index.mjs` | `getEnvironment` | 读环境快照，复核换人后内容 | 网页令牌及环境接口 | 保持令牌边界和订阅释放 | 定位 · 模拟过期和重连后注销 |
| H066 | W08 | 网页 | `web/sdk/web-sdk/src/bridge/index.mjs` | `subscribeEnvironment` | 订阅环境变更，卸载时清理 | 网页令牌及环境接口 | 保持令牌边界和订阅释放 | 定位 · 模拟过期和重连后注销 |
| H067 | W08 | 网页 | `web/sdk/web-sdk/src/bridge/index.mjs` | `probeEnvironment` | 指定宿主来源探测，查来源不符 | 网页令牌及环境接口 | 保持令牌边界和订阅释放 | 定位 · 模拟过期和重连后注销 |

## 配套协议和开发增量

| 明细 | 台账 | 归属 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H068 | U01 U06 | 开发 | `server/packages/protocol/src/office.ts` | `OFFICE_PROTOCOL_VERSION` | 协议常量 1，分别核对三编辑器和 edit、preview 权限 | 办公协议与票据接口 | 按版本与员工身份协商 | 定位 · 模拟跨用户、过期票据及版本不匹配 |
| H069 | U01 U06 | 开发 | `server/src/office/access.ts` | `sameOfficePrincipal` | 独立核对组织和主体，拒绝跨用户访问 | 办公协议与票据接口 | 按版本与员工身份协商 | 定位 · 模拟跨用户、过期票据及版本不匹配 |
| H070 | U01 U06 | 开发 | `plugin/plugins/zx-office/src/office-start.ts` | `createOfficeWebSession` | 按启动信息建会话，测超时和越权，未确认生产 | 办公协议与票据接口 | 按版本与员工身份协商 | 定位 · 模拟跨用户、过期票据及版本不匹配 |
| H071 | U01 U06 | 开发 | `plugin/plugins/zx-office/src/office-start.ts` | `exchangeOfficeWebTicket` | 票据换标签页证明，核对过期、撤销和来源 | 办公协议与票据接口 | 按版本与员工身份协商 | 定位 · 模拟跨用户、过期票据及版本不匹配 |
| H072 | S05 S03 | 服务 | `server/src/store.ts` | `parseTerminalVersions` | 治理服务按终端上报解析插件版本，缺项不得写成已安装 | 办公协议与票据接口 | 按版本与员工身份协商 | 定位 · 模拟跨用户、过期票据及版本不匹配 |
| H073 | P07 U01 A05 | 开发 | `plugin/plugins/zx-office/src/history-client.ts` | `@zx-build/dsh` | 历史提供方类型引用宿主内部路径，核对别名、构建和真实宿主，未证实公开契约 | 工作台历史提供方 | 保留不透明键、类型及注销语义 | 定位 · 替换提供方后卸载旧实例再查找打开 |
| H074 | P02 D03 A06 | 宿主 | `desktop/apps/desktop/scripts/pilot-candidate.ts` | `@deepseek-ai/dsh-session-store` | 侧栏从会话存储读取 foldSurface，从会话类型读取 isSurfaceEligibleType，导入形状变化时停止 | RC2 · 会话存储类型导入 | 锁定导出形状及折叠语义 | 定位 · 编译并比较各会话类型的折叠结果 |
| H075 | P11 C03 | 宿主 | `desktop/packages/core/tools/src/contracts.ts` | `normalizeArguments` | 可选工具参数转换在审批前运行，保留原请求，只传同批工具名，确认和交付不能同时执行 | RC2 · 工具入参规范化 | 映射新参数结构和非法值分支 | 定位 · 回放缺失及错误类型参数 |
| H076 | B01 B03 | 宿主 | `desktop/packages/document/tool-document/src/index.ts` | `enableReaders` | 办公技能启用当前会话的读取工具。另一个会话不得继承 | RC2 · 会话级读取开关 | 按会话重绑读取权限 | 定位 · 两会话反向设置并列举工具 |
| H077 | P05 D03 | 退役 | `desktop/apps/desktop/scripts/prepare-package-set.ts` | `assertDesktopPackageAllowed` | 撤销 ctx[Context.root] 适配。检查实际归档身份和依赖名，命中退役包即停止，不改用户数据 | RC2 · 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 旧清单、改名包和传递依赖均须拒绝 (`desktop/apps/desktop/tests/pilot-candidate.spec.ts`) |
| H087 | A09 C02 | 开发 | `desktop/apps/desktop/src/research-model.ts` | `DSH_RESEARCH_API_KEY` | 主进程读取 model.json，Host 只用独立凭据发起 Chat Completions。异常仅本地，退出后改文件重启 | RC2 · 隔离研发包 | 仅向独立研发构建迁移，员工版保持准入 | 定位 · 核对研发与普通分支 (`desktop/apps/desktop/tests/research-model.node.test.mjs`) |
| H088 | P15 | 开发 | `plugin/plugins/zx-hr-profile/src/client.tsx` | `worktableDrawer` | 人力插件注册原主面板，智询以人力工作台名称直达，保留旧宿主备用入口 | 智询侧栏按 main 已注册键筛选 | 保留插件身份、权限及数据，退出时撤销入口 | 定位 · 枚举主导航并检查无旧抽屉、无重复项 (`desktop/apps/web/tests/zhixun-pilot.e2e.ts`) |
| H089 | P15 | 开发 | `plugin/plugins/zx-hr-profile/src/index.ts` | `/api/zx-hr-profile/v1` | P15 · 1.0.52 · 77cfd35 · 花名册、个人和照片响应使用同一核准文件的修订号。 历史记录 · P15 · 1.0.51 · f489e09 · 现有只读响应追加可选 priorities 与 handoffs。 历史记录 · P15 · 1.0.50 · b3096de · 原只读端点增加按页取照片，最多 12 个不重复的人员编号。 历史记录 · P15 · 1.0.47 · 4e77fe7 · Windows RC2 · 继承 a69fe36 的组织和人员读取。 单独验收的插件 · P15 · 1.0.48 · e669801 · 现有只读请求按组织路径返回岗位配置、送测要求和同项技能核对。 历史记录 · P15 · 1.0.44 · 36e33c4 · 通过原有只读接口按组织路径查询 V2 画像。 历史记录 · 1.0.41 · 7651e3a · Home.tsx 两种选择方式共用既有只读快照，权限不变。 历史记录 · 1.0.40 · 92859db · 首页与人力知识库复用原 API。权限、错误处理和释放不变。 K201 · 5353f83 · H089 授权、失败恢复、资源释放不变。 1.0.38 · 302aef8 · 原集团查询追加 structure 汇总。插件在 runtime/profile_queries.py 按原序号聚合，目录不增加个人详情。失败可重试，H091 只读及资源释放不变。 此前记录如下。 K201 · aa75450 · H089 未变。目录在客户端初始化，不改变授权、请求、失败恢复和资源释放。 K201 · 5057ff1 · 103fbe1 · 仅切换前端入口，旧 UI 不再挂载。H089 路由、权限、失败恢复和释放行为保持原状。差旅、财务字段限本地校验，不发出 MCP 请求。 K201 · 642ddc6 · P15 F305 Windows RC2 综合预览用 1.0.21-portraits.5 替换 1.0.20，保留双库与预览数据。数据源管理配置差旅与财务样例，跨标签复用字段。 只变更综合开发预览的插件锁定值，底座与宿主接口无新增权限，员工安装不变。 历史记录 · K201 · 55ebca3 · 数据源管理统一维护本地字段语义和 MCP 系统，取代逐标签配置。标签第二步按适用对象选择共享字段，版本变更需重新选择。保留本地验证与会话范围，不调用外部系统。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 28f71cc · 标签设计空间第二步支持差旅、财务及自定义 MCP 字段本地校验和多系统证据追溯。保持工作台 MCP 关闭，未开放真实连接。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 0ccf10d · 欢迎页引擎高亮与配图同步。指针或键盘选中时显示标签分布、规则与验证结果，取代保留上一张画像的行为。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 7a58bc4 · 标签总览按组织四维、员工五维列出 117 项，另列 36 项动态取值口径。支持画像原文和对象检索、依据追溯与引用。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 8e2dfbc · 标签总览按五个维度展示。可引用基础标签设置条件，复核后立即运行，卡片回查本地批次。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · c3b8814 · 洞察结果支持组织与员工筛选、相同结论合并、证据与提示词查阅、按版本和批次追溯生成任务并返回。只展示本地已完成任务。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · b91693e · 标签设计空间的任务中心按六种状态调度洞察，支持三条并行、批量暂停、重试和结果回查。进度仅在本地会话生效。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · d751ce4 · 标签设计空间移除演示标记、路线和整页重置。智询操作、弹窗、页签和独立窗口统一使用头像。离开时确认清空，正式数据不变。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · c08b629 · 智询用本地模板起草标签和提示词，推荐字段、标色和样本，预审后由人员复核发布。未调用模型。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 07153bd · 演示标签按事实、达标、关注、预警筛选，按结果条件显示文字和颜色。历史任务保留原规则。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 98cefb2 · 标签演示改为紧凑清单，逐条保留草稿和刷新配置，发布前核对样本依据，任务按批次回查。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · f14cf0f · 标签演示仅可选定时或手动刷新，目录、详情与任务回显选择，不启动调度。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · f05bbc2 · 演示版将 11 个来源按关联标签展示字段用途，五类标签可筛选并打开详情抽屉。四步创建固定步骤与操作区，结果按对象复核。演示改名保留字段原名。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 25a6d4c · 分析引擎演示版按五个主题展示 15 个标签，支持创建、复核、停启、任务和洞察追溯。使用本次会话的预设案例，不调用模型或写入正式库。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 948eaf1 · 1.0.12 · src/Home.tsx 三个入口共用 Entry。鼠标进入或键盘聚焦时仅当前入口变绿，分析引擎保留右侧画像，点击进入数据源。 复用现有入口和权限，无宿主接口或底座变化。 历史记录 · 4e2c25c · 1.0.5 从新建标签或数据源查 912 个字段，其中 74 个可按对象和期间计算。保留双库与原接口权限，升级同步 scripts/zhixun-hr-preview.json。field_rules_test.py、engine-check.mjs 验证女性 632、未满 35 周岁 334、项目工时占比至少两成 667。 历史记录 · 5a056fe · 1.0.4 组织画像汇总有效的员工判定标签，区分资料不足与未覆盖。按单位、部门下钻到个人依据。保留双库、权限和接口，升级时同步 scripts/zhixun-hr-preview.json。tag_workflow_test.py、engine-check.mjs 验证 592/1509 和 23 人资料不足。 历史记录 · 6d20e40 · 前台和引擎共用 V1.3，preview.cmd 仅自动选择含 engine 双库的目录。运行 preview-entry.spec.ts 和 snapshot-check.mjs 核对路径、权限边界和缺库重试。升级保留个人工作库。 [原生会话与本地演示](portrait-chat.zh.md) · 1.0.1-portraits.5 · 4854d9a · 公开 apply 固定关闭模型。普通与 portrait 目录均为空，配置无法开启。 旧记录 ·  H089 · af88590 由 registerProfile 校验 portrait 专用目录及 NDJSON，默认关闭，取消释放并发名额。K201 6f17bf0 在 H089/H091 的 analysis 返回表含义与非空计数，tag.list 合并预置语义与本机修订。类型不符先复核。权限、取消与释放不变，复测 tag_workflow_test.py。K201 49540d8 复用 H089/H091。tag.define 仅在本人本地工作区写入字段语义，tag.list 返回 bindings，按表列、类型和更新序号校验，冲突重读。授权、取消和释放沿用原路径。用 tests/tag_workflow_test.py 核对非法引用和过期写入。K201 047addd 在 H089/H091 的 tag.save 用 config.option.refs 绑定版本，pick 可传 keys 回显认定对象或 scope 限定单位。tag_workflow.py 拒绝越界、停用与循环，重新选取后验证。权限、取消和释放未变。K201 a1d1bed 的 groupAdd、groupRename、groupRemove、move 限当前工作区，tag_workflow_test.py 验证过期整批拒绝和空组删除。K201 ef1b785 保留 analysis，新增 tag 固定操作，拒绝路径、SQL 与伪造结果，沿用限流和取消。 [本地文件 0.1.49](portrait-local-data.zh.md) · Windows 文件模式维持 POST、范围、并行限制及释放。 [分层对照与技能](portrait-037.zh.md) [0.1.39 双概览和九维](portrait-nine.zh.md) · 80ec4ff，复用 K198 头像，见 layered-check.mjs。 0.1.37 原 POST 返回 rollups 与部门 rank，角色不扩权。 [分层画像与固定快照](portrait-036.zh.md) 0.1.36 按对象校验 detail，复用固定快照。 [P15 组织网络与管理分析卡 0.1.32](portrait-032.zh.md) SnapshotPool 最多并行两次背景读取，保留一个交互位置。 connection.fetch 的 POST 组织统计只接受两级以内数字索引和可选的标签索引。固定 WSL 内部只读 MCP 与日班汇总，校验连接器摘要。模型分支见 H090，人群和虚拟员工见 H091 | runtime/read_profile.py 调用 v2_read，runtime/portrait_v2.py 从打开的库取得文件路径。 历史记录 · runtime/portrait_v2.py 的 v2_priorities 联查 O13、O14、O31 和 O28。src/org-reading.ts 定义可选字段。 历史记录 · src/index.ts 校验 rosterPhotos，runtime/portrait_v2.py 的 v2_book_photos 校验 R01 范围。LocalRows 取消过期请求，核对修订号。 历史记录 · PortraitSession 使用既有路径，主题切换只读内存响应。 单独验收的插件 · runtime/portrait_v2.py 的 v2_read 根据 O26 区分 54 表样本，旧三批保持原路径。 历史记录 · 组织结论限本层及直接下属。独立目录权限未变。 历史记录 · 快照读取失败显示重新读取，退出后忽略迟到响应。 历史记录 · Home.tsx 通过原快照池读取组织。失败可重新读取，卸载忽略迟到响应。 [P15 首次进入与等待页 0.1.35](portrait-035.zh.md) Windows 桌面客户端首次空闲时提前发起一次集团汇总读取。 本机开发拟真版。统计、虚拟员工与模型分支独立校验。生成请求最长 4096 字符，旧分支 256 字符 | 保留只读请求和单页 12 人限制。非法编号整页拒读，关闭连接后释放。 历史记录 · 请求格式、权限、失败重试和释放不变，旧批次不发送附加字段。 历史记录 · 不接收路径和 SQL。目录无照片内容。响应 no-store，失败可重试，退出释放。 历史记录 · 权限、失败重读和卸载释放不变。 单独验收的插件 · 沿用现有权限与请求格式。无额外调用或持久化。 历史记录 · 保留会话、错误恢复和页面退出处理。 历史记录 · 保留 /api/zx-hr-profile/v1 与工作台会话。 历史记录 · 不增路由和权限。 换范围取消旧请求。停用释放路由，超时或授权失败清空并重试。无浏览器端令牌 | 定位 · tests/portrait-v2.test.mjs 核对页面修订与实际摘要、no-store 和越界拒读。 历史记录 · 定位 · HR_VERIFY_FOCUS=1 配合 HR_VERIFY_V2=1，核对任务日期、部门归属和兼容旧批次。 历史记录 · 定位 · tests/portrait-v2.test.mjs 核对重复、越界、多余参数、外部编号、响应头及禁止自查。 历史记录 · 定位 · tests/portrait-v2.test.mjs 验证幂等、隐私与名册。 单独验收的插件 · 定位 · tests/organization-insights.test.mjs 复核 16 个部门、集团分层统计与权限边界。 历史记录 · 定位 · HR_VERIFY_V2=1 运行 portrait-v2-check.mjs 核对四维、七维和跨层返回。 历史记录 · 定位 · 7651e3a · 503 注入后重新读取，检查七单位恢复。 历史记录 · 定位 · 92859db · leadership 验进入和退出。独立窗口模拟 503 后重新读取恢复七家单位。 定位 · c3f0c37 · HR_LAYOUT=leadership · scripts/portrait-electron.mjs，详见 P15 验收记录。 定位 · 公开 apply 固定关闭模型。普通与 portrait 目录均为空，配置无法开启。 (`plugin/plugins/zx-hr-profile/tests/native-turn.test.mjs`) |
| H090 | P15 | 开发 | `plugin/plugins/zx-hr-profile/src/generation.ts` | `generate` | [原生会话与本地演示](portrait-chat.zh.md) · 1.0.1-portraits.5 · 4854d9a · 生成、制表、语义模型均返回 403。registerProfile 只供合成样本隔离验收。 旧记录 ·  [本地文件 0.1.49](portrait-local-data.zh.md) · 默认空目录及 403。af88590 仅当 scopedChat=true 时允许 P1 拟真常规问答，制表和语义调用仍拒绝。见 native-turn.test.mjs。 [OpenCode Go](opencode-go.zh.md) · F314 独立请求使用单次标识，不改全局偏好。 [分层对照与技能](portrait-037.zh.md) [0.1.39 双概览和九维](portrait-nine.zh.md) · 80ec4ff，复用 K198 头像，见 layered-check.mjs。 0.1.37 按视角选择技能案例，解读分总结、知悉和关注。 [用人与培养](portrait-decision.zh.md) 0.1.37-decision.1 独立候选。 [三段式解读](portrait-sections.zh.md) 0.1.37-sections.1 独立候选。 [各维度人力汇报](portrait-brief.zh.md) 0.1.39 内置技能 8c293a8 · 0.1.38 · 54c9c43 本机演示。 [分层画像与固定快照](portrait-036.zh.md) 0.1.36 校验解读视角与快照代次。 [建议式解读](portrait-advisory.zh.md) 0.1.36-advisory.1 生成后整段检查，拒绝定论和命令，保留进度与一次重试。[九维案例](portrait-034.zh.md) 0.1.34 示例只在系统指令中出现，核对任务分工与培训时序。[解读技能](portrait-033.zh.md) 0.1.33 非解读不取技能，校验维度、名称与摘要，失败保留图表。[P15 组织网络与管理分析卡 0.1.32](portrait-032.zh.md) 同级对照增加在岗与差旅聚合证据。 0.1.31 由 methodsFor 选取内置方法，校验越界判断，失败重试一次。[复验](portrait-031.zh.md)。0.1.30 解读使用业务分类和项目主题词，校验所引来源中的数字及任期标题。H089 同一路由的 models 读取 modelController.catalog 或 sessionController.modelCatalog。generate 重新校验目录及 resolveCallConfig，用 llm.stream 规划只读卡片并按技能生成。显式小范围直接生成。保留 semantic.ts 旧接口 | Windows 拟真版。默认角色与维度要求由插件注入模型系统指令。Accept 为 application/x-ndjson 返回进度、图表、增量和校验终态，默认 JSON 保留。仅传意图词、标准分类和数字，原问、姓名、岗位与任务原文留本机。选模不改宿主默认。取消停留 800 毫秒自动总结，仅主动提问或运行分析调用模型。Tile 按需改一张图或联合分析同一画像所选卡，传统看板不调用模型。roster-plan 仅发送白名单词、标签及字段配置 | 155 秒超时，切换取消。保留员工分项校验，九维按对象校验计划、本机复算再解读。失败保留事实和重试，同版本刷新不覆盖分析。旧指令 15 秒 | 定位 · 生成、制表、语义模型均返回 403。registerProfile 只供合成样本隔离验收。 (`plugin/plugins/zx-hr-profile/tests/native-turn.test.mjs`) |
| H091 | P15 | 开发 | `plugin/plugins/zx-hr-profile/src/bridge.mjs` | `query` | P15 · 1.0.52 · 77cfd35 · V2_CLEAN_BOOK_SHA 只在本机授权入口可用。 历史记录 · P15 · 1.0.51 · f489e09 · V2_FOCUS_SHA 增加一批本机授权文件，产品随包模式拒读。 历史记录 · P15 · 1.0.50 · b3096de · V2_BOOK_SHA 核验本机 57 表批次，禁止随包数据路径加载本批。 历史记录 · P15 · 1.0.47 · 4e77fe7 · Windows RC2 · 继承 a69fe36 受核验的 53 表样本。 单独验收的插件 · P15 · 1.0.48 · e669801 · runtime/portrait_v2.py 的 V2_EXCHANGE_SHA 加入已核验的本地演示文件。 历史记录 · P15 · 1.0.44 · 36e33c4 · bridge.mjs 校验 46 表原库或 48 表月度样本的完整摘要。 历史记录 · 1.0.41 · 7651e3a · directory-tree.ts 保持原组织序号，首页不展示人数。 历史记录 · 1.0.40 · 92859db · 复用原组织 structure 与路径，集团趋势匹配 FC14 批次后才展示。 5353f83 · H091 的 scope_breakdown 在 coverage 增加新人，缺失字段时沿用原展示。 1.0.38 · 302aef8 · runtime/profile_queries.py 输出原单位下各部门的人数和路径。沿用 H089、原桥接、取消和作用域。 此前记录如下。 K201 6f17bf0 在 H089/H091 的 analysis 返回表含义与非空计数，tag.list 合并预置语义与本机修订。类型不符先复核。权限、取消与释放不变，复测 tag_workflow_test.py。K201 49540d8 复用 H089/H091。tag.define 仅在本人本地工作区写入字段语义，tag.list 返回 bindings，按表列、类型和更新序号校验，冲突重读。授权、取消和释放沿用原路径。用 tests/tag_workflow_test.py 核对非法引用和过期写入。K201 047addd 在 H089/H091 的 tag.save 用 config.option.refs 绑定版本，pick 可传 keys 回显认定对象或 scope 限定单位。tag_workflow.py 拒绝越界、停用与循环，重新选取后验证。权限、取消和释放未变。K201 a1d1bed 的 groupAdd、groupRename、groupRemove、move 限当前工作区，tag_workflow_test.py 验证过期整批拒绝和空组删除。K201 ef1b785 通过 runtime/tag_workflow.py 只读源文件，写当前用户 SQLite 与派生 DuckDB。失败重试，退出关闭连接。 [随包离线运行](portrait-local-data.zh.md) · 0.1.50 起从安装资源的 data 下选择程序与只读快照，显式本机配置优先。 [本地文件 0.1.49](portrait-local-data.zh.md) · 固定文件由只读 DuckDB 打开，可用 ZHIXUN_HR_DATA_DIR 指定目录。snapshot-check.mjs 验证九维、名单、交集和重读。旧连接器退出运行路径。 0.1.44 使用独立校验的 hr-studio-044.py，在同一只读快照计算组织指标和个人去标识参照中位数。 [0.1.43 智询洞察](portrait-insight.zh.md) 使用 hr-studio-043.py 只读汇总同月饱和度与出差。实名近月工时仅返回到本部三个无筛选拟真部门，按有效人数、工作日和部门基准筛选。保留旧脚本与隔离缓存。 [分层对照与技能](portrait-037.zh.md) [0.1.39 双概览和九维](portrait-nine.zh.md) · 80ec4ff，复用 K198 头像，见 layered-check.mjs。 0.1.37 hr-studio-037.py 读取 hr_plus，分域固定缓存，不轮询。 [分层画像与固定快照](portrait-036.zh.md) 0.1.36 配套 hr-studio-036.py，清单与九维文件仅手动刷新。 0.1.31 校验 hr-studio-031.py，增加项目阶段、任期分母和同人任务交集，保留 030。[复验](portrait-031.zh.md)。独立候选 0.1.30 校验 hr-studio-030.py，按原范围新增项目月表、培训、完整月工时与人员交集，保留旧连接器。Scope 和 PortraitViews 通过 H089 按姓名、完整工号或标签交集查询。仅 path 两级且有合法 tags 和 roster=true 时返回本部门虚拟名册和周、日工时，拒绝 SQL 或路径。按同一范围补充年报、任务与考核记录 | runtime/portrait_v2.py 的 v2_approved_revision 校验完整摘要，src/bridge.mjs 核对前 32 位。 历史记录 · runtime/portrait_v2.py 与 src/bridge.mjs 核对 58 表批次摘要和修订号。 历史记录 · runtime/read_profile.py 检查 ZHIXUN_HR_BUNDLED，runtime/portrait_v2.py 核准文件，src/bridge.mjs 核对修订号。 历史记录 · runtime/portrait_v2.py、src/bridge.mjs 校验规划批次，旧 46、48 表仍可用。 单独验收的插件 · 完整 SHA-256 核验，src/bridge.mjs 验证修订号。旧 46、48、53 表和新 54 表分开读取，未知文件拒绝。 历史记录 · runtime/portrait_v2.py 从 O14、O15 读取规划映射和月度流动，拒绝未知文件。 历史记录 · OrganizationDesk.tsx 搜索后保留原始单位及部门路径。 历史记录 · OrganizationDesk.tsx 按组织序号进入原查询，搜索不重排标识。 Windows 0.1.29 拟真版。按工号读取履历、材料、奖惩、测评分项，团队按同单位部门聚合。原记录留本机。见 H090。固定拟真身份限定只读范围，在 /dev/shm 共享五分钟临时快照，手动刷新绕过缓存。名册读取后 connectorSession 维持本机验证环境最多 300 秒，不轮询，插件停用关闭输入 | 相同表结构的批次按摘要区分。ZHIXUN_HR_BUNDLED=1 拒读全部个人名册。清理后仅保留当前本部库。 历史记录 · 只读整库切换，保留 57 表入口恢复点。更新批次需配套插件。 历史记录 · 只读替换入口，保留原批及用户标签库。旧插件不能读新批，个人资料不入 Git 与产品包。 历史记录 · 不改变连接释放和权限。回退到 1.0.45 需配套原月报。 单独验收的插件 · 继续只读 DuckDB，连接随查询释放。数据与本地环境不进安装包。 历史记录 · 两个批次独立只读，沿用查询退出和连接释放。 历史记录 · bridge.mjs 查询协议与进程退出不变。 历史记录 · 不扩展员工字段，读库与关闭方式不变。 单独安装并校验 hr-studio-027.py，MCP 和只读库均限定拟真版。18 秒超时，切换中止。仅快照读取遇 429 时中断可取消，最多退避四次，见 read-snapshot.ts。保留旧版适配器供原插件使用 | 定位 · tests/verify-local-book.py 验证拒读、修订号及照片字节，归档检查无个人文件。 历史记录 · 定位 · tests/verify-local-book.py 核对 1,115 人、63 个组织、照片与读后摘要，未生成 WAL。 历史记录 · 定位 · tests/verify-portrait-v2.py 分派全量核验。291,754 行无重复主键，文件摘要不变，无 WAL。 历史记录 · 定位 · tests/verify-portrait-v2.py 与独立 Electron 核对规划和接续。 单独验收的插件 · 定位 · tests/verify-portrait-v2.py 验证 592,294 行主键无重复，1,532 名员工七维和 72 个组织四维均可读取。摘要不变，无 WAL。 历史记录 · 定位 · tests/verify-portrait-v2.py 逐一检查 70 个组织范围、1,532 名员工、文件摘要与 WAL。 历史记录 · 定位 · 7651e3a · leadership 检查 81 个具名部门和飞创十四部。 历史记录 · 定位 · 92859db · tests/dashboard.test.mjs 检查空集合和错批回退。 定位 · c3f0c37 · HR_LAYOUT=leadership · scripts/portrait-electron.mjs，详见 P15 验收记录。 定位 · 核对九维引用、复任、交集、换人与工时范围。检查范围拒绝、筛选、周记录缺失与换人隔离与年报缺项，检查九维缓存隔离，验证空闲复用和释放 (`plugin/plugins/zx-hr-profile/tests/methods.test.mjs` `plugin/plugins/zx-hr-profile/scripts/hr-source.py` `plugin/plugins/zx-hr-profile/tests/loading.test.mjs` `plugin/plugins/zx-hr-profile/scripts/snapshot-check.mjs` `plugin/plugins/zx-hr-profile/scripts/portrait-electron.mjs` `plugin/plugins/zx-hr-profile/tests/portrait.test.mjs`)  [九维画像打包](portrait-pack.zh.md) K201 (`plugin/plugins/zx-hr-profile/scripts/engine-check.mjs`) (`plugin/plugins/zx-hr-profile/tests/tag-workflow.test.mjs` `plugin/plugins/zx-hr-profile/tests/tag_workflow_test.py`) |
| H092 | P15 | 开发 | `desktop/packages/client/ui-conversation/src/client/apply.ts` | `conversation.scoped` | [原生会话与本地演示](portrait-chat.zh.md) · 1.0.1-portraits.5 · 4854d9a · 主界面提供 conversation.scoped 和 conversation.chat.scoped-turn。画像无文件或工具权限。缺工厂回退普通输入，卸载释放。 | RC2 · 宿主与插件按会话工厂配套升级，保留本地回退。 | 替换前复验对象隔离、停止及关闭模型。 | 定位 · 核对 主界面提供 conversation.scoped 和 conversation.chat.scoped-turn。画像无文件或工具权限。缺工厂回退普通输入，卸载释放。 (`desktop/packages/client/ui-chat/tests/scoped-turn.client.spec.tsx`) |
| H085 | P05 D03 | 退役 | `desktop/packages/core/system-prompt/src/admission.ts` | `order: section.order` | 保留宿主严格校验，移除记忆中间件。历史消息可回放，新系统消息不再追加记忆提示段 | RC2 · 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 检查三类清单、成品依赖、运行时和市场均无记忆包 (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| H086 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/src/web/host.mjs` | `ZX_OFFICE_BUNDLE` | DSH 读取管理员私有路径。保留 ZX_OFFICE_LINUX_BUNDLE。缺省外置，冲突、错版或错平台拒绝，卸载释放服务。 | 公共办公 · 0.30.18 单用户双平台 | 按协议 1 同步更新宿主和引擎 | 定位 · 校验路径、版本和平台 (`plugin/plugins/zx-office/tests/web-platform.test.mjs`) |
| H078 | P07 D03 | 宿主 | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `modelController` | 文档工作台 0.30.0 的模型列表和待发送草稿均读取宿主模型目录。插件选择不修改默认值 | RC2 · 办公模型控制器 | 沿用宿主目录与插件局部选择 | 定位 · 切换后复查宿主默认模型 |
| H079 | P07 D03 | 宿主 | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `resolveByPath` | 首次读取尚未创建的办公目录时允许返回空历史。权限错误继续上报，写入仍校验工作区归属 | RC2 · 文件历史定位 | 保留首次打开与历史恢复 | 定位 · 首开、重开并检查重复记录 |
| H080 | P07 D03 | 宿主 | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `ClipboardItem` | 两种办公候选用 Electron 44 异步读写图片、HTML、文本与演示对象标记。菜单先查格式，保留对象来源核对 | RC2 · 宿主剪贴板适配 | 核查 Electron 可用接口与回退 | 定位 · 模拟接口存在、缺失和拒绝 |

## 公共办公开发增量

| 明细 | 台账 | 归属 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H081 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/xlsx-build.mjs` | `linuxCargo` | 构建机调用本机 WSL Cargo，限制离线源和锁文件。只用本机工具，异常停止，不回退到旧程序。 | 公共办公 · 离线构建工具接口 | 锁定本机工具、依赖和失败退出 | 定位 · 缺失工具或锁文件时检查停止 (`plugin/plugins/zx-office/tests/xlsx-build.test.mjs`) |
| H082 | P07 U01 | 开发 | `plugin/plugins/zx-office/tests/preview-web.mjs` | `staticOfficeFixture` | 测试主站以临时授权连接 Linux 文件服务，校验证书和来源，退出释放临时进程及证书，工作目录按次隔离。 | 公共办公 · 临时授权测试夹具 | 保持独立目录和证书释放 | 定位 · 拒绝错误来源并检查退出清理 |
| H083 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/composer.mjs` | `third-party/dsh` | 输入栏、模型选择及样式仅使用授权片段。凭据仍由宿主保管，不扩展授权或会话生命周期。 | 公共办公 · 授权宿主组件片段 | 限定授权文件与宿主凭据边界 | 定位 · 检查打包文件清单及凭据缺席 |
| H084 | P07 P09 U01 | 开发 | `plugin/plugins/zx-office/scripts/sheets-engine.ps1` | `CARGO_NET_OFFLINE` | 插件工作区提供原生源码，构建机提供离线工具链。Cargo 锁定依赖，构建失败即退出。 | 公共办公 · 离线构建工具接口 | 锁定本机工具、依赖和失败退出 | 定位 · 缺失工具或锁文件时检查停止 (`plugin/plugins/zx-office/tests/xlsx-build.test.mjs`) |
