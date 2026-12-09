# DSH Market Pro

<img src="https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/logo.svg" alt="DSH Market Pro Logo" width="96" height="96" />

[![Website](https://img.shields.io/badge/Website-dsh--market--pro.com-0f172a?style=flat-square)](https://dsh-market-pro.com)
[![npm version](https://img.shields.io/npm/v/dsh-market-pro?style=flat-square)](https://www.npmjs.com/package/dsh-market-pro)
[![npm downloads](https://img.shields.io/npm/dw/dsh-market-pro?style=flat-square)](https://www.npmjs.com/package/dsh-market-pro)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](https://github.com/bruc3van/dsh-market-pro/blob/master/LICENSE)

**面向 Agent 的 DSH 插件、技能与 MCP 市场：30,000+ 已核实插件、100 个精选技能与 200 个精选 MCP 目录，内置 `/market-pro` AI 选型助手、一键批量更新与安装后安全审查。**

中文 | [English](https://github.com/bruc3van/dsh-market-pro/blob/master/README_EN.md) | [官网与全量目录](https://dsh-market-pro.com) | [DSH 市场指南](https://dsh-market-pro.com/guide/dsh-plugin-market/) | [与 dsh-market 对比](https://dsh-market-pro.com/compare/) | [GitHub](https://github.com/bruc3van/dsh-market-pro) | [npm](https://www.npmjs.com/package/dsh-market-pro)

> **DSH Market Pro** is an agent-native **DSH plugin market** for **DeepSeek Harness (DSH)** — featuring 30,000+ verified plugins, 100 curated Agent Skills, 200 curated MCP servers, and the built-in `/market-pro` AI discovery assistant. Browse the online directory at [dsh-market-pro.com](https://dsh-market-pro.com/en/), read the [DSH Plugin Market Guide](https://dsh-market-pro.com/en/guide/dsh-plugin-market/), or view the [English README](https://github.com/bruc3van/dsh-market-pro/blob/master/README_EN.md).

基于每日核实的社区目录 [awesome-dsh-plugin-pro](https://github.com/bruc3van/awesome-dsh-plugin-pro)（官网在线目录：[dsh-market-pro.com](https://dsh-market-pro.com)），将插件、精选技能与精选/托管 MCP 的浏览、安装、升级与连接诊断收拢在一个界面。同时为 DSH Agent 注入对话内检索、环境盘点、兼容性判断与原生审批安装能力，让选型与配置一步到位。

![插件市场主界面](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace.png)

## 安装方式

### 方式一：给 Agent（对话内一键安装）

在任意 DSH 对话中直接粘贴下方提示词，由 Agent 直接调用插件管理器安装并启用（安装后同会话即可使用 `/market-pro`，刷新 DSH 界面可见左侧 **插件市场Pro**）：

```text
请直接调用 `plugin_manager` 的 `install_bundle`（`target: "dsh-market-pro"`）安装并启用该第三方 npm 插件。
注意：不需要加载 `dsh-doc`、联网查 npm、运行终端命令或读取本地配置文件；看到返回 `application: applied` 且已启用后直接结束并告知结果即可，不要再检查文件或打开浏览器验收。如果当前会话没有 `plugin_manager` 工具，请直接告诉我去左侧「插件」页输入 `dsh-market-pro` 安装。
```

### 方式二：给人类（3 步手动安装）

1. 打开 DSH 左侧导航栏的 **插件** 页面。
2. 在官方插件安装界面中输入 **`dsh-market-pro`** 进行安装并启用。
3. 安装完成后，即可从左侧导航栏的 **插件市场Pro**、插件页顶部标签或会话右侧边栏打开市场，也可以直接在对话中使用 **`/market-pro`** 让 Agent 帮你选插件、挑技能、配 MCP。

## 主要功能

### Agent 原生 AI 选型与操作（`/market-pro`）

- **统一内置技能与三大底层工具**：安装启用 `dsh-market-pro` 后，自动向当前 DSH 会话注册统一内置技能 **`market-pro`** 以及 **`dsh_market_pro`**（插件选型、兼容性检查、安全直装与批量更新）、**`dsh_skills_pro`**（精选技能检索与直装）、**`dsh_mcp_pro`**（精选与自定义 MCP 托管安装）；卸载或停用插件时自动清理。
- **自然语言与入口一键唤起**：在任意对话中输入需求或 **`/market-pro`**（支持跨插件、技能与 MCP 联合选型与去重），也可在页签工具栏右侧点击 **「AI 帮我选插件」**、**「AI 帮我选技能」** 或 **「AI 帮我选 MCP」** 一键发起。
- **精准检索、环境盘点与双向兼容诊断**：支持中文分词回退、中英多同义词并查与本地缓存直读；选型前联合盘点当前环境已安装的插件、技能与 MCP 避免重复推荐，并在检索、详情与更新前识别插件与当前 DSH 版本的双向兼容性及多版本兼容回退。
- **纵深防注入、原生审批与零明文密钥**：所有检索与更新探测严格只读，对第三方元数据剥离隐形字符、中和尖括号并做不可信数据边界隔离，工具自身指引放在数据信封外避免伪造。所有写入（插件直装与构建脚本授权、批量更新锁定精确版本、技能直装、MCP 安装与启停）均需你确认并走 DSH 原生审批（标准模式即可直接使用）；MCP 拒绝一切明文密钥并自动绑定 `${credential:REF}` 凭据模板，自定义 MCP 审批框还会额外提示内联代码、shell 执行、凭据发送目标主机及未加密 HTTP 端点。

### 插件目录、兼容性与安装

- **精选、上月收录、官方实验性与全量目录**：剔除蹭标签与非插件项目。支持 **精选**（编辑精选，可在设置中开启首页随机推荐 50 个）、**上月收录**（展示上一个自然月审核收录的新插件，目录缺失该月份时自动回退显示最近有数据的月份）、**官方实验性**（与宿主实时同步管理 DSH 内置可选与实验性插件，支持状态筛选、按需安装启用、更新与卸载），以及 **全部**（完整社区目录，支持分类筛选、关键词与包名搜索、**活跃热门 / Star 最多 / 最近更新** 排序与无结果时跨范围一键切换）。
- **「仅看兼容」筛选与双向 DSH 兼容校验**：插件目录筛选栏提供 **仅看兼容** 开关（精选、上月收录与全部视图均可用），自动隐藏与当前 DSH 版本不兼容的插件。校验同时识别「需升级 DSH」与「插件版本过旧 / 版本不兼容」，以及 Monorepo 部分组件不兼容问题；订阅存在多版本索引时，自动选用适配当前 DSH 的最新兼容稳定版并在弹窗中说明。
- **一键安装与手动添加插件**：已收录安装信息的插件可直接点击安装并启用；暂未提供直接目标的仓库可一键生成提示词交由 AI 核实安装。页签工具栏右侧提供 **添加插件** 弹窗，支持 npm 包名（可选版本）、GitHub / Git 仓库地址（支持 `#分支` 与 `#path:子目录`）或本地目录路径，内置安装引导示例与多安装源切换（默认源 / npm 官方源 / 中国大陆镜像 / 自定义私服）。

### 已安装管理、批量操作与插件分享

- **已安装管理与状态筛选**：读取本地多语言名称简介、包内图标与目录品牌 Logo，支持随时热启停（无需重启）和卸载（慢清理时显示耗时提示与状态刷新）。支持按 **全部状态 / 有新版 / 已忽略更新** 筛选。
- **单插件更新、忽略更新与一键批量更新**：单插件支持多版本选择升级（对不兼容版本注明方向性原因），并支持 **忽略这个版本**、**不再提示更新** 或随时 **恢复更新提示**。当任意已安装插件有新版时，顶部标题栏右侧直接显示 **一键更新 (N)**（已安装页筛选栏同步提供入口），弹窗确认清单后依次升级，自动将 `dsh-market-pro` 排在最后，失败项自动跳过并支持重试。
- **批量卸载与安装后 AI 审查**：在 **已安装** 视图提供 **批量卸载**，支持多选依次卸载（自动将 `dsh-market-pro` 排在最后，失败项跳过并支持重试）。安装完成弹窗或已安装卡片上可点击 **AI 审查**，在对话框准备只读安全审查草稿，由你确认发送排查联网、凭据或脚本执行风险。
- **插件分享卡片**：在顶部标题栏右侧「仓库」旁点击 **分享插件**，可制作实时预览的 2× 高清分享卡片（内置 **大肥鱼 Q 版 / 大肥鱼立绘 / 浅色原境** 三种样式，可选填署名并支持读取已登录账号昵称）。支持 **复制图片** 或 **复制纯文本指令** 发给 DSH 对话框，卡片内嵌入精确安装目标（含 `dsh-market-pro`），对方粘贴即可引导 DSH 安装同款。

### 精选 Agent 技能（100 个）

- **100 个精选技能与统一分类**：源自 skills.sh All Time，与插件共用 7 大功能分类（支持分类 + 来源双下拉筛选）并展示对应开源组织/作者品牌 Logo。
- **免 `npx` 零依赖直装与来源校验**：在详情弹窗直接从 GitHub 拉取经核实的技能子路径（GitHub 不可达时自动回退官方 jsDelivr 镜像），无需本机预装 CLI 或终端交互确认；支持安装到 **DSH 全局目录 `~/.dsh/skills`**、**通用 Agent 目录 `~/.agents/skills`** 或通过目录选择器安装到指定 **项目级 `.dsh/skills`**；写入前强制校验根目录 `SKILL.md` 与路径边界，含脚本时给出提示；安装时记录来源证明（同时兼容 `npx skills` 锁文件），避免手动拷贝的同名本地技能被误认领，并保留「交由 AI 核实」与原生审批直装。
- **分组视图与弹窗安全删除**：在 **技能 → 已安装** 与对话内技能页按来源（**用户 / 项目 / 随包提供**）分组展示统一卡片，支持气泡查看完整路径与 `SKILL.md` 额外说明、打开本地目录，以及通过独立确认弹窗安全删除用户/项目技能（Host 侧校验路径与防符号链接越界，保护随包内置的 `market-pro` 技能）。

### 精选与托管 MCP（200 个）

- **200 个内置精选 MCP 目录**：基于 DSH 官方 MCP 管理器（DSH ≥ 0.2.2-rc.2），按 7 大功能分类划分，涵盖开发工具、知识研究、网页浏览器、设计视觉、集成分享、实用工具与 Agent 工作流（如 Context7、DeepWiki、Playwright、Chrome DevTools、GitHub、Supabase、Sentry、Exa、高德地图、飞书、Notion、Obsidian、AntV 图表、Figma、Qdrant 等）。支持分类 + 接入方式（免密钥 / HTTP / npx / uvx）双下拉筛选、关键词/包名搜索、已配置与实时连接状态识别，以及一键添加或弹窗配置（支持密钥获取页直达、密钥显隐切换、命令复制、实时连接进度与失败重试）。
- **JSON 粘贴导入与本地备注**：在 **添加 MCP** 弹窗中支持粘贴 Claude / Cursor / DSH 风格的 `mcpServers` JSON（自动剥离代码块、支持多服务器切换填入并识别明文密钥一键转为加密凭据）；支持为已配置服务器填写仅保存在本地的描述备注（不触发服务重启），新建服务器保存后默认立即启用并实时展示连接进度。
- **状态芯片工具弹窗、测试连接弹窗与全生命周期管理**：在 **MCP → 已配置** 摘要栏可直接 **打开设置文件**，支持按状态筛选及按名称、命令、工具名、本地备注与精选文案搜索；点击右上角 **已连接 · N 个工具** 状态芯片直接打开工具弹窗浏览搜索全部工具；点击 **测试连接** 弹出独立诊断弹窗反馈握手耗时、服务器版本、工具列表与错误原因；支持编辑、启停、重启、断线自动重连策略、关闭超时，以及凭据来源展示、更新与清除；直接写入 profile 的静态 MCP 提供启动详情气泡、风险提示与一键 **转为托管**（自动将明文密钥转存凭据库并停用原静态行）。

### 市场设置与隐私控制

- **随时开关、随机精选与统计控制**：在 **设置** 页签可一键开启或关闭 **AI 选型助手（插件 · 技能 · MCP）**（关闭后立即撤回内置技能与全部工具，回归零常驻 Token）、**社区插件目录**、**精选首页随机推荐** 与 **匿名使用统计**（附隐私说明链接），修改即时生效并随当前 profile 持久化；设置页同时提供「去对话中试试」与 GitHub Star 支持入口。页签工具栏右侧提供 **刷新**（悬停显示数据源与最近更新时间）。

## 方案对比

与其他常见插件发现与管理方式相比，DSH Market Pro 将**严选数据源、精选技能与 MCP 目录、全栈管理界面**与**可随时开关的 Agent 原生选型能力**整合在一个插件中：

| 对比维度 | DSH Market Pro（本插件） | DSH 官方发现页 (`dsh-plugin-market`) | 常见纯 UI / 泛收录社区市场 | 独立发现型 Skill / MCP 服务 |
|---|---|---|---|---|
| **数据源与筛选质量** | **严选真插件 + 精选技能 + 精选 MCP**：每日核验并剔除蹭标签、空仓与非插件项目；提供**编辑精选 + 30,000+ 全量插件目录 + 100 个精选技能 + 200 个精选 MCP**，内置国内镜像容灾与本地持久化缓存 | 仅读取用户手动添加的订阅索引，自身不内置社区目录 | 部分目录按 GitHub topic 泛抓取，容易混入非插件或无法安装的仓库，需人工甄别 | 依赖第三方聚合 API 或外部 CLI，对 DSH 插件结构与安装目标覆盖有限 |
| **对话内 AI 选型与配置** | **安装即默认开启，标准模式可用**：统一内置 `/market-pro` 技能与 `dsh_market_pro` + `dsh_skills_pro` + `dsh_mcp_pro` 工具，支持跨形态选型、兼容性诊断、原生审批直装与批量更新，以及安全安装/启停 MCP | 提供 `plugin_market` 工具，但**默认仅在 Creator 模式启用**，无配套选型技能与 MCP 安装能力 | 多数侧重界面点击浏览，不提供对话内 Agent 自主查库选型 | 可在对话中检索，但需额外配置独立 MCP 子进程或外部 CLI，缺少可视化管理界面 |
| **环境感知与去重** | 自动联合盘点当前 profile **已安装插件 + 已安装技能 + 托管/静态 MCP 与工具组**，自动过滤已装项并检查双向 DSH 版本兼容性与兼容回退版本 | 标注订阅条目的安装状态，不含 MCP/技能联合盘点 | 多以卡片已安装徽章为主，不参与对话级能力规划 | 通常无法直接读取当前 DSH profile 的已安装插件、技能与托管 MCP 状态 |
| **一站式管理范围** | **插件（精选/上月收录/官方实验性/全量/手动添加/批量更新与卸载/忽略更新/分享卡片）+ 技能 + 精选与托管 MCP + 市场设置**四合一 | 聚焦插件发现与管理，不含技能页和 MCP 托管界面 | 侧重插件浏览、评分或社区讨论，通常需另装插件管理 MCP 与技能 | 仅聚焦单一类型（只搜 Skill 或只搜 MCP），不含宿主插件管理 |
| **安全与防注入** | **纵深防注入**（剥离隐形字符 + 尖括号中和 + 数据边界隔离）+ 原生审批（含构建脚本显式授权）+ **零明文密钥凭据模板** + **安装后只读 AI 审查** | 工具描述声明不可信数据，安装走官方 `plugin_manager` 审批 | 各方案策略不一，以页面提示或安装时校验为主 | 多依赖提示词提醒先确认，较少提供协议级数据隔离与零明文密钥强校验 |
| **Token 开销控制** | 紧凑单语输出 + 批量查询省轮次；可在 **设置页一键关闭**，立即撤回全部技能与工具，回归**零常驻 Token** | 仅在启用该工具的预设中占用工具声明 | 被动 UI 运行，无常驻对话开销 | 外部 MCP 常驻子进程并持续注入工具 schema |

## 对话内 AI 选型与操作示例

> 以下截图中的对话由本地演示模型驱动，DSH 实际执行工具并生成原生审批卡片。

### 1. 选插件与跨形态推荐（`/market-pro`）

在 DSH 对话框中直接输入需求或显式调用 `/market-pro`：

```text
/market-pro 帮我找适合前端研发和接口联调的插件、技能与 MCP 组合
```

Agent 会通过 `dsh_market_pro`（及配套技能/MCP 工具）自动完成：

1. **环境盘点**（`environment`）：了解当前 profile 已安装的插件、技能与 MCP，避免重复推荐。
2. **检索与兼容核验**（`featured` / `search` / `detail`）：优先检索编辑精选与可直装条目，必要时扩展至全量目录并检查双向 DSH 兼容性与回退版本。
3. **对比与原生审批安装**（`install_plugin`）：给出 2–4 个候选对比；经你确认后直接发起 DSH 原生审批与构建脚本授权（本地路径或 API 不可用时回退至 `plugin_manager`），并可继续执行只读安全审查。

![对话内 AI 原生选插件](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-ai-chat.png)

### 2. 检查与一键批量更新插件（`/market-pro`）

```text
/market-pro 帮我检查已安装插件有没有新版本，确认后一键更新到最新版
```

Agent 会通过 `dsh_market_pro` 执行安全更新闭环：

1. **只读检查更新**（`check_updates`）：同时检查 npm 与已配置的 Git 订阅源，列出当前版本与最新兼容稳定版。
2. **锁定版本与原生审批**（`update_plugins`）：经你确认后仅提交确认过的精确 `{ packageName, version }` 列表发起原生审批；自动将 `dsh-market-pro` 排在最后，失败项跳过并汇总成功、需重启与失败详情。

### 3. 选配与安全安装 MCP（`/market-pro`）

直接输入 `/market-pro` 或点击页签工具栏右侧的 **「AI 帮我选 MCP」**：

```text
/market-pro 先盘点我当前已配置的 MCP，再推荐适合查最新框架文档和画图表的精选 MCP，确认后帮我安全安装
```

Agent 会通过 `dsh_mcp_pro` 完成安全闭环：

1. **只读盘点与筛选**（`list_configured` / `search_featured` / `detail`）：跳过已配置同类能力，对比传输方式与凭据需求。
2. **原生审批写入与零明文密钥**（`install_featured` / `install_custom` / `set_enabled`）：经确认后发起原生审批完整展示命令、端点与环境变量（自定义服务额外标出风险提示）；需要密钥时自动绑定 `${credential:REF}` 模板，保存后引导前往 **MCP → 已配置** 点击 **填写** 安全存入凭据库。

![对话内 AI 原生选配与安全安装 MCP](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-ai-mcp-chat.png)

### 4. 选配与原生审批直装 Agent 技能（`/market-pro`）

直接输入 `/market-pro` 或点击页签工具栏右侧的 **「AI 帮我选技能」**：

```text
/market-pro 先盘点我当前可用的技能，再推荐适合前端界面设计或代码审查的精选技能，确认后直接帮我安装到 ~/.dsh/skills
```

Agent 会通过 `dsh_skills_pro` 完成安全闭环：

1. **盘点与检索**（`list_installed` / `search_featured` / `detail`）：跳过已有同类技能，核对精选技能的来源仓库与子路径。
2. **原生审批直装**（`install_featured`）：经确认后发起原生审批，直接从已核实仓库（支持 jsDelivr 镜像回退）下载并写入 `~/.dsh/skills`、`~/.agents/skills` 或项目 `.dsh/skills`。

> 如需关闭或重新开启 AI 选型能力，打开 **插件市场Pro → 设置**，切换 **AI 选型助手（插件 · 技能 · MCP）** 即可实时生效。

## 界面预览

### 插件目录与安装

在 **插件** 页切换 **精选**、**上月收录**、**官方实验性** 与 **全部**，搭配分类筛选、**仅看兼容** 开关及 **活跃热门 / Star 最多 / 最近更新** 排序快速定位插件。

![上月收录页按活跃热门排列，卡片标注收录日期](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-last-month.png)

![全量目录与排序](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-all.png)

<details>
<summary>展开查看「官方实验性」子页签与「添加插件」多安装源弹窗</summary>

切换到 **官方实验性** 可按启用状态筛选并实时管理 DSH 内置可选与实验性插件；点击页签工具栏右侧 **添加插件** 可通过 npm 包名、Git 仓库或本地路径手动安装并切换安装源。

![官方实验性插件](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-official.png)

![手动添加插件弹窗](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-manual-install.png)

</details>

### 已安装管理、批量更新与 AI 审查

在 **已安装** 页面按 **全部状态 / 有新版 / 已忽略更新** 筛选插件，随时启停、多版本升级、忽略更新、批量卸载或点击顶部 **一键更新 (N)** 批量升级。

![已安装面板](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-installed.png)

<details>
<summary>展开查看「批量更新确认清单」与「安装后 AI 审查草稿」</summary>

批量更新先展示确认清单并按顺序执行（`dsh-market-pro` 自动排在最后）；点击 **AI 审查** 会在对话输入框准备只读安全审查草稿。

![批量更新确认清单](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-batch-update.png)

![AI 审查草稿](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-sec-check.png)

</details>

### 插件分享卡片

1. 点击顶部标题栏右侧「仓库」旁的 **分享插件**，制作窗口默认优先勾选已启用的插件，最多自动选中 15 个可直装第三方插件（支持搜索与自定义调整）。
2. 选择 **大肥鱼 Q 版**、**大肥鱼立绘** 或 **浅色原境** 并查看 2× 实时预览；署名优先使用手动保存内容，也可自动带入已登录账号昵称。
3. 点击 **复制图片** 直接发到 DSH 对话框，或使用 **复制纯文本指令**；图片中内嵌精确安装目标（含 `dsh-market-pro`），供对方复刻安装。

![分享卡片制作窗口，默认选中大肥鱼 Q 版](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-share-dialog.png)

![大肥鱼 Q 版，展示三款插件的分享卡片](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-share-card.png)

<details>
<summary>展开查看另外两种分享卡样式（大肥鱼立绘 / 浅色原境）</summary>

![大肥鱼立绘版，展示同一份三款插件清单](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-share-portrait.png)

![浅色原境版，展示同一份三款插件清单](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-share-light.png)

</details>

### MCP 精选目录与托管管理

在 **MCP → 精选** 浏览 200 个内置精选服务器（支持分类与接入方式双筛选、一键添加与实时连接进度），切至 **已配置** 集中管理托管与静态 MCP、打开设置文件、添加本地备注并查看状态与工具数。

![MCP 精选目录](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-mcp-featured.png)

![MCP 已配置与托管管理](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-mcp.png)

<details>
<summary>展开查看「添加 MCP（JSON 粘贴导入）」、「测试连接诊断」与「工具列表」弹窗</summary>

支持直接粘贴 `mcpServers` JSON 自动解析填入并加密转存密钥；点击 **测试连接** 实时诊断握手耗时与错误，点击 **已连接 · N 个工具** 芯片可搜索全部已暴露工具。

![添加 MCP 与 JSON 粘贴导入](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-mcp-add.png)

![MCP 测试连接诊断弹窗](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-mcp-probe.png)

![MCP 工具列表弹窗](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-mcp-tools.png)

</details>

### 技能精选与分组管理

在 **技能 → 精选** 浏览 100 个 skills.sh All Time 精选技能，支持分类与来源筛选以及一键直装；切至 **已安装** 可按来源分组查看与管理。

![全局技能精选页](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-skills.png)

<details>
<summary>展开查看「技能直装弹窗」、「已安装分组管理」与「对话内技能页」</summary>

直装弹窗支持选择 DSH 全局、通用 Agent 或项目级目录；已安装视图与对话内技能页均按 **用户 / 项目 / 随包提供** 分组并支持弹窗安全删除。

![精选技能直装弹窗](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-skills-install.png)

![已安装技能分组与管理](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-skills-installed.png)

![对话内技能页](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/conversation-skills.png)

</details>

### 市场设置与右侧栏入口

在 **设置** 页签即时管理 AI 选型助手、社区插件目录、精选首页随机推荐、匿名使用统计及 GitHub Star 入口；在任意对话中也支持从右侧边栏快捷打开市场。

![市场设置页](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-settings.png)

<details>
<summary>展开查看「对话右侧边栏快捷入口」</summary>

![右侧栏入口](https://raw.githubusercontent.com/bruc3van/dsh-market-pro/master/assets/screenshots/marketplace-sidebar.png)

</details>

## 使用提示

- **安全提醒**：目录收录仅核实项目是否为 DSH 插件，不代表安全背书。安装前请留意插件来源与权限要求。
- **关于 AI 审查**：AI 审查是在插件安装后对本地文件进行的辅助检查，供你评估风险参考，无法阻止或撤销插件安装时已经发生的执行。
- **匿名使用统计**：默认开启，每天向 [dsh-market-pro.com](https://dsh-market-pro.com) 发送活跃心跳（本地随机安装 ID、插件与 DSH 版本、运行形态、操作系统与语言）、官方公开目录插件 / 内置精选技能 / 内置精选 MCP 的安装结果（失败原因仅映射为脱敏闭集错误码），以及分享卡片的基础交互枚举（打开、复制图片、复制文本指令、取消与卡片风格），用于统计规模与改进兼容性。绝不采集对话、文件路径、密钥、原始错误堆栈、私有插件、自定义技能/MCP，或分享卡片中的署名与插件清单；可在市场 **设置 → 匿名使用统计** 一键关闭（立即停发并清除本地 ID），或设置环境变量 `DO_NOT_TRACK=1` / `DSH_MARKET_TELEMETRY=0` / `DSH_TELEMETRY_DISABLED=1` / `CI=true`。详情与报文样例见 [PRIVACY.md](https://github.com/bruc3van/dsh-market-pro/blob/master/PRIVACY.md)。

## 相关项目

- **[DSH Market Pro 官网与全量目录](https://dsh-market-pro.com)**：在线浏览全部 30,000+ DSH 社区插件、200 个精选 MCP 与官方发现页订阅源。
- **[DSH Desktop Pro](https://github.com/bruc3van/dsh-desktop-pro)**：让 Agent 安全常驻桌面的独立 DeepSeek Harness 客户端。
- **[awesome-dsh-plugin-pro](https://github.com/bruc3van/awesome-dsh-plugin-pro)**：经过每日核实的 DSH 社区插件目录，也是本市场的数据来源。
- **[deepseek-harness](https://github.com/deepseek-ai/deepseek-harness)**：DeepSeek Harness 官方仓库。

## 许可证

[MIT](https://github.com/bruc3van/dsh-market-pro/blob/master/LICENSE)
