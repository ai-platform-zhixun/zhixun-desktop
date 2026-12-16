# 测试报告（TEST REPORT）

## 2026-12-13 · 数据集画布与左侧会话 · 插件 1.8.94

本轮使用 Node.js 24.22.2、已安装的 Chrome 和本地依赖。以四炉八批次样本核对数字，未连接外部数据库。模型端使用隔离测试服务，覆盖真实桌面会话和本地明确指令，不据此计算外部大模型的意图识别率。

| 检查 | 结果 |
|---|---|
| 构建与类型 | 组件资料校验覆盖 49 个组件、101 张目录卡、329 个样例。工作台入口及依赖使用仓库宿主类型做严格检查，零诊断。复用本机 658 张缩略图，离线打包 |
| 完整回归 | `npm test` 两组分别通过 16 和 200 项，失败、跳过、取消均为 0。首次回归发现独立会话用例缺图表模块解析器，改用项目构建解析器后重新执行全套 |
| 组件与布局 | 1160 和 520 像素宽下验证开关目录、折叠整行、可用高度和焦点。1024、1366 和 1440 像素宽下检查深浅主题。插入柱图再撤销，明细仍是筛中的两行。宽窗浏览组件时左侧未发送的文字保留。补测只提供背景色和前景色的浅色主题，作用范围按钮文字对比度至少 4.5 比 1 |
| 核数和交互 | 1 号炉的 30 ÷ 1000 为 3.00%，总计 199 ÷ 3950 为 5.04%。验证倒序、前两项标色、手调尺寸、只读核数、确认联动、点图筛表、改为升序、仅恢复颜色、保存和重开 |
| 交付检查 | 智询 0.2.2-rc.5 Windows x64 独立预览。仓库构建门禁 10 项通过，离线归档 5 项通过。版本化插件包 SHA256 为 `efd361c8acf6b0a5487072ffe6bdf3869ec0e6a35f32e05d8ea4869f84b3c822` |

### 桌面安装包复验

测试使用独立预览目录。先比对打包记录，再解出同一安装包的实际程序。每次启动时复查安装包 SHA256 为 `24ffe854cf01fac42695ec9a45603b4cafa79d2191e79eaa9b90c456cdb9898f`。此为未签名预览包。复验对象为安装内容，未执行系统级安装、签名或升级测试。

| 桌面用例 | 核对结果 |
|---|---|
| `--canvas` | 八步协作通过。收起整行增加 39.67 CSS 像素，重启后仍收起，重新展开可用。左侧清除按钮的实测对比度为 16.73 比 1。明细卡片增高 40 像素后的高度为 324，保存后仍显示 5.04% 和 8 行明细 |
| `--project` | 独立项目及其原生会话、插入、保存、程序重启和历史结果还原通过 |
| `--gallery-design` | 从直接和引导草稿进入画布，选中同卡连续修改两次，撤销仅恢复上一步。明暗主题和窄窗口交接通过 |
| `--gallery` | 作品库、模板、示例与业务数据分离、失败重试、从历史版本第二页进入画布通过 |
| `--startup-preference` | 重启后两个启动页偏好均通过 |

本机证据在仓库的 `apps/desktop/.desktop-build/qualification/visual-workbench-1.8.94/`。展开和收起分别见 `canvas-evidence.png` 与 `canvas-folded.png`，各模式日志以 `-final.log` 结尾。

### 本机复核

从仓库根目录进入插件，在已安装依赖的 PowerShell 环境运行。目录内没有独立开发服务器，交互用例会启动本机浏览器。

```powershell
Set-Location plugin-project/zx-visual-workbench
$env:ZX_EDITOR_CHROMIUM = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
node --version
npm test
node --test tests/editor-browser.test.mjs tests/canvas-collaboration-browser.test.mjs
```

### 覆盖边界

本轮验证的是内嵌数据集版本、作品副本及原生会话。未连接真实模型、达梦或数据湖。布局建议按卡片尺寸和字段估计图例密度，不能保证对任意字体逐字检测裁切。没有验证老客户端可以安全回写含新增指标的作品。建议用新版保存独立版本。

