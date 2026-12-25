# P15 People Insights reading guides 0.1.33

English | [中文](portrait-033.zh.md)

## Scope and upgrade

Shared plugin f9856c8 follows 0ebbb80. K197 bundles nine dimension guides and three overview guides. src/generation.ts selects guides for readings only, rejects conflicting cards and deduplicates cross-dimension selections. Queries, chart changes, standalone advice, interviews and reports skip them. H090 uses digests from scripts/build.mjs and readGuide in src/bridge.mjs to check names and contents. Failure preserves charts. Token exhaustion shares one retry budget. Cancellation stops generation. Upgrade the complete plugin. Keep the H091 read-only adapter, permissions and F303 preload.

## Verification

Windows RC2 with Node 24.22.2 passed npm.cmd run typecheck, npm.cmd test (102 tests), node scripts/verify-evidence.mjs (32 cards) and npm.cmd run pack:release. Follow docs/skill-routing.md in the plugin and run node scripts/verify-skill-package.mjs release/zx-hr-profile-0.1.33.tgz. Nine model prompts matched their guides and sources. Swapped, modified and missing files blocked inference. With --live, all nine passed across MiMo-V2.6-Flash runs. Career hit its initial token limit and passed a separate rerun after adding retry handling. Simulated responses verified automatic retries. Standalone Electron covered competency and contribution. Meaning requires review. Integrated preview unchanged. Web/Linux unverified. Unreleased.
