# 底座定制清单

[English](base-customizations.md) | 中文

本页保留历史依据。新版的版本边界、复核命令和待验收项见[桌面 0.3.0-rc.2 升级记录](desktop-rc2.zh.md)。

[总目录](README.zh.md) · [台账](customization-ledger.yaml) · [插件能力清单](plugin-capabilities.zh.md) · [宿主接口清单](host-interfaces.zh.md) · [版本](versions.zh.md) · [维护与核查](maintenance.zh.md)

按动作查底座和配套服务。本表记录 DSH 0.2.2-rc.5 上的原行为，独立检出正在适配 0.3.0-rc.2。Web 单独跟踪 release-0.0.1。每行是一处配置、控制条件或需要复核的行为。配置指选值，关闭指停用组件、服务或调用，屏蔽指限制界面或某一入口，修改指改变流程，新增指补充能力，替换指由智询接管。动作描述智询当前做法。没有官方逐行证据时，不能反推原版默认值。

试点补丁按 id 展开。disabled 为 true 表示停用该组件。ui 组件停用仅证明对应入口不装配，后台准入另查 F070 至 F086。带 [deployment] 的字段只记存在性，避免复制环境值。[product] 与 [titles] 表示原文件的身份和标题指令。配置覆盖顺序以实际打包产物复核。F174 至 F178 对照场景匹配结果，仍需核验技能是否已获准。

查法为明细编号 → 原台账编号 → 需求、版本和复验。路径首段为台账中的仓库别名。定位列可在源码内搜索。最后一列的检查动作均为复验要求，实测结论查[验收记录](verification.zh.md)。

## 试点组件启停

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F001 | C01 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-standard.disabled=false` | 启用标准预设，启动后核对实际预设 |
| F002 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-minimal.disabled=true` | 停用精简预设，复查原会话可读 |
| F003 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-ptc.disabled=true` | 停用 PTC，确认不可切入 |
| F004 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-cordis.disabled=true` | 停用 Cordis 预设，复查创建入口 |
| F005 | C01 C03 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `harness-dev-context.disabled=true` | 停用开发上下文，检查提示来源 |
| F295 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `remote-config.disabled=true` | RC2 智询桌面覆盖 Host 默认启用项，阻止启动拉取、重试和定期刷新。冷启动与已有缓存重启均检查服务未注册及目标连接。 |
| F006 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `product-analytics.disabled=true` | 停用产品分析，查启动事件 |
| F007 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `desktop-product-telemetry.disabled=true` | 停用桌面产品遥测，查运行请求 |
| F008 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-telemetry-otel.disabled=true` | 停用会话 OTEL，查新会话导出 |
| F009 | C01 A11 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-session-log.disabled=true` | 不装入会话日志设置页，单独查底层记录 |
| F010 | C01 D03 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `plugin-manager.disabled=true` | 停用原生插件管理器，核对企业插件仍装配 |
| F011 | C01 C03 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `tool-plugin-manager.disabled=true` | 不提供通用插件管理工具，查模型工具目录 |
| F012 | C01 D02 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `plugin-market.disabled=true` | 停用原生市场服务，另验企业市场 |
| F013 | A02 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-plugin-market.disabled=true` | 不挂载原生市场界面，检查侧栏 |
| F014 | A02 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-plugin-manager.disabled=true` | 不挂载插件管理界面，检查菜单 |
| F015 | A02 C01 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `entry-customization.disabled=false` | 保留入口定制组件，实际操作受固定布局限制 |
| F016 | A08 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-sidebar-browser.disabled=true` | 不挂载侧栏浏览器，另查文件预览及浏览器桥 |
| F017 | A11 C02 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-models.disabled=true` | 不装入原生模型设置页，查模型选择仍可用 |
| F018 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-model-selection.disabled=false` | 保留模型选择，核实下一轮调用 |
| F019 | C01 A03 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-agent-preset.disabled=true` | 不展示预设切换器，另查宿主拒绝 |
| F020 | C01 A03 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-plan.disabled=true` | 不装入计划界面，勿推断底层执行停用 |
| F021 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-plugins.disabled=true` | 屏蔽插件设置页，检查设置栏 |
| F022 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-plugin-inventory.disabled=true` | 屏蔽插件清单设置，另查企业目录 |
| F023 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-shell.disabled=true` | 屏蔽 Shell 设置，另验命令权限 |
| F024 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-agent-loop.disabled=true` | 屏蔽执行循环设置，复查受管值 |
| F025 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-subagent.disabled=true` | 屏蔽子任务设置，另验子任务调用 |
| F026 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-web-search.disabled=true` | 屏蔽网页搜索设置，另查检索与网络权限 |

## 开发模型目录与协议

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F027 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.displayName=MiMo Token Plan` | 开发模型目录，核对提供方、能力和授权 |
| F028 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.api=openai-completions` | 开发模型目录，核对提供方、能力和授权 |
| F029 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.baseURL=[deployment]` | 只核对部署注入与缺失处理，不记录地址和凭据 |
| F030 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.apiKeyEnv=[deployment]` | 只核对部署注入与缺失处理，不记录地址和凭据 |
| F031 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.listModelsWithoutKey=true` | 允许无 Key 列目录，调用权限另验 |
| F032 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.compat.thinkingFormat=deepseek` | 开发模型目录，核对提供方、能力和授权 |
| F033 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.compat.requiresReasoningContentOnAssistantMessages=true` | 开发模型目录，核对提供方、能力和授权 |
| F034 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-pro].id=mimo-v2.6-pro` | 开发模型目录，核对提供方、能力和授权 |
| F035 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-pro].name=MiMo-V2.6-Pro` | 开发模型目录，核对提供方、能力和授权 |
| F036 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-pro].input=text, image` | 开发模型目录，核对提供方、能力和授权 |
| F037 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-flash].id=mimo-v2.6-flash` | 开发模型目录，核对提供方、能力和授权 |
| F038 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-flash].name=MiMo-V2.6-Flash` | 开发模型目录，核对提供方、能力和授权 |
| F039 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-flash].input=text, image` | 开发模型目录，核对提供方、能力和授权 |
| F040 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.displayName=企业模型` | 开发模型目录，核对提供方、能力和授权 |
| F041 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.api=openai-completions` | 开发模型目录，核对提供方、能力和授权 |
| F042 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.baseURL=[deployment]` | 只核对部署注入与缺失处理，不记录地址和凭据 |
| F043 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.apiKeyEnv=[deployment]` | 只核对部署注入与缺失处理，不记录地址和凭据 |
| F044 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.listModelsWithoutKey=true` | 允许无 Key 列目录，调用权限另验 |
| F045 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[dsv4].id=dsv4` | 开发模型目录，核对提供方、能力和授权 |
| F046 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[dsv4].name=dsv4` | 开发模型目录，核对提供方、能力和授权 |
| F047 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen3.8-27b].id=qwen3.8-27b` | 开发模型目录，核对提供方、能力和授权 |
| F048 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen3.8-27b].name=qwen3.8-27b` | 开发模型目录，核对提供方、能力和授权 |
| F049 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen35-9b].id=qwen35-9b` | 开发模型目录，核对提供方、能力和授权 |
| F050 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen35-9b].name=qwen35-9b` | 开发模型目录，核对提供方、能力和授权 |

## 默认值与受管配置

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F051 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.provider=mimo-token-plan` | 核对默认选择、受管范围与重启恢复 |
| F052 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.model=mimo-v2.6-flash` | 核对默认选择、受管范围与重启恢复 |
| F053 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.managedPreferenceFile=selected-model.json` | 核对默认选择、受管范围与重启恢复 |
| F054 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.managedProviders=dce-litellm` | 核对默认选择、受管范围与重启恢复 |
| F055 | C01 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-preset-registry.config.default=standard` | 锁定标准模式，检查新旧会话 |
| F056 | C01 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-preset-registry.config.fixed=true` | 锁定标准模式，检查新旧会话 |
| F057 | C03 A01 | 替换 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `system-prompt.config.productName=智询 (DCE SUPER HARNESS)` | 使用智询身份，核对名称与身份问答 |
| F058 | C03 A01 | 替换 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `system-prompt.config.harnessIdentity=[product]` | 使用智询身份，核对名称与身份问答 |
| F059 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.targetWords=5` | 核对标题生成、限制和失败回退 |
| F060 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.targetCjkCharacters=10` | 核对标题生成、限制和失败回退 |
| F061 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.maxInputBytes=4096` | 核对标题生成、限制和失败回退 |
| F062 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.maxOutputTokens=4096` | 核对标题生成、限制和失败回退 |
| F063 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.timeoutMs=60000` | 核对标题生成、限制和失败回退 |
| F064 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.guidance=[titles]` | 核对标题生成、限制和失败回退 |
| F065 | A05 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `workspace-controller.config.defaultWorkspaceParentName=DCE-SUPER-HARNESS` | 查新目录及旧名称兼容，勿重复创建 |
| F066 | A05 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `workspace-controller.config.legacyDefaultWorkspaceParentNames=deepseek-harness, DCE SUPER HARNESS` | 查新目录及旧名称兼容，勿重复创建 |
| F067 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-log-deepseek.config.enabled=false` | 关闭该日志提供方，另查本地会话持久化 |
| F068 | A11 C02 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-models.config.credentialOnboarding=false` | 关闭原生凭据引导声明，员工 Key 走独立入口 |
| F069 | A11 C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-models.config.managedSelection=true` | 声明受管模型页参数，组件停用时单独验证目录来源 |

