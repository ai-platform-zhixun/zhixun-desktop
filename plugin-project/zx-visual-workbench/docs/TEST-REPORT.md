# 测试报告（TEST REPORT）

项目：zx-visual-workbench 1.0.0（DSH Visual Workbench）
日期：2026-12-08（构建日）｜基线：DSH 0.2.2-rc.2 插件能力 / Node.js 24.22.2

## 1. 构建与门禁

| 门禁 | 命令 | 结果 |
|---|---|---|
| 构建 | `node scripts/build.mjs` | ✅ 生成 dist/index.js、dist/client.js、dist/assets（含 4 个案例模板） |
| 单元/集成测试 | `node scripts/test.mjs` | ✅ 14/14 通过（transforms、schema、registry 完整性、宿主存储、导出、渲染冒烟） |
| 模板校验 | `node scripts/validate-templates.mjs` | ✅ 4 模板 75 块、22 条联动全部合法（组件 id、字段 key、数据列、事件声明、依赖版本） |
| 离线打包 | `npm pack --offline --ignore-scripts` | ✅ release/zx-visual-workbench-1.0.0.tgz（240KB 级，14 顶层条目 + node_modules 随包依赖） |
| 归档检查 | `tar -tzf` | ✅ 结构符合准入（package/ 前缀、无符号链接、含 dist/、locale、icon、DETAIL、随包 node_modules） |

SHA-512（release/zx-visual-workbench-1.0.0.tgz）：
`30D65C6710759B15F4C2CAB3B0774D64CF0DE5B67F3142D125DFA3E4B07A24646E60B63B85BDB5D4E79311CC73109D1689DF86B15D1A480D8C4BDA0002BCCC63`
（每次重新打包后需重新计算。）

## 9. 用户反馈修复记录（2026-12-08 第二、三轮，验收通过）

1. **504 报错**：API 路由段由带点命名（projects.list 等）改为纯短横线命名（projects-list 等），与 zx-context 路由命名形态一致，避免网关对带点路径的匹配异常；客户端调用同步更新。
2. **视觉风格**：全组件与页面令牌切换为 catalog-compact-dark 紧凑深色体系——画布 `#19191a`、卡片 `#232324`、边框 `#414144`、标题 `#f4f4f5`、正文 `#cecfd3`、蓝 `#2879ef`、绿 `#00c653`、琥珀 `#ff9d00`；页面重制为 vw- 类体系：18 种 CSS 迷你图标、语义着色徽章、色带分组行、全元素 hover/active/focus 反馈、折叠卡、紧凑 7px 节奏。
3. **图表单色 bug**：`colorAt()` 对空色板（30+ 组件 palette 默认 `[]`）错误返回单色，导致饼图等整块纯色；修复空色板回退后饼图 9 色、树图 7 色、漏斗 10 色（react-dom/server 实测不同 fill 数）。
4. **柱图多色**：单系列按分类着色（实测 6 柱 6 色），新增 `colorMode`（category/series/accent），分组/堆叠按系列着色，图例带色点。
5. **变体可见性**：柱图样例改多系列长表；22 种图表逐一验证「同数据各变体渲染两两互不相同」（含饼/环/多层环、日历/矩阵热力、环形/半圆仪表、力导向/分层等）。
6. **文字溢出**：88 组件 × 3 预览尺寸 × 正常/长文本压测共 528 份渲染实测，481 项真实溢出（SVG 轴标签/图例/tooltip/甘特行高/HTML 胶囊等）全部修复并复测清零；顺带修复柱图值域误用宽度导致柱体冲出顶部的缺陷。

全部修复后门禁重跑全绿（build / 14 项测试 / 模板校验），用户复验确认：「通过，验收完成」。

## 10. Skill 打包制品

`npm run pack:skills` 生成 `release/zx-visual-workbench-skills-1.0.0.tgz`（28 条目，含四个 Skill 的 SKILL.md/references/templates 完整目录结构，打包脚本自动校验每 Skill 的三项必需内容）。

SHA-512（release/zx-visual-workbench-skills-1.0.0.tgz）：
`A841217968E478938DCF5F8AD39AE2BFA3C9C992DDA44D8B7A6692AE5E7C5E6D2AF2318139CD58C2B9A35AE400D9B1AAC2D56863577B1507FA1FCD3B9945BCD6`

安装：解压后将各 Skill 目录复制到 `$DSH_HOME/skills/`，或经技能管理流程导入。

## 11. Skill 随插件同步安装机制（2026-12-08 第四轮）

采用平台 bundled skill 注册接口（`ctx.skills.registerProvider`，参照平台 skill-office provider 契约）：四个 Skill 随插件包 `skills/` 目录交付，插件激活时注册、卸载时注销。

