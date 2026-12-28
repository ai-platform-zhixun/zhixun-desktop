# 底座定制清单

P11 · K093 · H016 H035。[数图首页](../../plugin-project/zx-visual-workbench/docs/PRODUCT-DESIGN.md)在数图插件内部调整，沿用既有主面板选择和工作区接口。宿主导航、权限、正式预装及底座开关均未调整。按 F305 单独核验 Windows 综合开发预览。

[English](base-customizations.md) | 中文

**统一编号。** 下表同时收录历史底座、RC2 新增项与公共办公开发增量。首列编号可用 [维护命令](maintenance.zh.md) 查询适用范围。字段表示核对试点配置，配置表示比对宿主允许和拒绝清单，定位表示只查源码路径和定位词。点号后是行为回归目标，括号内为相关测试文件。实际覆盖和通过情况查[验收记录](verification.zh.md)。

[总目录](README.zh.md) · [台账](customization-ledger.yaml) · [插件能力清单](plugin-capabilities.zh.md) · [宿主接口清单](host-interfaces.zh.md) · [版本](versions.zh.md) · [维护与核查](maintenance.zh.md)

按动作查底座和配套服务。本表记录 DSH 0.2.2-rc.5 上的原行为，独立检出正在适配 0.3.0-rc.2。Web 单独跟踪 release-0.0.1。每行是一处配置、控制条件或需要复核的行为。配置指选值，关闭指停用组件、服务或调用，屏蔽指限制界面或某一入口，修改指改变流程，新增指补充能力，替换指由智询接管。动作描述智询当前做法。没有官方逐行证据时，不能反推原版默认值。

试点补丁按 id 展开。disabled 为 true 表示停用该组件。ui 组件停用仅证明对应入口不装配，后台准入另查 F070 至 F086。带 [deployment] 的字段只记存在性，避免复制环境值。[product] 与 [titles] 表示原文件的身份和标题指令。配置覆盖顺序以实际打包产物复核。F174 至 F178 对照场景匹配结果，仍需核验技能是否已获准。

查法为明细编号 → 原台账编号 → 需求、版本和复验。路径首段为台账中的仓库别名。定位列可在源码内搜索。最后一列的检查动作均为复验要求，实测结论查[验收记录](verification.zh.md)。

## 试点组件启停

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F001 | C01 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-standard.disabled=false` | 启用标准预设，启动后核对实际预设 | 预设装载开关 | 按预设 ID 重放启停值 | 字段 · 枚举新建与恢复会话的预设 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F002 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-minimal.disabled=true` | 停用精简预设，复查原会话可读 | 预设装载开关 | 按预设 ID 重放启停值 | 字段 · 枚举新建与恢复会话的预设 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F003 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-ptc.disabled=true` | 停用 PTC，确认不可切入 | 预设装载开关 | 按预设 ID 重放启停值 | 字段 · 枚举新建与恢复会话的预设 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F004 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-cordis.disabled=true` | 停用 Cordis 预设，复查创建入口 | 预设装载开关 | 按预设 ID 重放启停值 | 字段 · 枚举新建与恢复会话的预设 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F005 | C01 C03 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `harness-dev-context.disabled=true` | 停用开发上下文，检查提示来源 | 预设装载开关 | 按预设 ID 重放启停值 | 字段 · 枚举新建与恢复会话的预设 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F295 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `remote-config.disabled=true` | RC2 智询桌面覆盖 Host 默认启用项，阻止启动拉取、重试和定期刷新。冷启动与已有缓存重启均检查服务未注册及目标连接。 | RC2 · 远程配置组件开关 | 按组件 ID 禁用，独立保留 F098 | 字段 · 检查覆盖顺序，捕获启动后配置外连 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F006 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `product-analytics.disabled=true` | 停用产品分析，查启动事件 | 数据采集组件开关 | 映射新版采集入口并维持禁用 | 字段 · 拦截启动和空闲上报 |
| F007 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `desktop-product-telemetry.disabled=true` | 停用桌面产品遥测，查运行请求 | 数据采集组件开关 | 映射新版采集入口并维持禁用 | 字段 · 拦截启动和空闲上报 |
| F008 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-telemetry-otel.disabled=true` | 停用会话 OTEL，查新会话导出 | 数据采集组件开关 | 映射新版采集入口并维持禁用 | 字段 · 拦截启动和空闲上报 |
| F009 | C01 A11 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-session-log.disabled=true` | 不装入会话日志设置页，单独查底层记录 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F010 | C01 D03 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `plugin-manager.disabled=true` | 停用原生插件管理器，核对企业插件仍装配 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F011 | C01 C03 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `tool-plugin-manager.disabled=true` | 不提供通用插件管理工具，查模型工具目录 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F012 | C01 D02 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `plugin-market.disabled=true` | 停用原生市场服务，另验企业市场 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F013 | A02 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-plugin-market.disabled=true` | 不挂载原生市场界面，检查侧栏 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F014 | A02 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-plugin-manager.disabled=true` | 不挂载插件管理界面，检查菜单 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F015 | A02 C01 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `entry-customization.disabled=false` | 保留入口定制组件，实际操作受固定布局限制 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F016 | A08 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-sidebar-browser.disabled=true` | 不挂载侧栏浏览器，另查文件预览及浏览器桥 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F017 | A11 C02 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-models.disabled=true` | 不装入原生模型设置页，查模型选择仍可用 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F018 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-model-selection.disabled=false` | 保留模型选择，核实下一轮调用 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F019 | C01 A03 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-agent-preset.disabled=true` | 不展示预设切换器，另查宿主拒绝 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F020 | C01 A03 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-plan.disabled=true` | 不装入计划界面，勿推断底层执行停用 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F021 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-plugins.disabled=true` | 屏蔽插件设置页，检查设置栏 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F022 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-plugin-inventory.disabled=true` | 屏蔽插件清单设置，另查企业目录 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F023 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-shell.disabled=true` | 屏蔽 Shell 设置，另验命令权限 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F024 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-agent-loop.disabled=true` | 屏蔽执行循环设置，复查受管值 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F025 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-subagent.disabled=true` | 屏蔽子任务设置，另验子任务调用 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F026 | A11 C01 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-web-search.disabled=true` | 屏蔽网页搜索设置，另查检索与网络权限 | 组件装载开关 | 按组件 ID 对照新版注册点 | 字段 · 对比注册表与可见入口，单测直接调用 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |

## 开发模型目录与协议

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F027 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.displayName=MiMo Token Plan` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F028 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.api=openai-completions` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F029 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.baseURL=[deployment]` | 只核对部署注入与缺失处理，不记录地址和凭据 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F030 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.apiKeyEnv=[deployment]` | 只核对部署注入与缺失处理，不记录地址和凭据 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F031 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.listModelsWithoutKey=true` | 允许无 Key 列目录，调用权限另验 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F032 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.compat.thinkingFormat=deepseek` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F033 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.compat.requiresReasoningContentOnAssistantMessages=true` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F034 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-pro].id=mimo-v2.6-pro` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F035 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-pro].name=MiMo-V2.6-Pro` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F036 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-pro].input=text, image` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F037 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-flash].id=mimo-v2.6-flash` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F038 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-flash].name=MiMo-V2.6-Flash` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F039 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-flash].input=text, image` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F306 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.opencode-go.displayName=OpenCode Go` | 开发模型目录，核对提供方、能力和授权 | RC2 · 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F307 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.opencode-go.api=openai-completions` | 开发模型目录，核对提供方、能力和授权 | RC2 · 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F308 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.opencode-go.baseURL=[deployment]` | 只核对部署注入与缺失处理，不记录地址和凭据 | RC2 · 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F309 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.opencode-go.apiKeyEnv=[deployment]` | 只核对部署注入与缺失处理，不记录地址和凭据 | RC2 · 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F310 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.opencode-go.listModelsWithoutKey=true` | 允许无 Key 列目录，调用权限另验 | RC2 · 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F311 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.opencode-go.models[deepseek-v4.1-flash].id=deepseek-v4.1-flash` | 开发模型目录，核对提供方、能力和授权 | RC2 · 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F312 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.opencode-go.models[deepseek-v4.1-flash].name=DeepSeek V4.1 Flash` | 开发模型目录，核对提供方、能力和授权 | RC2 · 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F313 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.opencode-go.models[deepseek-v4.1-flash].input=text, image` | 开发模型目录，核对提供方、能力和授权 | RC2 · 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F040 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.displayName=企业模型` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F041 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.api=openai-completions` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F042 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.baseURL=[deployment]` | 只核对部署注入与缺失处理，不记录地址和凭据 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F043 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.apiKeyEnv=[deployment]` | 只核对部署注入与缺失处理，不记录地址和凭据 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F044 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.listModelsWithoutKey=true` | 允许无 Key 列目录，调用权限另验 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F045 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[dsv4].id=dsv4` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F046 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[dsv4].name=dsv4` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F047 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen3.8-27b].id=qwen3.8-27b` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F048 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen3.8-27b].name=qwen3.8-27b` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F049 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen35-9b].id=qwen35-9b` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F050 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen35-9b].name=qwen35-9b` | 开发模型目录，核对提供方、能力和授权 | 模型提供方配置 | 按提供方和模型 ID 合并，部署值外置 | 字段 · 模拟目录加载及请求序列化 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |

## 默认值与受管配置

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F051 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.provider=mimo-token-plan` | 核对默认选择、受管范围与重启恢复 | 受管模型默认值 | 迁移选项及已有偏好 | 字段 · 重启后比对选择与请求 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F052 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.model=mimo-v2.6-flash` | 核对默认选择、受管范围与重启恢复 | 受管模型默认值 | 迁移选项及已有偏好 | 字段 · 重启后比对选择与请求 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F053 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.managedPreferenceFile=selected-model.json` | 核对默认选择、受管范围与重启恢复 | 受管模型默认值 | 迁移选项及已有偏好 | 字段 · 重启后比对选择与请求 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F054 | C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.managedProviders=dce-litellm, opencode-go` | 核对默认选择、受管范围与重启恢复 | 受管模型默认值 | 迁移选项及已有偏好 | 字段 · 重启后比对选择与请求 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F314 | C02 | 修改 | `desktop/packages/llm/llm-pi-ai/src/adapter.ts` | `options.provider === 'opencode-go'` | [OpenCode Go 开发预览](opencode-go.zh.md) · 已有会话原样传递，无会话时仅为本次调用生成随机标识 | RC2 · 由 pi-ai 发送路由头 | 上游能处理独立调用后移除，复验跨请求隔离 | 定位 · 逐次捕获请求头，验证原会话、独立调用和其他路由 (`desktop/packages/llm/llm-pi-ai/tests/request-headers.spec.ts`) |
| F315 | P15 | 开发 | `desktop/packages/client/ui-conversation/src/client/skeleton/ScopedConversation.tsx` | `ScopedConversation` | [原生会话与本地演示](portrait-chat.zh.md) · 1.0.1-portraits.5 · 4854d9a · ScopedDraft 和 ScopedTurn 共享主界面输入、过程及消息，禁止文件图片读取。 | RC2 · 宿主与插件按会话工厂配套升级，保留本地回退。 | 替换前复验对象隔离、停止及关闭模型。 | 定位 · 核对 ScopedDraft 和 ScopedTurn 共享主界面输入、过程及消息，禁止文件图片读取。 (`desktop/packages/client/ui-chat/tests/scoped-turn.client.spec.tsx`) |
| F316 | P15 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `isDesktopLocalHrPackage` | [随包离线运行](portrait-local-data.zh.md) · 私有包身份进入本机工作区，关闭企业市场接入。 | RC2 · 仅独立离线 Windows x64 候选（0.1.50 起）。 | 保留标准安装身份与登录流程，随包资源明确选入。 | 定位 · 专用标识、独立安装目录与标准包身份隔离 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F055 | C01 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-preset-registry.config.default=standard` | 锁定标准模式，检查新旧会话 | 固定预设配置 | 同步默认值及选择限制 | 字段 · 尝试切换并读取实际预设 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F056 | C01 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-preset-registry.config.fixed=true` | 锁定标准模式，检查新旧会话 | 固定预设配置 | 同步默认值及选择限制 | 字段 · 尝试切换并读取实际预设 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F057 | C03 A01 | 替换 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `system-prompt.config.productName=智询 (DCE SUPER HARNESS)` | 使用智询身份，核对名称与身份问答 | 产品身份注入 | 映射名称及提示模板 | 字段 · 核对渲染名称和匿名提示快照 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F058 | C03 A01 | 替换 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `system-prompt.config.harnessIdentity=[product]` | 使用智询身份，核对名称与身份问答 | 产品身份注入 | 映射名称及提示模板 | 字段 · 核对渲染名称和匿名提示快照 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F059 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.targetWords=5` | 核对标题生成、限制和失败回退 | 标题策略参数 | 按新版单位换算限制 | 字段 · 回放中英文、超长及超时输入 |
| F060 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.targetCjkCharacters=10` | 核对标题生成、限制和失败回退 | 标题策略参数 | 按新版单位换算限制 | 字段 · 回放中英文、超长及超时输入 |
| F061 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.maxInputBytes=4096` | 核对标题生成、限制和失败回退 | 标题策略参数 | 按新版单位换算限制 | 字段 · 回放中英文、超长及超时输入 |
| F062 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.maxOutputTokens=4096` | 核对标题生成、限制和失败回退 | 标题策略参数 | 按新版单位换算限制 | 字段 · 回放中英文、超长及超时输入 |
| F063 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.timeoutMs=60000` | 核对标题生成、限制和失败回退 | 标题策略参数 | 按新版单位换算限制 | 字段 · 回放中英文、超长及超时输入 |
| F064 | A06 C03 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.guidance=[titles]` | 核对标题生成、限制和失败回退 | 标题策略参数 | 按新版单位换算限制 | 字段 · 回放中英文、超长及超时输入 |
| F065 | A05 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `workspace-controller.config.defaultWorkspaceParentName=DCE-SUPER-HARNESS` | 查新目录及旧名称兼容，勿重复创建 | 工作区命名配置 | 保留旧名映射和新建默认值 | 字段 · 用新旧目录验证无重复创建 |
| F066 | A05 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `workspace-controller.config.legacyDefaultWorkspaceParentNames=deepseek-harness, DCE SUPER HARNESS` | 查新目录及旧名称兼容，勿重复创建 | 工作区命名配置 | 保留旧名映射和新建默认值 | 字段 · 用新旧目录验证无重复创建 |
| F067 | C01 | 关闭 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-log-deepseek.config.enabled=false` | 关闭该日志提供方，另查本地会话持久化 | 会话记录开关 | 迁移写入侧开关 | 字段 · 对比对话前后日志增量 |
| F068 | A11 C02 | 屏蔽 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-models.config.credentialOnboarding=false` | 关闭原生凭据引导声明，员工 Key 走独立入口 | 凭据与选模策略 | 沿用受管入口策略 | 字段 · 对比首次登录和已配置状态 |
| F069 | A11 C02 | 配置 | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-models.config.managedSelection=true` | 声明受管模型页参数，组件停用时单独验证目录来源 | 凭据与选模策略 | 沿用受管入口策略 | 字段 · 对比首次登录和已配置状态 |