## 个人设置可写范围

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F070 | A11 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `locale` | 个人写入白名单。用有效偏好试写，另验入口可见性 |
| F071 | D01 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `permission` | 个人写入白名单。用有效偏好试写，另验入口可见性 |
| F072 | A03 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-chat` | 个人写入白名单。用有效偏好试写，另验入口可见性 |
| F073 | A04 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-conversation` | 个人写入白名单。用有效偏好试写，另验入口可见性 |
| F074 | A11 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-settings` | 个人写入白名单。用有效偏好试写，另验入口可见性 |
| F075 | A11 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-theme` | 个人写入白名单。用有效偏好试写，另验入口可见性 |
| F076 | P02 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `better-sidebar` | 个人写入白名单。用有效偏好试写，另验入口可见性 |
| F077 | P03 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `dsh-context` | 个人写入白名单。用有效偏好试写，另验入口可见性 |

## 宿主拒绝条件

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F078 | C01 A11 | 修改 | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/update` | 只放行白名单命名空间，缺失或越界应返回受管错误 |
| F079 | C01 A11 | 修改 | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/replace` | 只放行白名单命名空间，缺失或越界应返回受管错误 |
| F080 | C01 A11 | 修改 | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/mutate` | 只放行白名单命名空间，缺失或越界应返回受管错误 |
| F081 | A11 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/openSettingsDocument` | 受管宿主拒绝该远程动作，验证 managed-by-organization |
| F082 | C02 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `session/selectModel` | 受管宿主拒绝该远程动作，验证 managed-by-organization |
| F083 | C02 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `session/initializeDefaultModel` | 受管宿主拒绝该远程动作，验证 managed-by-organization |
| F084 | A11 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `agentPresets/select` | 受管宿主拒绝该远程动作，验证 managed-by-organization |
| F085 | D03 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `pluginManager/` | 受管宿主拒绝此前缀的全部远程调用，验证 managed-by-organization |
| F086 | D03 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `pluginMarket/` | 受管宿主拒绝此前缀的全部远程调用，验证 managed-by-organization |

