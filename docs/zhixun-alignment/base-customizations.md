# Base customizations

English | [中文](base-customizations.zh.md)

Historical evidence remains here. The [Desktop 0.3.0-rc.2 migration](desktop-rc2.md) records the new scope, checks and outstanding acceptance.

[Index](README.md) · [Ledger](customization-ledger.yaml) · [Plugin capabilities](plugin-capabilities.md) · [Host interfaces](host-interfaces.md) · [Versions](versions.md) · [Maintenance](maintenance.md)

Look up the current desktop base and supporting services by action. Rows describe 0.2.2-rc.5 behavior. An isolated checkout targets 0.3.0-rc.2. Web tracks release-0.0.1 separately. Each row covers a setting, condition or behavior. Configure selects a value, disable stops a component, service or action, hide or block limits an entry, modify changes a flow, add introduces a capability and replace delegates to Zhixun. Check upstream before inferring original defaults.

The pilot overlay expands by ID. A true disabled flag excludes that component. For UI entries check backend admission separately in F070 through F086. [deployment] records field presence only. [product] and [titles] refer to identity and title instructions in source. Verify overrides in actual artifacts. For F174 through F178 verify both scene matching and skill access.

Follow detail IDs to parent IDs for requirements, versions and checks. Paths start with ledger repository aliases. Search for the locator in source. The last column includes required checks. See the [verification log](verification.md) for results.

## Pilot components

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F001 | C01 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-standard.disabled=false` | Keep Standard active and verify it at startup |
| F002 | C01 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-minimal.disabled=true` | Disable Minimal and reopen old sessions |
| F003 | C01 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-ptc.disabled=true` | Disable PTC and check switching |
| F004 | C01 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `preset-cordis.disabled=true` | Disable the Cordis preset and check creation |
| F005 | C01 C03 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `harness-dev-context.disabled=true` | Omit developer context and inspect prompt sources |
| F295 | C01 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `remote-config.disabled=true` | Override the Host default on RC2 pilot Desktop to stop startup fetch, retry and refresh. Verify service absence and connections on cold start and restart with cache. |
| F006 | C01 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `product-analytics.disabled=true` | Disable product analytics and inspect launch events |
| F007 | C01 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `desktop-product-telemetry.disabled=true` | Disable desktop telemetry and inspect requests |
| F008 | C01 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-telemetry-otel.disabled=true` | Disable session OTEL and check exports |
| F009 | C01 A11 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-session-log.disabled=true` | Omit log settings and check logging separately |
| F010 | C01 D03 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `plugin-manager.disabled=true` | Disable native manager and verify managed loading |
| F011 | C01 C03 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `tool-plugin-manager.disabled=true` | Remove the management tool from model discovery |
| F012 | C01 D02 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `plugin-market.disabled=true` | Disable the native market and test enterprise access separately |
| F013 | A02 C01 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-plugin-market.disabled=true` | Omit the native market UI from the sidebar |
| F014 | A02 C01 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-plugin-manager.disabled=true` | Omit plugin manager UI and inspect menus |
| F015 | A02 C01 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `entry-customization.disabled=false` | Retain the entry component under fixed layout |
| F016 | A08 C01 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-sidebar-browser.disabled=true` | Omit sidebar browser and test preview and bridge separately |
| F017 | A11 C02 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-models.disabled=true` | Omit model settings and check model selection |
| F018 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-model-selection.disabled=false` | Keep model selection and inspect the next call |
| F019 | C01 A03 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-agent-preset.disabled=true` | Omit preset picker and test enforcement separately |
| F020 | C01 A03 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-plan.disabled=true` | Omit plan UI. Verify execution separately |
| F021 | A11 C01 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-plugins.disabled=true` | Omit plugin settings and inspect navigation |
| F022 | A11 C01 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-plugin-inventory.disabled=true` | Omit plugin inventory settings and check enterprise catalog |
| F023 | A11 C01 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-shell.disabled=true` | Omit shell settings and test execution rights |
| F024 | A11 C01 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-agent-loop.disabled=true` | Hide agent loop settings and check policy |
| F025 | A11 C01 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-subagent.disabled=true` | Hide subagent settings and check delegation |
| F026 | A11 C01 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-web-search.disabled=true` | Hide Web search settings and inspect network access |