## 个人设置可写范围

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F070 | A11 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `locale` | 个人写入白名单。用有效偏好试写，另验入口可见性 | 设置可写白名单 | 逐键映射，未知键默认拒绝 | 配置 · 成对提交合法键和越界键 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F071 | D01 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `permission` | 个人写入白名单。用有效偏好试写，另验入口可见性 | 设置可写白名单 | 逐键映射，未知键默认拒绝 | 配置 · 成对提交合法键和越界键 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F072 | A03 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-chat` | 个人写入白名单。用有效偏好试写，另验入口可见性 | 设置可写白名单 | 逐键映射，未知键默认拒绝 | 配置 · 成对提交合法键和越界键 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F073 | A04 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-conversation` | 个人写入白名单。用有效偏好试写，另验入口可见性 | 设置可写白名单 | 逐键映射，未知键默认拒绝 | 配置 · 成对提交合法键和越界键 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F074 | A11 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-settings` | 个人写入白名单。用有效偏好试写，另验入口可见性 | 设置可写白名单 | 逐键映射，未知键默认拒绝 | 配置 · 成对提交合法键和越界键 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F075 | A11 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-theme` | 个人写入白名单。用有效偏好试写，另验入口可见性 | 设置可写白名单 | 逐键映射，未知键默认拒绝 | 配置 · 成对提交合法键和越界键 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F076 | P02 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `better-sidebar` | 个人写入白名单。用有效偏好试写，另验入口可见性 | 设置可写白名单 | 逐键映射，未知键默认拒绝 | 配置 · 成对提交合法键和越界键 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F077 | P03 C01 | 配置 | `desktop/apps/desktop-host/src/managed-settings.ts` | `dsh-context` | 个人写入白名单。用有效偏好试写，另验入口可见性 | 设置可写白名单 | 逐键映射，未知键默认拒绝 | 配置 · 成对提交合法键和越界键 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |

## 宿主拒绝条件

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F078 | C01 A11 | 修改 | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/update` | 只放行白名单命名空间，缺失或越界应返回受管错误 | 宿主调用拦截 | 按方法名追踪新旧调用方 | 配置 · 绕过界面调用并核对状态未被越权改写 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F079 | C01 A11 | 修改 | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/replace` | 只放行白名单命名空间，缺失或越界应返回受管错误 | 宿主调用拦截 | 按方法名追踪新旧调用方 | 配置 · 绕过界面调用并核对状态未被越权改写 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F080 | C01 A11 | 修改 | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/mutate` | 只放行白名单命名空间，缺失或越界应返回受管错误 | 宿主调用拦截 | 按方法名追踪新旧调用方 | 配置 · 绕过界面调用并核对状态未被越权改写 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F081 | A11 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/openSettingsDocument` | 受管宿主拒绝该远程动作，验证 managed-by-organization | 宿主调用拦截 | 按方法名追踪新旧调用方 | 配置 · 绕过界面调用并核对状态未被越权改写 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F082 | C02 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `session/selectModel` | 受管宿主拒绝该远程动作，验证 managed-by-organization | 宿主调用拦截 | 按方法名追踪新旧调用方 | 配置 · 绕过界面调用并核对状态未被越权改写 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F083 | C02 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `session/initializeDefaultModel` | 受管宿主拒绝该远程动作，验证 managed-by-organization | 宿主调用拦截 | 按方法名追踪新旧调用方 | 配置 · 绕过界面调用并核对状态未被越权改写 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F084 | A11 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `agentPresets/select` | 受管宿主拒绝该远程动作，验证 managed-by-organization | 宿主调用拦截 | 按方法名追踪新旧调用方 | 配置 · 绕过界面调用并核对状态未被越权改写 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F085 | D03 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `pluginManager/` | 受管宿主拒绝此前缀的全部远程调用，验证 managed-by-organization | 宿主调用拦截 | 按方法名追踪新旧调用方 | 配置 · 绕过界面调用并核对状态未被越权改写 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F086 | D03 C01 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `pluginMarket/` | 受管宿主拒绝此前缀的全部远程调用，验证 managed-by-organization | 宿主调用拦截 | 按方法名追踪新旧调用方 | 配置 · 绕过界面调用并核对状态未被越权改写 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |

## 启动、目录及宿主装配

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F087 | D04 A01 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `dshDesktopPilot` | 仅清单为 true 且身份合法时初始化试点，错误标识要阻断 | 预览模式与路径解析 | 迁移启动参数，隔离用户目录 | 定位 · 比较正常、预览、缺根目录三组路径 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F088 | D04 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_DESKTOP_RELEASE_PREVIEW` | 值 1 切换预览目录，使用后清除环境标志 | 预览模式与路径解析 | 迁移启动参数，隔离用户目录 | 定位 · 比较正常、预览、缺根目录三组路径 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F089 | D04 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_DESKTOP_PREVIEW_ROOT` | 预览根缺失时终止，复核真实路径和盘符 | 预览模式与路径解析 | 迁移启动参数，隔离用户目录 | 定位 · 比较正常、预览、缺根目录三组路径 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F090 | D04 A09 | 修改 | `desktop/apps/desktop/src/desktop-pilot.ts` | `dshDesktopReleasePreviewData` | 本机预览入口另查临时程序、目录和归属记录，正式包不得借用 | 预览模式与路径解析 | 迁移启动参数，隔离用户目录 | 定位 · 比较正常、预览、缺根目录三组路径 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F091 | D04 | 修改 | `desktop/apps/desktop/src/desktop-pilot.ts` | `desktopPilotDataPaths` | 用户、会话、临时、日志和崩溃目录按 local-data 分开，复核重启 | 预览模式与路径解析 | 迁移启动参数，隔离用户目录 | 定位 · 比较正常、预览、缺根目录三组路径 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F296 | D04 D02 P12 P15 | 配置 | `desktop/preview.cmd` | `server_root` | P15 · 1.0.44 · 36e33c4 · 未显式指定人力目录和解释器且月度双库和解释器齐全时，preview.cmd 选择 data/monthly。 历史记录 · K201 · 642ddc6 · P15 F305 Windows RC2 综合预览用 1.0.21-portraits.5 替换 1.0.20，保留双库与预览数据。数据源管理配置差旅与财务样例，跨标签复用字段。 只变更综合开发预览的插件锁定值，底座与宿主接口无新增权限，员工安装不变。 历史记录 · K201 · 55ebca3 · 数据源管理统一维护本地字段语义和 MCP 系统，取代逐标签配置。标签第二步按适用对象选择共享字段，版本变更需重新选择。保留本地验证与会话范围，不调用外部系统。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 28f71cc · 标签设计空间第二步支持差旅、财务及自定义 MCP 字段本地校验和多系统证据追溯。保持工作台 MCP 关闭，未开放真实连接。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 0ccf10d · 欢迎页引擎高亮与配图同步。指针或键盘选中时显示标签分布、规则与验证结果，取代保留上一张画像的行为。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 7a58bc4 · 标签总览按组织四维、员工五维列出 117 项，另列 36 项动态取值口径。支持画像原文和对象检索、依据追溯与引用。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 8e2dfbc · 标签总览按五个维度展示。可引用基础标签设置条件，复核后立即运行，卡片回查本地批次。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · c3b8814 · 洞察结果支持组织与员工筛选、相同结论合并、证据与提示词查阅、按版本和批次追溯生成任务并返回。只展示本地已完成任务。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · b91693e · 标签设计空间的任务中心按六种状态调度洞察，支持三条并行、批量暂停、重试和结果回查。进度仅在本地会话生效。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · d751ce4 · 标签设计空间移除演示标记、路线和整页重置。智询操作、弹窗、页签和独立窗口统一使用头像。离开时确认清空，正式数据不变。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · c08b629 · 智询用本地模板起草标签和提示词，推荐字段、标色和样本，预审后由人员复核发布。未调用模型。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 07153bd · 演示标签按事实、达标、关注、预警筛选，按结果条件显示文字和颜色。历史任务保留原规则。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 98cefb2 · 标签演示改为紧凑清单，逐条保留草稿和刷新配置，发布前核对样本依据，任务按批次回查。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · f14cf0f · 标签演示仅可选定时或手动刷新，目录、详情与任务回显选择，不启动调度。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · f05bbc2 · 演示版将 11 个来源按关联标签展示字段用途，五类标签可筛选并打开详情抽屉。四步创建固定步骤与操作区，结果按对象复核。演示改名保留字段原名。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 25a6d4c · 分析引擎演示版按五个主题展示 15 个标签，支持创建、复核、停启、任务和洞察追溯。使用本次会话的预设案例，不调用模型或写入正式库。 插件界面内运行，底座、预装配置与宿主接口不变。 历史记录 · K201 · 948eaf1 · 1.0.12 · src/Home.tsx 三个入口共用 Entry。鼠标进入或键盘聚焦时仅当前入口变绿，分析引擎保留右侧画像，点击进入数据源。 复用现有入口和权限，无宿主接口或底座变化。 历史记录 · 4e2c25c · 1.0.5 从新建标签或数据源查 912 个字段，其中 74 个可按对象和期间计算。保留双库与原接口权限，升级同步 scripts/zhixun-hr-preview.json。field_rules_test.py、engine-check.mjs 验证女性 632、未满 35 周岁 334、项目工时占比至少两成 667。 历史记录 · 5a056fe · 1.0.4 组织画像汇总有效的员工判定标签，区分资料不足与未覆盖。按单位、部门下钻到个人依据。保留双库、权限和接口，升级时同步 scripts/zhixun-hr-preview.json。tag_workflow_test.py、engine-check.mjs 验证 592/1509 和 23 人资料不足。 历史记录 · 6d20e40 · 前台和引擎共用 V1.3，preview.cmd 仅自动选择含 engine 双库的目录。运行 preview-entry.spec.ts 和 snapshot-check.mjs 核对路径、权限边界和缺库重试。升级保留个人工作库。 快捷方式以正常窗口显示菜单，回车或 1 启动本检出交付包，2 需 RESET 确认，0 取消。优先相邻服务目录，缺失时从关联检出解析服务目录。保留显式项目及市场设置，旧版数据分离。0.1.49 启动时发现共享插件的 data/hr-profile.duckdb 即传入本机目录，显式 ZHIXUN_HR_DATA_DIR 优先，优先选用 data/python 下的独立解释器，允许显式 ZHIXUN_HR_PYTHON | RC2 · 仅本机综合预览，保留 server_root 对应开发服务、菜单和数据。 历史记录 · RC2 · 主检出取相邻服务，旧版关联检出从 Git 公共目录定位服务 | 缺件沿用原 data，显式设置优先。 历史记录 · 更新默认检出时保留 --menu 和 WindowStyle=1，核对交付路径、工作目录、开发服务和独立数据目录，保留旧入口 | 定位 · preview-entry.spec.ts 验证部分月报、完整配对及用户指定目录。 历史记录 · 定位 · 用带空格的检出路径检查直启、菜单、显式配置与交付包路径 (`desktop/scripts/zhixun-alignment/tests/preview-entry.spec.ts`) |
| F092 | C01 D04 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_HOME` | 使用试点 home，检查与普通配置隔离 | 启动环境变量 | 映射子进程参数和目录规则 | 定位 · 捕获子进程环境并核对缺省值 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F093 | B03 C03 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_SKILLS_DIR` | 技能目录用试点路径，核对离线资源 | 启动环境变量 | 映射子进程参数和目录规则 | 定位 · 捕获子进程环境并核对缺省值 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F094 | A05 D01 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_WORKSPACE_DIR` | 工作区用试点目录，查默认位置 | 启动环境变量 | 映射子进程参数和目录规则 | 定位 · 捕获子进程环境并核对缺省值 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F095 | D01 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_NO_C_WORK` | 设为 1，查 Windows 工作区和沙箱两处路径限制 | 启动环境变量 | 映射子进程参数和目录规则 | 定位 · 捕获子进程环境并核对缺省值 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F096 | B02 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_USER_FONTS` | 重定向前只保存有效用户字体路径，缺失则清除 | 启动环境变量 | 映射子进程参数和目录规则 | 定位 · 捕获子进程环境并核对缺省值 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F097 | D01 | 配置 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_PERMISSION_MODE` | 设 workspace-write，测试目录外写入拒绝 | 启动环境变量 | 映射子进程参数和目录规则 | 定位 · 捕获子进程环境并核对缺省值 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F098 | C01 | 关闭 | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_TELEMETRY_DISABLED` | 试点强制置 1 并核对宿主环境。另验独立的 F295 远程配置及其他实际连接。 | 启动时关闭遥测 | 保留子进程传递，独立继承 F295 | 定位 · 断言禁用值并分别统计遥测与远程配置请求 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`) |
| F099 | C01 D03 | 配置 | `desktop/apps/desktop/src/main.ts` | `DSH_DESKTOP_PROFILE_OVERLAY` | 仅试点传入打包补丁，检查实际打包内容 | 受管宿主初始化 | 移植覆盖装载顺序与缺失处理 | 定位 · 对比有无覆盖文件及空清单启动 |
| F100 | D03 C01 | 修改 | `desktop/apps/desktop-host/src/index.ts` | `bundledPlugins` | 存在覆盖文件时要求随包清单非空，缺失即停止 | 受管宿主初始化 | 移植覆盖装载顺序与缺失处理 | 定位 · 对比有无覆盖文件及空清单启动 |
| F101 | D03 | 关闭 | `desktop/apps/desktop-host/src/index.ts` | `packageManager` | 受管启动不注入此包管理器，另验企业安装 | 受管宿主初始化 | 移植覆盖装载顺序与缺失处理 | 定位 · 对比有无覆盖文件及空清单启动 |
| F102 | C01 A10 | 新增 | `desktop/apps/desktop-host/src/index.ts` | `installManagedSettings` | 覆盖文件存在时注册设置守卫、个人提示和模型恢复，查启动顺序 | 受管宿主初始化 | 移植覆盖装载顺序与缺失处理 | 定位 · 对比有无覆盖文件及空清单启动 |
| F103 | B03 C03 | 配置 | `desktop/apps/desktop-host/src/index.ts` | `DSH_ZHIXUN_SKILL_LIBRARY` | 覆盖存在时设 1，检查标准技能库来源 | 受管宿主初始化 | 移植覆盖装载顺序与缺失处理 | 定位 · 对比有无覆盖文件及空清单启动 |
| F104 | B03 | 关闭 | `desktop/packages/bundle/web-app/cordis.patch.yml` | `skill-office` | 智询技能库开启时停用原生办公技能行，验替代技能 | 随包技能筛选 | 按技能 ID 对齐打包入口 | 定位 · 解包并枚举实际技能 |
| F105 | B03 | 关闭 | `desktop/packages/bundle/web-app/presets/standard.patch.yml` | `skill-filesystem` | 同条件禁用标准预设文件系统技能行，查重复注册 | 随包技能筛选 | 按技能 ID 对齐打包入口 | 定位 · 解包并枚举实际技能 |
| F106 | B01 | 配置 | `desktop/apps/desktop/src/main.ts` | `DSH_OFFICE_ENGINE` | 仅打包试点设为 1，查嵌入启动与缺失报错 | 宿主进程参数 | 映射资源路径及会话生命周期 | 定位 · 模拟资源缺失与重启，核对传参 |
| F107 | B02 | 配置 | `desktop/apps/desktop/src/main.ts` | `DSH_OFFICE_FONT_DIR` | 打包试点且许可文件存在才指定，查缺失回退 | 宿主进程参数 | 映射资源路径及会话生命周期 | 定位 · 模拟资源缺失与重启，核对传参 |
| F108 | D02 | 配置 | `desktop/apps/desktop/src/main.ts` | `ZHIXUN_MARKET_POLICY_FILE` | 随市场运行环境传策略路径，缺失为空，检查准入 | 宿主进程参数 | 映射资源路径及会话生命周期 | 定位 · 模拟资源缺失与重启，核对传参 |
| F109 | D02 | 配置 | `desktop/apps/desktop/src/main.ts` | `ZHIXUN_MARKET_RUNTIME_SESSION` | 传当前运行会话或空值，检查过期租约 | 宿主进程参数 | 映射资源路径及会话生命周期 | 定位 · 模拟资源缺失与重启，核对传参 |
| F110 | C02 B03 | 替换 | `desktop/apps/desktop/scripts/basic-office-overlay.mjs` | `basicOfficeOverlay` | 基础办公只留 dce-litellm，默认首个或指定在册模型，拒绝非法网关 | 基础办公配置生成 | 重建受管网关白名单 | 定位 · 拒绝非法网关并验证首选模型 (`desktop/apps/desktop/tests/basic-office.node.test.mjs`) |
| F111 | D02 D04 | 配置 | `desktop/apps/desktop/scripts/desktop-package-environment.mjs` | `DSH_DESKTOP_ENTERPRISE_UPDATE` | 按 1 分流企业更新构建，核对打包来源和更新策略 | 企业更新通道开关 | 保留签名及通道限制 | 定位 · 对比有效与无效签名 |

