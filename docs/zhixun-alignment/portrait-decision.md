# P15 Work assignments and staff development

English | [中文](portrait-decision.zh.md)

## Implementation and upgrade

Shared plugin 1560905 is the independent 0.1.37-decision.1 candidate based on 0.1.36. K197 has twelve guides. The nine dimensions use twenty-seven scenarios with separate examples for assignments and development. H090 checks the guides and fixed snapshot before chooseExamples in src/decision.ts selects the matching role. checkAction rejects common requests to check records or interview someone in lieu of advice. Employee readings address responsibilities and growth. Organization readings address shifts and handovers. The fixed hours page accepts all six cards directly. Canvas edits retain the five-card limit. monthComparison estimates adjacent-month changes by record count, days per person and daily hours in sequence. Rounded inputs cannot establish performance or individual overtime. Install the whole candidate with the 036 connector. A failed attempt retries once and preserves the canvas. No changes to F303 preinstallation or H089 and H091 access or data.

## Verification

Windows Node 24.22.2 passed npm.cmd run typecheck, 124 tests through npm.cmd test, npm.cmd run pack:release, node scripts/verify-evidence.mjs and node scripts/verify-skill-package.mjs release/zx-hr-profile-0.1.37-decision.1.tgz. tests/decision.test.mjs covers role isolation, verification-only advice, month boundaries and six cards. The plugin API ran DeepSeek V4.1 Flash through OpenCode Go on simulated employee and organization data. Some outputs hit the length limit and needed retries. Business review is still required. Parallel 037 pages, integrated desktop and Web/Linux have not been validated. Unreleased.