## Development model catalog and protocol

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F027 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.displayName=MiMo Token Plan` | Check development provider, capability and authorization |
| F028 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.api=openai-completions` | Check development provider, capability and authorization |
| F029 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.baseURL=[deployment]` | Check deployment injection and missing values. Omit addresses and credentials |
| F030 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.apiKeyEnv=[deployment]` | Check deployment injection and missing values. Omit addresses and credentials |
| F031 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.listModelsWithoutKey=true` | Allow listing without a key and test invocation separately |
| F032 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.compat.thinkingFormat=deepseek` | Check development provider, capability and authorization |
| F033 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.compat.requiresReasoningContentOnAssistantMessages=true` | Check development provider, capability and authorization |
| F034 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-pro].id=mimo-v2.6-pro` | Check development provider, capability and authorization |
| F035 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-pro].name=MiMo-V2.6-Pro` | Check development provider, capability and authorization |
| F036 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-pro].input=text, image` | Check development provider, capability and authorization |
| F037 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-flash].id=mimo-v2.6-flash` | Check development provider, capability and authorization |
| F038 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-flash].name=MiMo-V2.6-Flash` | Check development provider, capability and authorization |
| F039 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.mimo-token-plan.models[mimo-v2.6-flash].input=text, image` | Check development provider, capability and authorization |
| F040 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.displayName=企业模型` | Check development provider, capability and authorization |
| F041 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.api=openai-completions` | Check development provider, capability and authorization |
| F042 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.baseURL=[deployment]` | Check deployment injection and missing values. Omit addresses and credentials |
| F043 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.apiKeyEnv=[deployment]` | Check deployment injection and missing values. Omit addresses and credentials |
| F044 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.listModelsWithoutKey=true` | Allow listing without a key and test invocation separately |
| F045 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[dsv4].id=dsv4` | Check development provider, capability and authorization |
| F046 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[dsv4].name=dsv4` | Check development provider, capability and authorization |
| F047 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen3.8-27b].id=qwen3.8-27b` | Check development provider, capability and authorization |
| F048 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen3.8-27b].name=qwen3.8-27b` | Check development provider, capability and authorization |
| F049 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen35-9b].id=qwen35-9b` | Check development provider, capability and authorization |
| F050 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `llm-pi-ai.config.providers.dce-litellm.models[qwen35-9b].name=qwen35-9b` | Check development provider, capability and authorization |

## Defaults and managed options

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F051 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.provider=mimo-token-plan` | Check default, managed scope and restart |
| F052 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.model=mimo-v2.6-flash` | Check default, managed scope and restart |
| F053 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.managedPreferenceFile=selected-model.json` | Check default, managed scope and restart |
| F054 | C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-default-model.config.managedProviders=dce-litellm` | Check default, managed scope and restart |
| F055 | C01 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-preset-registry.config.default=standard` | Verify fixed Standard mode on old and new chats |
| F056 | C01 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `agent-preset-registry.config.fixed=true` | Verify fixed Standard mode on old and new chats |
| F057 | C03 A01 | Replace | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `system-prompt.config.productName=智询 (DCE SUPER HARNESS)` | Check the product name and identity answers |
| F058 | C03 A01 | Replace | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `system-prompt.config.harnessIdentity=[product]` | Check the product name and identity answers |
| F059 | A06 C03 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.targetWords=5` | Check title generation, limits and fallback |
| F060 | A06 C03 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.targetCjkCharacters=10` | Check title generation, limits and fallback |
| F061 | A06 C03 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.maxInputBytes=4096` | Check title generation, limits and fallback |
| F062 | A06 C03 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.maxOutputTokens=4096` | Check title generation, limits and fallback |
| F063 | A06 C03 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.timeoutMs=60000` | Check title generation, limits and fallback |
| F064 | A06 C03 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-title-llm.config.guidance=[titles]` | Check title generation, limits and fallback |
| F065 | A05 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `workspace-controller.config.defaultWorkspaceParentName=DCE-SUPER-HARNESS` | Check new and legacy directories without duplication |
| F066 | A05 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `workspace-controller.config.legacyDefaultWorkspaceParentNames=deepseek-harness, DCE SUPER HARNESS` | Check new and legacy directories without duplication |
| F067 | C01 | Disable | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `session-log-deepseek.config.enabled=false` | Disable this log provider and check local persistence separately |
| F068 | A11 C02 | Hide or block | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-models.config.credentialOnboarding=false` | Suppress native onboarding. Verify employee key entry separately |
| F069 | A11 C02 | Configure | `desktop/apps/desktop/resources/desktop-pilot.patch.yml` | `ui-settings-models.config.managedSelection=true` | Page is disabled. Verify catalog independently of this setting |

## Personal settings allowlist

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F070 | A11 C01 | Configure | `desktop/apps/desktop-host/src/managed-settings.ts` | `locale` | Allow personal writes. Test valid edits and check visibility separately |
| F071 | D01 C01 | Configure | `desktop/apps/desktop-host/src/managed-settings.ts` | `permission` | Allow personal writes. Test valid edits and check visibility separately |
| F072 | A03 C01 | Configure | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-chat` | Allow personal writes. Test valid edits and check visibility separately |
| F073 | A04 C01 | Configure | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-conversation` | Allow personal writes. Test valid edits and check visibility separately |
| F074 | A11 C01 | Configure | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-settings` | Allow personal writes. Test valid edits and check visibility separately |
| F075 | A11 C01 | Configure | `desktop/apps/desktop-host/src/managed-settings.ts` | `ui-theme` | Allow personal writes. Test valid edits and check visibility separately |
| F076 | P02 C01 | Configure | `desktop/apps/desktop-host/src/managed-settings.ts` | `better-sidebar` | Allow personal writes. Test valid edits and check visibility separately |
| F077 | P03 C01 | Configure | `desktop/apps/desktop-host/src/managed-settings.ts` | `dsh-context` | Allow personal writes. Test valid edits and check visibility separately |

