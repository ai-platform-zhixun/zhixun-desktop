---
kind: upgrade-guide
description: "Zhixun ships the Context plugin as zx-context and serves its plugin routes under /api/zx-context/."
---

# Zhixun Context ships as `zx-context`

English | [中文](guide.zh.md)

## Change

The Zhixun Context plugin package is `zx-context`, replacing the preinstalled `dsh-context` package. Context plugin requests use `/api/zx-context/`. The profile configuration entry ID is still `dsh-context`, so saved preferences apply after upgrading.

## Migration

1. On Zhixun Desktop, upgrade using the enterprise installer. Open a conversation and confirm that `/context` displays context statistics.
2. For a manual Web install, run `dsh plugin --profile web remove dsh-context`, then run `dsh plugin --profile web add` with the local `zx-context` archive as its argument. Restart Web and check `/context`.
3. In direct HTTP callers, replace `/api/dsh-context/` with `/api/zx-context/`.
