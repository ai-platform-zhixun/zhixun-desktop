# Governance Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development for task isolation and review.

**Goal** 在智询从制度语料走到可追溯的知识问答。
**Architecture** 独立插件 zx-governance。宿主管状态、受限 WeKnora 适配和门禁，客户端提供复核和 AI 上下文。
**Tech Stack** Node 24.22.2、TypeScript、React 18、Cordis、node:test、Playwright。
**Spec** [设计](../specs/2026-12-19-governance-design.md)

## Global Constraints
仅本机通信，MCP 关闭。使用现有离线依赖。仅按路径备份，不带入并行任务。

## Review Focus
旧版本命中、远端写入中断、错误拒答、并发覆盖、AI 越权。

## Tasks
- [x] 在 tests/weknora.test.mjs 验证拒绝公网、错误和响应映射，再实现 src/weknora.ts。用 node --test tests/weknora.test.mjs 复验。
- [x] 在 tests/corpus.test.mjs 覆盖分条、召回、拒答及误判，再实现 src/corpus.ts 和 src/pilot.ts。用 node --test tests/corpus.test.mjs 复验。
- [x] 验证抽屉注册、卸载和离线构建，实现客户端入口和脚本。执行 npm.cmd run pack:offline。
- [x] 覆盖跳步、失效、持久化、版本隔离和重试，再实现宿主服务与工作台页面。执行 npm.cmd test 和 npm.cmd run typecheck。
- [x] 从产物运行深浅主题与多宽度交互测试，核对证据和未验项，按路径备份。