## 启动、目录及宿主装配

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F087 | D04 A01 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `dshDesktopPilot` | 仅清单为 true 且身份合法时初始化试点，错误标识要阻断 |
| F088 | D04 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_DESKTOP_RELEASE_PREVIEW` | 值 1 切换预览目录，使用后清除环境标志 |
| F089 | D04 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_DESKTOP_PREVIEW_ROOT` | 预览根缺失时终止，复核真实路径和盘符 |
| F090 | D04 A09 | 修改 | `desktop/apps/desktop/src/desktop-pilot.ts` | `dshDesktopReleasePreviewData` | 本机预览入口另查临时程序、目录和归属记录，正式包不得借用 |
| F091 | D04 | 修改 | `desktop/apps/desktop/src/desktop-pilot.ts` | `desktopPilotDataPaths` | 用户、会话、临时、日志和崩溃目录按 local-data 分开，复核重启 |
| F092 | C01 D04 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_HOME` | 使用试点 home，检查与普通配置隔离 |
| F093 | B03 C03 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_SKILLS_DIR` | 技能目录用试点路径，核对离线资源 |
| F094 | A05 D01 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_WORKSPACE_DIR` | 工作区用试点目录，查默认位置 |
| F095 | D01 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_NO_C_WORK` | 设为 1，查 Windows 工作区和沙箱两处路径限制 |
| F096 | B02 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_USER_FONTS` | 重定向前只保存有效用户字体路径，缺失则清除 |
| F097 | D01 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_PERMISSION_MODE` | 设 workspace-write，测试目录外写入拒绝 |
| F098 | C01 | 关闭 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_TELEMETRY_DISABLED` | 试点强制置 1 并核对宿主环境。另验独立的 F295 远程配置及其他实际连接。 |
| F099 | C01 D03 | 配置 | `desktop/apps/desktop/src/main.ts` | `DSH_DESKTOP_PROFILE_OVERLAY` | 仅试点传入打包补丁，检查实际打包内容 |
| F100 | D03 C01 | 修改 | `desktop/apps/desktop-host/src/index.ts` | `bundledPlugins` | 存在覆盖文件时要求随包清单非空，缺失即停止 |
| F101 | D03 | 关闭 | `desktop/apps/desktop-host/src/index.ts` | `packageManager` | 受管启动不注入此包管理器，另验企业安装 |
| F102 | C01 A10 | 新增 | `desktop/apps/desktop-host/src/index.ts` | `installManagedSettings` | 覆盖文件存在时注册设置守卫、个人提示和模型恢复，查启动顺序 |
| F103 | B03 C03 | 配置 | `desktop/apps/desktop-host/src/index.ts` | `DSH_ZHIXUN_SKILL_LIBRARY` | 覆盖存在时设 1，检查标准技能库来源 |
| F104 | B03 | 关闭 | `desktop/packages/bundle/web-app/cordis.patch.yml` | `skill-office` | 智询技能库开启时停用原生办公技能行，验替代技能 |
| F105 | B03 | 关闭 | `desktop/packages/bundle/web-app/presets/standard.patch.yml` | `skill-filesystem` | 同条件禁用标准预设文件系统技能行，查重复注册 |
| F106 | B01 | 配置 | `desktop/apps/desktop/src/main.ts` | `DSH_OFFICE_ENGINE` | 仅打包试点设为 1，查嵌入启动与缺失报错 |
| F107 | B02 | 配置 | `desktop/apps/desktop/src/main.ts` | `DSH_OFFICE_FONT_DIR` | 打包试点且许可文件存在才指定，查缺失回退 |
| F108 | D02 | 配置 | `desktop/apps/desktop/src/main.ts` | `ZHIXUN_MARKET_POLICY_FILE` | 随市场运行环境传策略路径，缺失为空，检查准入 |
| F109 | D02 | 配置 | `desktop/apps/desktop/src/main.ts` | `ZHIXUN_MARKET_RUNTIME_SESSION` | 传当前运行会话或空值，检查过期租约 |
| F110 | C02 B03 | 替换 | `desktop/apps/desktop/scripts/basic-office-overlay.mjs` | `basicOfficeOverlay` | 基础办公只留 dce-litellm，默认首个或指定在册模型，拒绝非法网关 |
| F111 | D02 D04 | 配置 | `desktop/apps/desktop/scripts/desktop-package-environment.mjs` | `DSH_DESKTOP_ENTERPRISE_UPDATE` | 按 1 分流企业更新构建，核对打包来源和更新策略 |

## 应用菜单与设置样式

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F112 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `checkUpdatesMenu` | 试点应用菜单不含手动检查更新，另测快捷键及其他入口 |
| F113 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `cliCommandMenu` | 试点应用菜单不含CLI 管理，另测快捷键及其他入口 |
| F114 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `reloadPageMenu` | 试点应用菜单不含开发重载，另测快捷键及其他入口 |
| F115 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `restartAppHostMenu` | 试点应用菜单不含开发重启宿主，另测快捷键及其他入口 |
| F116 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `toggleDevToolsMenu` | 试点应用菜单不含开发工具菜单，另测快捷键及其他入口 |
| F117 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `hideCommands` | 试点应用菜单不含隐藏窗口命令组，另测快捷键及其他入口 |
| F118 | A11 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `data-settings-description` | 试点隐藏常驻设置说明，确认用户值、错误和授权仍可见 |
| F119 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_intro` | 试点隐藏侧栏简介，确认用户值、错误和授权仍可见 |
| F120 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_versionBadge` | 试点隐藏侧栏版本标，确认用户值、错误和授权仍可见 |
| F121 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_desc` | 试点隐藏侧栏及弹窗描述，确认用户值、错误和授权仍可见 |
| F122 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_groupHint` | 试点隐藏侧栏分组提示，确认用户值、错误和授权仍可见 |
| F123 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_cardDesc` | 试点隐藏侧栏卡片说明，确认用户值、错误和授权仍可见 |
| F124 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_orderDesc` | 试点隐藏侧栏排序说明，确认用户值、错误和授权仍可见 |
| F125 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_description_` | 试点隐藏侧栏弹窗段落，确认用户值、错误和授权仍可见 |
| F126 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_commitModelDesc` | 试点隐藏提交模型说明，确认用户值、错误和授权仍可见 |
| F127 | A11 P04 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `dssm-cat-note` | 试点隐藏技能分类注释，确认用户值、错误和授权仍可见 |
| F128 | A11 P04 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `dssm-help` | 试点隐藏技能表单帮助，确认用户值、错误和授权仍可见 |
| F129 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_cssTextArea` | 试点隐藏侧栏 CSS 示例，确认用户值、错误和授权仍可见 |
| F130 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_patternsAdd` | 试点隐藏匹配规则示例，确认用户值、错误和授权仍可见 |
| F131 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_typedInput` | 试点隐藏类型输入示例，确认用户值、错误和授权仍可见 |
| F132 | A11 P04 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `dssm-field` | 试点隐藏技能字段示例，确认用户值、错误和授权仍可见 |

