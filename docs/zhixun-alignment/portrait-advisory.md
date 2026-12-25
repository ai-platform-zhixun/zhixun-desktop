# P15 Advisory language in profile readings

English | [中文](portrait-advisory.zh.md)

## Implementation and upgrade

Shared plugin 1f44441, standalone 0.1.36-advisory.1 candidate based on 0.1.35. K197 uses advisory language across twelve guides and twenty-seven examples. H090 calls src/advisory.ts from src/generation.ts for titles, analysis, actions and employee overview fields. Preserve facts and progress. Check complete readings before display and retry once on failure. Keep the canvas. Update the complete plugin without new permissions or peer dependencies. F303 and H091 stay unchanged with the 031 read-only adapter.

## Verification

Windows Node 24.22.2 passed npm.cmd run typecheck, npm.cmd test (115 tests), npm.cmd run pack:release, node scripts/verify-evidence.mjs and node scripts/verify-skill-package.mjs release/zx-hr-profile-0.1.36-advisory.1.tgz. scripts/verify-readings.mjs exercised nine dimensions and two overviews with MiMo-V2.6-Flash on simulated data. Contribution was rerun and eleven results passed replay. Wording checks cannot verify every interpretation. Preview unchanged, parallel layered work and Web/Linux unverified. Unreleased.