## 以往版本记录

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

## 2026-12-12　无数据草稿生成与续改专项

**结论为限定试用，暂不放行。** 按[六项计划](superpowers/plans/2026-12-12-draft-generation.md)的门槛，40 道陌生新建题首轮要通过 32 道、三轮内通过 36 道。本轮分别为 31、32 道。另有一次应当只改文案却保存了作品的误写。所有题目和示意记录均为虚构。未连接真实数据。

### 实现与边界

| 任务 | 实际引入的做法 | 可复验结果及边界 | 备份提交 |
| --- | --- | --- | --- |
| 1　表达与确认 | 借鉴 Quanthea、DataRoom 的分步确认。原生会话区分只读、待选和写稿 | 只讨论、只评审、润色文字移除写工具。人均出差的分母不受普通追问轮数限制。自然语言近义表达仍须扩测 | b6e1a1e5 |
| 2　分区制作 | 借鉴 Quanthea 的计划状态。保存业务原话、待选问题、卡片标识和依赖，原生会话负责回答 | 先看地图，跳过不写稿，重开继续。单次工具提案可提出一个下一待答区。默认每卡一区，跨卡分区、多处同时待答和任意业务的自动补齐仍不完整 | 279dec7b |
| 3　示意记录 | 以业务事件和人员名册复算，主键由程序管理。用 DataRoom 静态样例的思路保留可核对明细 | 12 人、14 次出差，江苏 6、浙江 5、四川 3。全员算甲部 0.75、乙部 2，按实际出差员工算甲部 3、乙部 2。出差专用生成器仅覆盖限定的分步场景。其他业务依赖模型给示意明细，分母为零或超限时拒绝不可靠计算 | 7ff2c1c7 |
| 4　选图与组合 | 按 AVA 的数据和意图条件做本地偏好，按 MEDLEY 的互补视图思路分配候选，借鉴 Mokkup 主次组织 | 开发集 35 题按目标数量取前几个候选，原排序 15、分句 18、叠加本地偏好 34，另 25 项控制通过。没有引入 AVA 运行库，无法把增益单独归给 AVA。陌生组合仅 5/10 | 91af86d8 |
| 5　续改 | 借鉴 json-render 的字段与结构分离。复用作品、版本、页和卡片标识，提交后读回 | 切换口径仅改排名，地图和样本不变。测试包括同名歧义、取消、版本冲突与重试。跨区影响清单和任意公式的依赖传播仍需完善 | 18ed50d0 |
| 6　独立验收 | 题目和评分单独存放，模型仅接收虚构需求、当前稿及工具上下文 | 新建、暂缓、续改独立判定。首轮 37 份保存中有 6 份业务不合格。终审后增加反向顺序、阶段汇总、第三个区域、回执与超限回归 | c7ce3342、d681e1d4 |

### 60 题结果

| 题组 | 首轮保存 | 首轮达标 | 三轮内观察到达标 | 首轮中位耗时 | 首轮 P95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 单图 | 9 | 8/10 | 8/10 | 6.45 秒 | 124.57 秒 |
| 多目标 | 10 | 5/10 | 5/10 | 10.38 秒 | 30.61 秒 |
| 关系与空间 | 9 | 9/10 | 9/10 | 8.97 秒 | 38.61 秒 |
| 口径与示例 | 9 | 9/10 | 10/10 | 19.60 秒 | 31.92 秒 |
| 新建合计 | 37 | 31/40 | 32/40 | 11.23 秒 | 31.92 秒 |
| 澄清或暂缓 | 1 次误写 | 7/10 | 只评首轮 | 9.99 秒 | 28.72 秒 |
| 局部编辑与只读检查 | 9 | 10/10 | 只评首轮 | 0.015 秒 | 11.47 秒 |

首轮为一次用户请求，可含最多四次模型调用。54 题经 MiMo，6 题由本地逻辑处理。计时覆盖会话组装、模型及工具返回，不含人等待、Chrome 绘制和桌面交互。三轮内统计包括未出稿的三题在原测试会话继续，只有书店客单价一题在第二轮通过。六份已保存的错稿另用原稿快照在隔离会话重开，两轮均发原要求和通用核对指令，每轮最多三次调用。五份未获修订，直方图保存了缺少示意的版本。重开补测使用当时已修订的实现，未完整重放原会话历史。因此 32/40 为观察值，不能解释为同一版完整三轮纠错率。