## Host rejection rules

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F078 | C01 A11 | Modify | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/update` | Require an allowed namespace. Reject missing or unlisted values |
| F079 | C01 A11 | Modify | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/replace` | Require an allowed namespace. Reject missing or unlisted values |
| F080 | C01 A11 | Modify | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/mutate` | Require an allowed namespace. Reject missing or unlisted values |
| F081 | A11 C01 | Disable | `desktop/apps/desktop-host/src/managed-settings.ts` | `settings/openSettingsDocument` | Managed host rejects this remote action. Check managed-by-organization |
| F082 | C02 C01 | Disable | `desktop/apps/desktop-host/src/managed-settings.ts` | `session/selectModel` | Managed host rejects this remote action. Check managed-by-organization |
| F083 | C02 C01 | Disable | `desktop/apps/desktop-host/src/managed-settings.ts` | `session/initializeDefaultModel` | Managed host rejects this remote action. Check managed-by-organization |
| F084 | A11 C01 | Disable | `desktop/apps/desktop-host/src/managed-settings.ts` | `agentPresets/select` | Managed host rejects this remote action. Check managed-by-organization |
| F085 | D03 C01 | Disable | `desktop/apps/desktop-host/src/managed-settings.ts` | `pluginManager/` | Managed host rejects this remote prefix. Check managed-by-organization |
| F086 | D03 C01 | Disable | `desktop/apps/desktop-host/src/managed-settings.ts` | `pluginMarket/` | Managed host rejects this remote prefix. Check managed-by-organization |

## Startup, directories and assembly

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F087 | D04 A01 | Configure | `desktop/apps/desktop/src/desktop-pilot.ts` | `dshDesktopPilot` | Require a true manifest flag and valid identity |
| F088 | D04 | Configure | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_DESKTOP_RELEASE_PREVIEW` | Use preview storage at 1 and clear the flag |
| F089 | D04 | Configure | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_DESKTOP_PREVIEW_ROOT` | Reject missing preview root and validate real path and drive |
| F090 | D04 A09 | Modify | `desktop/apps/desktop/src/desktop-pilot.ts` | `dshDesktopReleasePreviewData` | Verify temporary executable and ownership for preview access only |
| F091 | D04 | Modify | `desktop/apps/desktop/src/desktop-pilot.ts` | `desktopPilotDataPaths` | Check data, session, temp, log and crash roots on restart |
| F092 | C01 D04 | Configure | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_HOME` | Check pilot home isolation |
| F093 | B03 C03 | Configure | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_SKILLS_DIR` | Check isolated offline skills |
| F094 | A05 D01 | Configure | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_WORKSPACE_DIR` | Check pilot workspace location |
| F095 | D01 | Configure | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_NO_C_WORK` | Set to 1 and test workspace and sandbox drive restrictions |
| F096 | B02 | Configure | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_ZHIXUN_USER_FONTS` | Preserve only valid original user font paths |
| F097 | D01 | Configure | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_PERMISSION_MODE` | Use workspace-write and test out-of-scope writes |
| F098 | C01 | Disable | `desktop/apps/desktop/src/desktop-pilot.ts` | `DSH_TELEMETRY_DISABLED` | Force 1 and check the Host environment. Verify the independent F295 poller and other traffic separately. |
| F099 | C01 D03 | Configure | `desktop/apps/desktop/src/main.ts` | `DSH_DESKTOP_PROFILE_OVERLAY` | Check actual bundled overlay for pilot launches |
| F100 | D03 C01 | Modify | `desktop/apps/desktop-host/src/index.ts` | `bundledPlugins` | Require nonempty bundled plugins with overlay |
| F101 | D03 | Disable | `desktop/apps/desktop-host/src/index.ts` | `packageManager` | Skip this package manager on managed launch and test enterprise installs |
| F102 | C01 A10 | Add | `desktop/apps/desktop-host/src/index.ts` | `installManagedSettings` | Check managed guard, personal prompt and model restore order |
| F103 | B03 C03 | Configure | `desktop/apps/desktop-host/src/index.ts` | `DSH_ZHIXUN_SKILL_LIBRARY` | Set to 1 with overlay and inspect skill origin |
| F104 | B03 | Disable | `desktop/packages/bundle/web-app/cordis.patch.yml` | `skill-office` | Disable native Office row with Zhixun skills and check replacement |
| F105 | B03 | Disable | `desktop/packages/bundle/web-app/presets/standard.patch.yml` | `skill-filesystem` | Disable Standard filesystem skill row and check duplicates |
| F106 | B01 | Configure | `desktop/apps/desktop/src/main.ts` | `DSH_OFFICE_ENGINE` | Set to 1 in packaged pilot. Check embedded launch and errors |
| F107 | B02 | Configure | `desktop/apps/desktop/src/main.ts` | `DSH_OFFICE_FONT_DIR` | Require packaged pilot and license. Check fallback |
| F108 | D02 | Configure | `desktop/apps/desktop/src/main.ts` | `ZHIXUN_MARKET_POLICY_FILE` | Pass policy path or empty value and test admission |
| F109 | D02 | Configure | `desktop/apps/desktop/src/main.ts` | `ZHIXUN_MARKET_RUNTIME_SESSION` | Pass runtime session or empty value and test expiry |
| F110 | C02 B03 | Replace | `desktop/apps/desktop/scripts/basic-office-overlay.mjs` | `basicOfficeOverlay` | Basic Office keeps only dce-litellm. Verify selected or first model and reject invalid gateways |
| F111 | D02 D04 | Configure | `desktop/apps/desktop/scripts/desktop-package-environment.mjs` | `DSH_DESKTOP_ENTERPRISE_UPDATE` | Check enterprise update packaging at 1 and verify policy |

## Application menus and setting styles

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F112 | A02 D04 | Hide or block | `desktop/apps/desktop/src/main.ts` | `checkUpdatesMenu` | Pilot application menu omits manual update check. Check shortcuts separately |
| F113 | A02 D04 | Hide or block | `desktop/apps/desktop/src/main.ts` | `cliCommandMenu` | Pilot application menu omits CLI management. Check shortcuts separately |
| F114 | A02 D04 | Hide or block | `desktop/apps/desktop/src/main.ts` | `reloadPageMenu` | Pilot application menu omits development reload. Check shortcuts separately |
| F115 | A02 D04 | Hide or block | `desktop/apps/desktop/src/main.ts` | `restartAppHostMenu` | Pilot application menu omits development restart. Check shortcuts separately |
| F116 | A02 D04 | Hide or block | `desktop/apps/desktop/src/main.ts` | `toggleDevToolsMenu` | Pilot application menu omits developer tools menu. Check shortcuts separately |
| F117 | A02 D04 | Hide or block | `desktop/apps/desktop/src/main.ts` | `hideCommands` | Pilot application menu omits hide commands. Check shortcuts separately |
| F118 | A11 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `data-settings-description` | Hide settings descriptions in pilot. Preserve values, errors and authorization |
| F119 | A11 P02 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_intro` | Hide sidebar intro in pilot. Preserve values, errors and authorization |
| F120 | A11 P02 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_versionBadge` | Hide sidebar version badge in pilot. Preserve values, errors and authorization |
| F121 | A11 P02 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_desc` | Hide sidebar descriptions in pilot. Preserve values, errors and authorization |
| F122 | A11 P02 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_groupHint` | Hide sidebar group hint in pilot. Preserve values, errors and authorization |
| F123 | A11 P02 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_cardDesc` | Hide sidebar card description in pilot. Preserve values, errors and authorization |
| F124 | A11 P02 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_orderDesc` | Hide sidebar order hint in pilot. Preserve values, errors and authorization |
| F125 | A11 P02 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_description_` | Hide sidebar dialog paragraph in pilot. Preserve values, errors and authorization |
| F126 | A11 P02 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_commitModelDesc` | Hide commit model description in pilot. Preserve values, errors and authorization |
| F127 | A11 P04 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `dssm-cat-note` | Hide skill category note in pilot. Preserve values, errors and authorization |
| F128 | A11 P04 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `dssm-help` | Hide skill form help in pilot. Preserve values, errors and authorization |
| F129 | A11 P02 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_cssTextArea` | Hide sidebar CSS placeholder in pilot. Preserve values, errors and authorization |
| F130 | A11 P02 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_patternsAdd` | Hide pattern placeholder in pilot. Preserve values, errors and authorization |
| F131 | A11 P02 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `_typedInput` | Hide typed input placeholder in pilot. Preserve values, errors and authorization |
| F132 | A11 P04 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/SettingsRoot.module.css` | `dssm-field` | Hide skill field placeholder in pilot. Preserve values, errors and authorization |