## 应用菜单与设置样式

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F112 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `checkUpdatesMenu` | 试点应用菜单不含手动检查更新，另测快捷键及其他入口 | 原生菜单过滤 | 按命令 ID 迁移过滤规则 | 定位 · 比较普通与试点菜单，另发快捷键 |
| F113 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `cliCommandMenu` | 试点应用菜单不含CLI 管理，另测快捷键及其他入口 | 原生菜单过滤 | 按命令 ID 迁移过滤规则 | 定位 · 比较普通与试点菜单，另发快捷键 |
| F114 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `reloadPageMenu` | 试点应用菜单不含开发重载，另测快捷键及其他入口 | 原生菜单过滤 | 按命令 ID 迁移过滤规则 | 定位 · 比较普通与试点菜单，另发快捷键 |
| F115 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `restartAppHostMenu` | 试点应用菜单不含开发重启宿主，另测快捷键及其他入口 | 原生菜单过滤 | 按命令 ID 迁移过滤规则 | 定位 · 比较普通与试点菜单，另发快捷键 |
| F116 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `toggleDevToolsMenu` | 试点应用菜单不含开发工具菜单，另测快捷键及其他入口 | 原生菜单过滤 | 按命令 ID 迁移过滤规则 | 定位 · 比较普通与试点菜单，另发快捷键 |
| F117 | A02 D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `hideCommands` | 试点应用菜单不含隐藏窗口命令组，另测快捷键及其他入口 | 原生菜单过滤 | 按命令 ID 迁移过滤规则 | 定位 · 比较普通与试点菜单，另发快捷键 |
| F118 | A11 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `data-settings-description` | 试点隐藏常驻设置说明，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F119 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_intro` | 试点隐藏侧栏简介，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F120 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_versionBadge` | 试点隐藏侧栏版本标，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F121 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_desc` | 试点隐藏侧栏及弹窗描述，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F122 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_groupHint` | 试点隐藏侧栏分组提示，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F123 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_cardDesc` | 试点隐藏侧栏卡片说明，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F124 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_orderDesc` | 试点隐藏侧栏排序说明，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F125 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_description_` | 试点隐藏侧栏弹窗段落，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F126 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_commitModelDesc` | 试点隐藏提交模型说明，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F127 | A11 P04 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `dssm-cat-note` | 试点隐藏技能分类注释，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F128 | A11 P04 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `dssm-help` | 试点隐藏技能表单帮助，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F129 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_cssTextArea` | 试点隐藏侧栏 CSS 示例，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F130 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_patternsAdd` | 试点隐藏匹配规则示例，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F131 | A11 P02 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_typedInput` | 试点隐藏类型输入示例，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F132 | A11 P04 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `dssm-field` | 试点隐藏技能字段示例，确认用户值、错误和授权仍可见 | 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |

## 身份、设置和窗口行为

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F133 | A02 D04 | 修改 | `desktop/apps/desktop/src/main.ts` | `windowsDevToolsShortcuts` | Windows 菜单隐藏开发工具项，仍声明 F12，实机复核快捷键 | 窗口快捷键处理 | 移植窗口级键位绑定 | 定位 · 菜单隐藏时派发 F12 |
| F134 | A02 D04 | 关闭 | `desktop/apps/desktop/src/main.ts` | `setAsDefaultProtocolClient` | 试点不执行此处 dsh 协议注册，检查系统已有注册 | 协议注册条件 | 对照安装与启动注册点 | 定位 · 模拟系统注册接口并计数 |
| F135 | D04 | 屏蔽 | `desktop/apps/desktop/src/main.ts` | `disablePlugins` | 试点不提供此故障恢复动作，另验恢复路径 | 启动失败恢复分支 | 保留受管插件恢复约束 | 定位 · 注入启动失败并检查恢复选项 (`desktop/apps/desktop/tests/main-startup.spec.ts`) |
| F136 | A01 | 替换 | `desktop/apps/desktop/src/main.ts` | `employeeAboutMessages` | 替换关于窗口标题及详情，检查不泄露环境信息 | 关于页资源替换 | 替换新版资源和版本来源 | 定位 · 解包核对图标、文案和版本 |
| F137 | A01 | 替换 | `desktop/apps/desktop/src/main.ts` | `/mark.gif` | 试点替换启动标识及图标路径，查加载失败 | 关于页资源替换 | 替换新版资源和版本来源 | 定位 · 解包核对图标、文案和版本 |
| F138 | A01 | 替换 | `desktop/apps/desktop/src/web-document.ts` | `dsh-desktop-pilot-version` | 注入产品版本标记，核对品牌、主题和多入口判断一致 | 主聊天匹配 `data-dce-hero-mark` 时由 `desktop/packages/client/ui-conversation/src/client/skeleton/HeroShell.module.css` 的 `desktop-greeting` 对齐文字和输入框。标题区小于 400 CSS 像素时头像在上，其余宽度左置 | 保留动画、静图与 44/26 像素常规尺寸。上游支持独立居中和上下排列后退出 | 定位 · 本机浏览器按 390、760、1000、1440 宽度核对头像位置、无重叠和文字中线误差不超过 1 CSS 像素 (`desktop/apps/web/tests/zhixun-pilot.e2e.ts` checkGreeting) |
| F139 | A01 A09 | 修改 | `desktop/apps/desktop/src/main.ts` | `workspaceAdmission` | 试点先验证员工身份，分开检查 required、verified 和 preview | 员工准入与导航 | 迁移身份状态与桥接参数 | 定位 · 回放未验证、已验证及预览身份 |
| F140 | A09 | 新增 | `desktop/apps/desktop/src/main.ts` | `EMPLOYEE_KEY_ARGUMENT` | 只给试点主窗口预加载员工 Key 桥，检查非授权窗口 | 员工准入与导航 | 迁移身份状态与桥接参数 | 定位 · 回放未验证、已验证及预览身份 |
| F141 | A09 | 修改 | `desktop/packages/client/ui-settings-account/src/client/EmployeeKeySection.tsx` | `EmployeeKey` | 验证更换、失败及重登，不继承旧权限 | 员工准入与导航 | 迁移身份状态与桥接参数 | 定位 · 回放未验证、已验证及预览身份 |
| F142 | A10 | 新增 | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `my-zhixun` | 注册我的智询，验证账号切换与离线冲突 | 员工准入与导航 | 迁移身份状态与桥接参数 | 定位 · 回放未验证、已验证及预览身份 |
| F143 | A11 | 屏蔽 | `desktop/packages/client/locale/src/client/index.ts` | `dsh-desktop-pilot-version` | 标记存在时跳过语言设置行，查既有语言仍生效 | 设置行注册条件 | 逐行核对受管分支和原生入口 | 定位 · 对照试点与普通版的行和持久化值 |
| F144 | A11 | 替换 | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `displayVersion` | 试点显示注入版本，查无值回退 | 设置行注册条件 | 逐行核对受管分支和原生入口 | 定位 · 对照试点与普通版的行和持久化值 |
| F145 | A11 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `channelBridge` | 试点不注册原生更新渠道行，另查更新策略 | 设置行注册条件 | 逐行核对受管分支和原生入口 | 定位 · 对照试点与普通版的行和持久化值 |
| F146 | A11 | 屏蔽 | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `documentController` | 试点不挂直接打开设置文件的控制器，查远程拒绝 | 设置行注册条件 | 逐行核对受管分支和原生入口 | 定位 · 对照试点与普通版的行和持久化值 |

## 入口、侧栏与会话

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F147 | A11 | 修改 | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `developerTools` | 代码工作视图仍有独立偏好，查持久化及预设仍锁定 | 设置行注册条件 | 逐行核对受管分支和原生入口 | 定位 · 对照试点与普通版的行和持久化值 |
| F148 | A02 | 配置 | `desktop/packages/client/ui-entry-customization/src/client/index.ts` | `fixedSidebarLayout` | 试点固定布局，检查普通宿主默认布局 | 固定侧栏动作过滤 | 移植固定模式下的动作清单 | 定位 · 枚举固定与可编辑布局动作 |
| F149 | A02 | 屏蔽 | `desktop/packages/client/ui-entry-customization/src/client/EntryMenuContent.tsx` | `browsable` | 固定布局下隐藏浏览插件，核对企业市场入口 | 固定侧栏动作过滤 | 移植固定模式下的动作清单 | 定位 · 枚举固定与可编辑布局动作 |
| F150 | A02 | 屏蔽 | `desktop/packages/client/ui-entry-customization/src/client/EntryMenuContent.tsx` | `createPlugin` | 固定布局下隐藏创建插件，检查无创建草稿 | 固定侧栏动作过滤 | 移植固定模式下的动作清单 | 定位 · 枚举固定与可编辑布局动作 |
| F151 | A02 | 屏蔽 | `desktop/packages/client/ui-entry-customization/src/client/EntryMenuContent.tsx` | `canPin` | 固定布局下不提供置顶动作，复查展开项 | 固定侧栏动作过滤 | 移植固定模式下的动作清单 | 定位 · 枚举固定与可编辑布局动作 |
| F152 | A02 | 屏蔽 | `desktop/packages/client/ui-entry-customization/src/client/index.ts` | `conversation.session.header.views.actions` | 试点提前返回，跳过对话视图定制槽 | 固定侧栏动作过滤 | 移植固定模式下的动作清单 | 定位 · 枚举固定与可编辑布局动作 |
| F153 | A02 | 屏蔽 | `desktop/packages/client/ui-entry-customization/src/client/index.ts` | `sidebar.right.tab.guide.actions` | 同一返回跳过右栏引导动作，检查右栏仍能打开 | 固定侧栏动作过滤 | 移植固定模式下的动作清单 | 定位 · 枚举固定与可编辑布局动作 |
| F154 | A02 A05 | 修改 | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `isPinned` | 智询仅展示已注册的技能、文档、人力和数图，通用宿主仍读固定偏好 | desktopPanels 按 main 键选取 | 保留插件标识和缺席隐藏规则 | 定位 · 无菜单提供方也按白名单展示 (`desktop/packages/client/ui-sidebar/tests/panel-list.client.spec.tsx`) |
| F155 | A02 | 修改 | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `launchers.sort` | 旧任务末位排序退出，顺序由技能、文档、人力、数图固定 | RC2 迁至 ui-sidebar/src/client/desktop-panels.tsx 的 desktopPanels | 按实际主面板装入与释放更新 | 定位 · 乱序安装和卸载不重排其余入口 (`desktop/packages/client/ui-sidebar/tests/panel-list.client.spec.tsx`) |
| F156 | A02 | 屏蔽 | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `canUnpin` | 禁用取消置顶，核对固定项保持 | 固定项排序和折叠 | 迁移固定顺序与展开条件 | 定位 · 覆盖空列表、全固定、混合列表 |
| F157 | A02 | 屏蔽 | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `launchers.length` | 智询不提供面板更多菜单，保留左下设置 | RC2 迁至 ui-sidebar/src/client/index.ts 的 entryActions | 保留通用宿主菜单和固定行为 | 定位 · 自动化、市场和其他工作台不可从面板菜单进入 (`desktop/packages/client/ui-sidebar/tests/panel-list.client.spec.tsx`) |
| F158 | A05 | 修改 | `desktop/packages/client/ui-workspace/src/client/settings/startup-session.ts` | `defaultStartupSession` | 默认欢迎页，尊重上次会话偏好，自动选择跳过文档和数图专用工作区 | navigation.ts 的 chatWorkspaces 与启动选项 | 保留历史归属及缺省目录初始化 | 定位 · 两种启动偏好跳过最近数图会话 (`desktop/packages/client/ui-workspace/tests/workspaces-service.client.spec.ts`) |
| F159 | A05 A06 | 新增 | `desktop/packages/client/ui-workspace/src/client/index.ts` | `requestSessionDelete` | 试点提供删除请求，检查重复点击 | 会话删除事件与视图 | 对齐确认、通知和缓存失效 | 定位 · 回放取消与确认，重开核对历史 |
| F160 | A05 A06 | 新增 | `desktop/packages/client/ui-workspace/src/client/index.ts` | `workspace.session-delete` | 试点注册删除确认弹窗，核对取消不删文件 | 会话删除事件与视图 | 对齐确认、通知和缓存失效 | 定位 · 回放取消与确认，重开核对历史 |
| F161 | A05 | 修改 | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `historyRows` | 智询平铺普通会话，隐藏工作区分组与添加按钮，文件仍可搜索回访 | WorkspaceBrowser 按提供方和 session-vw- 标识过滤 | 不改写偏好、顺序、文件或原会话 | 定位 · 同名普通聊天保留，文档与数图不进列表 (`desktop/packages/client/ui-workspace/tests/workspace-browser.client.spec.tsx`) |
| F162 | A03 | 替换 | `desktop/packages/client/ui-chat/src/client/apply.ts` | `zhDesktopPilot` | 试点中文运行状态使用专门文案，检查非中文回退 | 运行状态本地化 | 迁移状态枚举与词条 | 定位 · 快照运行、停止、完成标签 |
| F163 | C02 | 修改 | `desktop/packages/client/ui-model-selection/src/client/service.ts` | `setManagedModel` | 受管目录改走专用模型选择，普通目录走 selectModel | 模型偏好写入 | 迁移默认值与会话覆盖优先级 | 定位 · 切换模型后捕获下一轮参数 |
| F164 | C02 | 屏蔽 | `desktop/packages/client/ui-model-selection/src/client/directory.ts` | `reasoningEffort` | 受管时不取普通推理强度默认值，查请求 | 模型偏好写入 | 迁移默认值与会话覆盖优先级 | 定位 · 切换模型后捕获下一轮参数 |

## 对话、偏好与办公场景

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F165 | A03 | 修改 | `desktop/packages/client/ui-chat/src/client/apply.ts` | `forkAt` | 按消息序号分支并进入子会话，复查父子历史及附件 | 会话分支操作 | 改接 H010 并保留分支点 | 定位 · 核对分支截断与原会话不变 |
| F166 | A03 | 修改 | `desktop/packages/client/ui-chat/src/client/chat/TurnTailNodeView.tsx` | `TurnTailNodeView` | 轮尾动作在生成中、终止和完成后分别核对 | 轮尾操作渲染 | 按新版轮次状态重挂 | 定位 · 比较生成、终止和完成动作 |
| F167 | A03 | 修改 | `desktop/packages/client/ui-chat/src/client/settings/LinkOpeningRow.tsx` | `LinkOpeningRow` | 链接打开偏好，试改后重启复核 | 偏好设置组件 | 映射存储键与初始值 | 定位 · 改值重启并读取界面及存储 |
| F168 | A03 | 修改 | `desktop/packages/client/ui-chat/src/client/settings/PerformanceUsageRow.tsx` | `PerformanceUsageRow` | 性能用量行，切换后查显示 | 偏好设置组件 | 映射存储键与初始值 | 定位 · 改值重启并读取界面及存储 |
| F169 | A03 | 修改 | `desktop/packages/client/ui-chat/src/client/settings/TranscriptViewRow.tsx` | `TranscriptViewRow` | 记录视图偏好，查重开状态 | 偏好设置组件 | 映射存储键与初始值 | 定位 · 改值重启并读取界面及存储 |
| F170 | A02 | 修改 | `desktop/packages/client/ui-theme/src/client/FontFamilyRow.tsx` | `FontFamilyRow` | 字体行，切换与回退后核对布局 | 偏好设置组件 | 映射存储键与初始值 | 定位 · 改值重启并读取界面及存储 |
| F171 | A02 | 修改 | `desktop/packages/client/ui-theme/src/client/FontSizeRow.tsx` | `FontSizeRow` | 桌面会话正文和输入默认 13 像素，保留显式偏好及代码、终端独立字号。收紧侧栏、菜单、工作区和通用控件 | 偏好设置组件 | 保留 fontSize 键与快捷增减，同步 theme-settings.ts、base.css 和控件字号 | 定位 · 检查主题缺省值、显式设置、快捷增减和宽窄窗显示 (`desktop/packages/client/ui-theme/src/theme-settings.ts` `desktop/packages/client/ui-theme/tests/theme.client.spec.ts` `desktop/packages/client/ui-theme/src/styles/base.css`) |
| F172 | A02 | 修改 | `desktop/packages/client/ui-layout/src/client/AppFrame.tsx` | `AppFrame` | 外壳布局，复查主题和快捷键显示 | 应用外壳布局 | 迁移主题与快捷键容器 | 定位 · 快照深浅主题及键位提示 |
| F173 | A04 C03 | 新增 | `desktop/packages/client/ui-conversation/src/client/input/office-scenes.ts` | `withOfficeScene` | 首页保留智询欢迎区，退役五个场景按钮、示例与常驻工作区行。保留历史场景编码 | ConversationContent.tsx 的 desktopHome 与 InputBar.tsx 原生输入 | 保留草稿、附件和缺少工作区时的恢复入口 | 定位 · 空白首页可输入且无场景控件 (`desktop/apps/web/tests/zhixun-pilot.e2e.ts`) |
| F174 | A04 B03 | 配置 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `创作文档` | office、office-docx、team-communication、weekly-review、policy-process-draft | 办公场景路由 | 按场景和技能名重绑 | 定位 · 捕获点击后的会话参数与缺技能回退 |
| F175 | A04 B03 | 配置 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `研读资料` | office、material-check、evidence-evaluation | 办公场景路由 | 按场景和技能名重绑 | 定位 · 捕获点击后的会话参数与缺技能回退 |
| F176 | A04 B03 | 配置 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `分析数据` | office、office-xlsx、table-clean-merge、table-reconciliation、data-summary-charts | 办公场景路由 | 按场景和技能名重绑 | 定位 · 捕获点击后的会话参数与缺技能回退 |
| F177 | A04 B03 | 配置 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `制作 PPT` | office、executive-brief、office-pptx、document-delivery-check | 办公场景路由 | 按场景和技能名重绑 | 定位 · 捕获点击后的会话参数与缺技能回退 |
| F178 | A04 B03 | 配置 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `整理会议` | office、meeting-notes、work-plan-milestones、office-docx | 办公场景路由 | 按场景和技能名重绑 | 定位 · 捕获点击后的会话参数与缺技能回退 |
| F179 | A04 C03 | 修改 | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `officeSceneSkillNames` | 只匹配直接用户文本块末行，核对附件和引用不触发 | 办公场景路由 | 按场景和技能名重绑 | 定位 · 捕获点击后的会话参数与缺技能回退 |

## 会话保存及文件预览

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F180 | A06 | 新增 | `desktop/packages/api/session-controller/src/session-deletion.ts` | `installSessionDeletion` | 会话删除扩展，检验并发、失败及恢复后不留假记录 | 会话存储清理 | 按新存储结构移植删除顺序 | 定位 · 删除后重载各存储并检查相邻会话 |
| F181 | A06 | 修改 | `desktop/packages/session/session-persistence-jsonl/src/index.ts` | `JSONL` | 核对持久化与损坏恢复，细节待逐条验证 | 会话存储清理 | 按新存储结构移植删除顺序 | 定位 · 删除后重载各存储并检查相邻会话 |
| F182 | A06 | 修改 | `desktop/packages/session/session-projection-cache/src/index.ts` | `projection` | 核对删除后的投影缓存，检查重启 | 会话存储清理 | 按新存储结构移植删除顺序 | 定位 · 删除后重载各存储并检查相邻会话 |
| F183 | A06 | 修改 | `desktop/packages/session-query/session-query-sqlite/src/index.ts` | `SQLite` | 核对检索投影及删除后重查 | 会话存储清理 | 按新存储结构移植删除顺序 | 定位 · 删除后重载各存储并检查相邻会话 |
| F184 | A07 | 配置 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/excel/large-xlsx.ts` | `PAGE_ROWS` | 每块 100 行，查第 100 与 101 行 | 大表格分页 | 重算页边界及行列限制 | 定位 · 跨页核对首末行列 |
| F185 | A07 | 配置 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/excel/large-xlsx.ts` | `PAGE_COLUMNS` | 每块 40 列，查第 40 与 41 列 | 大表格分页 | 重算页边界及行列限制 | 定位 · 跨页核对首末行列 |
| F186 | A07 | 新增 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/excel/large-xlsx.ts` | `LargeXlsx` | 大表分块读取，换表后拒绝旧结果 | 大表格分页 | 重算页边界及行列限制 | 定位 · 跨页核对首末行列 |
| F187 | A08 | 修改 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/PanelDocumentPreview.tsx` | `PanelDocumentPreview` | 文件成果卡接入右栏，查连续切换和关闭 | 文档预览分派 | 按类型和资源重新绑定渲染器 | 定位 · 打开正常与损坏样本再切换文件 |
| F188 | A08 | 修改 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/image/ImageBody.tsx` | `ImageBody` | 图片缩放与损坏恢复 | 文档预览分派 | 按类型和资源重新绑定渲染器 | 定位 · 打开正常与损坏样本再切换文件 |
| F189 | A08 | 修改 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/text/TextBody.tsx` | `TextBody` | 文本加载与切换，检查旧内容释放 | 文档预览分派 | 按类型和资源重新绑定渲染器 | 定位 · 打开正常与损坏样本再切换文件 |
| F190 | A08 | 修改 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/pdf/LazyPdfBody.tsx` | `LazyPdfBody` | PDF 延迟加载，验证取消 | 文档预览分派 | 按类型和资源重新绑定渲染器 | 定位 · 打开正常与损坏样本再切换文件 |
| F191 | A08 B02 | 新增 | `desktop/packages/client/ui-sidebar-documentpreview/src/client/office/FontNotice.tsx` | `FontNotice` | 文档缺字提示，查清除和回退 | 文档预览分派 | 按类型和资源重新绑定渲染器 | 定位 · 打开正常与损坏样本再切换文件 |

