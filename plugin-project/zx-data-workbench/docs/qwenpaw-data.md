# QwenPaw-Data 是否值得直接引入

[返回开源 AI 产品选型](ai-products.md) · [工作台需求](DATA-WORKBENCH-PRD.md#开源适配怎样验收)

**现行决定**　采用[服务端完整部署与官方应用嵌入](https://github.com/ai-platform-zhixun/zhixun-server/blob/research/qwenpaw-server-20261221/docs/qwenpaw-data.zh.md)。本页保留对原版的核查，下载与部署仍暂停。反馈卡对复合关系的限制列入 [F12 验收](DATA-WORKBENCH-PRD.md#首期验收清单)。

2026-12-21 增补。**值得优先跑原版，重点验证能否把用户在问数时的纠正，长期用于本体建模。** 对智询而言，它有官方嵌入入口、中文分析与语义管理 UI、用户确认机制。没有充分证据表明一句话就能改写团队共用的业务对象、角色和复合关联规则。独立引入指只依赖兼容宿主与自身配套服务，无须另装 QwenPaw 或其他智询工作台。

**证据范围**　[正式版 v2.0.0](https://github.com/agentscope-ai/QwenPaw-Data/releases/tag/v2.0.0) 于 2026-11-30 发布。核对了 PyPI 的 Console、Host Core、Context、CLI 四个 2.0.0 wheel 的发布元数据，均要求 Python 3.11 以上。源码固定在 [dcba4a47](https://github.com/agentscope-ai/QwenPaw-Data/tree/dcba4a476d6504cbd7b1d17cf2d710f582322442)，与发布版[相差 10 次提交](https://github.com/agentscope-ai/QwenPaw-Data/compare/v2.0.0...dcba4a476d6504cbd7b1d17cf2d710f582322442)，本次核对的 Python 逻辑不在差异中。主线有[尚未发版的前端依赖修复](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/CHANGELOG.md#L7-L12)。上游采用 [Apache 2.0](https://github.com/agentscope-ai/QwenPaw-Data/blob/v2.0.0/LICENSE)，打包需核对 [NOTICE](https://github.com/agentscope-ai/QwenPaw-Data/blob/v2.0.0/NOTICE)、图数据库、容器和其他依赖。未安装候选或运行完整服务。

## 接库之后，AI 在哪里起作用

| 原版能力 | 代码证据 | 对本体工作台的意义 |
| --- | --- | --- |
| 接库与探查 | [物理探查](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/context_manager/metadata/README.md#L41-L54)采集来源、表、列，支持限定范围、有限采样和结构指纹 | 先确认读库授权。图里出现表和字段只证明结构已读到 |
| AI 归纳 | [业务域推断](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/profiling/algo/handlers/domain.py#L934-L964)使用表名、注释和历史 SQL 中的关联证据。[字段角色](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/profiling/algo/handlers/prompts.py#L429-L446)和[同义名称合并](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/profiling/algo/handlers/prompts.py#L597-L613)有中文提示词 | 没有 JOIN 日志时可以组装空关联证据，数据集阶段还可在[配置允许物理表直通时](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/profiling/algo/handlers/dataset.py#L436-L486)继续。仅凭结构能否判准角色仍需实测 |
| 候选确认与发布 | [探查阶段](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/profiling/stages.py)分业务域、数据集、字段、维度及指标等阶段。[候选晋升](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/profiling/services/promote.py#L1-L10)要求确认或跳过，[发布机制](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/context_manager/metadata/README.md#L19-L30)将正式配置写入工作区图 | 有现成审核界面。配置已保存而图发布失败时须能发现，不能只看保存提示 |
| 文档与业务知识 | [文档抽取](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/context_manager/knowledge/README.md#L7-L29)支持抽取实体、事件并对齐来源。[图模型](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/context_manager/schema/README.md#L37-L51)区分元数据、知识、用户等区域 | 数据库侧先取得可分析语义，制度文档可提供业务概念证据。两边能否自动形成可执行的对象关系需要单测 |

## 用户纠正一句话，实际发生了什么

1. **先澄清。** [提问工具](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-host-core/src/qwenpaw_data/host/core/agent/tools/ask_user_question.py#L23-L36)允许 Agent 将已发现的可选项交给用户选择。需要用户自由填写的信息走普通对话。工具可用不等于模型一定会主动发现歧义。
2. **再找出可复用的纠正。** [对话结束后的处理](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-host-core/src/qwenpaw_data/host/core/agent/middleware/settlement.py#L25-L72)启动知识提取。[检测提示词](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-host-core/src/qwenpaw_data/host/core/algo/settlement/prompts/DETECTOR.md#L1-L26)明确排除一次性分析和展示要求，允许保留用户修正。[后台流程](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-host-core/src/qwenpaw_data/host/core/algo/settlement/manager.py#L220-L260)过滤被拒绝和重复的建议，只读预检后才给用户候选卡。
3. **确认与真正写入分开。** 用户点确认后，[后台异步提交](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-host-core/src/qwenpaw_data/host/core/algo/settlement/manager.py#L113-L161)写入 DataBridge。[同会话提示词](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-host-core/src/qwenpaw_data/host/core/agent/middleware/settlement.py#L100-L156)也会带上已确认卡。因此同一会话答对了，仍不能证明图已持久化。必须核对写入回执并新建无历史会话复查。
4. **写入范围有区别。** [个人反馈接口](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/context_manager/metadata/README.md#L56-L86)要求先同步个人元数据图。预检只读，确认写入本人图。工作区权威图另由正式语义配置发布。[写图实现](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/context_manager/metadata/feedback/service.py#L327-L388)能保存指标公式、维度字段绑定等。未查到这条个人反馈路径会自动向团队发布任意业务关系。

## 现成产品能复用到什么程度

- **优先直接用原版。** [Console 官方说明](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-console/README.md#L62-L76)提供预构建的 `static/chat-embed` 和 DataBridge 管理界面，支持相对资源与哈希路由。[宿主集成契约](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/docs/integration/host-applications.md#L25-L36)支持同源网关、宿主身份、API 地址、会话回放和 SSE。前端内部组件未承诺 SDK 兼容性。建议原版承载对话、提问、语义候选、图与证据，智询只接身份、权限、模型和服务生命周期。
- **单独部署有成本。** [本地服务说明](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-console/README.md#L1-L18)说明前端包不会启动 Host、DataBridge 和 Neo4j。[Windows 指南](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/docs/WINDOWS.md#L1-L24)列出 Docker Desktop 和 Linux 容器，完整原生 Windows 流程仍待验收。[默认执行边界](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/README.md#L457-L476)要求 Docker 隔离，切换本地执行将获得宿主用户的权限。当前环境未发现 Docker 命令，未切换执行方式。
- **仅有证据不足的环节再考虑适配。** 检查原版能否将个人确认升级为受审的工作区提案，能否在图中保留同一客户的两种角色及公司范围，能否验证修改前后的查询。先复用现有语义管理、验证查询和图功能，不预设需要另造编辑器。

## 本机验证结果与下一步

在 Windows、Python 3.13.5 和本机 Pydantic 中，提取[原版卡片转换函数](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-host-core/src/qwenpaw_data/host/core/algo/settlement/cm_utils/feedback.py#L24-L114)与[反馈校验模型](https://github.com/agentscope-ai/QwenPaw-Data/blob/dcba4a476d6504cbd7b1d17cf2d710f582322442/packages/qwenpaw-data-context/src/context_manager/metadata/feedback/contracts.py#L11-L115)，不导入网络客户端，不调用模型。合成卡片结果如下。

| 检查 | 组件实测 |
| --- | --- |
| 购买方、收货方分别作为维度 | 两张卡分别保留 `buyer_code` 与 `receiver_code`，通过校验 |
| 指标口径、字段含义、推荐数据集 | 有效订单金额的条件汇总公式保留，另两类卡片通过校验 |
| 使用独立关系类型 `object_relationship` | 转换函数拒绝不支持的卡片类型 |
| 为指标卡追加 `join_keys` | 校验返回 `extra_forbidden`。仅证明该接口没有这个结构化字段，其他配置或 SQL 仍可能表达复合关联 |

**不应把上述结果计作完整建模通过。** 先以[六表任务](ai-products.md#5-建议用一个原版任务决定是否封装)运行 QwenPaw-Data。分两次分别只给表结构、再给获准的历史 SQL 和业务文档，比较人工补充量。用全新会话、第二用户、正式发布后再查询三次，区分会话记忆、个人语义和团队定义。既要看到 A 100、B 200 与 B 300 之间的变化，还要能解释 `company + code` 的绑定、查到对象和角色、拒绝错误变更并恢复旧版。若只完成个人问数和口径积累，记录无法表达的具体关系，先验证原生语义配置，再评估官方扩展接口。