## Identity, settings and windows

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F133 | A02 D04 | Modify | `desktop/apps/desktop/src/main.ts` | `windowsDevToolsShortcuts` | Windows retains a hidden F12 accelerator. Test it on device |
| F134 | A02 D04 | Disable | `desktop/apps/desktop/src/main.ts` | `setAsDefaultProtocolClient` | Pilot skips this protocol registration. Inspect existing handlers |
| F135 | D04 | Hide or block | `desktop/apps/desktop/src/main.ts` | `disablePlugins` | Pilot omits this recovery action. Check other recovery paths |
| F136 | A01 | Replace | `desktop/apps/desktop/src/main.ts` | `employeeAboutMessages` | Replace About content and inspect disclosed details |
| F137 | A01 | Replace | `desktop/apps/desktop/src/main.ts` | `/mark.gif` | Check pilot mark and icon loading |
| F138 | A01 | Replace | `desktop/apps/desktop/src/web-document.ts` | `dsh-desktop-pilot-version` | Inject version meta and verify branding and conditional UI |
| F139 | A01 A09 | Modify | `desktop/apps/desktop/src/main.ts` | `workspaceAdmission` | Verify all three admission states separately |
| F140 | A09 | Add | `desktop/apps/desktop/src/main.ts` | `EMPLOYEE_KEY_ARGUMENT` | Limit employee bridge to pilot preload and check untrusted windows |
| F141 | A09 | Modify | `desktop/packages/client/ui-settings-account/src/client/EmployeeKeySection.tsx` | `EmployeeKey` | Check credential change, errors and sign-in without stale permissions |
| F142 | A10 | Add | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `my-zhixun` | Register personal settings and test account and offline conflicts |
| F143 | A11 | Hide or block | `desktop/packages/client/locale/src/client/index.ts` | `dsh-desktop-pilot-version` | Skip language row and verify stored locale |
| F144 | A11 | Replace | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `displayVersion` | Show injected pilot version and check fallback |
| F145 | A11 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `channelBridge` | Skip channel row and verify update policy separately |
| F146 | A11 | Hide or block | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `documentController` | Skip settings document action and verify remote rejection |

## Entry points, sidebar and sessions

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F147 | A11 | Modify | `desktop/packages/client/ui-settings-general/src/client/index.ts` | `developerTools` | Check coding view preference independently of preset lock |
| F148 | A02 | Configure | `desktop/packages/client/ui-entry-customization/src/client/index.ts` | `fixedSidebarLayout` | Use fixed pilot layout and compare ordinary host |
| F149 | A02 | Hide or block | `desktop/packages/client/ui-entry-customization/src/client/EntryMenuContent.tsx` | `browsable` | Hide plugin discovery in fixed layout and verify enterprise market |
| F150 | A02 | Hide or block | `desktop/packages/client/ui-entry-customization/src/client/EntryMenuContent.tsx` | `createPlugin` | Hide plugin creation and check drafts |
| F151 | A02 | Hide or block | `desktop/packages/client/ui-entry-customization/src/client/EntryMenuContent.tsx` | `canPin` | Hide pin actions and inspect overflow |
| F152 | A02 | Hide or block | `desktop/packages/client/ui-entry-customization/src/client/index.ts` | `conversation.session.header.views.actions` | Skip conversation customization slot in pilot |
| F153 | A02 | Hide or block | `desktop/packages/client/ui-entry-customization/src/client/index.ts` | `sidebar.right.tab.guide.actions` | Skip right guide action and check panel access |
| F154 | A02 A05 | Modify | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `isPinned` | Verify fixed market, skill aliases and schedules with missing plugins |
| F155 | A02 | Modify | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `launchers.sort` | Sort schedules last when actions exist |
| F156 | A02 | Hide or block | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `canUnpin` | Disable unpin and check persistence |
| F157 | A02 | Hide or block | `desktop/packages/client/ui-sidebar/src/client/SidebarRoot.tsx` | `launchers.length` | Show overflow only for remaining entries in pilot |
| F158 | A05 | Modify | `desktop/packages/client/ui-workspace/src/client/settings/startup-session.ts` | `defaultStartupSession` | Check welcome versus last-session default and saved preference |
| F159 | A05 A06 | Add | `desktop/packages/client/ui-workspace/src/client/index.ts` | `requestSessionDelete` | Expose pilot delete request and test repeated clicks |
| F160 | A05 A06 | Add | `desktop/packages/client/ui-workspace/src/client/index.ts` | `workspace.session-delete` | Register pilot confirmation and check cancellation |
| F161 | A05 | Modify | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `historyRows` | Filter sidebar projection and verify search and originals |
| F162 | A03 | Replace | `desktop/packages/client/ui-chat/src/client/apply.ts` | `zhDesktopPilot` | Check branded Chinese status and other locales |
| F163 | C02 | Modify | `desktop/packages/client/ui-model-selection/src/client/service.ts` | `setManagedModel` | Check managed versus regular selection routes |
| F164 | C02 | Hide or block | `desktop/packages/client/ui-model-selection/src/client/directory.ts` | `reasoningEffort` | Check reasoning effort omission under managed selection |