## 办公基础、执行与交付

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F192 | B01 | 新增 | `desktop/packages/document/tool-office/src/index.ts` | `registerXlsxEdit` | 智询技能库且主运行时为绝对路径才注册，复验修改范围 | 文档工具注册 | 迁入 tool-document，核对工具名 → `packages/document/tool-document/src/index.ts` | 定位 · 列出注册工具并调用合成工作簿 |
| F193 | B01 | 新增 | `desktop/packages/document/tool-office/src/index.ts` | `registerLargeOfficeReads` | 同一条件且工具激活后可用，查无技能时行为 | 文档工具注册 | 迁入 tool-document，核对工具名 → `packages/document/tool-document/src/index.ts` | 定位 · 列出注册工具并调用合成工作簿 |
| F194 | B01 | 修改 | `desktop/packages/document/tool-office/src/index.ts` | `office_workbook_query` | 工作簿查询，复核原表地址与公式 | 文档工具注册 | 迁入 tool-document，核对工具名 → `packages/document/tool-document/src/index.ts` | 定位 · 列出注册工具并调用合成工作簿 |
| F195 | B02 | 新增 | `desktop/packages/document/office-kit/src/index.ts` | `DSH_ZHIXUN_USER_FONTS` | Windows 受限目录模式下复用有效本机字体路径，查离线显示 | 用户字体查找 | 映射用户字体目录 | 定位 · 有无字体时对照渲染 |
| F196 | B03 D03 | 配置 | `desktop/apps/desktop/scripts/create-basic-office-manifest.mjs` | `pluginVersions` | 基础办公单列六包，技能管理要求 0.1.3，须与标准清单 0.1.0 分开验证 | 随包版本清单 | 按插件 ID 重锁版本和摘要 | 定位 · 比对清单与解包版本 |
| F197 | B03 | 配置 | `desktop/apps/desktop/scripts/create-basic-office-manifest.mjs` | `officeVersions` | 旧版 0.1.9 和 0.1.0。新版 office 0.1.10，office-docx、office-pptx、office-xlsx 各为 0.1.1，核对摘要 | 随包版本清单 | 按插件 ID 重锁版本和摘要 | 定位 · 比对清单与解包版本 |
| F198 | C03 | 修改 | `desktop/packages/skill/tool-workspace-dependencies/src/mimo-media.ts` | `media` | 媒体工具依赖，复查不可用时错误 | 模型媒体适配 | 按最新协议映射媒体字段 | 定位 · 截取文本和图片请求体 |
| F199 | C03 | 修改 | `desktop/packages/subagent/subagent/src/child-agent.ts` | `child` | 子任务上下文，核对工具和身份范围 | 子任务上下文传递 | 保留身份与工具范围 | 定位 · 比较父子任务可用工具 |
| F200 | C04 | 修改 | `desktop/packages/mcp/mcp-manager/src/index.ts` | `enabled` | 按服务器启停，分别验证普通连接和独立测试 | MCP 连接与端点策略 | 按传输和端点重审授权 | 定位 · 模拟禁用、允许及拒绝的连接 |
| F201 | C04 | 修改 | `desktop/packages/mcp/mcp-client/src/transport.ts` | `createTransport` | 区分传输路径，测试拒绝非法目的地 | MCP 连接与端点策略 | 按传输和端点重审授权 | 定位 · 模拟禁用、允许及拒绝的连接 |
| F202 | C04 | 修改 | `desktop/packages/experimental/liveshare/src/endpoint-classification.ts` | `VIEWER_ENDPOINT_CLASSES` | 查看端端点分类，核对未授权动作 | MCP 连接与端点策略 | 按传输和端点重审授权 | 定位 · 模拟禁用、允许及拒绝的连接 |
| F203 | D01 | 修改 | `desktop/packages/sandbox/sandbox-windows-acl/src/acl.ts` | `acl` | 核对 Windows ACL 授权及撤销，逐策略待验 | 写权限与凭证控制 | 保留授权、撤销及异常清理 | 定位 · 检查授权前后与失败后的写入结果 |
| F204 | D01 | 修改 | `desktop/packages/sandbox/sandbox-windows-acl/src/token.ts` | `token` | 普通账号核对令牌边界 | 写权限与凭证控制 | 保留授权、撤销及异常清理 | 定位 · 检查授权前后与失败后的写入结果 |
| F205 | D02 | 新增 | `desktop/apps/desktop/src/enterprise-market/startup.ts` | `prepareDesktopMarket` | 启动市场前核对部署来源和身份 | 企业市场启动与同步 | 迁移策略刷新和离线分支 | 定位 · 模拟断网、策略更新及恢复 |
| F206 | D02 | 配置 | `desktop/apps/desktop/src/enterprise-market/sync.ts` | `MARKET_POLICY_POLL_MS` | 策略轮询常量 30000 毫秒，查断网回执 | 企业市场启动与同步 | 迁移策略刷新和离线分支 | 定位 · 模拟断网、策略更新及恢复 |
| F207 | D02 | 新增 | `desktop/apps/desktop/src/mandatory-update-ipc.ts` | `mandatory` | 强制更新交互，失败后核对可恢复组合 | 强制更新判断 | 保留阻止跳过条件 | 定位 · 对照可选与强制更新 |
| F208 | D03 | 修改 | `desktop/scripts/zhixun-preview-manifest.mjs` | `dsh-worktable` | 抽屉包固定版本不符时阻止整合预览 | 随包版本清单 | 按插件 ID 重锁版本和摘要 | 定位 · 比对清单与解包版本 |
| F209 | D03 | 修改 | `desktop/scripts/zhixun-preview-manifest.mjs` | `zx-office` | 办公另查版本及归档，不能跳过前置断言 | 随包版本清单 | 按插件 ID 重锁版本和摘要 | 定位 · 比对清单与解包版本 |
| F210 | D04 | 修改 | `desktop/apps/desktop/scripts/desktop-pilot.mjs` | `defaultInstallDirectory` | 默认 D 盘产品目录，复核无权限、卸载与保留用户数据 | 安装目录选择 | 保留默认盘与已有安装检测 | 定位 · 模拟有无目标盘及旧安装 |

