# 组件开发规范（COMPONENT SPEC）

所有可视化组件遵守本规范。参考实现：`src/client/components/charts/bar.tsx`（图表）、`ui/metricCard.tsx`（基础组件）、`process/timeline.tsx`（过程关系）、`widget/employeeInfo.tsx`（业务控件）。

## 文件规则

- 每个组件一个文件：`src/client/components/<分类>/<id>.tsx`，分类目录为 `charts`、`ui`、`process`、`widget`。
- 文件用 TypeScript + JSX（esbuild `jsx: automatic`，不 import React；需要类型时 `import type { ReactElement } from 'react'`）。
- 导出 `export const <camelId> = defineComponent<DataType>({ ... })`，从 `../registry/types` 引入 `defineComponent`。
- 一批组件写一个聚合文件 `<分类>/<组名>/index.ts`（如 `charts/basic/index.ts`），`export const <组名>Batch: ComponentDefinition[] = [ ... ]`。若组件直接放分类目录下，则聚合文件为 `<分类>/index-<组名>.ts`。
- 禁止引入任何第三方依赖、禁止网络、禁止全局副作用。只允许 import 本项目内模块和 react 类型。
- 折线图的 ECharts 渲染集中在 `zoomableLine.tsx`，按需打包，运行时只使用本地资源。
- 每个文件只做一件事，尽量控制在 400 行以内，纯逻辑（prepare/布局计算）与渲染分离。

## ComponentDefinition 契约

```ts
{
  id: string              // 稳定点分 id：chart.* / ui.* / process.* / widget.*
  kind: 'chart' | 'ui' | 'process' | 'widget'
  source: 'self'          // 自研组件
  name / description: { zh, en }
  keywords: string[]      // 搜索关键词，中英混合
  version: '1.0.0'
  variants: [{ zh, en }]  // 通过配置实现的展示形式
  fields: DataFieldRole[] // 数据字段角色声明
  propsSchema: SchemaNode // 配置项（object 根节点）
  styleSchema: SchemaNode // 样式项（object 根节点）
  events: ComponentEventSpec[]  // 交互事件声明
  sample: () => ({ rows, mapping })   // 真实感模拟数据（禁止敏感真实数据）
  prepare: (bound, config) => D       // 纯函数：绑定数据 → 渲染数据
  render: (props: ComponentRenderProps<D>) => ReactElement | null
}
```

## 渲染要求

- `render` 接收 `data / config / style / width / height / emit / filter / clearFilter`。
- 视觉：深色背景（`THEME`），白色标题（`#f2f5f8`），高对比浅灰正文（`#c3ccd6`），蓝色强调（`#4c8dff`），卡片圆角、统一间距、高信息密度。禁止白底浅字低对比。
- SVG 图表用 `registry/toolkit.ts` 的 `PALETTE/THEME/colorAt/scaleLinear/niceTicks/formatNumber/arcPath/polar/roundedRect/smoothPath/seededRandom`。
- CSS 实现的图表（进度条、热力格等）用内联 style 对象，不引入 CSS 文件。
- 所有组件必须真实渲染数据，支持空数据（显示空态文案，不崩溃）、加载与错误由外层 BlockFrame 处理。
- 交互必须真实：可点击元素调用 `emit(type, payload)`；有筛选输入的组件把当前值通过 `emit('filter', { field, value })` 发出；收到 `filter` prop 时高亮或过滤，并提供清除入口（`clearFilter`）。
- 尺寸：在 `src/shared/draftComponentGuidance.ts` 声明或复用组件的最小、推荐和最大列宽及行高。变体有额外标签或图例时应单独核对最小尺寸。草稿编排、画布新增、鼠标与键盘缩放及 AI 尺寸调整共用该规格。旧自由画布保留已保存尺寸，编辑时可逐步调回范围。分别验收最小、推荐和最大尺寸下的标题、图例、控件、滚动和相邻组件。SVG 按实际 `width`、`height` 渲染，HTML 随容器自适应。

## 数据约定

- `prepare(bound, config)` 是纯函数：`bound.rows` 为原始行，`bound.mapping` 为角色→字段映射（role key 见 `fields`）。
- 数值计算必须确定（不使用 Math.random；随机布局用 `seededRandom`）。
- 统计（求和/均值/排序/占比）在 prepare 中完成，使用 `shared/transforms.ts` 工具或等价确定性代码。
- 在组件库打开折线图详情，可通过「渲染方式」用同一份样例预览原生 SVG 和 ECharts。在画布配置中切换会随组件保存。ECharts 可拖动图表底部手柄查看局部趋势，点击「重置时间范围」恢复全量。时间字段应在绑定时按升序排序。