## 身份、设置和窗口行为

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F133 | A02 D04 | 修改 | `desktop/apps/desktop/src/main.ts` | `windowsDevToolsShortcuts` | Windows 菜单隐藏开发工具项，仍声明 F12，实机复核快捷键 |
| F134 | A02 D04 | 关闭 | `desktop/apps/desktop/src/main.ts` | `setAsDefaultProtocolClient` | 试点不执行此处 dsh 协议注册，检查系统已有注册 |
| F135 | D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `disablePlugins` | 试点不提供此故障恢复动作，另验恢复路径 |
| F136 | A01 | 替换 | `desktop/apps/desktop/src/main.ts` | `employeeAboutMessages` | 替换关于窗口标题及详情，检查不泄露环境信息 |
| F137 | A01 | 替换 | `desktop/apps/desktop/src/main.ts` | `/mark.gif` | 试点替换启动标识及图标路径，查加载失败 |
| F138 | A01 | 替换 | `desktop/apps/desktop/src/web-document.ts` | `dsh-desktop-pilot-version` | 注入产品版本标记，核对品牌、主题和多入口判断一致 |
| F139 | A01 A09 | 修改 | `desktop/apps/desktop/src/main.ts` | `workspaceAdmission` | 试点先验证员工身份，分开检查 required、verified 和 preview |
| F140 | A09 | 新增 | `desktop/apps/desktop/src/main.ts` | `EMPLOYEE_KEY_ARGUMENT` | 只给试点主窗口预加载员工 Key 桥，检查非授权窗口 |
| F141 | A09 | 修改 | `desktop/packages/client/ui-settings-account/src/client/EmployeeKeySection.tsx` | `EmployeeKey` | 验证更换、失败及重登，不继承旧权限 |
| F142 | A10 | 新增 | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `my-zhixun` | 注册我的智询，验证账号切换与离线冲突 |
| F143 | A11 | 屏蔽 | `desktop/packages/client/locale/src/client/index.ts` | `dsh-desktop-pilot-version` | 标记存在时跳过语言设置行，查既有语言仍生效 |
| F144 | A11 | 替换 | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `displayVersion` | 试点显示注入版本，查无值回退 |
| F145 | A11 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `channelBridge` | 试点不注册原生更新渠道行，另查更新策略 |
| F146 | A11 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `documentController` | 试点不挂直接打开设置文件的控制器，查远程拒绝 |

## 入口、侧栏与会话

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F147 | A11 | 修改 | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `developerTools` | 代码工作视图仍有独立偏好，查持久化及预设仍锁定 |
| F148 | A02 | 配置 | `desktop/packages/client/ui-entry-customization/src/client/index.ts` | `fixedSidebarLayout` | 试点固定布局，检查普通宿主默认布局 |
| F149 | A02 | 屏蔽 | `desktop/packages/client/ui-entry-customization/src/client/EntryMenuContent.tsx` | `browsable` | 固定布局下隐藏浏览插件，核对企业市场入口 |
| F150 | A02 | 屏蔽 | `desktop/packages/client/ui-entry-customization/src/client/EntryMenuContent.tsx` | `createPlugin` | 固定布局下隐藏创建插件，检查无创建草稿 |
| F151 | A02 | 屏蔽 | `desktop/packages/client/ui-entry-customization/src/client/EntryMenuContent.tsx` | `canPin` | 固定布局下不提供置顶动作，复查展开项 |
| F152 | A02 | 屏蔽 | `desktop/packages/client/ui-entry-customization/src/client/index.ts` | `conversation.session.header.views.actions` | 试点提前返回，跳过对话视图定制槽 |
| F153 | A02 | 屏蔽 | `desktop/packages/client/ui-entry-customization/src/client/index.ts` | `sidebar.right.tab.guide.actions` | 同一返回跳过右栏引导动作，检查右栏仍能打开 |
| F154 | A02 A05 | 修改 | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `isPinned` | 按 dsh-market-pro、skills-manager、dceh-skills、schedules 识别固定项，查缺插件 |
| F155 | A02 | 修改 | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `launchers.sort` | 有入口动作时计划任务排后，核对切换 |
| F156 | A02 | 屏蔽 | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `canUnpin` | 禁用取消置顶，核对固定项保持 |
| F157 | A02 | 屏蔽 | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `launchers.length` | 仅有可展开余项才显示试点更多菜单，查全部固定时消失 |
| F158 | A05 | 修改 | `desktop/packages/client/ui-workspace/src/client/settings/startup-session.ts` | `defaultStartupSession` | 试点默认 welcome，其他默认 last-session，查已有偏好 |
| F159 | A05 A06 | 新增 | `desktop/packages/client/ui-workspace/src/client/index.ts` | `requestSessionDelete` | 试点提供删除请求，检查重复点击 |
| F160 | A05 A06 | 新增 | `desktop/packages/client/ui-workspace/src/client/index.ts` | `workspace.session-delete` | 试点注册删除确认弹窗，核对取消不删文件 |
| F161 | A05 | 修改 | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `historyRows` | 主聊过滤工作台历史投影，核对搜索和原始数据 |
| F162 | A03 | 替换 | `desktop/packages/client/ui-chat/src/client/apply.ts` | `zhDesktopPilot` | 试点中文运行状态使用专门文案，检查非中文回退 |
| F163 | C02 | 修改 | `desktop/packages/client/ui-model-selection/src/client/service.ts` | `setManagedModel` | 受管目录改走专用模型选择，普通目录走 selectModel |
| F164 | C02 | 屏蔽 | `desktop/packages/client/ui-model-selection/src/client/directory.ts` | `reasoningEffort` | 受管时不取普通推理强度默认值，查请求 |