## Chat, preferences and Office scenes

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F165 | A03 | Modify | `desktop/packages/client/ui-chat/src/client/apply.ts` | `forkAt` | Fork at sequence and check parent, child and attachments |
| F166 | A03 | Modify | `desktop/packages/client/ui-chat/src/client/chat/TurnTailNodeView.tsx` | `TurnTailNodeView` | Compare tail actions during generation, stop and completion |
| F167 | A03 | Modify | `desktop/packages/client/ui-chat/src/client/settings/LinkOpeningRow.tsx` | `LinkOpeningRow` | Change link opening preference and restart |
| F168 | A03 | Modify | `desktop/packages/client/ui-chat/src/client/settings/PerformanceUsageRow.tsx` | `PerformanceUsageRow` | Toggle performance and usage display |
| F169 | A03 | Modify | `desktop/packages/client/ui-chat/src/client/settings/TranscriptViewRow.tsx` | `TranscriptViewRow` | Verify transcript view after reopening |
| F170 | A02 | Modify | `desktop/packages/client/ui-theme/src/client/FontFamilyRow.tsx` | `FontFamilyRow` | Check layout after font change and reset |
| F171 | A02 | Modify | `desktop/packages/client/ui-theme/src/client/FontSizeRow.tsx` | `FontSizeRow` | Check controls after resizing text and window |
| F172 | A02 | Modify | `desktop/packages/client/ui-layout/src/client/AppFrame.tsx` | `AppFrame` | Verify shell layout, themes and shortcut labels |
| F173 | A04 C03 | Add | `desktop/packages/client/ui-conversation/src/client/input/office-scenes.ts` | `withOfficeScene` | Compose Office first prompt. Preserve draft on cancel |
| F174 | A04 B03 | Configure | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `创作文档` | office, office-docx, team-communication, weekly-review, policy-process-draft |
| F175 | A04 B03 | Configure | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `研读资料` | office, material-check, evidence-evaluation |
| F176 | A04 B03 | Configure | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `分析数据` | office, office-xlsx, table-clean-merge, table-reconciliation, data-summary-charts |
| F177 | A04 B03 | Configure | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `制作 PPT` | office, executive-brief, office-pptx, document-delivery-check |
| F178 | A04 B03 | Configure | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `整理会议` | office, meeting-notes, work-plan-milestones, office-docx |
| F179 | A04 C03 | Modify | `desktop/packages/skill/tool-skill/src/office-scenes.ts` | `officeSceneSkillNames` | Check last line of direct user text. Exclude attachments and quotes |

## Session storage and previews

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F180 | A06 | Add | `desktop/packages/api/session-controller/src/session-deletion.ts` | `installSessionDeletion` | Check deletion concurrency, failures and stale records |
| F181 | A06 | Modify | `desktop/packages/session/session-persistence-jsonl/src/index.ts` | `JSONL` | Check JSONL persistence and corruption recovery. Semantics pending |
| F182 | A06 | Modify | `desktop/packages/session/session-projection-cache/src/index.ts` | `projection` | Verify projection cache after removal and restart |
| F183 | A06 | Modify | `desktop/packages/session-query/session-query-sqlite/src/index.ts` | `SQLite` | Check search and repeat after deletion |
| F184 | A07 | Configure | `desktop/packages/client/ui-sidebar-documentpreview/src/client/excel/large-xlsx.ts` | `PAGE_ROWS` | Check rows 100 and 101 across blocks |
| F185 | A07 | Configure | `desktop/packages/client/ui-sidebar-documentpreview/src/client/excel/large-xlsx.ts` | `PAGE_COLUMNS` | Check columns 40 and 41 across blocks |
| F186 | A07 | Add | `desktop/packages/client/ui-sidebar-documentpreview/src/client/excel/large-xlsx.ts` | `LargeXlsx` | Read large sheets by block and reject stale results |
| F187 | A08 | Modify | `desktop/packages/client/ui-sidebar-documentpreview/src/client/PanelDocumentPreview.tsx` | `PanelDocumentPreview` | Switch and close files from result cards |
| F188 | A08 | Modify | `desktop/packages/client/ui-sidebar-documentpreview/src/client/image/ImageBody.tsx` | `ImageBody` | Verify image zoom and invalid input |
| F189 | A08 | Modify | `desktop/packages/client/ui-sidebar-documentpreview/src/client/text/TextBody.tsx` | `TextBody` | Check text loading and disposal |
| F190 | A08 | Modify | `desktop/packages/client/ui-sidebar-documentpreview/src/client/pdf/LazyPdfBody.tsx` | `LazyPdfBody` | Check lazy PDF loading and cancellation |
| F191 | A08 B02 | Add | `desktop/packages/client/ui-sidebar-documentpreview/src/client/office/FontNotice.tsx` | `FontNotice` | Check missing font notice and fallback |

