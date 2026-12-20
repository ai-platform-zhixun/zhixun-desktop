# 从数据表到业务对象，Foundry Ontology 实现研究与智询复用判断

2026-12-21 · 研究结论 · 第三版研究依据，现行入口为[第五版 AI 归纳 O1–O4](DATA-WORKBENCH-PRD.md#自动构建业务本体)与[整合版实测](canvas-pilot.md#整合验证与未覆盖项)。本文不改变产品范围、不代表插件验收。

**建议保留 KnowFlow 的表画布，把下一轮验证对象定成一个能对账的业务问题。** 例如“这笔回款分给了谁，哪张订单尚未分摊完，凭什么这样认定”。以结果反推对象、身份、关系、时点、计算和例外，再让表提供证据。自动匹配可以生成多种解释，无法凭匹配率决定哪一种符合业务。

证据分三层。Foundry 行为来自官方文档，公开 OSDK 和候选项目按具体提交检查源码，数据库实验在本地用已有 Ontop 5.5.0 与 H2 2.2.220 完成。没有访问 Foundry 租户、商业后端源码或真实业务库。文中的业务约定来自合成测试，不是对企业制度的推断。

## 1. Foundry 如何把表变成可操作的业务对象

Palantir 在[本体设计指南](https://www.palantir.com/docs/foundry/ontology/ontology-best-practices)里明确提醒，不宜把每一列映射成属性后就结束建模。先确定现实中的实体和事件，区分对象与对它的观测，隐藏纯技术对象，优先组合接口，避免把业务强行塞进深层分类树。这个原则比复制界面更值得采用。

| 步骤 | Foundry 有公开依据的做法 | 对智询的含义 |
| --- | --- | --- |
| 选定问题 | [核心概念](https://www.palantir.com/docs/foundry/ontology/core-concepts)把实体或事件、属性、连接和动作组合起来。[AIP Architect](https://www.palantir.com/docs/foundry/solution-designer/aip-architect)根据人提供的描述提出对象、属性及连接。[Pilot](https://www.palantir.com/docs/foundry/pilot/overview)还可查找已有定义并按权限创建资源 | 只导入表就能做结构草稿。输入一条业务问题或一张已对账报表，更容易排除错误解释。公开材料未证明仅凭任意库表就能可靠恢复企业规则 |
| 整理粒度 | [Pipeline Builder](https://www.palantir.com/docs/foundry/pipeline-builder/outputs-add-ontology-output)允许将变换结果接到对象输出。[Ontology Manager](https://www.palantir.com/docs/foundry/object-link-types/create-object-type/index.html)能从数据源预填属性、删掉不需要的列，配置主键和标题 | 主键负责持续识别，标题便于人阅读。先给出“一行代表什么”，再决定按事件保留、按对象汇总还是拆分角色。主键需跨刷新稳定 |
| 合并多来源 | [OSv2 多来源对象](https://www.palantir.com/docs/foundry/object-permissioning/multi-datasource-objects)按同一主键从不同数据源补属性。除主键外，同一属性只能由一个来源提供。键集合不同可能出现空属性。该机制不支持按行直接并集 | CRM 与 ERP 各有一条客户记录时，先处理身份对齐和属性冲突。同名、同号无法替代映射表。[实体识别方案](https://aip.palantir.com/workflow/9c328b3d-aa76-47c5-a666-555405dd4611)也单列了匹配确认步骤 |
| 定义角色与关系 | [连接类型](https://www.palantir.com/docs/foundry/object-link-types/create-link-type)支持外键、连接表、以中间对象支撑的关系。前两者分别适合一对一或一对多、简单多对多 | 购买与收货分别命名。分摊带金额、来源和撤销历史，值得成为有身份的事件。只画“回款关联订单”会丢失这些事实 |
| 定义共享行为 | [接口](https://www.palantir.com/docs/foundry/interfaces/interface-overview)可约定共同属性、连接与动作约束。[对象集合](https://www.palantir.com/docs/foundry/functions/api-object-sets)可筛选和遍历。[派生属性](https://www.palantir.com/docs/foundry/ontology/derived-properties)在查询时计算 | “待复核订单”可以是动态集合，“未分摊金额”可以是计算值，无需新增一张业务表。官方将本体级派生属性标为 Beta，算术和日期表达式需区分运行时支持，复杂口径可预计算 |
| 读与写分离 | [Funnel](https://www.palantir.com/docs/foundry/object-indexing/overview/index.html)负责 OSv2 索引。[动作规则](https://www.palantir.com/docs/foundry/action-types/rules)、[提交条件](https://www.palantir.com/docs/foundry/action-types/submission-criteria/index.html)、[动作日志](https://www.palantir.com/docs/foundry/action-types/action-log/index.html)和[编辑冲突策略](https://www.palantir.com/docs/foundry/object-edits/how-edits-applied)分别处理变更、准入、记录和源更新冲突 | 现有 Ontop 是查询时改写，无法替代对象索引和动作运行时。首期保留只读数据面。“确认客户映射”改变知识版本，“撤销一笔核销”会影响真实业务，必须分开授权 |

Foundry 的操作型本体和 OWL 描述的类、公理可以互补。OWL 能表达“客户属于业务参与方”，R2RML 能说明客户从哪些行产生。谁可修改、金额是否守恒、撤销后如何冲正、哪条制度何时生效，还需要应用约束、事务和审计。不能据此推断 Foundry 内部使用了 Ontop、OWL 或某种图数据库。

## 2. 同一批表的两条实测路线

实验使用客户主表、客户扩展表、订单、订单行、回款、分摊六表。为受控对照只声明“客户扩展 → 客户”的复合外键。沿用原订单反例，增加第二家公司、收货角色和多笔分摊。测试先对原表执行官方 DirectMappingBootstrapper，再创建业务视图，使用独立编写的 R2RML 和 OWL，在同一座内存库验证查询。[自动映射原理及源码](ontop.md)可交叉核对。

**自动路线**输出 6 个技术类、24 个数据属性、1 个对象属性、7 条映射。数据库约束能解释扩展表如何连客户，没有说明谁买谁收，也没有说明状态和分摊口径。这里没有运行 KnowFlow 猜键或模型推断。

**业务路线**把客户主表与扩展表合为客户，订单保留两种指向客户的角色，回款与订单之间保留独立的分摊事件。订单行只作为粒度查证依据。共有 4 个直接映射的对象类型，另声明上位类“业务参与方”。这次人工提供了映射与口径，用实验确定引擎能否执行，并未验证自动发现能力。

| 要验证的判断 | 对照结果 | 能否由表自动决定 |
| --- | --- | --- |
| 客户用内部编号还是业务编码连接 | 东部按编号得 A 200、B 100，按编码得 A 100、B 200。两个总额都是 300 | 两条路径都能匹配。合成凭证指定 11 号订单属于 A，才选定编码。连接字段和客户自身主键可以不同 |
| 编号是否全局唯一 | 忽略公司范围得 540，限定公司后为 370 | 统计可暴露碰撞，跨公司的对象合并仍需权威对应关系。业务标识按公司与内部编号组合 |
| 订单金额能否沿明细直接相加 | 东部金额连明细后为 400，按订单粒度应为 300 | 行数检查能预警，不能用金额去重代替按单汇总 |
| 没有扩展资料是否就没有客户 | 用客户主表左连扩展表。通过 OWL 上位类查询得 A 为 Gold、B 缺等级、C 为 Silver | 业务规定主表决定客户存在。该左连接是本实验选择，不等同于 Foundry 的全部多来源语义 |
| 买方、收货方和分摊有什么区别 | 东部 11 号订单购买方 A、收货方 B。查询 7 号回款，经分摊、订单和购买方，得到 A 60、B 30 | 在线路中保留角色和分摊金额。一条普通客户关系会混淆责任方 |
| 新增分摊后是否必须重新装载图 | 11 号订单金额 100，初始分摊 60 和 15，剩 25。新增 10 后，同一 Ontop 实例重查为 15 | 同库、同仓库实例，不重建映射。只证明本地直接查询能力，不代表原型 EXE 已接生产库 |
| 错误数据是否会悄悄消失 | 插入无归属订单 14、未知状态订单 15、超分摊的 7 号回款，三条检查分别命中 | 内连接会丢失孤立记录，应以源表反查。实验实现了检测，产品仍需阻止依赖这些数据的结论通过 |

实验假设单币种、金额为整数、P 纳入、X 排除、只有生效分摊，未覆盖退款、冲正、历史时点或多币种。没有合同和约定到期日，最多报告“按测试口径尚未分摊 15”，不能认定客户逾期、应收账款余额或风险等级。业务问题缺证时，明确知道哪里不能回答也是成果。

## 3. 哪些开源实现值得复用

下表对照了 7 个项目在指定提交的 20 份源码、说明或许可文件。链接固定到查阅的提交。许可信息来自所列仓库或包声明，打包前还需核对要分发的实际依赖和声明。未安装或运行这七套项目。首期建议只给一个新候选做适配试验，避免引入多套相互冲突的模型定义。

### 已经有执行证据的底座

- **KnowFlow Analytics** 沿用 [ModelGraph、规则建模和语义查询编译](canvas-pilot.md)。表画布负责定位物理字段、追查错误、核对连接。不能用一条未标角色的外键代表全部业务关系。
- **OpenMetadata** 沿用[目录和血缘](openmetadata.md)作为来源、术语和 SQL 证据。导入快照属于有限复用。血缘说明值如何产生，无法直接证明付款人就是购买方。
- **Ontop** 沿用 [R2RML、OWL 与 SPARQL 改写](ontop.md)。本次证明同一业务对象能组合多表，同类对象能按角色连接，一条关系可提升为分摊事件。当前工作台仅支持单跳两表映射。多表业务视图、稳定标识和约束检查仍需产品适配。

### 优先试接的开源代码

| 项目及许可 | 具体源码与可复用点 | 接入边界和取舍 |
| --- | --- | --- |
| **Ontologiq** [core 0.3.0，Apache-2.0](https://github.com/ontologiq/ontologiq/blob/5a087250f5ee0c7ab354d27fbafd53694a8ec366/packages/core/pyproject.toml) | [dbt 导入器](https://github.com/ontologiq/ontologiq/blob/5a087250f5ee0c7ab354d27fbafd53694a8ec366/packages/core/src/ontologiq/importers/dbt.py#L313)把模型、字段与测试转成草稿，唯一、非空和关系测试只产生候选。[视图编译器](https://github.com/ontologiq/ontologiq/blob/5a087250f5ee0c7ab354d27fbafd53694a8ec366/packages/core/src/ontologiq/compiler/views.py#L104)把状态表达式转成 SQL。[数据测试](https://github.com/ontologiq/ontologiq/blob/5a087250f5ee0c7ab354d27fbafd53694a8ec366/packages/core/src/ontologiq/data_tests.py#L71)生成身份重复、缺失、引用完整性与状态覆盖检查 | **首选试接数据检查。** 与原型共享 Python、SQLGlot 技术栈，但版本兼容仍待测。dbt 输入是可选资料，已有 KnowFlow 表结构应直接适配。其对象视图以单一来源为起点，多表先整理成授权视图。不要再引入第二套指标定义或强制安装 dbt 服务 |
| **pySHACL** [Apache-2.0](https://github.com/RDFLib/pySHACL/blob/df57bd4390bd397811d7c2d3b7cf0e49cd21c189/LICENSE.txt) | [validate 入口](https://github.com/RDFLib/pySHACL/blob/df57bd4390bd397811d7c2d3b7cf0e49cd21c189/pyshacl/entrypoints.py#L33)可接收数据图、约束图及可选的本体图，返回校验报告 | 可选校验映射后的受限样本，例如每笔分摊必须有且仅有一个订单、一笔回款。先用 SQL 全量查主键碰撞、孤儿、金额守恒，避免同一 IRI 合并后看不到重复行。局部样本须标记关系是否完整，不能把权限不可见判为数据缺失 |
| **Palantir OSDK TypeScript** [maker 0.103.0](https://github.com/palantir/osdk-ts/blob/3f6fba6e59e0660ea1af0c59f2183c85b83453af/packages/maker/package.json)、[faux 0.76.0](https://github.com/palantir/osdk-ts/blob/3f6fba6e59e0660ea1af0c59f2183c85b83453af/packages/faux/package.json)，均声明 Apache-2.0 | [defineObject](https://github.com/palantir/osdk-ts/blob/3f6fba6e59e0660ea1af0c59f2183c85b83453af/packages/maker/src/api/defineObject.ts#L158)检查标题和主键属性，[defineLink](https://github.com/palantir/osdk-ts/blob/3f6fba6e59e0660ea1af0c59f2183c85b83453af/packages/maker/src/api/defineLink.ts#L41)处理不同关系定义，[defineAction](https://github.com/palantir/osdk-ts/blob/3f6fba6e59e0660ea1af0c59f2183c85b83453af/packages/maker/src/api/defineAction.ts#L112)有参数及提交元数据。[本地开发流程](https://palantir.github.io/osdk-ts/ontology-as-code/local-development)能编译、生成 SDK 并使用模拟数据 | 可在开发期做定义对照、兼容性夹具或有明确需求时做 Foundry 交换。主键属性存在和数据实际唯一是两个测试。faux 是开发模拟，不能据此认定复用了 Foundry 对象存储、权限或动作事务 |

### 同类平台与建模算法

| 项目 | 源码检查 | 判断 |
| --- | --- | --- |
| **syzygyhack/open-foundry**，[ODL 0.1.0，Apache-2.0](https://github.com/syzygyhack/open-foundry/blob/9601c23aec86858fceba87ca069fc16a173f3974/packages/odl/package.json) | [解析、校验和代码生成入口](https://github.com/syzygyhack/open-foundry/blob/9601c23aec86858fceba87ca069fc16a173f3974/packages/odl/src/index.ts)、[对象与动作指令](https://github.com/syzygyhack/open-foundry/blob/9601c23aec86858fceba87ca069fc16a173f3974/packages/odl/src/parser/types.ts#L109)。用扩展 GraphQL SDL 声明业务结构，可区分对象和动作权限 | 在本次候选中最适合对照操作型本体的定义方式。按需试验 ODL 导入，不将其服务、存储或身份设施作为工作台前置条件。声明权限不等于已完成执行时鉴权 |
| **Web-Karma**，[Apache-2.0](https://github.com/usc-isi-i2/Web-Karma/blob/45826690176e4057158be46c22314d0f5003530e/LICENSE.txt) | [ModelLearner](https://github.com/usc-isi-i2/Web-Karma/blob/45826690176e4057158be46c22314d0f5003530e/karma-common/src/main/java/edu/isi/karma/modeling/alignment/learner/ModelLearner.java#L188)从列语义候选构造连接子图，比较多条候选路径。适合“已有领域词汇，新表如何接进来” | 借鉴候选排序、保留多个解释。需要可用的语义类型或既有模型。路径短不能证明业务成立，不建议整套嵌入桌面 |
| **OpenSPG**，[Apache-2.0](https://github.com/OpenSPG/openspg/tree/ceeb3ef549df79ca4c4878e7ff452c73584991f3) | [RelationMappingProcessor](https://github.com/OpenSPG/openspg/blob/ceeb3ef549df79ca4c4878e7ff452c73584991f3/builder/core/src/main/java/com/antgroup/openspg/builder/core/physical/process/RelationMappingProcessor.java#L37)与 [RecordLinkingImpl](https://github.com/OpenSPG/openspg/blob/ceeb3ef549df79ca4c4878e7ff452c73584991f3/builder/core/src/main/java/com/antgroup/openspg/builder/core/strategy/linking/RecordLinkingImpl.java#L54)按映射配置处理结构记录、属性与链接 | 可研究配置驱动的批量映射。已有映射配置是输入条件。若将来需要持久化图和批处理，再对比整套运行成本。当前不替换 Ontop |
| **nano-ontoprompt**，[MIT](https://github.com/pku-ontology-system/nano-ontoprompt/blob/cb582fcbd6abac50b7ee64f7cfb854f7a7f348bc/LICENSE) | [默认分支说明](https://github.com/pku-ontology-system/nano-ontoprompt/blob/cb582fcbd6abac50b7ee64f7cfb854f7a7f348bc/README.md)明确平台 UI 与后台模块仍在逐步接入 | 可看交互组织。没有按端到端完成度把它列为可直接引入的引擎 |

## 4. 智询怎样让自动生成有业务含义

推荐采用同一份版本化定义，保留业务语义和物理证据两个入口。下面是研究建议，未进入正式实现。

1. **把问题变成可对账的例子。** 允许只导表开始。若能提供“订单 11 由 A 购买、B 收货”或已获准的报表结果，把它保存为独立检验依据。不要用同一条历史 SQL 既生成模型又作为唯一正确答案。
2. **先判定一行代表什么。** 结合主键、唯一性、时间粒度、更新频率和引用方式，将表分为主对象、扩展属性、事件、快照、桥接、技术表或暂不确定。重复出现的客户编号可能是每月余额，不能直接去重。
3. **分开定义业务身份、来源行和批次。** 业务对象用业务域、类型和稳定权威键定位，来源用系统、库、表和完整行键定位，批次只记录证据版本。跨源用带有效期的对应表，禁止只凭相同编码合并。当前原型的概念 URI 含批次摘要，适合隔离样本，跨批追踪需改造。
4. **为每条解释留下证据和反证。** AI 候选至少写明端点、角色、完整连接条件、粒度、时间、单位、支持证据、矛盾、未确认项。结构、统计、SQL、代码、制度各自证明不同的事。发生冲突时展示能区分两条路径的最小样本，不以置信度自动覆盖业务凭证。
5. **按业务粒度计算。** 先在分摊粒度核对回款守恒，再按订单汇总，最后关联购买方。状态 P 需有解释和有效期。若涉及历史报表，必须区分业务发生时间与系统记录时间。缺失汇率、有效期、到期日时标明无法判断。
6. **一次确认，输出多种可执行结果。** 同一份定义生成对象视图、角色连接、KnowFlow 试算绑定、R2RML、OWL 和检查清单。每项保留来源版本、确认人、失效条件。金额对账、主键或权限失败时仅阻止相关结论，保留上一份可用版本，明确其适用批次。
7. **动作另行评审。** 首个动作可以是“确认本批客户对应关系”，限本机项目、带差异预览、撤销和记录。生成催收任务、修改订单、核销回款涉及外部写入，需单独验证授权、幂等、并发冲突与审计后才能启用。

以订单 11 为例，业务人员应先看到“购买方 A、收货方 B、已分摊 75、剩余 25”。展开金额能看到 60 和 15 两笔分摊，再展开才看列、连接条件与来源行。技术人员仍可从 KnowFlow 画布反向查看某个字段影响的对象、口径和核对结果。没有样本明细权限时不得借图路径、计数、导出或模型提示绕开限制。

## 5. 下一轮怎样决定是否引入

| 验证 | 通过条件 | 不通过时 |
| --- | --- | --- |
| Ontologiq 与现有引擎并排检查同一批输入 | 记录实际命中的主键、关系、状态异常与误报，验证 SQL 方言、离线依赖和本机耗时，保留手工结果对照。单独证明同总额错归属仍需业务凭证 | 保留现有实现，按缺口复用规则和测试，不整体替换 |
| 业务对象跨批次重算 | 新增分摊只改变相关订单结果，重命名不换身份，无关公司的同号记录不受影响。撤销分摊后可按授权时间重算 | 隔离受影响范围，提示重新确认。此次仅验证同库追加，尚未验证跨批次、撤销和历史查询 |
| 向业务人员展示有无凭证的两组题 | 分别记录首次正确完成用时、错误归属、重复计数、人工改动、反复录入和缺证误答。候选必须能追到依据 | 错误归属与重复汇总先修复，再增加覆盖率。没有实测前不宣称节省工时 |
| 工作台独立与权限 | 依照[宿主生命周期](../../../docs/zhixun-workbench-lifecycle.md#独立运行与可选联动)，兼容宿主只装本工作台，断开其他工作台、目录服务与模型后仍能导表、复核、保存并升级。可选图引擎停用时保留表和定义，明确无法执行实例查询 | 先排除强依赖，再验证可选联动。独立 EXE 与本实验均不能替代宿主插件验收 |

**当前决定建议**是维持现有底座，先测 Ontologiq 的数据检查模块。智询集中实现稳定的业务身份、角色辨析、证据冲突裁决和版本失效。用一笔回款能否被准确分摊、解释、重算来判断本体是否有价值。