## 对话、偏好与办公场景

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F165 | A03 | 修改 | `desktop/packages/client/ui-chat/src/client/apply.ts` | `forkAt` | 按消息序号分支并进入子会话，复查父子历史及附件 |
| F166 | A03 | 修改 | `desktop/packages/client/ui-chat/src/client/chat/TurnTailNodeView.tsx` | `TurnTailNodeView` | 轮尾动作在生成中、终止和完成后分别核对 |
| F167 | A03 | 修改 | `desktop/packages/client/ui-chat/src/client/settings/LinkOpeningRow.tsx` | `LinkOpeningRow` | 链接打开偏好，试改后重启复核 |
| F168 | A03 | 修改 | `desktop/packages/client/ui-chat/src/client/settings/PerformanceUsageRow.tsx` | `PerformanceUsageRow` | 性能用量行，切换后查显示 |
| F169 | A03 | 修改 | `desktop/packages/client/ui-chat/src/client/settings/TranscriptViewRow.tsx` | `TranscriptViewRow` | 记录视图偏好，查重开状态 |
| F170 | A02 | 修改 | `desktop/packages/client/ui-theme/src/client/FontFamilyRow.tsx` | `FontFamilyRow` | 字体行，切换与回退后核对布局 |
| F171 | A02 | 修改 | `desktop/packages/client/ui-theme/src/client/FontSizeRow.tsx` | `FontSizeRow` | 字号行，缩窄窗口后查控件 |
| F172 | A02 | 修改 | `desktop/packages/client/ui-layout/src/client/AppFrame.tsx` | `AppFrame` | 外壳布局，复查主题和快捷键显示 |
| F173 | A04 C03 | 新增 | `desktop/packages/client/ui-conversation/src/client/input/office-scenes.ts` | `withOfficeScene` | 首问组装办公场景，取消选择应保留草稿 |
| F174 | A04 B03 | 配置 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `创作文档` | office、office-docx、team-communication、weekly-review、policy-process-draft |
| F175 | A04 B03 | 配置 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `研读资料` | office、material-check、evidence-evaluation |
| F176 | A04 B03 | 配置 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `分析数据` | office、office-xlsx、table-clean-merge、table-reconciliation、data-summary-charts |
| F177 | A04 B03 | 配置 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `制作 PPT` | office、executive-brief、office-pptx、document-delivery-check |
| F178 | A04 B03 | 配置 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `整理会议` | office、meeting-notes、work-plan-milestones、office-docx |
| F179 | A04 C03 | 修改 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `officeSceneSkillNames` | 只匹配直接用户文本块末行，核对附件和引用不触发 |

## 会话保存及文件预览

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F180 | A06 | 新增 | `desktop/packages/api/session-controller/src/session-deletion.ts` | `installSessionDeletion` | 会话删除扩展，检验并发、失败及恢复后不留假记录 |
| F181 | A06 | 修改 | `desktop/packages/session/session-persistence-jsonl/src/index.ts` | `JSONL` | 核对持久化与损坏恢复，细节待逐条验证 |
| F182 | A06 | 修改 | `desktop/packages/session/session-projection-cache/src/index.ts` | `projection` | 核对删除后的投影缓存，检查重启 |
| F183 | A06 | 修改 | `desktop/packages/session-query/session-query-sqlite/src/index.ts` | `SQLite` | 核对检索投影及删除后重查 |
| F184 | A07 | 配置 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/excel/large-xlsx.ts` | `PAGE_ROWS` | 每块 100 行，查第 100 与 101 行 |
| F185 | A07 | 配置 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/excel/large-xlsx.ts` | `PAGE_COLUMNS` | 每块 40 列，查第 40 与 41 列 |
| F186 | A07 | 新增 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/excel/large-xlsx.ts` | `LargeXlsx` | 大表分块读取，换表后拒绝旧结果 |
| F187 | A08 | 修改 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/PanelDocumentPreview.tsx` | `PanelDocumentPreview` | 文件成果卡接入右栏，查连续切换和关闭 |
| F188 | A08 | 修改 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/image/ImageBody.tsx` | `ImageBody` | 图片缩放与损坏恢复 |
| F189 | A08 | 修改 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/text/TextBody.tsx` | `TextBody` | 文本加载与切换，检查旧内容释放 |
| F190 | A08 | 修改 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/pdf/LazyPdfBody.tsx` | `LazyPdfBody` | PDF 延迟加载，验证取消 |
| F191 | A08 B02 | 新增 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/office/FontNotice.tsx` | `FontNotice` | 文档缺字提示，查清除和回退 |