## Web 配置与产品补丁

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F211 | W01 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `authMode` | 默认 local，只接受 local 和 iam，测非法值 | 网页运行配置 | 独立对照部署参数与回退值 | 定位 · 注入缺省和覆盖配置，比较启动状态 |
| F212 | W01 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `authRedirectUrl` | 仅 IAM 解析回跳，核对过期身份 | 网页运行配置 | 独立对照部署参数与回退值 | 定位 · 注入缺省和覆盖配置，比较启动状态 |
| F213 | W01 W09 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `appBase` | 可选站点根目录，复核子路径刷新 | 网页运行配置 | 独立对照部署参数与回退值 | 定位 · 注入缺省和覆盖配置，比较启动状态 |
| F214 | W01 W09 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `apiBaseUrl` | 默认 /api/，复核后端归属 | 网页运行配置 | 独立对照部署参数与回退值 | 定位 · 注入缺省和覆盖配置，比较启动状态 |
| F215 | W06 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `managementUrl` | 默认空，配置时查同源路径及管理授权 | 网页运行配置 | 独立对照部署参数与回退值 | 定位 · 注入缺省和覆盖配置，比较启动状态 |
| F216 | W07 | 关闭 | `web/zhixun/src/platform/runtime-config.mjs` | `developmentPluginManifest` | 默认 false，查关闭时不加载开发清单 | 网页运行配置 | 独立对照部署参数与回退值 | 定位 · 注入缺省和覆盖配置，比较启动状态 |
| F217 | W07 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `developerWorkbench` | 显式 true 才传开发工作台标志，复核回环地址限定 | 网页运行配置 | 独立对照部署参数与回退值 | 定位 · 注入缺省和覆盖配置，比较启动状态 |
| F218 | W07 W08 | 配置 | `web/zhixun/src/platform/runtime-config.mjs` | `chatResultSource` | 显式 true 才加载业务结果来源，撤权后复查 | 网页运行配置 | 独立对照部署参数与回退值 | 定位 · 注入缺省和覆盖配置，比较启动状态 |
| F219 | W04 | 配置 | `web/zhixun/src/app/session.jsx` | `session-reference-preview` | 仅该模式启用会话引用拖动状态，查普通模式 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F220 | W03 | 屏蔽 | `web/zhixun/src/app/session.jsx` | `enableTrajectory` | 主站传 false，不注册轨迹，另查消息数据 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F221 | W08 | 屏蔽 | `web/sdk/web-sdk/src/ui/panel-runtime.jsx` | `enableTrajectory` | 嵌入问答也传 false，复查独立入口 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F222 | W07 | 屏蔽 | `web/zhixun/upstream/product.patch` | `showMoreMenu` | 侧栏更多设 false，贡献点仍在，检查残留入口 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F223 | W07 | 屏蔽 | `web/zhixun/upstream/product.patch` | `创建插件需要服务端` | 创建项禁用，复查提示和替代流程 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F224 | W07 | 屏蔽 | `web/zhixun/upstream/product.patch` | `AddPluginMenu t={t} disabled openInstall` | 无安装任务时禁用添加菜单，另查既有任务 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F225 | W07 | 修改 | `web/zhixun/upstream/product.patch` | `HIDDEN_BUNDLES` | 按 inventoryOnly、列出策略和安装状态过滤，查只读清单 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F226 | W07 | 屏蔽 | `web/zhixun/upstream/product.patch` | `pkg.inventoryOnly ? null` | 纯清单项隐藏来源，复验普通包来源 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F227 | W07 | 屏蔽 | `web/zhixun/upstream/product.patch` | `pkg.availability === 'missing'` | 纯清单、缺包或无行且报错时跳过明细，查失败提示 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F228 | W07 | 修改 | `web/zhixun/upstream/product.patch` | `pkg.readOnlyReason` | 核对只读、忙碌、清单及错误状态下的操作限制 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F229 | W07 | 修改 | `web/zhixun/src/plugins/workbench-plugin.jsx` | `workbench.enabled === false` | 核对停用与释放，不能仅凭隐藏判定已卸载 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F230 | W05 | 关闭 | `web/zhixun/src/files/preview/workbookTable.ts` | `ENABLE_AUTOFILL` | 预览配置关闭自动填充，核对原件不变 | 表格编辑与隐藏策略 | 保留隐私边界 | 定位 · 回放填充及隐藏页样本 |
| F231 | W05 | 修改 | `web/zhixun/src/files/preview/workbook-preflight.worker.ts` | `veryHidden` | 隐藏及深度隐藏表不算可读表，测全隐藏工作簿 | 表格编辑与隐藏策略 | 保留隐私边界 | 定位 · 回放填充及隐藏页样本 |
| F232 | W01 | 新增 | `web/zhixun/src/app/verified-identity.mjs` | `verifyIdentity` | 先验身份后恢复，测过期与切组织 | 网页身份与会话状态 | 按身份隔离旧状态 | 定位 · 换号重开，核对会话隔离 |
| F233 | W02 | 修改 | `web/zhixun/src/conversation/composer/composer-draft.mjs` | `draft` | 核对输入撤销、引用与附件归属 | 网页身份与会话状态 | 按身份隔离旧状态 | 定位 · 换号重开，核对会话隔离 |
| F234 | W04 | 新增 | `web/zhixun/src/conversation/branches.mjs` | `conversationBranches` | 分支后检查父会话、分栏与草稿 | 网页身份与会话状态 | 按身份隔离旧状态 | 定位 · 换号重开，核对会话隔离 |
| F235 | W06 | 修改 | `web/zhixun/src/settings/management-entry.mjs` | `managementEntry` | 核对管理入口授权及撤权 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |
| F236 | W09 | 修改 | `web/zhixun/upstream/product.patch` | `ui-sidebar` | 核对补丁重放、Chrome 86 和 React 18，独立于桌面 | 网页入口注册与显示条件 | 按入口分开核查显示与授权 | 定位 · 对照两种身份的入口及直接调用 |