## 测试要求

- 每个组件在 `sample()` 中提供覆盖主路径的模拟数据。
- 纯逻辑（prepare、布局函数）不得依赖 DOM，供 `scripts/test.mjs` 的 node 测试直接调用。
- 提交前自检：`npm run build` 通过、`npm run test` 通过。

### 草稿选型说明与样例

每个参与推荐的组件都要让人能判断“什么时候选它，什么时候改选别的”。沿用 [DraftComponentGuidance](../src/shared/draftComponentGuidance.ts) 与[变体登记](../src/client/app/galleryComponentCatalog.ts)。下面是编写要求，具体属性以注册定义为准。

| 人工补什么 | 写到什么程度 | 验收时看什么 |
| --- | --- | --- |
| 回答的问题 | 用一句业务问法说明要比较、追踪或查找什么，附一条具体示例 | 用户不提图名也能找到候选 |
| 适用条件 | 写出能区分相邻候选的业务条件 | 同样的数据换一个目的，推荐理由也会变化 |
| 排除条件与去向 | 每条容易误选的情况写清原因，关联实际可用的备选组件或变体。没有合适表达时说明还缺什么 | 不能仅列备选 ID。明确指定但不兼容时保留原意并提示冲突 |
| 变体差异 | 继承共用条件，只写选择该变体的理由、限制及改变的配置。纯外观差异注明视觉效果 | 改变变体能在属性和成图中看到对应变化 |
| 数据要求 | 明确每行含义、单位、分母、可加性或关系方向等与该组件有关的条件。区分无法绘制的硬限制和可读性建议 | 用一组适用记录和一组反例检查。数量阈值应有本地验证依据 |

字段类型、必填项、默认值、交互和尺寸沿用已有定义。程序检查引用和配置，组件详情与 AI 使用同一来源。中英文说明表达相同的适用边界。组件可以共享事实，验收关注能否区分用途，不以文字去重率计分。

组件详情从注册定义读取绑定字段，从 [组件操作说明](../src/shared/componentUsage.ts) 读取当前变体的数据约束和操作步骤。图型切换后同步更新字段和说明。对已核验的样例，在 [样例说明登记](../src/client/app/gallerySampleUsage.ts) 中关联业务组件及变体，并写清样例独有的差异。样例详情可以打开对应组件，供用户绑定自己的数据。

详情默认展示预览、变体和画布操作。「使用说明」和「样例说明」默认收起。配置、尺寸与联动位于使用说明内。已核对组件与变体对应关系的样例可从「用自己的数据」打开对应组件。其余样例在说明中提供同类可绑定组件的入口（有同类时）。样例渲染继续使用随包数据。

模型通过同一份目录获取三种信息。先看候选用途和所需字段角色，遇到相近候选再比较边界，绑定或精调时批量取已选组件的配置。配置限定到选中的变体，并附上已核对的样例差异。旧目录参数继续兼容。构建检查所有注册组件及变体的双语选型说明、数据字段引用、备选 ID 和样例映射。