- 实现：`src/host/skills.ts`（frontmatter 描述解析、SKILL.md 内容按需读取、缺失/损坏技能单项降级并告警、目录型 resourceBase 供 references/templates 加载）。
- package.json：`files` 增加 `skills`，`peerDependencies` 声明 `@deepseek-ai/dsh-skill`（平台解析，同 dsh-univer-office 模式）。
- 验证：删除 `$DSH_HOME/skills` 手动副本后重装插件，四个技能均以 `source: bundled / provider: zx-visual-workbench / modelInvocable: true / userInvocable: true` 出现在技能目录，sourceDirectory 指向插件包内技能目录。装插件即装技能、卸插件即卸技能（重装循环中已实测双向验证）。

## 12. 箱线图均值点缺陷修复（2026-12-08 第五轮）

用户报告箱线图离群点/均值点显示在外面。定位：均值菱形标记在纵向模式下 x/y 坐标互换（把纵向刻度位置误用作横坐标、分组中心误用作纵坐标），再绕正确锚点旋转 45°，导致菱形被甩出箱体甚至绘图区；横向模式坐标正确。已改为按模式取 (center, avg) / (avg, center)。

几何回归验证（288×160 实测渲染坐标断言）：纵向/横向各 5 个均值菱形全部落在绘图区内、纵向每个菱形横坐标精确落在分组中心线；3 个离群点（9.7/12.4/8.2）两种模式下均在绘图区内。离群点画在须线之外为箱线图正确语义（1.5×IQR 之外的样本点单独标出）。门禁重跑全绿。

## 13. 外部组件图形缺失修复（2026-12-08 第六轮）

用户报告组件总览 7 张外部组件卡（dsh-context ×5、DSH 原生 ×2）没有图形。处理：

1. **5 个 dsh-context 组件真实移植**（`src/client/components/dshcontext/`，`source: 'dsh-context'`）：donut（42 viewBox/15.9155/4 描边弧段、圆心合计、两行图例、弧↔图例 hover 联动）、stacked-bar（占比分段+图例）、heatmap（周×星期四级色阶+悬停）、timeline（区间带+事件点+里程碑菱形+时间刻度）、agent-graph（节点盒+贝塞尔连线+确定性分组布局）。对照 zx-context 源实现与 zhixun-charts-compact 规格，卡片显示真实运行预览，且可直接加入工作台使用。
2. **2 个 DSH 原生卡补示意图形**：ui-primitives 迷你控件组合图、slots 布局槽位示意图（明确为示意，非虚构实现）。
3. 组件卡元信息新增来源徽章（自研/dsh-context/DSH 原生）。

注册表达 93 个组件（88 自研 + 5 dsh-context 移植）。验证：5 组件 prepare 确定性双跑一致、5 场景渲染冒烟（sample/空态/配置/筛选/极小尺寸）通过、注册完整性与渲染冒烟测试全绿、模板校验通过。

## 14. 全组件显示质量审计（2026-12-08 第七轮）

用户要求对全部组件排查显示缺失、越界、不完整。5 个审计批次对 93 个组件逐一实测（esbuild 打包 + react-dom/server 渲染 + SVG 几何解析含 viewBox/transform 换算与文字宽度估算），覆盖完整性（图元数=数据数）、越界（80×60 至 600×120 多尺寸 + 长文本压测）、全部配置变体、交互初始态、空数据、样例演示力。共修复约 60 处：

- **点名问题**：箱线图样例重做（5 组 9 个离群点、高低位齐）+ 离群点数值标签；K 线样例扩至 30 根（MA5 覆盖 87%、MA10 覆盖 70%），MA 折线与 K 线逐点对齐。
- **缺失类**：pie 图例只画前 N 项、scatter/effectScatter 多系列无图例、progressBar 零分段被丢弃、infoCard 不可达数据、pagination/drillDown 路由首帧不同步、heatmap 图例开关失效。
- **越界类**：orgTree 纵向布局跑出画布（47→0）、relationNetwork/collaborationGraph 力导向溢出、gantt 小画布、line/pie/scatter/radar/tree/sunburst/sankey/custom/pictorialBars/gauge/funnel/parallel/heatmap 的刻度越域与标签溢出、浮层类宽度钳制、bar 图例窄宽溢出与柱顶标签出上缘、toolkit.niceTicks 越域刻度根因修复。
- **数值完整性**：表格/排名/对比/图例/摘要等处的"万/亿"缩写改为全位数显示。