## 治理服务和本地增量

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F237 | S01 | 新增 | `server/src/employee-personal.ts` | `createPersonalDirectory` | 按组织和账号隔离个人补充，验管理员只读与审计 | 服务端市场策略与存储 | 核对接口版本和权限矩阵 | 定位 · 模拟普通用户、审批人和管理员 |
| F238 | S02 | 新增 | `server/src/market-approvals.ts` | `approval` | 核对审批、下架和终端版本生效 | 服务端市场策略与存储 | 核对接口版本和权限矩阵 | 定位 · 模拟普通用户、审批人和管理员 |
| F239 | S03 | 新增 | `server/src/upgrade-policy.ts` | `pluginUpgradePath` | 按设备复核升级策略、状态与回执 | 服务端市场策略与存储 | 核对接口版本和权限矩阵 | 定位 · 模拟普通用户、审批人和管理员 |
| F240 | S04 | 新增 | `server/src/admin-mcp.ts` | `adminMcpPath` | 管理端 MCP 独立授权，复核未确认草稿不生效 | 服务端市场策略与存储 | 核对接口版本和权限矩阵 | 定位 · 模拟普通用户、审批人和管理员 |
| F241 | S05 | 新增 | `server/src/store.ts` | `MarketStore` | 治理存储及终端版本，重启核对持久化 | 服务端市场策略与存储 | 核对接口版本和权限矩阵 | 定位 · 模拟普通用户、审批人和管理员 |
| F242 | U06 | 配置 | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_WEB` | 开发增量仅设 1 开监听，查关闭时原市场路由不变 | 服务端办公环境参数 | 映射来源、配置和租户范围 | 定位 · 检查缺参及跨来源拒绝 |
| F243 | U06 | 配置 | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_APP_ORIGIN` | 核对独立办公来源配置，测错误来源拒绝 | 服务端办公环境参数 | 映射来源、配置和租户范围 | 定位 · 检查缺参及跨来源拒绝 |
| F244 | U04 | 修改 | `desktop/apps/desktop/scripts/pilot-cleanup.ts` | `assertIdle` | 开发增量，清理前复核占用与归属 | 产物清理保护 | 迁移保留和占用判断 | 定位 · 用临时目录检查占用、保留和可删样本 |
| F245 | U04 | 配置 | `desktop/apps/desktop/scripts/installer-retention.ts` | `.keep` | 开发增量，保留长期复测包及必要回退点 | 产物清理保护 | 迁移保留和占用判断 | 定位 · 用临时目录检查占用、保留和可删样本 |
| F246 | U05 | 配置 | `desktop/scripts/zhixun-alignment/verify-baselines.ts` | `release-0.0.1` | 历史对齐工具，核对 Web 锁版，缺本地工具时列待查 | 版本锁定核查 | 更新已确认提交及树摘要 | 定位 · 比较匹配及漂移的提交 |

## 工程支撑及快照缺项

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F247 | T01 | 新增 | `desktop/packages/llm/deepseek-llm-api-extensions/src/index.d.ts` | `index` | 编译声明及映射单列，复核 14 组输入后再判断 | 生成声明与源码映射 | 改查扩展注册类型 → `packages/llm/deepseek-llm-api-extensions/src/index.ts`, `DeepSeekLlmApiExtensionRegistry` | 定位 · 检查导出符号及类型引用 |
| F248 | T02 | 修改 | `desktop/apps/web/tests/enterprise-workspace-migration.e2e.ts` | `workspace` | 内置 Web 工作区迁移单测，另验独立网页 | 工作区迁移回归 | 按新版存储格式更新样本 | 定位 · 回放旧工作区两次检查幂等 |
| F249 | T03 | 新增 | `desktop/scripts/check-design-sync.ts` | `--staged` | 区分暂存与整轮设计核查，测试漏文档样例 | 设计同步检查 | 更新受控目录和文档关联 | 定位 · 构造缺文档和带文档的差异 |
| F250 | T04 | 新增 | `desktop/.agents/shared/chart-catalog/catalog.json` | `chart` | 开发图表资源单列，核对两类技能与许可 | 图表许可清单 | 按实际依赖核对许可证 | 定位 · 比较依赖名和许可条目 |
| F251 | T05 | 修改 | `desktop/snapshots/AGENTS.md` | `snapshot` | 旧树相对官方缺少四项。RC2 已读出四项并逐项匹配干净底座，不恢复历史文件。 | 上游快照核对 | 以干净目标树重建比对 | 定位 · 逐文件比较摘要及缺失项 |
| F252 | T06 | 修改 | `desktop/README.zhixun.md` | `定制` | 产品文档与规则入口，核对失效引用 | 定制文档索引 | 保留新旧路径和链接 | 定位 · 解析文档相对链接 |

## 我的智询和账号入口

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F253 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `balanced` | 风格单选，默认 balanced。默认均衡，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F254 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `concise` | 风格单选，默认 balanced。简洁直接，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F255 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `professional` | 风格单选，默认 balanced。专业严谨，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F256 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `friendly` | 风格单选，默认 balanced。亲切自然，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F257 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `analytical` | 风格单选，默认 balanced。深度分析，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F258 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `critical` | 风格单选，默认 balanced。批判思考，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F259 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `conclusion` | 工作规范，默认未选。先给结论，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F260 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `sources` | 工作规范，默认未选。注明数据来源，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F261 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `formula` | 工作规范，默认未选。列出公式，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F262 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `table` | 工作规范，默认未选。表格对比，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F263 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `risks` | 工作规范，默认未选。提示风险，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F264 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `recommend` | 工作规范，默认未选。比较并推荐方案，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F265 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `clarify` | 工作规范，默认未选。需求不明时先询问，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F266 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `steps` | 工作规范，默认未选。列出操作步骤，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F267 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `review` | 工作规范，默认未选。交付前复核，复核保存与同步 | 个人偏好枚举 | 保留存储键及旧选项值 | 定位 · 逐项选择、重启并比对提示 |
| F268 | A10 | 配置 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `3600` | 补充默认空，最多 3600，测试合并本机内容和超限 | 个人文本长度限制 | 保持长度单位和边界 | 定位 · 测试 3599、3600、3601 |
| F269 | A10 | 修改 | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `conflict` | 冲突时不能普通保存，分别核对保留本机或采用服务端 | 偏好冲突处理 | 保留修订校验及恢复路径 | 定位 · 模拟并发编辑，核对无静默覆盖 |
| F270 | A09 A11 | 替换 | `desktop/packages/client/ui-settings-account/src/client/index.ts` | `employeeKeyNav` | 员工桥存在时注册员工 Key 页并提前返回，检查原生页缺席 | 员工准入与导航 | 迁移身份状态与桥接参数 | 定位 · 回放未验证、已验证及预览身份 |
| F271 | A09 | 屏蔽 | `desktop/packages/client/ui-settings-account/src/client/index.ts` | `showDesktopOnboarding` | 桌面无员工桥才走原生引导，查首次登录 | 员工准入与导航 | 迁移身份状态与桥接参数 | 定位 · 回放未验证、已验证及预览身份 |

## 存储、办公与权限边界

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F272 | A06 | 修改 | `desktop/packages/api/session-controller/src/session-deletion.ts` | `forgetDeletedSession` | 删除后清理投影、查询及工作区，测试局部失败 | 会话删除事件与视图 | 对齐确认、通知和缓存失效 | 定位 · 回放取消与确认，重开核对历史 |
| F273 | A06 | 新增 | `desktop/packages/api/session-controller/src/session-deletion.ts` | `api-session/removed` | 移除事件带会话 ID，查重复及并发删除 | 会话删除事件与视图 | 对齐确认、通知和缓存失效 | 定位 · 回放取消与确认，重开核对历史 |
| F274 | B01 | 配置 | `desktop/packages/document/tool-office/src/edit-xlsx.ts` | `maxWorkbookBytes` | 工作簿上限 32 MiB，测临界和拒绝写回 | 办公读取与大小限制 | 迁移至 tool-document 对应处理器 → `packages/document/tool-document/src/edit-xlsx.ts` | 定位 · 测试边界字节、超限及损坏文件 |
| F275 | B01 | 配置 | `desktop/packages/document/tool-office/src/read-large.ts` | `maxBytes` | 大文件读取上限 32 MiB，测声明与实际不符 | 办公读取与大小限制 | 迁移至 tool-document 对应处理器 → `packages/document/tool-document/src/read-large.ts` | 定位 · 测试边界字节、超限及损坏文件 |
| F276 | B01 | 新增 | `desktop/packages/document/tool-office/src/read-large.ts` | `office_pdf_read` | PDF 读取工具，查文本、损坏和超限 | 办公读取与大小限制 | 迁移至 tool-document 对应处理器 → `packages/document/tool-document/src/read-large.ts` | 定位 · 测试边界字节、超限及损坏文件 |
| F277 | D01 | 修改 | `desktop/packages/sandbox/sandbox-windows-acl/src/acl.ts` | `grantWrite` | 授权后只在允许位置写入，测试普通账号 | 写权限与凭证控制 | 保留授权、撤销及异常清理 | 定位 · 检查授权前后与失败后的写入结果 |
| F278 | D01 | 修改 | `desktop/packages/sandbox/sandbox-windows-acl/src/acl.ts` | `revokeWrite` | 撤销后禁止续写，核对取消与进程退出 | 写权限与凭证控制 | 保留授权、撤销及异常清理 | 定位 · 检查授权前后与失败后的写入结果 |
| F279 | D02 | 修改 | `desktop/apps/desktop/src/enterprise-market/startup.ts` | `disabledMarketEnvironment` | 无配置、凭据缺失、配置错误分别查市场不可用及错误分类 | 企业市场启动与同步 | 迁移策略刷新和离线分支 | 定位 · 模拟断网、策略更新及恢复 |

## 网页和办公服务参数

