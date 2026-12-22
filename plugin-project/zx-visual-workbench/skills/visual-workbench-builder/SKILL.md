---
name: visual-workbench-builder
description: Use when generating, modifying or packaging a complete DSH React plugin workbench from business requirements — employee profile, organization profile, meeting and R&D management workbenches. Covers plugin structure and metadata, pages and navigation, component composition, data connection and permissions, themes, interaction wiring, state persistence, build, packaging and deployment of a runnable DSH plugin project.
---

# Visual Workbench Builder

根据业务需求生成完整的 DSH React 插件工程或 Visual Workbench 项目文档，覆盖从业务需求到可运行产物的全过程。

## 适用场景

- 制作完整业务工作台（员工画像、组织画像、智能会议、研发项目管理等）。
- 修改已有工作台：增删控件、改布局、改数据源、加联动、调主题。
- 把工作台导出为完整 DSH React 插件工程并构建打包。

## 输入

- 业务需求：页面清单、每页控件与图表、数据来源、交互、权限要求。
- 可选：已有 workbench.json、组件版本要求。

## 执行步骤

1. **明确结构**：确定页面（Page）与每页组件块（Block）清单、布局（12 列网格/纵向）、页面级筛选、组件间联动矩阵（source 事件 → target 动作）。
2. **数据配置**：为每个块声明数据源（inline 模拟数据 / 已登记 http/mcp 标识）、字段映射（category/value/time/series/label/relation/size/group/detail）、数据转换（sort/filter/aggregate/ratio/timeRange/limit/fill/format）。统计计算必须确定性；不得虚构数据接口。
3. **生成配置**：按 `src/shared/types.ts` 的 `WorkbenchDoc` 结构产出 workbench.json（pages/dataSources/interactions/theme/dependencies）；模板参考 `src/assets/templates/`。
4. **生成插件工程**（导出路径）：package.json（`dsh.bundle` + `dsh.client`、engines.dsh 0.2.2 基线）、cordis.patch.yml、src/index.ts（服务端 apply）、src/client.ts（客户端注册）、构建脚本；组件渲染复用 `zx-visual-workbench/client` 注册表或内联组件代码。
5. **样式与主题**：深色主题（`#111418`/`#1a1f27`/白色标题/`#4c8dff` 强调），组件全部支持深色，尽量兼容浅色。
6. **状态保存**：页面配置保存/恢复走 `api/zx-visual-workbench/*` 路由；导出的插件工程内用 `$DSH_HOME/<plugin>/` 原子写入。
7. **构建验证**：`npm run build`、`npm test`；安装到 DSH 验证页面运行、数据加载、交互联动、保存恢复。
8. **版本管理**：每次修改保存为新修订（修订标签说明变更），发布记录版本号，支持回滚。

## 输出

- 可运行的 DSH React 插件工程（含 dist 构建产物与 release tgz）和/或 workbench.json 项目文档。
- 报告：页面清单、组件依赖、数据源与权限说明、联动矩阵、构建与测试记录、已知限制。

## 文件生成规范

- 插件工程遵守 `dsh-plugin-development-constraints.md`：离线安装、预构建产物、无运行时下载、React 复用平台实例、不虚构 API。
- 数据与配置全部 JSON 可序列化；模板不含真实敏感数据或凭证。

## 质量检查

保留组件稳定 ID、版本、绑定及字段契约。画布文档在自动网格中沿用列宽行高，在自由画布中保存像素坐标及独立宽高。验证加载旧版本、交互、导出和安装包预装。

- [ ] 每页组件真实渲染（非静态图片）。
- [ ] 数据连接与字段映射正确，统计结果确定。
- [ ] 联动点击产生业务效果（筛选/下钻/刷新）。
- [ ] 保存后重新打开完整恢复。
- [ ] 构建、测试、安装验证全部通过。

## 验收标准

研发人员可在 DSH 中安装、运行、修改、保存并复用生成的工作台；四个业务案例可运行；不把未实现功能标记为完成。
