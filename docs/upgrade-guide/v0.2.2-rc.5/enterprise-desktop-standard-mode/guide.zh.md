---
kind: upgrade-guide
description: "Windows 企业桌面版统一在标准模式下运行会话。"
---

# 企业桌面版统一使用标准模式

[English](guide.md) | 中文

## 变更

Windows 企业桌面版提供标准模式，移除创造、极简、PTC 和计划模式入口。已有会话保留对话记录，恢复时使用标准模式的工具。

## 迁移

1. 启动更新后的企业版应用。随应用提供的 `desktop-pilot.patch.yml` 通过 `agent-preset-registry.config.fixed: true` 固定使用 `standard`。
2. 打开已有会话并发送消息。原对话仍可查看，新一轮使用标准模式。