三道要求先选的题初次被验收脚本错误拦截，尚未发给模型。修正断言并注册原生提问工具后补测。另两道只返回文字问题，原始测试环境未注册原生提问工具，不能据此归因于模型。已保存作品重新打开后在 Chrome 核对，要求可见图形或表格、业务角色匹配、指定分支和关键场景数值一致。十道比率或单位指标逐组回算。部分题依赖人工阅读和特定字段断言，结果只适用于本题集。

| 失败题 | 发现 | 本地修复或保留风险 |
| --- | --- | --- |
| single07、shape08 | 热力图与藏品树三轮未能提交 | 仍需解决示意容量、树形角色映射和长时间反复尝试 |
| single10 | 对分箱后的频数再次分箱。续改用 40 行导致示意缺失 | 拒绝已分箱输入及超过 36 行的结构更新。拒绝后仍需重新生成 |
| multi01 | 同一销量按省和月分别合计为 1,222,000 和 903,000 | 拦截维度标签掩盖的合计不一致，尚不能识别任意别名与范围 |
| multi04、multi07 | 总场次显示首行 41 而非 188。成交人数混入咨询、试驾，2,635 应为 305 | 修正总数卡及指定环节的汇总。没有明确阶段且可能重复计人时拒绝 |
| multi08、multi10 | 前五名未截取，仓库和材质两张柱图只保留一张 | 按明确排名范围截取，保留不同维度 |
| hold02、hold04、hold07 | 两次未给可点选问题，一次润色误写 | 增加先确认和纯文案请求保护。对模型声称已修改却缺保存回执的情况增加原生流保护 |

以上修复使用冻结输入做本地回放。拒绝错误提交不能计作生成成功。本轮没有重跑修复后的独立整批题。

### 复验方法

Node.js 24.22.2，复用已安装依赖与本机 Chrome。在插件目录执行以下命令，不调用付费模型。

```powershell
$env:ZX_EDITOR_CHROMIUM='C:/Program Files/Google/Chrome/Application/chrome.exe'
npm run build
node tests/draft-matrix.mjs --selection
node tests/draft-matrix.mjs --guided
node tests/draft-matrix.mjs --replay
node --test tests/project-conversation.test.mjs tests/draft-refinement.test.mjs tests/draft-composition.test.mjs tests/gallery-workspace.test.mjs tests/session-host.test.mjs tests/gallery-browser.test.mjs tests/echarts-library-browser.test.mjs
```

构建成功。上述七个测试文件 93 项通过，0 跳过。主页与可绑定图表在本机 Chrome 测试，独立官网示例 iframe 不属于绑定图表测试。浏览器用例和实测稿预览使用测试宿主。出差预览在 1200、748、620 像素和两种主题下检查，38 份新建稿中 30 份通过常规布局检查，8 份自动换行。安装版端到端的首次反馈、首图显示与保存后可续改时间未验。附加的临时全仓严格类型检查存在跨包及插件诊断，未通过。

MiMo v2.6 Flash 共 143 次，累计 1,760,960 token，含提问补测和错稿续改。首轮使用当时的本地目录，隔离了尚在并行开发的官网示例清单。最终工作区构建为 1.8.74。独立备份基于已推送的 1.8.73，分支 `backup/draft-six-20261212`，未混入并行的官网示例资源。

题集见 [draft-pilot-cases.mjs](../tests/draft-pilot-cases.mjs)，回放见 [draft-replay.mjs](../tests/draft-replay.mjs)。原始证据保留在仓库根目录的 `dist/draft-six-20261212`。有证据时可运行 `node tests/draft-pilot-preview.mjs` 及 `node tests/draft-pilot-score.mjs` 复查。优先改进多图共用的业务明细、分组列、统计范围和筛选条件，再验证陌生业务。