- 选型按 [AntV AVA 的图型条目](https://github.com/antvis/AVA/blob/5b75559d8cd0d365fededab8299909f1f02b4099/src/visualization/vis.ts) 核对目的、字段和限制。变体沿用 [Quanthea 的配方组织](https://github.com/jboix/quanthea/blob/f9732c2d66623cd72b51a55d4fe6ceffa1013056/packages/shared/src/chart-recipes/recipe.ts) 思路，共用基础说明并展示实际变动的预设。
- 「配置、尺寸与联动」从注册定义读取属性、样式、当前预设值、可选范围和事件字段。详细程度参考 [DataRoom 的组件配置](https://github.com/gcpaas/DataRoom/blob/7b1b380abe823b6e161dbd3c2fe34dad2d7eefc6/dataRoomServer/src/main/resources/mcp/component-configs/DrBarChart.config.json) 和 [json-render 的组件目录](https://github.com/vercel-labs/json-render/blob/e1b75b699bb2bbb98c320a7a7418df0c9f2b5724/examples/dashboard/lib/render/catalog.ts)。属性值、可选范围和事件以数图当前实现为准。
- 构建核对每张可绑定卡片的双语选型及数据说明、字段引用和样例索引。样例的工具提示、图例、缩放和时间轴说明从离线绘制后的配置取证。样例使用内置数据，业务数据绑定走相应的注册组件。更新样例快照后，将 `ZX_EDITOR_CHROMIUM` 指向本机 Chromium，再运行 `npm run index:sample-usage` 更新索引。

**图表样例按差异登记。** 以[样例清单](../vendor/echarts-examples/manifest.json)的 ID 为准，记录业务用途、视觉特点、与基础组件不同的数据或配置要求、对应组件及变体、核验状态。相同规则从组件继承。允许多个样例映射到同一个变体。

| 状态 | 进入业务草稿的条件 |
| --- | --- |
| 已验证可复用 | 对应 ID 有效，属性通过校验。替换成两组不同的业务示意记录后，图形与标注随记录正确变化，保留所需视觉特征 |
| 仅供参考 | 可以展示效果，但没有兼容的业务组件或无法替换样例数据。记录原因，排除在自动出稿候选之外 |
| 待核验 | 暂不自动采用。盘点时单列数量和样例 ID，不计入已验证覆盖 |

### 草稿换型验收

按[草稿选型说明与样例](#草稿选型说明与样例)登记。字段角色由 `fields` 声明。新增变体时，如果适用情况、图例或最低尺寸有变化，更新变体说明和规格。

- 选型跟随业务目标。国内省份集中程度可看地图，精确比较可看排名，追踪有向流量需能表示起点、终点和量值。构成图须共享同一整体。选型与[组合验收](DRAFT-SELECTION.md)覆盖适用与不适用场景，避免把业务名词绑定到某张图。
- 用户指定的组件、变体和模板优先。开放式需求拆分为业务问题，再分别使用 `visual_workbench_catalog` 的 `draft`、`purpose`、`query` 和 `role` 查候选并核验字段及限制。每种新增表达至少验证一次同主题不同意图、一次多目标换序和一次不兼容的替换。预置方案可供主动选用或失败回退。
- 草稿自动保存。未提交的区域只能作为生成中的临时预览，保存回执确认后才更新已存版本和完成提示。进入画布后可继续精调和绑定。

将新组件加入[注册表](../src/client/registry/index.ts)。可在草稿中选用的变体在[组件库目录](../src/client/app/galleryComponentCatalog.ts)登记名称、别名和对应属性。新增或修改组件、变体及别名后，在插件目录运行 `npm test`。换型测试从这些注册项生成用例。

- 本地执行覆盖已登记的组件 ID、中英文名称和「组件名称（变体名称）」。双向替换沿用目标卡片 ID 和待绑定的数据源。当前作品产生新版本，旧版本、同页其他卡片和其他页面可以独立核对。
- 变体配置必须通过属性校验。不同组件可共用「横向」等变体名，完整名称可明确指定组件。已定位柱状图时，可用「横向」或「纵向」调整原图方向。无法定位目标或组件类型时，保留当前版本。
- 需要数据的组件在草稿中提供可读的示意数据。示意数据仅供预览，保存版本保留待绑定状态。检查新组件主图形、空态、深浅主题和窄卡片布局。组件有特有图形或数据约束时，增加相应的渲染或计算断言。
- 用最终注册的渲染器检查业务内容。每种组件至少提供一个最小有效输入和对应可见结果，另测省略可选字段、切换变体及最小尺寸。散点无分组也要出点，地图核对有值地区与图例，流程核对分支、节点文字与箭头。仅有标题、空轴、底图、非空 SVG 或预览状态 `checked` 都不能判为通过。见[同一份草稿的绘制对照](PRODUCT-EVIDENCE.md#保持草稿不变只切换绘制方式)。
- 发布前运行 `node tests/desktop-session.e2e.mjs --gallery-draft-save`，在待交付的 Windows 包验证原生会话、保存回执及预览。界面收到保存回执后再提示完成。变更涉及组件渲染时一并检查该组件的实际画面。[数图交付验收](../skills/visual-workbench-acceptance/SKILL.md)
- 调整尺寸规则后，另运行 `node tests/desktop-session.e2e.mjs --gallery-resize`，从安装版核对草稿限幅、拖拽和键盘边界以及新版本保存。

## Schema 编写要求

- 根节点 `type: 'object'`，属性含 `title: { zh, en }`；常用 type：`string/number/boolean/enum/color/colors/string-list`。
- 每个配置项给合理 `default`；枚举选项用 `options: [{ value, label }]`。
- propsSchema 放行为配置（方向、模式、显示开关、数量限制）；styleSchema 放颜色、配色、字号、间距等。