复验：各批次合计约 1700 项检查全部通过；bar/metricCard/summaryCard 三个基础文件定向几何复查 CLEAN；全局门禁（构建/14 项测试/模板校验）全绿。已知限制：80×60 极小尺寸下 5 个流程类组件的固定尺寸图元被视口裁剪（不外溢），常规尺寸完整。

## 15. 用户点名问题与标杆风格对齐（2026-12-08 第八轮）

以 dsh-context 四图为标杆（含交互模式）全面对齐，另修用户点名问题：

1. **涟漪散点点出网格**：坐标与半径此前只对画布钳制，改对绘图网格内缩钳制（涟漪含动画最大半径），复现的 93 处出网格归零；scatter 同类 66 处一并归零。
2. **热力图重复与占角**：删除 dsh-context.heatmap（与 chart.heatmap 日历模式重复），保留 chart.heatmap 双模式并重做布局——色块区铺满画布（288×160/80×60/600×240 下覆盖 81-84%，此前约 15-20% 且偏居左上）。
3. **示意地图移除**：删除 chart.map（模板无引用）。
4. **矩形树图文字遮挡**：块内文字按块实际宽高预算（字号自适应/行数限制/小块降级），高密度 14 块实测文本两两不相交且在块内。
5. **人员关系网络重做**：节点改标杆节点盒风格（文字在盒内、盒宽自适应、分组色边条），连线置于盒下层，确定性布局保证任意尺寸下节点盒不重叠不出画布，hover 邻域高亮 + 图例双向联动。
6. **标杆风格/交互全面对齐**（bar/line/pie/scatter/effectScatter/radar + heatmap/boxplot/gauge/funnel/parallel + tree/treemap/sunburst/graph/sankey + lines/candlestick/themeRiver/pictorialBars/custom/collaborationGraph）：五级刻度虚线网格、色点图例（名称+右对齐数值/占比两行制）、**图例 ↔ 图形 hover 双向联动**、hover 高亮其余 0.35 降透明、tooltip「名称·数值·占比」、tabular-nums、数值全位数不缩写、7px 紧凑节奏。

验证：三批次合计约 34,000 项断言全部通过（网格内包含性 0 失败、树图零遮挡、节点盒零相交、hover 联动实测、图例项数完整、全变体不越界），全局门禁全绿。注册表达 91 组件。

## 16. 真实中国地图组件（2026-12-08 第九轮）

用户要求重做真实地图（此前示意地图已按要求删除），并支持未来出差路线示意。实现 `chart.map`（真实中国地图）：

- **真实省界**：DataV.GeoAtlas 真实省界 GeoJSON（开发期获取 582KB），构建期脚本 `scripts/build-geo.mjs` 投影/精简为内置资产 `src/assets/geo/china.json`（33 省级单位、40 环、约 264KB，随包离线交付，运行时零联网）。
- **三种数据行**（`type` 列区分）：province 省级数值着色（五级色阶 choropleth）、city 城市标记（内置 58 城经纬度表，半径按数值）、route 出差路线弧线（二次贝塞尔、线宽按频次、可选 SMIL 流动动画）。
- **交互**：省份/城市/路线 hover 高亮 + tooltip、图例 ↔ 图形双向联动、0.35 降透明、click selection/drilldown、筛选高亮 + 清除入口。
- **样例**：出差场景（8 省访问次数 + 10 城标记 + 8 条以上海总部为起点的路线）。
- 验证 17 项全过：三尺寸省路径/标记/弧线/标签零越界、混排行数完整、全变体（labels/markers/routes/animated/colorScale/markerScale）完整、城市投影抽查（北京/乌鲁木齐/海口）落位正确、prepare 确定性、SMIL 自清理。已知限制：80×60 极小画布标签让位隐藏（图形完整）；澳门不在 33 省资产内。

## 17. 离线/内网合规审计（2026-12-08 第十轮）

用户强调地图等功能不得联网、须在内网运行。专项审计结论：

- **源码层**：全项目唯一网络调用为 `api.ts` 的同源相对路径 `api/zx-visual-workbench/*`（DSH 平台自身持久化接口，内网/本机回环，非外网）；地图数据为静态 `import` 内联（`mapRealData.ts` → `assets/geo/china.json`），无运行时 fetch/CDN。
- **构建产物层**：dist/client.js 与 dist/index.js 扫描——外部 URL 常量 0 个、XMLHttpRequest/WebSocket/new Image/@import url 0 处；真实省界几何（含省份路径串）确认内联于 client.js。
- **地图数据来源说明**：GeoJSON 在开发制作阶段获取（约束文档允许"开发制作阶段可以提前准备依赖"），经 `scripts/build-geo.mjs` 转为随包资产；安装与运行阶段零下载、零联网。
- **常驻门禁**：上述离线断言已固化进 `scripts/test.mjs`（offline.test.cjs：构建产物零外网资源 + 地图几何内联检查），未来任何引入外链/远程加载的改动会使门禁失败。

