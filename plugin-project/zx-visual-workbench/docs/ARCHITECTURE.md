# 架构说明（ARCHITECTURE）

## 运行时组成

```
┌─ DSH Host ────────────────────────────────────────────┐
│ src/index.ts  apply(ctx)                              │
│   ├─ host/storage.ts    $DSH_HOME/zx-visual-workbench │
│   ├─ host/projects.ts   项目/版本/发布存储             │
│   ├─ host/routes.ts     /api/zx-visual-workbench/*    │
│   └─ host/templates.ts  四个业务案例模板预置           │
└───────────────▲───────────────────────────────────────┘
                │ fetch (POST JSON)
┌─ Browser ─────┴───────────────────────────────────────┐
│ src/client.ts  __ModuleLoader__ 注册                   │
│   ├─ main 槽位：App（四页面）                           │
│   ├─ sidebar.panellist：入口图标                        │
│   └─ client/                                          │
│       ├─ registry/   组件注册表 + toolkit（SVG 工具）   │
│       ├─ components/ 88 个组件（charts/ui/process/…）  │
│       ├─ runtime/    事件总线、数据绑定、块渲染          │
│       └─ app/        Catalog/Detail/Builder/Projects   │
└────────────────────────────────────────────────────────┘
```

## 数据流

1. `DataSource.rows`（inline 模拟数据 / 已登记 http/mcp）。
2. `bindRows(rows, mapping, transforms, filter)`：字段映射 + 确定性转换（sort/filter/aggregate/ratio/timeRange/limit/fill/format）。
3. `definition.prepare(bound, config)`：纯函数 → 渲染数据。
4. `definition.render({data, config, style, width, height, emit, filter, clearFilter})`：React 组件挂载（可用 hooks）。

## 事件与联动

组件 `emit(type, payload)` → `routeEvent(event, interactions)` 按工作台联动表解析：
`filter`（字段过滤）、`selection`、`drilldown`（下钻栈）、`refresh`、`navigate`（翻页）。
`FilterStore` 合并每个块的过滤状态并通知重渲染；`filter` prop 传入当前块的生效过滤，`clearFilter` 清除。

## 持久化

- 项目文档 `doc.json`、修订 `revisions.json`、元数据 `meta.json`，按项目目录存储，原子写入。
- 发布快照 `published/<id>/<version>.json`；模板在首次激活时播种为项目。
- 导出：`export.project` 返回独立 React 插件工程文件映射（package.json/cordis.patch.yml/workbench.json/README），客户端 ZIP 打包下载（store 模式，无压缩依赖）。

## 组件契约

见 `docs/COMPONENT-SPEC.md` 与 `src/client/registry/types.ts`。每组件携带：
fields（数据角色）、propsSchema、styleSchema、events、sample()、prepare()、render()。
组件总览/详情/画布的配置面板全部由 Schema 通用生成（`app/SchemaForm.tsx`）。

## 视觉

深色优先令牌（`registry/toolkit.ts` THEME）：背景 `#111418`、卡片 `#1a1f27`、边框 `#2a323d`、
标题 `#f2f5f8`、正文 `#c3ccd6`、次要 `#8a94a0`、强调 `#4c8dff`。