## Office tools, execution and delivery

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F192 | B01 | Add | `desktop/packages/document/tool-office/src/index.ts` | `registerXlsxEdit` | Require managed skills and absolute runtime. Verify edit range |
| F193 | B01 | Add | `desktop/packages/document/tool-office/src/index.ts` | `registerLargeOfficeReads` | Check large reads under the same runtime gate plus activation |
| F194 | B01 | Modify | `desktop/packages/document/tool-office/src/index.ts` | `office_workbook_query` | Verify workbook queries, cell addresses and formulas |
| F195 | B02 | Add | `desktop/packages/document/office-kit/src/index.ts` | `DSH_ZHIXUN_USER_FONTS` | Test local fonts under Windows drive restrictions offline |
| F196 | B03 D03 | Configure | `desktop/apps/desktop/scripts/create-basic-office-manifest.mjs` | `pluginVersions` | Check six basic pins including skills 0.1.3 separately from standard 0.1.0 |
| F197 | B03 | Configure | `desktop/apps/desktop/scripts/create-basic-office-manifest.mjs` | `officeVersions` | From 0.1.9 and 0.1.0 to office 0.1.10 and office-docx, office-pptx and office-xlsx 0.1.1. Check hashes |
| F198 | C03 | Modify | `desktop/packages/skill/tool-workspace-dependencies/src/mimo-media.ts` | `media` | Test media dependency failure |
| F199 | C03 | Modify | `desktop/packages/subagent/subagent/src/child-agent.ts` | `child` | Check child context, tool scope and identity |
| F200 | C04 | Modify | `desktop/packages/mcp/mcp-manager/src/index.ts` | `enabled` | Check managed server enablement and connection tests separately |
| F201 | C04 | Modify | `desktop/packages/mcp/mcp-client/src/transport.ts` | `createTransport` | Check transport choice and blocked destinations |
| F202 | C04 | Modify | `desktop/packages/experimental/liveshare/src/endpoint-classification.ts` | `VIEWER_ENDPOINT_CLASSES` | Check viewer endpoint classes and denied actions |
| F203 | D01 | Modify | `desktop/packages/sandbox/sandbox-windows-acl/src/acl.ts` | `acl` | Check Windows ACL grant and revocation per policy |
| F204 | D01 | Modify | `desktop/packages/sandbox/sandbox-windows-acl/src/token.ts` | `token` | Check token boundaries for normal accounts |
| F205 | D02 | Add | `desktop/apps/desktop/src/enterprise-market/startup.ts` | `prepareDesktopMarket` | Check deployment source and identity on startup |
| F206 | D02 | Configure | `desktop/apps/desktop/src/enterprise-market/sync.ts` | `MARKET_POLICY_POLL_MS` | Check 30000 ms policy polling and offline receipts |
| F207 | D02 | Add | `desktop/apps/desktop/src/mandatory-update-ipc.ts` | `mandatory` | Verify mandatory update failure and rollback |
| F208 | D03 | Modify | `desktop/scripts/zhixun-preview-manifest.mjs` | `dsh-worktable` | Block integrated preview on drawer mismatch |
| F209 | D03 | Modify | `desktop/scripts/zhixun-preview-manifest.mjs` | `zx-office` | Check Office pin and archive without bypassing prior assertion |
| F210 | D04 | Modify | `desktop/apps/desktop/scripts/desktop-pilot.mjs` | `defaultInstallDirectory` | Check default D drive, permissions and uninstall data retention |