## 办公基础、执行与交付

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F192 | B01 | 新增 | `desktop/packages/document/tool-office/src/index.ts` | `registerXlsxEdit` | 智询技能库且主运行时为绝对路径才注册，复验修改范围 |
| F193 | B01 | 新增 | `desktop/packages/document/tool-office/src/index.ts` | `registerLargeOfficeReads` | 同一条件且工具激活后可用，查无技能时行为 |
| F194 | B01 | 修改 | `desktop/packages/document/tool-office/src/index.ts` | `office_workbook_query` | 工作簿查询，复核原表地址与公式 |
| F195 | B02 | 新增 | `desktop/packages/document/office-kit/src/index.ts` | `DSH_ZHIXUN_USER_FONTS` | Windows 受限目录模式下复用有效本机字体路径，查离线显示 |
| F196 | B03 D03 | 配置 | `desktop/apps/desktop/scripts/create-basic-office-manifest.mjs` | `pluginVersions` | 基础办公单列六包，技能管理要求 0.1.3，须与标准清单 0.1.0 分开验证 |
| F197 | B03 | 配置 | `desktop/apps/desktop/scripts/create-basic-office-manifest.mjs` | `officeVersions` | 旧版 0.1.9 和 0.1.0。新版 office 0.1.10，office-docx、office-pptx、office-xlsx 各为 0.1.1，核对摘要 |
| F198 | C03 | 修改 | `desktop/packages/skill/tool-workspace-dependencies/src/mimo-media.ts` | `media` | 媒体工具依赖，复查不可用时错误 |
| F199 | C03 | 修改 | `desktop/packages/subagent/subagent/src/child-agent.ts` | `child` | 子任务上下文，核对工具和身份范围 |
| F200 | C04 | 修改 | `desktop/packages/mcp/mcp-manager/src/index.ts` | `enabled` | 按服务器启停，分别验证普通连接和独立测试 |
| F201 | C04 | 修改 | `desktop/packages/mcp/mcp-client/src/transport.ts` | `createTransport` | 区分传输路径，测试拒绝非法目的地 |
| F202 | C04 | 修改 | `desktop/packages/experimental/liveshare/src/endpoint-classification.ts` | `VIEWER_ENDPOINT_CLASSES` | 查看端端点分类，核对未授权动作 |
| F203 | D01 | 修改 | `desktop/packages/sandbox/sandbox-windows-acl/src/acl.ts` | `acl` | 核对 Windows ACL 授权及撤销，逐策略待验 |
| F204 | D01 | 修改 | `desktop/packages/sandbox/sandbox-windows-acl/src/token.ts` | `token` | 普通账号核对令牌边界 |
| F205 | D02 | 新增 | `desktop/apps/desktop/src/enterprise-market/startup.ts` | `prepareDesktopMarket` | 启动市场前核对部署来源和身份 |
| F206 | D02 | 配置 | `desktop/apps/desktop/src/enterprise-market/sync.ts` | `MARKET_POLICY_POLL_MS` | 策略轮询常量 30000 毫秒，查断网回执 |
| F207 | D02 | 新增 | `desktop/apps/desktop/src/mandatory-update-ipc.ts` | `mandatory` | 强制更新交互，失败后核对可恢复组合 |
| F208 | D03 | 修改 | `desktop/scripts/zhixun-preview-manifest.mjs` | `dsh-worktable` | 抽屉包固定版本不符时阻止整合预览 |
| F209 | D03 | 修改 | `desktop/scripts/zhixun-preview-manifest.mjs` | `zx-office` | 办公另查版本及归档，不能跳过前置断言 |
| F210 | D04 | 修改 | `desktop/apps/desktop/scripts/desktop-pilot.mjs` | `defaultInstallDirectory` | 默认 D 盘产品目录，复核无权限、卸载与保留用户数据 |

## Web 配置与产品补丁

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F211 | W01 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `authMode` | 默认 local，只接受 local 和 iam，测非法值 |
| F212 | W01 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `authRedirectUrl` | 仅 IAM 解析回跳，核对过期身份 |
| F213 | W01 W09 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `appBase` | 可选站点根目录，复核子路径刷新 |
| F214 | W01 W09 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `apiBaseUrl` | 默认 /api/，复核后端归属 |
| F215 | W06 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `managementUrl` | 默认空，配置时查同源路径及管理授权 |
| F216 | W07 | 关闭 | `web/zhixun/src/platform/runtime-config.mjs` | `developmentPluginManifest` | 默认 false，查关闭时不加载开发清单 |
| F217 | W07 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `developerWorkbench` | 显式 true 才传开发工作台标志，复核回环地址限定 |
| F218 | W07 W08 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `chatResultSource` | 显式 true 才加载业务结果来源，撤权后复查 |
| F219 | W04 | 配置 | `web/zhixun/src/app/session.jsx` | `session-reference-preview` | 仅该模式启用会话引用拖动状态，查普通模式 |
| F220 | W03 | 屏蔽 | `web/zhixun/src/app/session.jsx` | `enableTrajectory` | 主站传 false，不注册轨迹，另查消息数据 |
| F221 | W08 | 屏蔽 | `web/sdk/web-sdk/src/ui/panel-runtime.jsx` | `enableTrajectory` | 嵌入问答也传 false，复查独立入口 |
| F222 | W07 | 屏蔽 | `web/zhixun/upstream/product.patch` | `showMoreMenu` | 侧栏更多设 false，贡献点仍在，检查残留入口 |
| F223 | W07 | 屏蔽 | `web/zhixun/upstream/product.patch` | `创建插件需要服务端` | 创建项禁用，复查提示和替代流程 |
| F224 | W07 | 屏蔽 | `web/zhixun/upstream/product.patch` | `AddPluginMenu t={t} disabled openInstall` | 无安装任务时禁用添加菜单，另查既有任务 |
| F225 | W07 | 修改 | `web/zhixun/upstream/product.patch` | `HIDDEN_BUNDLES` | 按 inventoryOnly、列出策略和安装状态过滤，查只读清单 |
| F226 | W07 | 屏蔽 | `web/zhixun/upstream/product.patch` | `pkg.inventoryOnly ? null` | 纯清单项隐藏来源，复验普通包来源 |
| F227 | W07 | 屏蔽 | `web/zhixun/upstream/product.patch` | `pkg.availability === 'missing'` | 纯清单、缺包或无行且报错时跳过明细，查失败提示 |
| F228 | W07 | 修改 | `web/zhixun/upstream/product.patch` | `pkg.readOnlyReason` | 核对只读、忙碌、清单及错误状态下的操作限制 |
| F229 | W07 | 修改 | `web/zhixun/src/plugins/workbench-plugin.jsx` | `workbench.enabled === false` | 核对停用与释放，不能仅凭隐藏判定已卸载 |
| F230 | W05 | 关闭 | `web/zhixun/src/files/preview/workbookTable.ts` | `ENABLE_AUTOFILL` | 预览配置关闭自动填充，核对原件不变 |
| F231 | W05 | 修改 | `web/zhixun/src/files/preview/workbook-preflight.worker.ts` | `veryHidden` | 隐藏及深度隐藏表不算可读表，测全隐藏工作簿 |
| F232 | W01 | 新增 | `web/zhixun/src/app/verified-identity.mjs` | `verifyIdentity` | 先验身份后恢复，测过期与切组织 |
| F233 | W02 | 修改 | `web/zhixun/src/conversation/composer/composer-draft.mjs` | `draft` | 核对输入撤销、引用与附件归属 |
| F234 | W04 | 新增 | `web/zhixun/src/conversation/branches.mjs` | `conversationBranches` | 分支后检查父会话、分栏与草稿 |
| F235 | W06 | 修改 | `web/zhixun/src/settings/management-entry.mjs` | `managementEntry` | 核对管理入口授权及撤权 |
| F236 | W09 | 修改 | `web/zhixun/upstream/product.patch` | `ui-sidebar` | 核对补丁重放、Chrome 86 和 React 18，独立于桌面 |

