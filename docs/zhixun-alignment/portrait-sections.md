# P15 Summary, context and follow-up

English | [中文](portrait-sections.zh.md)

## Implementation and upgrade

The K197 and H090 candidate c4b5ab3 builds on 1560905 with the fixed 036 snapshot. Shared plugin integration is at 688749b. Both overviews and all nine dimensions show one paragraph each for summary, context and follow-up. Managers see work assignments and HR sees development. The sectionPrompt and normalizeReading helpers in src/reading-sections.ts format responses and fold legacy line breaks. src/ReadingBody.tsx renders all three sections without supplementary paragraphs. Evidence and follow-up actions remain available. One retry preserves existing content on failure. No new switches, permissions or reads for F303, H089 or H091. Upgrade the client and backend together.

## Verification

Windows Node 24.22.2 candidate 0.1.37-sections.1 passed npm.cmd run typecheck, 127 tests via npm.cmd test, npm.cmd run pack:release, node scripts/verify-evidence.mjs and node scripts/verify-skill-package.mjs release/zx-hr-profile-0.1.37-sections.1.tgz. tests/reading-sections.test.mjs checks missing and duplicate sections, legacy line breaks and the real component. OpenCode Go DeepSeek V4.1 Flash generated ten simulation readings. Chrome passed twenty component checks at 425 pixels in dark mode and 1100 pixels in light mode. Concurrent 037 connector changes triggered source integrity checks. The repeat used the same fixed 036 connector as the previous round. Integrated desktop, Web and Linux remain unverified. Unreleased.