## Web options and product patch

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F211 | W01 | Configure | `web/zhixun/src/platform/runtime-config.mjs` | `authMode` | Default local. Accept only local and iam |
| F212 | W01 | Configure | `web/zhixun/src/platform/runtime-config.mjs` | `authRedirectUrl` | Resolve redirect only for IAM and test expiry |
| F213 | W01 W09 | Configure | `web/zhixun/src/platform/runtime-config.mjs` | `appBase` | Verify optional site base after refresh |
| F214 | W01 W09 | Configure | `web/zhixun/src/platform/runtime-config.mjs` | `apiBaseUrl` | Verify default /api/ and backend identity |
| F215 | W06 | Configure | `web/zhixun/src/platform/runtime-config.mjs` | `managementUrl` | Default empty. Check same origin and admin eligibility |
| F216 | W07 | Disable | `web/zhixun/src/platform/runtime-config.mjs` | `developmentPluginManifest` | Default false. Check no development manifest loads |
| F217 | W07 | Configure | `web/zhixun/src/platform/runtime-config.mjs` | `developerWorkbench` | Forward only on true and check loopback restriction |
| F218 | W07 W08 | Configure | `web/zhixun/src/platform/runtime-config.mjs` | `chatResultSource` | Opt in to result source and test revocation |
| F219 | W04 | Configure | `web/zhixun/src/app/session.jsx` | `session-reference-preview` | Gate session drag state on preview mode |
| F220 | W03 | Hide or block | `web/zhixun/src/app/session.jsx` | `enableTrajectory` | Site passes false. Check trace UI separately from message data |
| F221 | W08 | Hide or block | `web/sdk/web-sdk/src/ui/panel-runtime.jsx` | `enableTrajectory` | Embedded chat passes false. Check standalone entry |
| F222 | W07 | Hide or block | `web/zhixun/upstream/product.patch` | `showMoreMenu` | Sidebar More is false. Inspect remaining contributions |
| F223 | W07 | Hide or block | `web/zhixun/upstream/product.patch` | `创建插件需要服务端` | Check disabled create action and explanation |
| F224 | W07 | Hide or block | `web/zhixun/upstream/product.patch` | `AddPluginMenu t={t} disabled openInstall` | Disable add menu without pending install and check current tasks |
| F225 | W07 | Modify | `web/zhixun/upstream/product.patch` | `HIDDEN_BUNDLES` | Check inventory exceptions, listing and installation filters |
| F226 | W07 | Hide or block | `web/zhixun/upstream/product.patch` | `pkg.inventoryOnly ? null` | Hide source for inventory entries and compare regular bundles |
| F227 | W07 | Hide or block | `web/zhixun/upstream/product.patch` | `pkg.availability === 'missing'` | Skip details for inventory, missing and empty failed rows |
| F228 | W07 | Modify | `web/zhixun/upstream/product.patch` | `pkg.readOnlyReason` | Check controls under read-only, busy, inventory and error states |
| F229 | W07 | Modify | `web/zhixun/src/plugins/workbench-plugin.jsx` | `workbench.enabled === false` | Check release on disable independently of visibility |
| F230 | W05 | Disable | `web/zhixun/src/files/preview/workbookTable.ts` | `ENABLE_AUTOFILL` | Disable preview autofill and check originals |
| F231 | W05 | Modify | `web/zhixun/src/files/preview/workbook-preflight.worker.ts` | `veryHidden` | Exclude hidden sheets from readability. Test fully hidden books |
| F232 | W01 | Add | `web/zhixun/src/app/verified-identity.mjs` | `verifyIdentity` | Verify identity before restore and test organization changes |
| F233 | W02 | Modify | `web/zhixun/src/conversation/composer/composer-draft.mjs` | `draft` | Check undo, quotes and attachment ownership |
| F234 | W04 | Add | `web/zhixun/src/conversation/branches.mjs` | `conversationBranches` | Verify parent, split panes and drafts on fork |
| F235 | W06 | Modify | `web/zhixun/src/settings/management-entry.mjs` | `managementEntry` | Check management access and revocation |
| F236 | W09 | Modify | `web/zhixun/upstream/product.patch` | `ui-sidebar` | Check patch, Chrome 86 and React 18 independently |

## Governance and local changes

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F237 | S01 | Add | `server/src/employee-personal.ts` | `createPersonalDirectory` | Check scope, read-only admin access and auditing |
| F238 | S02 | Add | `server/src/market-approvals.ts` | `approval` | Check approval, withdrawal and effective version |
| F239 | S03 | Add | `server/src/upgrade-policy.ts` | `pluginUpgradePath` | Verify device policy, status and receipts |
| F240 | S04 | Add | `server/src/admin-mcp.ts` | `adminMcpPath` | Check separate admin access and draft confirmation |
| F241 | S05 | Add | `server/src/store.ts` | `MarketStore` | Verify governance and terminal data across restart |
| F242 | U06 | Configure | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_WEB` | Pending listener requires 1. Check unchanged market routes |
| F243 | U06 | Configure | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_APP_ORIGIN` | Check isolated Office origin and reject unexpected origins |
| F244 | U04 | Modify | `desktop/apps/desktop/scripts/pilot-cleanup.ts` | `assertIdle` | Pending cleanup checks ownership and active use |
| F245 | U04 | Configure | `desktop/apps/desktop/scripts/installer-retention.ts` | `.keep` | Pending marker retains test packages and recovery points |
| F246 | U05 | Configure | `desktop/scripts/zhixun-alignment/verify-baselines.ts` | `release-0.0.1` | Check Web pin with historical tool when available |

## Engineering and missing snapshots

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F247 | T01 | Add | `desktop/packages/llm/deepseek-llm-api-extensions/src/index.d.ts` | `index` | Trace 14 groups of compiled declarations and maps |
| F248 | T02 | Modify | `desktop/apps/web/tests/enterprise-workspace-migration.e2e.ts` | `workspace` | Test bundled workspace migration separately from ai-web |
| F249 | T03 | Add | `desktop/scripts/check-design-sync.ts` | `--staged` | Check staged and delivery scope with missing docs |
| F250 | T04 | Add | `desktop/.agents/shared/chart-catalog/catalog.json` | `chart` | Verify both development chart skills and licensing |
| F251 | T05 | Modify | `desktop/snapshots/AGENTS.md` | `snapshot` | All four missing legacy fixtures were read in RC2 and matched the clean base without restoration. |
| F252 | T06 | Modify | `desktop/README.zhixun.md` | `定制` | Check product docs and rule links |