## 治理服务和本地增量

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F237 | S01 | 新增 | `server/src/employee-personal.ts` | `createPersonalDirectory` | 按组织和账号隔离个人补充，验管理员只读与审计 |
| F238 | S02 | 新增 | `server/src/market-approvals.ts` | `approval` | 核对审批、下架和终端版本生效 |
| F239 | S03 | 新增 | `server/src/upgrade-policy.ts` | `pluginUpgradePath` | 按设备复核升级策略、状态与回执 |
| F240 | S04 | 新增 | `server/src/admin-mcp.ts` | `adminMcpPath` | 管理端 MCP 独立授权，复核未确认草稿不生效 |
| F241 | S05 | 新增 | `server/src/store.ts` | `MarketStore` | 治理存储及终端版本，重启核对持久化 |
| F242 | U06 | 配置 | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_WEB` | 开发增量仅设 1 开监听，查关闭时原市场路由不变 |
| F243 | U06 | 配置 | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_APP_ORIGIN` | 核对独立办公来源配置，测错误来源拒绝 |
| F244 | U04 | 修改 | `desktop/apps/desktop/scripts/pilot-cleanup.ts` | `assertIdle` | 开发增量，清理前复核占用与归属 |
| F245 | U04 | 配置 | `desktop/apps/desktop/scripts/installer-retention.ts` | `.keep` | 开发增量，保留长期复测包及必要回退点 |
| F246 | U05 | 配置 | `desktop/scripts/zhixun-alignment/verify-baselines.ts` | `release-0.0.1` | 历史对齐工具，核对 Web 锁版，缺本地工具时列待查 |

## 工程支撑及快照缺项

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F247 | T01 | 新增 | `desktop/packages/llm/deepseek-llm-api-extensions/src/index.d.ts` | `index` | 编译声明及映射单列，复核 14 组输入后再判断 |
| F248 | T02 | 修改 | `desktop/apps/web/tests/enterprise-workspace-migration.e2e.ts` | `workspace` | 内置 Web 工作区迁移单测，另验独立网页 |
| F249 | T03 | 新增 | `desktop/scripts/check-design-sync.ts` | `--staged` | 区分暂存与整轮设计核查，测试漏文档样例 |
| F250 | T04 | 新增 | `desktop/.agents/shared/chart-catalog/catalog.json` | `chart` | 开发图表资源单列，核对两类技能与许可 |
| F251 | T05 | 修改 | `desktop/snapshots/AGENTS.md` | `snapshot` | 旧树相对官方缺少四项。RC2 已读出四项并逐项匹配干净底座，不恢复历史文件。 |
| F252 | T06 | 修改 | `desktop/README.zhixun.md` | `定制` | 产品文档与规则入口，核对失效引用 |

## 我的智询和账号入口

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F253 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `balanced` | 风格单选，默认 balanced。默认均衡，复核保存与同步 |
| F254 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `concise` | 风格单选，默认 balanced。简洁直接，复核保存与同步 |
| F255 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `professional` | 风格单选，默认 balanced。专业严谨，复核保存与同步 |
| F256 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `friendly` | 风格单选，默认 balanced。亲切自然，复核保存与同步 |
| F257 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `analytical` | 风格单选，默认 balanced。深度分析，复核保存与同步 |
| F258 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `critical` | 风格单选，默认 balanced。批判思考，复核保存与同步 |
| F259 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `conclusion` | 工作规范，默认未选。先给结论，复核保存与同步 |
| F260 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `sources` | 工作规范，默认未选。注明数据来源，复核保存与同步 |
| F261 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `formula` | 工作规范，默认未选。列出公式，复核保存与同步 |
| F262 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `table` | 工作规范，默认未选。表格对比，复核保存与同步 |
| F263 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `risks` | 工作规范，默认未选。提示风险，复核保存与同步 |
| F264 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `recommend` | 工作规范，默认未选。比较并推荐方案，复核保存与同步 |
| F265 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `clarify` | 工作规范，默认未选。需求不明时先询问，复核保存与同步 |
| F266 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `steps` | 工作规范，默认未选。列出操作步骤，复核保存与同步 |
| F267 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `review` | 工作规范，默认未选。交付前复核，复核保存与同步 |
| F268 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `3600` | 补充默认空，最多 3600，测试合并本机内容和超限 |
| F269 | A10 | 修改 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `conflict` | 冲突时不能普通保存，分别核对保留本机或采用服务端 |
| F270 | A09 A11 | 替换 | `desktop/packages/client/ui-settings-account/src/client/index.ts` | `employeeKeyNav` | 员工桥存在时注册员工 Key 页并提前返回，检查原生页缺席 |
| F271 | A09 | 屏蔽 | `desktop/packages/client/ui-settings-account/src/client/index.ts` | `showDesktopOnboarding` | 桌面无员工桥才走原生引导，查首次登录 |