| 明细 | 台账 | 动作 | 源码路径 | 定位或声明值 | 行为和复验 | 实现方式 | 升级继承方式 | 自动化验证方式 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F280 | W06 | 配置 | `web/zhixun/src/skills/catalog.mjs` | `pageSize` | 个人技能每页 20，测跨页和集团技能合并 | 个人数据加载策略 | 保留分页或超时边界 | 定位 · 模拟空页、慢响应及重试 |
| F281 | W06 | 配置 | `web/zhixun/src/settings/personal-memory.mjs` | `personalMemory` | 个人记忆超时默认 30000 毫秒，测取消和重试 | 个人数据加载策略 | 保留分页或超时边界 | 定位 · 模拟空页、慢响应及重试 |
| F282 | U06 | 配置 | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_EDITOR_ORIGIN` | 开发监听要求编辑器与主站来源齐全，缺项报错 | 服务端办公环境参数 | 映射来源、配置和租户范围 | 定位 · 检查缺参及跨来源拒绝 |
| F283 | U06 | 配置 | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_WORKSPACE_ID` | 开发工作区缺省 default，测隔离 | 服务端办公环境参数 | 映射来源、配置和租户范围 | 定位 · 检查缺参及跨来源拒绝 |
| F284 | U06 | 配置 | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_WEB_CONFIG` | 可选配置映射文档和实例，引用未知主体应终止 | 服务端办公环境参数 | 映射来源、配置和租户范围 | 定位 · 检查缺参及跨来源拒绝 |
| F285 | C02 C01 A10 | 关闭 | `desktop/apps/desktop-host/src/managed-settings.ts` | `models/initializeDefaultModel` | 拒绝新模型默认值写入，保留 F083 旧入口限制 | RC2 · 宿主调用拦截 | 按方法名追踪新旧调用方 | 配置 · 绕过界面调用并核对状态未被越权改写 (`desktop/apps/desktop-host/tests/managed-settings.spec.ts`) |
| F286 | C01 A10 | 屏蔽 | `desktop/packages/boot/config-editor/src/index.ts` | `context.managed ? []` | 受管配置编辑器忽略个人主目录补丁，允许保存白名单偏好 | RC2 · 受管配置来源过滤 | 继续排除个人覆盖 | 定位 · 注入冲突的个人配置并读取生效值 |
| F287 | D03 | 校验 | `desktop/apps/desktop/scripts/pilot-candidate.ts` | `verifiedBytes` | 试点输入与锁定摘要不符时拒绝组装 | RC2 · 包内容摘要校验 | 锁定实际包及摘要 | 定位 · 改写一个字节并断言拒绝 (`desktop/apps/desktop/tests/pilot-candidate.spec.ts`) |
| F288 | T02 A08 | 校验 | `desktop/packages/client/tsdown.client.ts` | `dsh-client-bundle-externals` | 只允许已声明模块或实际生成的分块。源码预览的中间 CSS 留给外层打包检查 | RC2 · 打包外部依赖核查 | 重算允许模块与分块 | 定位 · 注入未声明引用应失败 |
| F289 | A11 | 屏蔽 | `desktop/packages/client/ui-action-cards/src/client/SettingsRow.tsx` | `data-settings-description` | 仅在智询设置隐藏个性化推荐的常驻说明，复核开关、详情按钮和失败反馈 | RC2 · 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F290 | A11 | 屏蔽 | `desktop/packages/account/deepseek-chat-import/src/client/ImportSessions.tsx` | `data-settings-description` | 智询不显示旧产品的导入说明，保留 DeepSeek 来源、导入按钮和错误反馈 | RC2 · 试点样式选择器 | 跟踪新版 DOM 标记，缩小隐藏范围 | 定位 · 断言提示可见性，保留值、错误和授权 |
| F291 | B01 D03 | 装配 | `desktop/apps/desktop/scripts/electron-builder-config.mjs` | `frozen-development` | Windows 未签名集成与冻结预览均携带办公读取、局部修改和 PDF.js，标准清单不自动加入，按实际交付文件复测 | RC2 · 冻结包组装与校验 | 按目标重建资源和依赖清单 | 定位 · 比较标准、集成及冻结解包内容 |
| F292 | B02 D03 | 装配 | `desktop/apps/desktop/scripts/electron-builder-config.mjs` | `prepareOfficeFonts` | 两种未签名预览按相同条件核验可选本地字体。核对授权文件、缺包和损坏，不能安装到系统 | RC2 · 冻结包组装与校验 | 按目标重建资源和依赖清单 | 定位 · 比较标准、集成及冻结解包内容 |
| F293 | D03 | 装配 | `desktop/apps/desktop/scripts/pilot-candidate.ts` | `originalPeers` | 仅重写已核准摘要的候选副本和内嵌归档。保留来源与原依赖，按 RC2 和 React 19.3.1 绑定。用成品运行时锁文件核对 peer 依赖。 | RC2 · 冻结包组装与校验 | 按目标重建资源和依赖清单 | 定位 · 比较标准、集成及冻结解包内容 (`desktop/apps/desktop/tests/pilot-candidate.spec.ts`) |
| F298 | D03 | 开发 | `desktop/apps/desktop/scripts/package-target.ts` | `--research` | 仅 Windows x64 的 --pilot --dir 接受研发标志。安装包和签名发布拒绝 | RC2 · 隔离研发包 | 仅向独立研发构建迁移，员工版保持准入 | 定位 · 核对研发与普通分支 (`desktop/apps/desktop/tests/package-target.spec.ts`) |
| F299 | A09 | 开发 | `desktop/apps/desktop/src/main.ts` | `dshResearchEdition` | 研发包只允许跳过，主进程拒绝保存员工 Key，市场无身份 | RC2 · 隔离研发包 | 仅向独立研发构建迁移，员工版保持准入 | 定位 · 核对研发与普通分支 (`desktop/apps/desktop/tests/welcome-renderer.client.spec.tsx`) |
| F300 | A09 | 开发 | `desktop/packages/client/ui-settings-account/src/client/index.ts` | `researchEdition` | 研发包左下显示研发版，点击打开设置，隐藏账号 KEY。普通版保持原流程 | RC2 · 隔离研发包 | 仅向独立研发构建迁移，员工版保持准入 | 定位 · 核对研发与普通分支 (`desktop/packages/client/ui-settings-account/tests/apply.client.spec.ts`) |
| F301 | C02 | 开发 | `desktop/apps/desktop/scripts/electron-builder-config.mjs` | `research.patch.yml` | 移除部署模型目录和默认模型，保留其他受管配置。仅研发包生效 | RC2 · 隔离研发包 | 仅向独立研发构建迁移，员工版保持准入 | 定位 · 核对研发与普通分支 (`desktop/apps/desktop/tests/research-model.node.test.mjs`) |
| F302 | A02 P15 | 开发 | `desktop/packages/client/ui-layout/src/client/stores.ts` | `zx-hr-profile` | 直达人力画像时收起主会话工作区，返回恢复原状态 | RC2 · 工作台面板集合 | 沿用稳定面板键，删除入口时同步移除 | 定位 · 直达、重进、宽窄窗口与返回 (`desktop/packages/client/ui-layout/tests/layout-store.client.spec.ts`) |
| F303 | D03 P15 | 开发 | `desktop/scripts/zhixun-workbench-manifest.mjs` | `DSH_DESKTOP_HR_ARCHIVE` | [分层对照与技能](portrait-037.zh.md) [0.1.39 双概览和九维](portrait-nine.zh.md) · 80ec4ff，复用 K198 头像，见 layered-check.mjs。 0.1.37 独立候选，预装开关不变。 [分层画像与固定快照](portrait-036.zh.md) 0.1.36 沿用单装入口，无开关变化。 [P15 组织网络与管理分析卡 0.1.32](portrait-032.zh.md) 沿用原归档入口，核对 12 份内置方法。 人力单装及综合开发预览均读取公共插件归档和锁定抽屉，正式清单不变 | RC2 · 独立开发清单 [P15 首次进入与等待页 0.1.35](portrait-035.zh.md) 沿用原预装入口，复验首次进入和重进。 | 抽屉 0.1.15，画像 0.1.35。沿用清单参数和 031 适配器。仅插件变化，底座和正式预装不变 | 定位 · 从实际候选包启动并核对抽屉 (`plugin/plugins/zx-hr-profile/scripts/desktop-test.mjs`) |
| F304 | D03 D04 | 修改 | `desktop/apps/desktop/scripts/pilot-delivery.ts` | `desktopPilotCandidateInstaller` | Windows 试点构建输出到目标持久 unsigned-artifacts，显式交付目录优先。快捷方式仍读取已验收程序 | RC2 · 构建和默认预览分开 | 升级保留 package-target.ts 调用及独立目录，验收后手动核对摘要再切换 | 定位 · 常规和单项候选不覆盖当前程序，拒绝相对路径 (`desktop/apps/desktop/tests/desktop-pilot.node.test.mjs`)  [九维画像打包](portrait-pack.zh.md) |
| F305 | D03 P15 | 开发 | `desktop/scripts/zhixun-development-preview.mjs` | `combinePreview` | P15 · F305 K197 K199 K200 K201 H089 H091 · 4beb885 / 73de534 · 综合洞察先判断用人结构和增编依据。试接产品线、排期及按交付结果增编的旧建议停用。 P15 · F305 K197 K199 K200 K201 · 1.0.71 · 5828f4e / b3a612c · 部门重点工作从长期方向追到近期事项、阶段目标及所需技能。 P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.70 · acf5f8e · 人力知识库按组织结构、人员配置、组织能力和运行情况试算。年龄标签不增加风险，缺勤数据不完整时显示缺失。 P15 · F305 K197 K199 K200 H089 H091 · 1.0.69 · 5b105cf · 员工五因素模拟自评与他人反馈分列，按共同交付和人才培养实绩讨论授权。 P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.68 · aa22f97 · 三卡直达全宽洞察。运行卡四项数据可进入工时详情。职级调整按人员配置评价。 P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.66 · fdd8999 · 人员配置接收专业职级，组织能力区分自评与评定，运行情况分开展示当日出勤和已核月份负荷。 P15 · F305 K197 K200 · 1.0.65 · 2da0d57 · 从同岗登记、现岗履职和历年绩效判断内部人选、培养方向与跨部门调配条件。 P15 · F305 K197 K200 · 1.0.64 · e84f0f9 · 组织洞察按管理层级分析人员结构、持续压力和交付情况，分开说明判断及建议。 P15 · F305 K197 K200 · 1.0.63 · 42b6145 · 智询洞察复用本机智询标识，图下的标题与整段分析垂直居中。 P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.62 · 39457b1 · 人力知识库的知识管理支持按标签配置部门和岗位。选择部门定位、核对岗位与人员、试算确认，原标签维护在标签规则中。 历史记录 · P15 · F305 K197 K199 K200 H089 H091 · 1.0.62-rc.1 · c2343c0 · 部门组织结构分析从信息栏和洞察详情进入。智询结论放在各卡片下方，正常项也说明依据。 P15 · F305 K197 K199 K200 K201 H089 H091 · 1.0.60 · 2a3f847 · 人力知识库沿用原 AI 分析引擎，首页点击后直接显示标签总览。数据源管理更名为语料管理。 历史记录 · P15 · F305 K197 K199 K200 H089 H091 · 1.0.59 · ac2bce6 · 人力画像欢迎页的组织选择区默认展示组织结构图，仍可切换左侧导航并搜索单位和部门。 历史记录 · P15 · F305 K197 K199 K200 H089 H091 · 1.0.58 · e5663a0 · 飞创、飞泰、研究中心和行政服务公司的花名册与员工页头共用男女两款默认头像。集团本部仍按页读取照片。 历史记录 · P15 · F305 K197 K199 K200 H089 H091 · 1.0.57 · beaec5a · 员工花名册沿用工作台主题与原表格，姓名可点开查看。左侧按集团、单位、部门浏览，移除搜索和筛选项。源码升级不再拦截已验收的桌面预览。 历史记录 · P15 · F305 K197 K199 K200 H089 H091 · 1.0.55 · be8564a · Windows 综合预览与独立入口共用共享插件 data/engine。默认启动核对数据库文件、源码、预装清单、包内版本及客户端与服务端摘要。 历史记录 · P15 · 1.0.53 · 57249d6 · Windows RC2 综合预览预装人力画像 1.0.53。 历史记录 · P15 · 1.0.49 · 1b33d82 · Windows RC2 综合包沿用离线输入锁定。 历史记录 · P15 · 1.0.47 · 4e77fe7 · Windows RC2 · 开发预览复用既有综合打包和签收流程。 历史记录 · P15 · 1.0.45 · 88e14b9 · 固定 1.0.45 光影版归档与客户端摘要。 历史记录 · P15 · 1.0.44 · 36e33c4 · scripts/zhixun-hr-preview.json 固定单个 1.0.44 标准包、前后端摘要、18 个标题和 21 份技能。 历史记录 · 1.0.41 · 7651e3a · scripts/zhixun-hr-preview.json 固定 1.0.41 两包，16 项名称改验组织结构图、左侧导航与集团标题。 历史记录 · 1.0.40 · 92859db · scripts/zhixun-hr-preview.json 固定 1.0.40 两包，装配检查从 12 个标题扩至 16 个。 K201 · 5353f83 · F305 通过 scripts/zhixun-hr-preview.json 固定 1.0.39-portraits.5，复验 14 部门。 1.0.38 · 302aef8 · scripts/zhixun-hr-preview.json 改核两个画像入口、智询洞察与九维。综合装配、默认发布清单和底座权限不变。 此前记录如下。 K201 · aa75450 · F305 保持综合装配方式，按 scripts/zhixun-hr-preview.json 校验插件摘要，检查 36 个默认标签。 K201 · 5057ff1 · 103fbe1 · F296 启动参数保持 --menu，分析引擎默认进入标签总览。 [原生画像会话](portrait-chat.zh.md) · 1.0.2-portraits.5 · a95926b · scripts/zhixun-hr-preview.json 固定无模式标签的基础与头像包。  离线候选由 --hr-local-data 显式装配并复核数据摘要。 从综合清单继承技能、代码知识及数图，装配同批办公、已登记抽屉和人力画像。根命令经 package-windows-preview.mjs 默认装配，拒绝过期办公、画像或缺少的技能，指定清单维持原路径 | RC2 · 公共插件 plugins/zx-hr-profile/src/OrgDashboard.tsx 与 focus-reading.ts 共用 org-reading.ts 的 diagnose。应用岗职级差额仅在任职评估通过后测算，review-evidence.ts 将单项投入留在工时分析，knowledge/notices.mjs 以专业评定指导培养。 RC2 · 1.0.71 · OrgDashboard.tsx、WorkPriorities.tsx 第三卡直达末节分组表。work-priorities.ts 按工作所需技能对照岗位记录，自评仅作验证线索。WorkPlanEditor.tsx 在知识管理按部门配置。 RC2 · 1.0.70 · plugins/zx-hr-profile/src/knowledge/Standards.jsx、TrialResults.jsx 复用 config.mjs 和 notices.mjs 的部门试算。技能标准变动后按登记分档重算，不沿用旧的关联人数。 RC2 · EmployeePersonality.tsx 展示雷达、分组评价和主管观察。employee-personality.ts 按同轮行为解释分歧，下级和同事各至少三人。runtime/portrait_v2.py 的 v2_demo_factors 仅为获准单人读取 E44。 OrgDashboard.tsx 和 org-insights.css 提升运行数据区的点击层级。Standards.jsx 对齐试算状态。年度事项与当月验收分列。 RC2 · 1.0.66 · plugins/zx-hr-profile/src/OrgDashboard.tsx 运行卡去掉折线。ProfessionalReview.tsx、StructureReview.tsx、review-evidence.ts 与 knowledge/notices.mjs 计算提醒及试算。runtime/portrait_v2.py 仅在授权范围汇总，1.0.66 数据不全显示待核，1.0.68 显示横线及当日记录不全。 RC2 · 1.0.65 · plugins/zx-hr-profile/src/EmployeeDashboard.tsx 展示三卡、综合洞察、七维和汇报。employee-reading.ts 为追问复用同一判断。runtime/portrait_v2.py 区分现岗验收与原岗绩效。基本名册沿用独立编号，不拼接合成评价。 RC2 · 1.0.64 · department-decisions.ts 根据授权岗位汇总和职级标准试算符合容差与岗位下限的最少转级人数。StructureReview.tsx、org-reading.ts 和 focus-reading.ts 分别展示部门建议、跨指标判断及同口径追问。 RC2 · 1.0.63 · ProfileRibbon.tsx 和结构页 StructureReview.tsx 使用 InsightLogo.tsx 及 brand.png。structure-review.css 按整段内容居中，保留专业维度图标、返回与重新生成操作。 RC2 · 1.0.62 · AnalysisDemo.tsx 提供两个入口。src/knowledge 在本机读取部门岗位汇总，按标签推荐职级目标、专家要求和新入职比例。岗位 JD 在本机解析。 历史记录 · RC2 · 1.0.62-rc.1 · PortraitSession.tsx 与 StructureReview.tsx 复用 structure-review.ts 判断。portrait_v2.py 在授权部门内汇总岗位、在岗和专业职级。管理上限首档 30 人 2 名，之后每 15 人加 1 名。职级归组织结构。飞创 17 个部门的 O30 采用知识库目标，智能产品部初中高 50/30/20。取消双来源选择，浅底分层显示目标与实际。 RC2 · 1.0.60 · Home.tsx 直接进入 AnalysisDemo.tsx。SourceBrowser.tsx 保留字段语义与来源配置，集团用户可在语料管理内查询岗位与能力要求。 历史记录 · RC2 · 1.0.59 · OrganizationDesk.tsx 中 tree 初始为 false，首次按集团、单位和部门展示。手动切换只影响当前页。 历史记录 · RC2 · 1.0.58 · portrait_v2.py 按核准数据修订、主岗单位及 E11 登记值提供可选 defaultPortrait。PortraitSession.tsx 和 LocalRoster.tsx 复用 Illustration，不写入照片表。 历史记录 · RC2 · 1.0.57 · PortraitSession.tsx 的 RegisterV2 按授权组织路径定位人员，LocalRoster.tsx 按页取照片。bridge.mjs 与 portrait_v2.py 校验本机库，飞泰 jobSkills 按岗位编码取登记技能与要求的交集。preview-pilot.ts 调用 preview-hr.ts 的 verifyPreviewPeople 仅核对共享数据路径及两个非空文件，缺失时在重置前退出。 历史记录 · RC2 · preview.cmd · apps/desktop/scripts/preview-hr.ts · verifyPreviewPeople 在清空或启动前检查，异常退出并释放临时目录。 历史记录 · RC2 · scripts/zhixun-hr-preview.json 锁定 57249d6 的归档、前后端、28 个界面标识与 21 个技能文件。 历史记录 · RC2 · scripts/zhixun-hr-preview.json 锁定归档、28 个界面词与 21 项技能。 历史记录 · RC2 · scripts/zhixun-hr-preview.json 锁定归档与 21 个界面定位词。 历史记录 · RC2 · scripts/zhixun-hr-preview.json 保留 18 个入口及维度标题、21 份技能和原服务端摘要。 历史记录 · RC2 · package-windows-preview.mjs 校验组织四维、员工七维和综合预览输入。 历史记录 · RC2 · package-windows-preview.mjs 核对 21 份技能及内外摘要。 历史记录 · scripts/package-windows-preview.mjs 检查 21 份技能文件、归档和内部文件摘要。 Windows 综合预览 | F305 综合预览沿用 P15 独立装配，后续版本继承插件 4beb885。H089 和 H091 继续只读授权部门汇总。无新增开关、权限、接口或写入，原失败重试及会话释放不变。 F305 继承 5828f4e（插件 main b3a612c） 和 scripts/zhixun-hr-preview.json 的 84 项标记。工作台会话内按单位、部门和年度隔离，支持恢复原方案。无方案沿用交付记录。未增独立维度、宿主接口、权限或跨插件依赖，不写 DuckDB。 公共插件 main 290b546 及验收脚本 12ffb47 先行，scripts/zhixun-hr-preview.json 锁定 acf5f8e。F305 继承综合装配。H089 和 H091 的授权范围、失败重试、部门隔离和退出清除保持不变。无新接口、开关、依赖或写入。 公共插件 main 4ae4e29 先行，scripts/zhixun-hr-preview.json 固定 1.0.69。沿用只读请求，连接用后关闭。可选演示库缺失或摘要不符时保留原资料，真实名册不关联。 公共插件 main fe1f3d6 先行，scripts/zhixun-hr-preview.json 固定 1.0.68。scripts/package-windows-preview.mjs 拒绝旧的重复导航。权限、接口及离线数据不变。 公共插件先合入 main 6ce3962。后续综合版通过 scripts/zhixun-hr-preview.json 继承源码、归档和十项页面检查。F305 复用综合预装。H089 和 H091 复用画像查询和授权边界，新增可选 review、run.day，失败可重试，无新开关、外部服务或持久化。 共享插件 2da0d57 先合入 main 0aa0953，F305 经 scripts/zhixun-hr-preview.json 固定版本及摘要。数图无需安装。H089、H091 和宿主接口清单不变，仍为只读本机范围，无新增权限、模型调用或写回。 F305 继承共享插件 e84f0f9 和 scripts/zhixun-hr-preview.json。独立本地计算，无外送、人员审批或写库，缺失条件时不推算转级。宿主契约不变。 继承共享插件 42b6145 与 scripts/zhixun-hr-preview.json，F305 继续使用综合预览。数据与宿主契约不变。 继承共享插件、职级预设、H089 和 H091。核对 scripts/zhixun-hr-preview.json 与 DuckDB 职级目标。退出清空试算，数据库只读，缺项不补值。 历史记录 · 同步共享插件和 scripts/zhixun-hr-preview.json。F305 用该提交的隔离构建包。H089、H091 保留只读授权、释放和异常处理。Python 与 bridge.mjs 增加 ce7cb0ef 快照许可，保留旧摘要。缺部门汇总时保留原入口。 继承共享插件和 scripts/zhixun-hr-preview.json 的版本锁定，旧离线入口继续支持 #sources。标签会话沿用原模板，H089、H091 数据、权限和恢复流程不变。 历史记录 · 更新共享插件和 scripts/zhixun-hr-preview.json，核对综合包。H089、H091 的数据、权限和失败处理不变，员工花名册仍用左栏。 历史记录 · 先核对插件与 scripts/zhixun-hr-preview.json，后验收综合包。原照片权限、数据路径和启动条件不变。缺值不推断。 历史记录 · 版本与摘要由 package-windows-preview.mjs 在打包和验收时核对，启动不读取开发版本和清单。先升级共享插件与 scripts/zhixun-hr-preview.json，再切换已核对的本机库和综合包。保留原权限、标签与旧库回退点。 历史记录 · 先更新插件和 scripts/zhixun-hr-preview.json，再验收候选和菜单 1。保留本机库和标签，月报仅显式测试。 历史记录 · 先验插件和综合候选，再核对菜单 1 与签收。保留 1.0.49 回退包。 历史记录 · 独立验收、整机验证后签收，1.0.47 留作回退。 历史记录 · 候选验证后更新默认入口，保留 1.0.45 回退。 历史记录 · 沿用完整综合预览签收和回退流程，保留本机双库。 历史记录 · 继承 1.0.43 的单包校验，停用旧头像候选。独立验收后切换默认程序再签收。 历史记录 · 使用独立候选与原回滚包，保留 local-data。 历史记录 · 更新两包后验独立候选并核对默认程序再登记。 核对办公归档与配对摘要、八项实装版本及 Word 首页无对话框。正式清单不变 | 定位 · tests/department-decisions.test.mjs 和 tests/organization-review.test.mjs 验证职级与增编分开、异常优先及追问。scripts/check-structure.mjs 检查满编、中级下限、负荷和 20% 到 25% 的条件测算，拒绝试做及排期建议。 定位 · check-work.mjs、check-knowledge-entry.mjs 核对卡片定位、分组、技能筛选、修改回显、恢复及部门隔离。Windows RC2 integrated-5cYY0M 核实两种启动选项、候选及默认菜单 1 的 8 项预装和 1.0.71。智能产品部 5 个长期方向、13 项近期工作、4 项模型评测关联及恢复通过。SHA256 991772225a797ff182b2701aecaa5a7d94b6a5957cd53666629569e8f6030451。Web 与 Linux 生产待验。 定位 · tests/knowledge.test.mjs 与 scripts/check-knowledge-entry.mjs 验证年龄边界、调标重算、17 个部门、日月口径和恢复。309 项插件测试通过。候选和菜单 1 核验知识库、三维及员工入口，候选另验启动和办公。生产 Web 待验。 定位 · verify-personality.py、employee-insight.test.mjs、check-employee.mjs 验证 777 组合成测评、337 名册隔离、五档窗口、反馈分歧、汇报和换人。 Windows RC2 候选及默认菜单 1 均通过，68 个界面标记和 21 项技能文件已查。Web 与 Linux 生产待验。 1.0.69 · integrated-Hqd774 · SHA-256 7f6b3ea6cd94f3f1c011452d9ed32776d5e651692e5bf0c16558742d2b4b60f2 check-structure.mjs 实点四项，package-windows-preview.spec.ts 检查旧导航和归档。候选及菜单 1 复验画像、职级试算、技能与工时，候选另验文档和重启。生产 Web 待验。 定位 · organization-review.test.mjs、knowledge.test.mjs、check-structure.mjs 验证职级归属、当日空值与图表联动。独立窗口四档宽度和深浅主题，17 个部门。综合候选核对三卡、试算和能力，运行数据区被标题遮挡，1.0.66 不切默认。回归 98e7fee 在知识库试算切换人员配置后再验三档图。1.0.68 · aa22f97 继承修复，27987ec 独立窗口实点四个数据区与两条入口并核对返回。303 项通过。整机结果另记。生产 Web 待验。 employee-insight.test.mjs 和 check-employee.mjs 核对登记缺项、任职阶段、雷达、追问及换人。Windows 独立 Electron 五档宽度、1114 名员工和 63 个组织范围只读遍历、7 项入口测试通过。综合预览单独验收。Web 与 Linux 生产待验。 定位 · department-decisions.test.mjs 和 check-structure.mjs 区分达标、精确目标和未满足条件。Windows RC2 integrated-NbqkWD 验证启动两选项，综合候选与默认菜单 1 核实 8 项预装，智能产品部试算 11/5/4 和追问。SHA256 b1ded645e3714afa5ddc0665ce58ba20b42e324e6ec72f2c177488ad26f7b970。Web 与 Linux 生产待验。 定位 · check-structure.mjs 检查四张结构卡在四档窗口的中心偏差不超过 1 像素。Windows RC2 integrated-va1U1z 完整重启验证两种启动选项，候选与默认菜单 1 核实 8 项预装、组织与员工入口、四个洞察框，保留本地数据。程序 SHA256 4fd76e35c682570074ff72b34b8d589f61a589c3263a2f3b2bb674ce911af013。Web 及 Linux 生产待验。 定位 · knowledge.test.mjs 检查分档与缺口。check-knowledge-entry.mjs 检查切换模板、核对岗位、JD 解析、部门隔离和应用撤回。 历史记录 · 定位 · check-structure.mjs 验证双入口、单一目标、两种主题和四种宽度。Windows RC2 integrated-iAqfEH 与默认菜单 1 核对 8 项预装及智能产品部初中高 10/6/4 对 12/4/4。程序 SHA256 e460c1a49d7a89f35d6bec8decc8b4e6d878fbe4460dc7427741affe0b371039。Web 与 Linux 生产待验。 定位 · check-knowledge-entry.mjs 检查首页直达 36 个标签、五个模块、语料查询及返回。tag-demo-check.mjs 验证发布、任务和结果。 历史记录 · 定位 · workbench.test.mjs 与 check-local-book.mjs 在点击前核对结构图选中和全部单位，再验证左侧导航往返。 历史记录 · 定位 · organization-insights.test.mjs、check-local-book.mjs 和 package-windows-preview.spec.ts 覆盖 777 名员工、337 张本部照片与包内头像标识。 历史记录 · 定位 · preview-hr.spec.ts 核对开发版本漂移可启动、错误数据目录拒绝，package-windows-preview.spec.ts 核对入口版本，check-local-book.mjs 校验目录、本部照片与人员归属。集团 57 个部门、1,114 人，飞泰 8 个部门、165 人。 历史记录 · 定位 · preview-entry.spec.ts、preview-hr.spec.ts 和 package-windows-preview.spec.ts 验证旧库、版本及摘要偏差。飞创 435 人，智能产品部在册 22、在岗 21。 历史记录 · 定位 · package-windows-preview.spec.ts 五项和 integrated-ppN5Kk 核对八个插件、Word 首页、智询标识和 P05 禁装。 历史记录 · 定位 · package-windows-preview.spec.ts、integrated-FiyeL3 和菜单 1 验证 SHA-256。 历史记录 · 定位 · package-windows-preview.spec.ts 和 RC2 integrated-q6QIdV 菜单 1 核对 SHA-256。 历史记录 · 定位 · package-windows-preview.spec.ts 检查版本和摘要，成品核对单份原图与三个目标。 历史记录 · 定位 · package-windows-preview.spec.ts 拒绝旧包、摘要变化与缺项。 历史记录 · 定位 · 7651e3a · package-windows-preview.spec.ts 拒绝缺项与摘要变化。 历史记录 · 定位 · 92859db · node --test scripts/zhixun-alignment/tests/package-windows-preview.spec.ts 验缺项、标题和摘要失败。 定位 · c3f0c37 · HR_LAYOUT=leadership · scripts/portrait-electron.mjs，详见 P15 验收记录。 定位 · P15 F305 · 桌面快捷方式菜单 1 实测直达新版总览。Windows RC2 综合候选实测差旅和财务字段复用、四步创建、执行任务、生成两条组织洞察及回查依据。仅本机会话，未发布。 拒绝缺项和旧版办公，检查组合结果 (`desktop/scripts/zhixun-alignment/tests/development-preview.spec.ts`)。核对双概览、九维和 21 项摘要 (`desktop/scripts/zhixun-alignment/tests/package-windows-preview.spec.ts`) [九维画像打包](portrait-pack.zh.md) |
| F297 | D03 P05 | 退役 | `desktop/apps/desktop/scripts/pilot-preinstalled-plugins.ts` | `assertDesktopPackageAllowed` | 已移除 adaptMnemonPrompt 补序逻辑。标准和自定义清单均拒绝 dsh-mnemon 主包及同前缀配套包 | RC2 · 退役，保留历史依据 | 不再安装，不迁移插件配置或删除用户数据 | 定位 · 旧清单、改名包和传递依赖均须拒绝 (`desktop/apps/desktop/tests/pilot-candidate.spec.ts`) |
| F294 | U04 | 保护 | `desktop/apps/desktop/scripts/pilot-cleanup.ts` | `markerIdentity` | 仅回收本次办公构建目录。标记文件身份、时间、长度或不超过 1 MiB 的内容发生变化时保留，覆盖等长替换。 | RC2 · 产物清理保护 | 迁移保留和占用判断 | 定位 · 用临时目录检查占用、保留和可删样本 (`desktop/apps/desktop/tests/pilot-cleanup.spec.ts`) |