## Personal settings and account entry

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F253 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `balanced` | Style, default balanced. Balanced. Verify save and sync |
| F254 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `concise` | Style, default balanced. Concise. Verify save and sync |
| F255 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `professional` | Style, default balanced. Professional. Verify save and sync |
| F256 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `friendly` | Style, default balanced. Friendly. Verify save and sync |
| F257 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `analytical` | Style, default balanced. Analytical. Verify save and sync |
| F258 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `critical` | Style, default balanced. Critical. Verify save and sync |
| F259 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `conclusion` | Rule, off by default. Conclusion first. Verify save and sync |
| F260 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `sources` | Rule, off by default. Cite sources. Verify save and sync |
| F261 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `formula` | Rule, off by default. Include formulas. Verify save and sync |
| F262 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `table` | Rule, off by default. Compare in tables. Verify save and sync |
| F263 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `risks` | Rule, off by default. Flag risks. Verify save and sync |
| F264 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `recommend` | Rule, off by default. Compare and recommend. Verify save and sync |
| F265 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `clarify` | Rule, off by default. Clarify ambiguity. Verify save and sync |
| F266 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `steps` | Rule, off by default. List steps. Verify save and sync |
| F267 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `review` | Rule, off by default. Review before delivery. Verify save and sync |
| F268 | A10 | Configure | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `3600` | Supplement starts empty. Test local merge and 3600 limit |
| F269 | A10 | Modify | `desktop/packages/client/ui-settings-general/src/client/PersonalSection.tsx` | `conflict` | Test local and remote conflict resolution before saving |
| F270 | A09 A11 | Replace | `desktop/packages/client/ui-settings-account/src/client/index.ts` | `employeeKeyNav` | Register employee key page and skip native account page when bridge exists |
| F271 | A09 | Hide or block | `desktop/packages/client/ui-settings-account/src/client/index.ts` | `showDesktopOnboarding` | Check native desktop onboarding only without employee bridge |

## Storage, Office and permissions

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F272 | A06 | Modify | `desktop/packages/api/session-controller/src/session-deletion.ts` | `forgetDeletedSession` | Check projection, query and workspace cleanup with partial failure |
| F273 | A06 | Add | `desktop/packages/api/session-controller/src/session-deletion.ts` | `api-session/removed` | Verify removal event ID and concurrent deletes |
| F274 | B01 | Configure | `desktop/packages/document/tool-office/src/edit-xlsx.ts` | `maxWorkbookBytes` | Test 32 MiB workbook limit and rejected writes |
| F275 | B01 | Configure | `desktop/packages/document/tool-office/src/read-large.ts` | `maxBytes` | Test 32 MiB reads and declared size mismatches |
| F276 | B01 | Add | `desktop/packages/document/tool-office/src/read-large.ts` | `office_pdf_read` | Test PDF tool on text, corruption and oversize |
| F277 | D01 | Modify | `desktop/packages/sandbox/sandbox-windows-acl/src/acl.ts` | `grantWrite` | Verify scoped write grants with a normal account |
| F278 | D01 | Modify | `desktop/packages/sandbox/sandbox-windows-acl/src/acl.ts` | `revokeWrite` | Check revocation on cancel and process exit |
| F279 | D02 | Modify | `desktop/apps/desktop/src/enterprise-market/startup.ts` | `disabledMarketEnvironment` | Distinguish absent setup, missing credentials and configuration errors |

## Web and Office service parameters

| Detail | Parents | Action | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| F280 | W06 | Configure | `web/zhixun/src/skills/catalog.mjs` | `pageSize` | Check 20 per page and group skill merge |
| F281 | W06 | Configure | `web/zhixun/src/settings/personal-memory.mjs` | `personalMemory` | Check 30000 ms default, cancellation and retry |
| F282 | U06 | Configure | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_EDITOR_ORIGIN` | Pending listener requires both editor and app origins |
| F283 | U06 | Configure | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_WORKSPACE_ID` | Pending workspace defaults to default. Verify isolation |
| F284 | U06 | Configure | `server/src/office/enable.ts` | `ZHIXUN_OFFICE_WEB_CONFIG` | Reject unknown subjects in optional document and instance mappings |
| F285 | C02 C01 A10 | Disable | `desktop/apps/desktop-host/src/managed-settings.ts` | `models/initializeDefaultModel` | Reject new default-model writes while retaining the F083 guard |
| F286 | C01 A10 | Hide | `desktop/packages/boot/config-editor/src/index.ts` | `context.managed ? []` | Ignore home patches in managed profiles and persist admitted preferences |
| F287 | D03 | Verify | `desktop/apps/desktop/scripts/pilot-candidate.ts` | `verifiedBytes` | Reject a pilot input with a mismatched digest |
| F288 | T02 A08 | Verify | `desktop/packages/client/tsdown.client.ts` | `dsh-client-bundle-externals` | Check declared modules and emitted chunks in the final client factory. The outer build handles source preview CSS |
| F289 | A11 | Hide | `desktop/packages/client/ui-action-cards/src/client/SettingsRow.tsx` | `data-settings-description` | Hide the recommendation description in employee settings. Check the toggle, info button and failure feedback |
| F290 | A11 | Hide | `desktop/packages/account/deepseek-chat-import/src/client/ImportSessions.tsx` | `data-settings-description` | Hide the legacy import description in employee settings. Keep the DeepSeek source, import action and errors |
| F291 | B01 D03 | Package | `desktop/apps/desktop/scripts/electron-builder-config.mjs` | `frozen-development` | Include Office readers, region edits and PDF.js in both unsigned Windows preview editions. Keep the standard edition unchanged. Test the delivered files |
| F292 | B02 D03 | Package | `desktop/apps/desktop/scripts/electron-builder-config.mjs` | `prepareOfficeFonts` | Apply the same verification to optional local fonts in both unsigned previews. Check licenses, missing and corrupt archives without system installation |
| F293 | D03 | Package | `desktop/apps/desktop/scripts/pilot-candidate.ts` | `originalPeers` | Adapt only approved copies and nested archives. Preserve provenance and original peers. Verify RC2 and React 19.3.1 against the packaged runtime lock. |
| F294 | U04 | Protect | `desktop/apps/desktop/scripts/pilot-cleanup.ts` | `markerIdentity` | Retain Office build output on changed marker identity, timestamps, length or content up to 1 MiB. Exercise same-length replacement. |