## 存储、办公与权限边界

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F272 | A06 | 修改 | `desktop/packages/api/session-controller/src/session-deletion.ts` | `forgetDeletedSession` | 删除后清理投影、查询及工作区，测试局部失败 |
| F273 | A06 | 新增 | `desktop/packages/api/session-controller/src/session-deletion.ts` | `api-session/removed` | 移除事件带会话 ID，查重复及并发删除 |
| F274 | B01 | 配置 | `desktop/packages/document/tool-office/src/edit-xlsx.ts` | `maxWorkbookBytes` | 工作簿上限 32 MiB，测临界和拒绝写回 |
| F275 | B01 | 配置 | `desktop/packages/document/tool-office/src/read-large.ts` | `maxBytes` | 大文件读取上限 32 MiB，测声明与实际不符 |
| F276 | B01 | 新增 | `desktop/packages/document/tool-office/src/read-large.ts` | `office_pdf_read` | PDF 读取工具，查文本、损坏和超限 |
| F277 | D01 | 修改 | `desktop/packages/sandbox/sandbox-windows-acl/src/acl.ts` | `grantWrite` | 授权后只在允许位置写入，测试普通账号 |
| F278 | D01 | 修改 | `desktop/packages/sandbox/sandbox-windows-acl/src/acl.ts` | `revokeWrite` | 撤销后禁止续写，核对取消与进程退出 |
| F279 | D02 | 修改 | `desktop/apps/desktop/src/enterprise-market/startup.ts` | `disabledMarketEnvironment` | 无配置、凭据缺失、配置错误分别查市场不可用及错误分类 |

## 网页和办公服务参数

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 |
| --- | --- | --- | --- | --- | --- |
| F280 | W06 | 配置 | `web/zhixun/src/skills/catalog.mjs` | `pageSize` | 个人技能每页 20，测跨页和集团技能合并 |
| F281 | W06 | 配置 | `web/zhixun/src/settings/personal-memory.mjs` | `personalMemory` | 个人记忆超时默认 30000 毫秒，测取消和重试 |
| F282 | U06 | 配置 | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_EDITOR_ORIGIN` | 开发监听要求编辑器与主站来源齐全，缺项报错 |
| F283 | U06 | 配置 | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_WORKSPACE_ID` | 开发工作区缺省 default，测隔离 |
| F284 | U06 | 配置 | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_WEB_CONFIG` | 可选配置映射文档和实例，引用未知主体应终止 |
| F285 | C02 C01 A10 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `models/initializeDefaultModel` | 拒绝新模型默认值写入，保留 F083 旧入口限制 |
| F286 | C01 A10 | 屏蔽 | `desktop/packages/boot/config-editor/src/index.ts` | `context.managed ? []` | 受管配置编辑器忽略个人主目录补丁，允许保存白名单偏好 |
| F287 | D03 | 校验 | `desktop/apps/desktop/scripts/pilot-candidate.ts` | `verifiedBytes` | 试点输入与锁定摘要不符时拒绝组装 |
| F288 | T02 A08 | 校验 | `desktop/packages/client/tsdown.client.ts` | `dsh-client-bundle-externals` | 只允许已声明模块或实际生成的分块。源码预览的中间 CSS 留给外层打包检查 |
| F289 | A11 | 屏蔽 | `desktop/packages/client/ui-action-cards/src/client/SettingsRow.tsx` | `data-settings-description` | 仅在智询设置隐藏个性化推荐的常驻说明，复核开关、详情按钮和失败反馈 |
| F290 | A11 | 屏蔽 | `desktop/packages/account/deepseek-chat-import/src/client/ImportSessions.tsx` | `data-settings-description` | 智询不显示旧产品的导入说明，保留 DeepSeek 来源、导入按钮和错误反馈 |
| F291 | B01 D03 | 装配 | `desktop/apps/desktop/scripts/electron-builder-config.mjs` | `frozen-development` | Windows 未签名集成与冻结预览均携带办公读取、局部修改和 PDF.js，标准清单不自动加入，按实际交付文件复测 |
| F292 | B02 D03 | 装配 | `desktop/apps/desktop/scripts/electron-builder-config.mjs` | `prepareOfficeFonts` | 两种未签名预览按相同条件核验可选本地字体。核对授权文件、缺包和损坏，不能安装到系统 |
| F293 | D03 | 装配 | `desktop/apps/desktop/scripts/pilot-candidate.ts` | `originalPeers` | 仅重写已核准摘要的候选副本和内嵌归档。保留来源与原依赖，按 RC2 和 React 19.3.1 绑定。用成品运行时锁文件核对 peer 依赖。 |
| F294 | U04 | 保护 | `desktop/apps/desktop/scripts/pilot-cleanup.ts` | `markerIdentity` | 仅回收本次办公构建目录。标记文件身份、时间、长度或不超过 1 MiB 的内容发生变化时保留，覆盖等长替换。 |