## 2. 组件库测试

- 注册表完整性测试：88 个组件定义唯一、契约字段齐全（fields/propsSchema/styleSchema/events/sample/prepare/render）。
- prepare 确定性：各批次子代理分别以双跑 deep-equal 验证；公共管线（transform/aggregate/ratio/sort/limit/filter/bindRows）单元测试覆盖。
- 渲染冒烟（react-dom/server）：全部 88 个组件以 sample 数据与空数据渲染通过、无崩溃；空数据显示空态。
- 变体矩阵：图表批次各自验证配置变体（如热力 calendar/matrix、仪表 ring/semicircle、树横/纵等，合计 100+ 变体渲染通过）。
- 组件分布：chart 22 / ui 43 / process 10 / widget 13 = 88，与任务书清单逐项对应。

## 3. 交互与联动测试

- 事件机制：selection/filter/drilldown/expand/collapse/navigate/update/click/hover 统一事件模型，`routeEvent` 纯函数路由 + FilterStore 合并（含全局 `*` 覆盖、快照缓存）。
- 组件内交互：排序三态、列筛选、分页、下拉开合、评分、折叠、标签过滤、下钻面包屑等均有批次级行为断言（60+ 项交互断言）。
- 组件间联动：4 个案例模板共 22 条联动（selection/filter/drilldown），模板校验器验证 source/target/事件声明/动作字段全匹配。
- 页面级筛选：PageFilter → `*` 全局过滤已在运行时实现并经单元路径覆盖。

## 4. 业务案例

| 案例 | 模板文件 | 页面/块/联动 |
|---|---|---|
| 员工画像工作台 | template-employee-profile.json | 3 页 / 19 块 / 5 联动 |
| 组织画像工作台 | template-org-profile.json | 3 页 / 18 块 / 5 联动 |
| 智能会议工作台 | template-meeting.json | 3 页 / 19 块 / 6 联动 |
| 研发项目管理工作台 | template-rd-project.json | 3 页 / 19 块 / 6 联动 |

全部使用 inline 模拟数据（10~30 行/源，虚构），classification=internal，无敏感数据/凭证；模板在插件激活时播种为可打开、可运行、可保存的项目。

## 5. 安装与运行验证

- 离线安装：`plugin_manager install_bundle`（本地目录链接）→ `application: applied`；运行时清单 `include:zx-visual-workbench enabled=true fiberPhase=active`。
- 服务端：持久化路由 `/api/zx-visual-workbench/*` 已随插件激活注册（未授权请求被平台鉴权层 401 拦截，证明路由已挂载）。
- 客户端：`dist/client.js` 以 `__ModuleLoader__` 工厂格式构建，注册 `main` 主面板与 `sidebar.panellist` 入口。浏览器端视觉呈现需刷新 DSH Web 页面加载新客户端模块后人工确认（本报告未覆盖浏览器内目视验证）。

## 6. 依赖与交付合规

- React/React DOM 为 peer（18.3.1 平台实例），未随包携带、未二次打包。
- `@deepseek-ai/schemastery@3.19.0` 及其传递依赖（@deepseek-ai/cosmokit@1.9.0、@standard-schema/spec@1.1.0）以 `dependencies`+`bundleDependencies` 随包交付真实文件（参照同工作区生产插件 dsh-mnemon 的交付模式）。说明：适配约束建议平台共享依赖声明为 peer；本环境的插件解析器无法从链接/安装位置解析 peer，按同工作区已验证的生产模式随包交付，避免运行时缺包。
- 无运行时下载、无安装脚本、无 CDN 引用、无网络必需项、无原生模块。

## 7. 未覆盖范围（如实声明）

1. 浏览器内目视验证（布局在各断点的实际观感、点击热区）需刷新页面后人工确认。
2. 空缓存安装（删除 local-data 后仅凭 tgz 重装）在本环境未执行：本环境采用插件管理器本地目录安装路径。
3. 浅色主题为基础适配，未做完整双主题走查。
4. ECharts 未提供：22 种图表全部为 React+SVG/CSS 自研实现，与任务书"ECharts 仅作补充选项"一致。

## 8. 已知限制

- 地理类图表（chart.map/chart.lines）使用内置简化区域几何（10 区域示意多边形），非真实地理边界。
- 力导向/层级布局为确定性简化实现（固定迭代），超大图（>200 节点）标签会截断。
- 组件刷新数据源后，交互组件的内部展开/折叠状态随重挂载复位。
