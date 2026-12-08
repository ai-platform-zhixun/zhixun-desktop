---
kind: upgrade-guide
description: "The enterprise Windows desktop runs all conversations in Standard mode."
---

# Enterprise Desktop uses Standard mode

English | [中文](guide.zh.md)

## Change

The enterprise Windows desktop offers Standard mode. Its previous Creator, Minimal, PTC and Plan mode entry points are removed. Existing conversations retain their messages and resume with Standard tools.

## Migration

1. Start the updated enterprise application. The supplied `desktop-pilot.patch.yml` selects `standard` with `agent-preset-registry.config.fixed: true`.
2. Reopen an existing conversation and send a message. The original transcript remains available. The next turn runs in Standard mode.
