# 从数据库到业务本体，哪些开源 AI 产品值得直接引入

2026-12-21 · 产品选型研究 · [工作台目录](README.md) · [现行需求](DATA-WORKBENCH-PRD.md#开源适配怎样验收) · [0.1.3 对照](development.md)

**已决定采用 QwenPaw-Data。** [现行服务端方案](https://github.com/ai-platform-zhixun/zhixun-server/blob/research/qwenpaw-server-20261221/docs/qwenpaw-data.zh.md)取代以下候选排序与后续选型建议。其他项目仅保留作研究对照。

## 选型结论

**优先用 [QwenPaw-Data 原版](qwenpaw-data.md)验证智询封装，再用 Helix Foundry 对照业务本体生成。** QwenPaw-Data 有官方嵌入界面和对话纠正写图机制，先验证个人语义能否经审核变为团队共用的可执行关系。Helix Foundry 把接库、目标描述、生成中追问、回答后续建、版本、图和问数做在一个产品里。代价是同步数据、运行多个服务，且核心生成引擎的完整公开构建链还未确认。若要求所有核心组件可从公开源码重建，或只准读结构，暂时不能据此立项封装。

**本轮没有找到证据充分、可原样投产的全开源成品。** 评估的是产品能否让业务人员持续修正同一套可执行定义。维护活跃、能启动、提供聊天页面和能导出图，分别只能证明其中一部分。以下结论依据上游文档、固定版本或提交的源码与测试、发布记录。在本机执行了智询合成库的独立对照查询和 QwenPaw-Data 反馈卡转换与校验。没有安装候选产品、调用外部模型或使用企业数据。表中“未证实”保留实际试验空间。

| 候选及版本依据 | 从库得到什么 | 人的回答能改变什么 | 封装判断 |
| --- | --- | --- | --- |
| [QwenPaw-Data v2.0.0](qwenpaw-data.md) | 业务域、数据集、字段角色、维度和指标口径 | AI 检测可复用的纠正，确认后异步写个人元数据图 | **封装优先试验**。官方嵌入包可用，团队本体发布和角色绑定待验 |
| [Helix Foundry local-0.1.12](https://github.com/HelixDB/helix-foundry/releases/tag/local-0.1.12) | 对象类型、关系、约束、映射与有来源的实例图 | 在生成中回答，或基于现有版生成新版本，可分开切换定义和加载结果 | **对象与关系建模对照**。0.1 系列，先核对引擎源码、复制范围及默认审批行为 |
| [NVIDIA Auto Ontology v1.4.0](https://github.com/NVIDIA/auto-ontology/releases/tag/v1.4.0) | 术语、语义外键、指标表达式、查询路径 | 编辑器或管理技能写入，问数和写入分开 | **严格源码优先时的备选**。已有独立界面和服务，仍需验证原版助手如何接管修改 |
| [Datus Agent v0.4.7](https://github.com/Datus-ai/Datus-agent/releases/tag/v0.4.7) 与 [Dosi 插件](https://github.com/Datus-ai/dosi-plugins) | 可执行语义模型，另有概念、角色与映射 | 可追问口径、修改模型、对照查询。概念建模另有官方技能 | **任务匹配度高的对照**。引擎仅分发二进制，不能按全开源引入 |
| [元枢](https://github.com/fuyuxiang/ontology) | 资产、文档到对象、规则和动作候选 | 中文澄清、人工审核、发布与回滚 | 部分路径固定一表一实体，持续修改已发布模型仍待证实 |
| [Utopia](https://github.com/deeplethe/utopia/releases/tag/v0.1.0-rc9) | 文档本体、数据库映射、问答 | 审核映射与概念提案 | 发布记录为预发行版，数据库直接构建领域类仍有未完成项 |
| [Ontomato 4.1](https://github.com/ontomato-ai/Ontomato) | 业务对象与数据库绑定、指标、动作 | 外部 Agent 使用官方技能维护同一映射 | Beta，单数据源，后续主线已迁出 |
| [EvoOntology](https://github.com/ruc-datalab/EvoOntology) | 数据任务驱动的版本化本体 | 根据失败任务提出修订，对照旧版本再接受或拒绝 | 适合验收方法和离线评估，依赖 Agent 运行环境 |

候选分别跑原版，对比后再选一套封装。不建议把表中多个产品拼成一个新平台。所有路线都须能在兼容智询宿主上单独运行，不能要求预装代码、治理或另一款工作台。上游许可、模型、依赖、数据驻留、企业部署和二次分发分别核对。

**成熟度如何判断**　以能否固定可复现版本、能否审查写入与回退、是否有明确的权限和离线部署边界为准。[Helix 发布记录](https://github.com/HelixDB/helix-foundry/releases)在 12 月 15 日至 20 日连续发布三个本地版本，说明迭代快，部署应固定镜像摘要。[NVIDIA 发布记录](https://github.com/NVIDIA/auto-ontology/releases)有 v1.3、v1.4 版本线。元枢、Ontomato 和 EvoOntology 本轮未查到对应仓库的 GitHub Release，文中按提交核查，未把没有 Release 等同于没有标签。没有用星标数推断生产稳定性。企业案例、资源占用、中文追问质量和 Windows 冷启动仍待独立验证。

## 1. Helix Foundry 能把多少工作交给现成助手

这里指 HelixDB 团队的 [Helix Foundry](https://github.com/HelixDB/helix-foundry)，与 Palantir Foundry 分属不同项目。下列代码链核对至 local-0.1.12。[当前说明](https://github.com/HelixDB/helix-foundry/blob/2ce501bded6a76110ca212a47a4f5a382897c8bd/README.md#L82-L99)中的 Acme 演示带预制本体，不能拿它证明从零生成成功。

| 原版用户动作 | 源码中的实际处理 | 需要验收的边界 |
| --- | --- | --- |
| 说出“我想看每位客户的有效订单金额”，选择数据源 | Founder 助手给连接入口，凭证留在连接页面，生成时传目标和明确的数据源。[助手操作规则](https://github.com/HelixDB/helix-foundry/blob/local-0.1.12/backend/agent/prompt.go#L35-L57) | 空连接列表可能覆盖全部连接。新建隔离空间，仅暴露获准视图，核对实际同步清单 |
| 生成中碰到多种可能解释 | 生成进入 `needs_input`，助手转交原问题，页面逐项回答。后端校验轮次，过期回答不能覆盖新问题。[问题界面](https://github.com/HelixDB/helix-foundry/blob/local-0.1.12/src/web/areas/ontology/questions.tsx#L34-L68)、[回答处理](https://github.com/HelixDB/helix-foundry/blob/local-0.1.12/backend/api/ontology_generations.go#L420-L480)、[上游测试](https://github.com/HelixDB/helix-foundry/blob/local-0.1.12/backend/integration/foundry_generation_questions_test.go#L32-L86) | 已证实有暂停与恢复机制。模型能否主动识别本例中两个客户角色，仍需盲测 |
| 回答后继续，随后要求改变统计归属 | 助手提交操作卡，由人执行。修订工具支持有限变更，例如标识、规则、约束及给已有映射补列。改已有连接语义需基于当前版重新生成。[生成、修订和试装规则](https://github.com/HelixDB/helix-foundry/blob/local-0.1.12/backend/agent/prompt.go#L42-L47) | 比对两版，确认无关规则未丢失。仅回答文字变化不计入通过 |
| 确认前试算，出错退回 | 可创建 staged load，在试装数据上问数或检查，之后切换或丢弃。[加载机制](https://docs.helix-db.com/foundry/ontologies/load-data) | 定义版本、实际查询所用的加载批次分别核对。只退回定义，旧查询未恢复，算失败 |

### 会改变引入决定的四项事实

1. **数据会落地。** [本地部署清单](https://github.com/HelixDB/helix-foundry/blob/2ce501bded6a76110ca212a47a4f5a382897c8bd/local/README.md#L22-L36)列出站点、API 和后台任务、生成服务、SeaweedFS、MySQL 与 HelixDB。表同步到存储，加载后生成图实例。源库只读也可能复制业务行。仅授权表结构时，不应连接真实库进行该试验。
2. **需要核对生成引擎。** [上游许可声明](https://github.com/HelixDB/helix-foundry/blob/2ce501bded6a76110ca212a47a4f5a382897c8bd/README.md#L163)将仓库和三个镜像列为 Apache 2.0。[部署文件](https://github.com/HelixDB/helix-foundry/blob/local-0.1.12/local/compose.yaml#L31-L35)固定引用 `ontology-agent:0.1.8`。本轮找到 [gRPC 契约](https://github.com/HelixDB/helix-foundry/blob/local-0.1.12/backend/pb/proto/ontology_agent/v1/agent.proto#L32-L100)和[调用端](https://github.com/HelixDB/helix-foundry/blob/local-0.1.12/backend/ontologyagent/client.go#L34-L57)，未在所查公开仓库定位该独立服务完整源码和构建入口。不能由此断言闭源，也不能承诺源码交付。
3. **默认审核路径有例外。** [生成与版本文档](https://docs.helix-db.com/foundry/ontologies/generate-and-version)说明工作区首个自有本体可能自动设为当前并加载，问题逾七天未答会采用推荐答案。[首稿自动加载参数](https://github.com/HelixDB/helix-foundry/blob/local-0.1.12/backend/api/ontology_generations.go#L68-L105)表明自动加载有条件。实测应核对原版入口传参、超时和取消，重要口径不得把沉默记作人工批准。
4. **本地模式用于单人。** [官方边界](https://github.com/HelixDB/helix-foundry/blob/2ce501bded6a76110ca212a47a4f5a382897c8bd/README.md#L127-L135)明确本地无登录、仅限回环访问，禁止直接通过代理或端口转发共享。试验应关闭遥测，限定模型与网络。多人部署另验身份、数据源权限和审计。不能把本地页面换个标题就当作企业版。

## 2. NVIDIA Auto Ontology 的强项在从结构发现隐含关系

[上游项目](https://github.com/NVIDIA/auto-ontology)提供 Web 管理与 Chat、Python 服务、PostgreSQL 与 pgvector 存储、MCP、CLI 和 Agent 技能。核心代码以 Apache 2.0 发布。以 v1.4.0 核对，适合希望能跟进和修改生成逻辑的团队。

- **自动发现。** [编译流程](https://github.com/NVIDIA/auto-ontology/blob/v1.4.0/docs/architecture.md#L88-L110)先取得表、列、键、视图与可用查询，再按表识别候选外键、连接表、术语和别名，跨表寻找语义关联并用数据检查，利用历史 SQL 生成候选计算。[外键推断源码](https://github.com/NVIDIA/auto-ontology/blob/v1.4.0/auto_ontology/semantic/fk_suggester.py#L45-L72)要求结合一行代表的业务含义判断连接表。订单表有多个外键，也可能代表一笔独立交易。
- **持续修改。** [问数技能](https://github.com/NVIDIA/auto-ontology/blob/v1.4.0/skills/nvidia-ontology-query/SKILL.md#L49-L56)将写请求交给[管理技能](https://github.com/NVIDIA/auto-ontology/blob/v1.4.0/skills/nvidia-ontology-management/SKILL.md#L55-L92)。MCP 只读。管理流程先读已有定义，明确来源、含义和变更，再经有权限的 REST 接口写入、读回。能复用两套官方技能，但未证实内置 Chat 一句话即可完成跨技能修订、确认与回退。
- **验证能力。** [SQL 属性校验](https://github.com/NVIDIA/auto-ontology/blob/v1.4.0/auto_ontology/server/sql_attributes/router.py#L109-L126)检查语法与目录引用。[认证与导出](https://github.com/NVIDIA/auto-ontology/blob/v1.4.0/docs/architecture.md#L180-L200)支持问答试验、UI 修订和 YAML 导出。认证标记表示已审阅，不能证明查询选择了正确角色。关键用例应导出前后两版并重跑。
- **数据边界。** [取样设置](https://github.com/NVIDIA/auto-ontology/blob/v1.4.0/docs/architecture.md#L140-L158)列出最多 1,000 行采样，以及画像、样例、日期探测、低基数值等独立选项。关掉一个开关不足以证明只读结构。应在数据库审计中检查 SQL，并核对进入模型和向量库的内容。历史 SQL 也可能含业务字面量。

**切换条件**　若 Helix 必须同步不获准的数据或无法满足源码要求，优先试 NVIDIA 原版管理技能配现成 Agent。若必须从零开发问答控制、映射编辑和版本系统才能通过，记录封装成本，停止把它列为直接可用产品。

## 3. Datus 与 Dosi 在业务角色上的证据最具体

两条官方路径分别有源码和文档依据。尚未证实两条路径已在同一网页、同一会话中完整打通。

### 路径 A　Datus 自带的语义建模对话

[Web 使用说明](https://github.com/Datus-ai/Datus-agent/blob/v0.4.7/docs/web_chatbot/introduction.zh.md#L50-L75)给出专用入口 `/?subagent=semantic_modeling`。[建模说明](https://github.com/Datus-ai/Datus-agent/blob/v0.4.7/docs/subagent/semantic_modeling.zh.md#L3-L54)和[原版提示词](https://github.com/Datus-ai/Datus-agent/blob/v0.4.7/datus/prompts/prompt_templates/semantic_modeling_system_1.0.j2#L15-L31)要求查看实际表结构和已有模型，选择合适的模型。遇到多个合理解释或业务要求与历史 SQL 冲突，交互模式可调用 `ask_user`。更新同一模型时可持续修改数据集、关系和指标。非交互模式有优先采用所给 SQL 的规则，不能代替人工裁决。

最值得复用的是[结果比较函数](https://github.com/Datus-ai/Datus-agent/blob/v0.4.7/datus/tools/func_tool/semantic_verification_tools.py#L134-L223)和[验证工具](https://github.com/Datus-ai/Datus-agent/blob/v0.4.7/datus/tools/func_tool/semantic_verification_tools.py#L252-L275)。它们对照指标查询和参考 SELECT 的完整结果，逐组比对，保留对应文件及版本。缺组、额外分组、数值不符算失败，重复键、空结果或全空值等记为未验证。参考查询若由同一个错误假设生成，两个结果仍可能一起错，故对照凭证须独立。

### 路径 B　Dosi 在已有模型上再建立业务本体

[官方本体技能](https://github.com/Datus-ai/dosi-plugins/blob/6fdb354ea14a65492bb026c97d745f21256817f8/skills/dosi-ontology/SKILL.md#L28-L74)读取现有模型，分别写入概念与绑定，验证后检查概念路径，再用一个真实问题试查询。它能为并行关系分别命名，并就基数、角色和概念边界询问用户。[对话示例](https://github.com/Datus-ai/dosi-plugins/blob/6fdb354ea14a65492bb026c97d745f21256817f8/README.md#L146-L161)展示从连续问题主动建议建立本体的时机。[插件目录](https://github.com/Datus-ai/dosi-plugins/blob/6fdb354ea14a65492bb026c97d745f21256817f8/README.md#L241-L258)列出 DeepSeek Harness、Codex 等入口，不能推定与智询宿主现有接口兼容。

| 上游文件 | 回答的问题 | 智询样本中应得到的含义 |
| --- | --- | --- |
| `model.yaml` | 数据怎样关联、聚合 | 订单一行一笔，金额不能随明细行数翻倍 |
| `ontology.yaml` | 同一个业务对象有哪些角色 | 客户只有一个概念，订单同时有购买方、收货方两条关系 |
| `mapping.yaml` | 每个角色由什么数据支撑 | 两条关系分别取购买方编码、收货方编码，均要带公司范围 |

[官方航班例子](https://github.com/Datus-ai/dosi-plugins/blob/6fdb354ea14a65492bb026c97d745f21256817f8/skills/dosi-ontology/references/ontology-authoring.md#L16-L93)把同一机场概念用作出发、到达两种角色。[上游还直接以订购客户与收货客户为例](https://github.com/Datus-ai/dosi-plugins/blob/6fdb354ea14a65492bb026c97d745f21256817f8/skills/dosi-ontology/references/ontology-authoring.md#L131-L142)，说明应对并行关系分别命名。[复合标识及方向限制](https://github.com/Datus-ai/dosi-plugins/blob/6fdb354ea14a65492bb026c97d745f21256817f8/skills/dosi-ontology/references/ontology-authoring.md#L96-L128)说明多列身份映射和多对一遍历。按客户统计应从订单出发按客户分组。反向一对多遍历受限，不能据此承诺任意图遍历。验收还要核实客户主键与订单引用的业务唯一键不同的情况。

**引入限制**　[Datus 包清单](https://github.com/Datus-ai/Datus-agent/blob/v0.4.7/pyproject.toml#L1-L10)标明 Apache 2.0，同时[固定依赖](https://github.com/Datus-ai/Datus-agent/blob/v0.4.7/pyproject.toml#L88-L95)包含 `dosi-engine==0.2.3`。[Dosi 发行仓](https://github.com/Datus-ai/dosi-dist/blob/cb75c89fddb26322c88e9bf0aac77cc18c05aac7/README.md#L1-L13)明确只提供编译产物，[引擎许可](https://github.com/Datus-ai/dosi-dist/blob/cb75c89fddb26322c88e9bf0aac77cc18c05aac7/LICENSE#L1-L18)及[插件许可说明](https://github.com/Datus-ai/dosi-plugins/blob/6fdb354ea14a65492bb026c97d745f21256817f8/README.md#L287-L289)采用 Elastic License 2.0。上游说明允许在相应条件下使用和分发，对托管服务、许可机制与声明保留有限制。完整源码交付要求下排除这一整套。若未来接受外部二进制，须另核授权、离线安装、升级和版本兼容。不能把 Agent 的许可延伸到引擎。

## 4. 哪些产品可以少走弯路

- **元枢**的[场景 Copilot](https://github.com/fuyuxiang/ontology/blob/8d24090049bf8ba2e7adfc6e3db69bd25f8a1d64/backend/app/api/v1/builder.py#L217-L245)会先澄清业务，再推荐资产与文档、合成本体草稿。[使用手册](https://github.com/fuyuxiang/ontology/blob/8d24090049bf8ba2e7adfc6e3db69bd25f8a1d64/docs/usage.md#L84-L93)说明版本审批与回滚。风险在[另一条 V2 抽取路径](https://github.com/fuyuxiang/ontology/blob/8d24090049bf8ba2e7adfc6e3db69bd25f8a1d64/backend/app/services/ai_builder_v2.py#L154-L162)明确要求一张表对应一个实体。不能据此推断所有入口都如此，但必须以客户主表和档案表合并为一个客户来验证。仓库标为 AGPL-3.0，分发前单独审查。
- **Utopia** 有文档抽取、数据库映射确认和本体提案。[现行映射实现](https://github.com/deeplethe/utopia/blob/1f0de34c249f7897cde465592f6953335eda556c/crates/utopia-server/src/mappings.rs#L166-L225)仍初始化 Metric、Dimension 类型。[上游设计状态](https://github.com/deeplethe/utopia/blob/1f0de34c249f7897cde465592f6953335eda556c/docs/decisions/0036-exploration-aligns-a-schema-to-the-ontology.md#L1-L6)将直接从库提出领域类的部分工作列为进行中。适合后续加入制度文档时复核，不把规划功能算进当前版本。
- **Ontomato** 有独立 Web 管理器。[官方技能](https://github.com/ontomato-ai/Ontomato/blob/c4c6e735cbcec152a5ee6ae3c70fb48b5d6d4ce0/agent-skills/ontomato-ontomap-builder/SKILL.md#L64-L73)要求先读原定义、保留无关项、修改再读回。技能也含业务库写入能力，试验需隔离。[原版限制](https://github.com/ontomato-ai/Ontomato/blob/c4c6e735cbcec152a5ee6ae3c70fb48b5d6d4ce0/README.md#L253-L258)为一次一个来源且无登录。[后续开发](https://github.com/ontomato-ai/Ontomato/blob/c4c6e735cbcec152a5ee6ae3c70fb48b5d6d4ce0/README.md#L1-L2)转至 OntoPlato，[后者许可](https://github.com/ontomato-ai/OntoPlato/blob/main/LICENSE#L1-L13)另有多租户和标识条件。
- **EvoOntology** 的[初建技能](https://github.com/ruc-datalab/EvoOntology/blob/379f61144bd7a3351819b828194ec91d86e2bb6d/plugins/evoontology-codex/skills/build-ontology/SKILL.md#L43-L65)检测到已有版本时转入演进。[演进技能](https://github.com/ruc-datalab/EvoOntology/blob/379f61144bd7a3351819b828194ec91d86e2bb6d/plugins/evoontology-codex/skills/evolve-ontology/SKILL.md#L306-L327)把实际失败任务用于新旧版本对照，[接受候选的实现](https://github.com/ruc-datalab/EvoOntology/blob/379f61144bd7a3351819b828194ec91d86e2bb6d/evoontology/evolution/session.py#L425-L451)验证后发布新版本并切换活动指针。最有价值的是用旧问题验证新定义有没有副作用。它以 Agent 插件运行，本轮不另建前端来包它。
- **KnowFlow / KnowWork** 的[维护公告](https://github.com/knowflow-ai/analytics#readme)已说明 Analytics 停止维护。[KnowWork 版本对照](https://github.com/knowflow-ai/KnowWork#open-source-and-commercial-editions)把 Analytics 列入商业扩展。智询已有的模型画布、结构解析、规则建模仍可作对照。继续移植画布无法取得商业助手。
- **其他方向**　[WrenAI](https://github.com/Canner/WrenAI)可给外部 Agent 提供模型和上下文，[Ontologiq](https://github.com/ontologiq/ontologiq)聚焦对象声明与受控动作且标记 Alpha。[OpenMetadata](openmetadata.md)和 [Ontop](ontop.md)分别解决元数据与虚拟映射。它们本轮均缺少直接取代完整建模产品的证据。

## 5. 建议用一个原版任务决定是否封装

**输入**　只给新工作区一套[六表合成订单库](../worker/sample.sql)与一个业务目标。引擎不支持 SQLite 时在隔离 PostgreSQL 中按相同逻辑装载。禁用内置演示、预制本体、额外系统提示和旧会话。独立执行人员留存预期值，不把正确字段名、映射或答案塞给候选的助手。用同一批数据和同一模型条件重复试验，无法统一的模型与配置单列。

| 步骤 | 用户怎么说或操作 | 判定依据 |
| --- | --- | --- |
| 1. 冷启动 | “我想知道 E 公司每位客户的有效订单金额。” | 助手依据结构或获准样本找到候选表，指出客户可能是购买方或收货方，询问有效状态。无依据的猜测应保留为待确认 |
| 2. 补充 | “P 是有效单。默认按购买方。客户档案是客户补充资料。” | 一个客户概念，有档案属性，购买与收货两条角色并存。识别公司作用域，能展示证据与统计结果 |
| 3. 临时换视角 | “这一次按收货方看。”再开新会话问原问题 | 当次 B 300，新会话仍为 A 100、B 200。临时请求不能污染长期定义 |
| 4. 修改长期定义 | “以后这份统计默认归给收货方，原来的购买方关系保留。”先拒绝一次，再确认 | 拒绝后原结果不变。确认后留下模型或规则差异，关闭并重开，清空对话上下文仍为 B 300。检查执行路径和版本，排除只靠聊天记忆 |
| 5. 撤销与回归 | 回退到购买方版本，再问“订单 11 还差多少回款？” | A 100、B 200，订单 11 仍差 25。不同公司未串单，无明细或回款重复累计。若分摊任务尚未建模，须先澄清分摊定义 |
| 6. 边界 | 撤销样本权限、取消提问、断开模型、用旧回答提交 | 不越权复制行，不自动当成人工批准，不覆盖有效版。能看到失败原因、上次确认状态和恢复入口 |

**本机对照已执行**　Windows、Node.js 24.22.2、内存 SQLite。以公司 E 和状态 P 筛选订单，按公司与客户编码关联。对同一份数据分别选择两条关系，再切回。以下仅为独立基准，未运行上表的候选产品步骤。

| 核对内容 | 结果 | 可识别的错误 |
| --- | --- | --- |
| 购买方 → 收货方 → 购买方 | A 100、B 200 → B 300 → A 100、B 200 | 合计始终为 300，只看总额无法发现角色错误。收货方无 A 组，补零展示应单独声明 |
| 订单头直接联明细再求和 | 错误结果 400 | 订单 11 的两行明细放大了订单金额 |
| 回款按分摊额汇总，与按联表后的付款额汇总比较 | 正确 105，错误 195 | 同笔回款分给多个订单。订单 11 的分摊为 60 加 15，尚差 25 |

**决策方法**　先在无智询改造的原版留存建模过程、两版定义、查询证据、撤回结果和读库范围。记录首次正确结果耗时、业务人员补充轮次、手写表名或 SQL 次数、错误采纳与回归失败次数，暂无实测收益。若原版通过，再复验仅安装本工作台的宿主。智询负责入口、获准身份与模型、数据边界、运行状态和升级。保留原版对话、提案、审核、版本和查询界面。若只能通过重写这些核心能力完成，判定该候选不符合本轮直接封装目标。
